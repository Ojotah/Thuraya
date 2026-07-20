import { ITransportService, TransportHandler, StatusHandler, TransportStatus, TransportMessage } from "./types";

interface ThurayaShell {
  isElectron: boolean;
  sendIpcMessage: (channel: string, ...args: unknown[]) => void;
  onIpcMessage: (channel: string, callback: (...args: unknown[]) => void) => () => void;
}

export class ElectronIPCTransport implements ITransportService {
  private status: TransportStatus = "closed";
  private handlers = new Set<TransportHandler>();
  private statusHandlers = new Set<StatusHandler>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private backoff = 0;
  private intentionalClose = false;
  private ipcCleanup: (() => void) | null = null;
  private statusCleanup: (() => void) | null = null;

  private currentUrl = "";
  private currentToken = "";
  private currentHelloPayload: () => Record<string, unknown> = () => ({});

  private get shell(): ThurayaShell {
    return (window as any).ThurayaShell;
  }

  private setStatus(newStatus: TransportStatus) {
    if (this.status !== newStatus) {
      this.status = newStatus;
      this.statusHandlers.forEach(handler => handler(this.status));
    }
  }

  public getStatus(): TransportStatus {
    return this.status;
  }

  public onStatusChange(handler: StatusHandler): () => void {
    this.statusHandlers.add(handler);
    handler(this.status);
    return () => this.statusHandlers.delete(handler);
  }

  public subscribe(handler: TransportHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  public async connect(url: string, token: string, helloPayload: () => Record<string, unknown>): Promise<void> {
    this.intentionalClose = false;
    this.currentUrl = url;
    this.currentToken = token;
    this.currentHelloPayload = helloPayload;

    this.cleanupListeners();

    this.setStatus("connecting");

    return new Promise((resolve, reject) => {
      try {
        let authFailed = false;

        this.statusCleanup = this.shell.onIpcMessage("transport:status", (newStatus: unknown, code?: unknown) => {
          if (newStatus === "open") {
            this.backoff = 0;
            this.setStatus("open");
            const payload = {
              ...this.currentHelloPayload(),
              type: "hello",
              token,
            };
            this.shell.sendIpcMessage("transport:message", JSON.stringify(payload));
            resolve();
          } else if (newStatus === "closed") {
            if (code === 4001) {
              authFailed = true;
              this.setStatus("auth-failed");
              reject(new Error("auth-failed"));
              return;
            }
            this.setStatus("closed");
            if (this.intentionalClose) return;
            this.scheduleReconnect();
          } else if (newStatus === "error") {
            this.setStatus("error");
            if (this.status === "connecting") {
              reject(new Error("transport error"));
            }
          }
        });

        this.ipcCleanup = this.shell.onIpcMessage("transport:message", (data: unknown) => {
          try {
            const frame = JSON.parse(data as string) as TransportMessage;
            this.handlers.forEach(handler => handler(frame));
          } catch (err) {
            console.error("Failed to parse IPC message", err);
          }
        });

        this.shell.sendIpcMessage("transport:connect", url);
      } catch (err) {
        this.setStatus("error");
        reject(err);
      }
    });
  }

  private cleanupListeners() {
    if (this.ipcCleanup) {
      this.ipcCleanup();
      this.ipcCleanup = null;
    }
    if (this.statusCleanup) {
      this.statusCleanup();
      this.statusCleanup = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    const attempt = this.backoff++;
    const delay = Math.min(15000, 500 * 2 ** attempt);
    this.reconnectTimer = setTimeout(() => {
      this.connect(this.currentUrl, this.currentToken, this.currentHelloPayload).catch(console.error);
    }, delay);
  }

  public disconnect(): void {
    this.intentionalClose = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.shell.sendIpcMessage("transport:disconnect");
    this.cleanupListeners();
    this.setStatus("closed");
  }

  public send(message: TransportMessage): void {
    if (this.status === "open") {
      this.shell.sendIpcMessage("transport:message", JSON.stringify(message));
    }
  }
}
