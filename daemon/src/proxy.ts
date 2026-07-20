// Proxy endpoint for the Browser Star's iframe viewer (Phase 4+). Strips `X-Frame-Options`,
// `Content-Security-Policy`, and `X-Content-Type-Options` from remote responses so third-party
// pages render inside the BrowserStar's sandboxed iframe. Same auth model as `/file` (pairing
// token on the query string); same loopback guard as `read_page` / `web_search`.
//
// The proxy injects `<base href="<original-url>">` into the HTML `<head>` so relative asset
// references (images, CSS, JS) resolve against the original site, not the daemon host.
import { execFileSync } from "node:child_process";
import type { IncomingMessage, ServerResponse } from "node:http";

/** Headers stripped from the upstream response before forwarding to the iframe. */
const STRIPPED_HEADERS = new Set([
  "x-frame-options",
  "content-security-policy",
  "content-security-policy-report-only",
  "x-content-type-options",
]);

/** Max response size from upstream (8 MB — matches read_page's --max-filesize). */
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;

/**
 * Handle `GET /proxy?url=<encoded>&token=<pairing-token>`.
 *
 * Auth: when `requireAuth` is true the `token` query param must match `authToken`.
 * URL policy: only http(s), no loopback unless THURAYA_ALLOW_LOOPBACK_FETCH=1.
 */
export function handleProxyRequest(
  req: IncomingMessage,
  res: ServerResponse,
  authToken: string | undefined,
  requireAuth: boolean,
  log: (m: string) => void,
): void {
  if (req.method !== "GET") {
    res.writeHead(405).end("method not allowed");
    return;
  }

  const params = new URL(req.url ?? "/", "http://local").searchParams;

  // ── Auth ──────────────────────────────────────────────────────────────────
  if (requireAuth && params.get("token") !== authToken) {
    res.writeHead(401).end("bad token");
    return;
  }

  // ── URL validation ────────────────────────────────────────────────────────
  const rawUrl = params.get("url") ?? "";
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    res.writeHead(400).end("invalid url");
    return;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    res.writeHead(400).end("only http/https urls are allowed");
    return;
  }
  if (
    /^(localhost|127\.|0\.0\.0\.0|169\.254\.|::1)/i.test(parsed.hostname) &&
    process.env.THURAYA_ALLOW_LOOPBACK_FETCH !== "1"
  ) {
    res.writeHead(403).end("loopback urls are not allowed");
    return;
  }

  // ── Fetch upstream ────────────────────────────────────────────────────────
  // Use the same fixed-binary curl pattern as web_search / read_page. The -D-
  // flag dumps headers to stdout before the body; we parse them to forward
  // selectively (stripping the framing headers that block iframes).
  let raw: Buffer;
  try {
    raw = execFileSync("curl", [
      "-sL",
      "--max-time", "25",
      "--max-filesize", String(MAX_RESPONSE_BYTES),
      "-A", "Mozilla/5.0 (compatible; Thuraya/0.4)",
      "-D-",                       // dump response headers to stdout
      parsed.toString(),
    ], {
      timeout: 30_000,
      maxBuffer: MAX_RESPONSE_BYTES + 64 * 1024,  // body + headers headroom
    });
  } catch (err) {
    log(`[proxy] fetch failed for ${parsed.toString()}: ${err instanceof Error ? err.message : String(err)}`);
    res.writeHead(502).end("upstream fetch failed");
    return;
  }

  // ── Parse headers / body ──────────────────────────────────────────────────
  // curl -D- outputs: `HTTP/... \r\nHeader: val\r\n...\r\n\r\n<body>`.
  // When following redirects (-L), there may be multiple header blocks.
  // We need to find the LAST header block.
  const rawStr = raw.toString("binary");
  let headerBlockStart = 0;
  let headerBlockEnd = 0;

  // Search for the last "HTTP/" that starts a line (or is at index 0)
  // and is followed by \r\n\r\n.
  let currentSearch = 0;
  while (true) {
    const nextHttp = rawStr.indexOf("HTTP/", currentSearch);
    if (nextHttp === -1) break;

    // Check if it's at the start of a block (index 0 or preceded by \n)
    if (nextHttp === 0 || rawStr[nextHttp - 1] === "\n") {
      const nextEnd = rawStr.indexOf("\r\n\r\n", nextHttp);
      if (nextEnd !== -1) {
        headerBlockStart = nextHttp;
        headerBlockEnd = nextEnd;
        currentSearch = nextEnd + 4;
        continue;
      }
    }
    currentSearch = nextHttp + 1;
  }

  if (headerBlockEnd === 0) {
    res.writeHead(502).end("malformed upstream response");
    return;
  }

  const headerBlock = rawStr.substring(headerBlockStart, headerBlockEnd);
  const bodyBuf = Buffer.from(rawStr.substring(headerBlockEnd + 4), "binary");

  // Parse status code from the status line
  const statusMatch = headerBlock.match(/^HTTP\/[\d.]+ (\d+)/);
  const statusCode = statusMatch ? Number(statusMatch[1]) : 200;

  // Forward headers, stripping the ones that block framing
  const forwardHeaders: Record<string, string> = {};
  for (const line of headerBlock.split("\r\n").slice(1)) {
    const colonIdx = line.indexOf(":");
    if (colonIdx === -1) continue;
    const name = line.substring(0, colonIdx).trim().toLowerCase();
    const value = line.substring(colonIdx + 1).trim();
    if (STRIPPED_HEADERS.has(name)) continue;
    // Don't forward transfer-encoding / connection (we're not streaming chunked)
    if (name === "transfer-encoding" || name === "connection") continue;
    forwardHeaders[name] = value;
  }

  // Inject <base href> into HTML so relative URLs resolve against the original site
  const contentType = forwardHeaders["content-type"] ?? "";
  let finalBody = bodyBuf;
  if (contentType.includes("text/html")) {
    const html = bodyBuf.toString("utf8");
    const baseTag = `<base href="${escapeHtml(parsed.toString())}">`;
    const readerScript = `<script>
      window.addEventListener('DOMContentLoaded', () => {
        const text = (document.querySelector('article, main') || document.body)?.innerText || '';
        window.parent.postMessage({ type: 'thuraya-readerable', value: text.trim().length > 300 }, '*');
      });
    </script>`;
    const injection = baseTag + readerScript;

    // Insert at the start of <head> if it exists, otherwise after <html> or at the top
    let injected: string;
    if (/<head[\s>]/i.test(html)) {
      injected = html.replace(/(<head[^>]*>)/i, `$1${injection}`);
    } else if (/<html[\s>]/i.test(html)) {
      injected = html.replace(/(<html[^>]*>)/i, `$1<head>${injection}</head>`);
    } else {
      injected = injection + html;
    }
    finalBody = Buffer.from(injected, "utf8");
    // Update content-length to match the injected body
    forwardHeaders["content-length"] = String(finalBody.byteLength);
  }

  // CORS: allow the client origin to load this in an iframe / fetch
  forwardHeaders["access-control-allow-origin"] = "*";

  res.writeHead(statusCode, forwardHeaders);
  res.end(finalBody);
  log(`[proxy] ${statusCode} ${parsed.toString()} (${finalBody.byteLength} bytes)`);
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
