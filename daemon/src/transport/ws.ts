import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { createReadStream, statSync, realpathSync } from "node:fs";
import { extname, resolve as pathResolve } from "node:path";
import { homedir, tmpdir } from "node:os";
import { WebSocketServer, type WebSocket } from "ws";
import { handleProxyRequest } from "../proxy.ts";
import type { IDaemonTransport, ITransportHandler } from "./types.ts";
import { DaemonService, type DaemonServiceOptions } from "../service.ts";
import type { OrchestratorDeps } from "../orchestrator.ts";
import { randomUUID } from "node:crypto";

const MIME: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp",
  ".svg": "image/svg+xml", ".bmp": "image/bmp", ".ico": "image/x-icon", ".avif": "image/avif",
  ".pdf": "application/pdf",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mkv": "video/x-matroska", ".mov": "video/quicktime",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".oga": "audio/ogg", ".wav": "audio/wav", ".flac": "audio/flac", ".m4a": "audio/mp4",
  ".json": "application/json", ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".csv": "text/csv; charset=utf-8",
  ".zip": "application/zip", ".tar": "application/x-tar", ".gz": "application/gzip",
};

function fileAllowed(p: string): boolean {
  const roots = [homedir(), tmpdir(), "/tmp"];
  return roots.some((root) => p === root || p.startsWith(root.endsWith("/") ? root : root + "/"));
}

function handleFileRequest(req: IncomingMessage, res: ServerResponse, authToken: string | undefined, requireAuth: boolean, log: (m: string) => void): void {
  const url = new URL(req.url ?? "/", "http://local");
  if (url.pathname !== "/file" || req.method !== "GET") {
    res.writeHead(404).end("not found");
    return;
  }
  if (requireAuth && url.searchParams.get("token") !== authToken) {
    res.writeHead(401).end("bad token");
    return;
  }
  const rawPath = url.searchParams.get("path") ?? "";
  let real: string;
  try {
    real = realpathSync(pathResolve(rawPath));
  } catch {
    res.writeHead(404).end("no such file");
    return;
  }
  if (!fileAllowed(real)) {
    log(`[transport] /file REFUSED outside allowed roots: ${real}`);
    res.writeHead(403).end("path not allowed");
    return;
  }
  let st;
  try {
    st = statSync(real);
  } catch {
    res.writeHead(404).end("no such file");
    return;
  }
  if (!st.isFile()) {
    res.writeHead(403).end("not a regular file");
    return;
  }
  const type = MIME[extname(real).toLowerCase()] ?? "application/octet-stream";
  const range = req.headers.range?.match(/^bytes=(\d*)-(\d*)$/);
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, st.size - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), st.size - 1) : st.size - 1;
    if (start > end || start >= st.size) {
      res.writeHead(416, { "Content-Range": `bytes */${st.size}` }).end();
      return;
    }
    res.writeHead(206, {
      "Content-Type": type,
      "Content-Length": end - start + 1,
      "Content-Range": `bytes ${start}-${end}/${st.size}`,
      "Accept-Ranges": "bytes",
    });
    createReadStream(real, { start, end }).pipe(res);
  } else {
    res.writeHead(200, { "Content-Type": type, "Content-Length": st.size, "Accept-Ranges": "bytes" });
    createReadStream(real).pipe(res);
  }
}

export class WebSocketDaemonTransport implements IDaemonTransport {
  private handler?: ITransportHandler;
  private httpServer: ReturnType<typeof createServer>;
  public wss: WebSocketServer;
  private sockets = new Map<string, WebSocket>();

  constructor(
    private port: number,
    private host: string = "127.0.0.1",
    private opts?: { requireAuth?: boolean; authToken?: string; log?: (m: string) => void }
  ) {
    const requireAuth = this.opts?.requireAuth ?? true;
    const log = this.opts?.log ?? (() => {});

    this.httpServer = createServer((req, res) => {
      const pathname = new URL(req.url ?? "/", "http://local").pathname;
      if (pathname === "/proxy") {
        handleProxyRequest(req, res, this.opts?.authToken, requireAuth && !!this.opts, log);
        return;
      }
      handleFileRequest(req, res, this.opts?.authToken, requireAuth && !!this.opts, log);
    });

    this.wss = new WebSocketServer({ server: this.httpServer });

    this.wss.on("connection", (ws: WebSocket) => {
      const connectionId = randomUUID();
      this.sockets.set(connectionId, ws);
      
      this.handler?.onConnect(connectionId);

      ws.on("message", (buf) => {
        this.handler?.onMessage(connectionId, buf.toString());
      });

      ws.on("close", () => {
        this.sockets.delete(connectionId);
        this.handler?.onDisconnect(connectionId);
      });
    });
  }

  setHandler(handler: ITransportHandler): void {
    this.handler = handler;
  }

  start(): void {
    this.httpServer.listen(this.port, this.host);
  }

  stop(): void {
    this.wss.close();
    this.httpServer.close();
  }

  send(connectionId: string, payload: unknown): void {
    const ws = this.sockets.get(connectionId);
    if (!ws) return;
    try {
      ws.send(JSON.stringify(payload));
    } catch {
      // Ignored
    }
  }
}

export { type DaemonServiceOptions as P4TransportOptions } from "../service.ts";

export function startWsServer(deps: OrchestratorDeps, port: number, host = "127.0.0.1", p4?: DaemonServiceOptions): WebSocketServer {
  const transport = new WebSocketDaemonTransport(port, host, p4);
  if (p4?.hub) {
    p4.hub.setTransport(transport);
  }
  const service = new DaemonService(transport, deps, p4);
  transport.start();
  service.start();

  const realClose = transport.wss.close.bind(transport.wss);
  transport.wss.close = ((cb?: (err?: Error) => void) => {
    service.stop();
    transport.stop();
    cb?.();
    return transport.wss;
  }) as typeof transport.wss.close;

  return transport.wss;
}
