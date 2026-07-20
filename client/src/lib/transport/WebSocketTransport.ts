import { ITransportService, TransportHandler, StatusHandler, TransportStatus, TransportMessage } from "./types";

export class WebSocketTransport implements ITransportService {
  private ws: WebSocket | null = null;
  private status: TransportStatus = "closed";
  private handlers = new Set<TransportHandler>();
  private statusHandlers = new Set<StatusHandler>();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private backoff = 0;
  private intentionalClose = false;

  private currentUrl = "";
  private currentToken = "";
  private currentHelloPayload: () => Record<string, unknown> = () => ({});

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
    handler(this.status); // emit current immediately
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

    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }

    this.setStatus("connecting");
    return new Promise((resolve, reject) => {
      try {
        const ws = new WebSocket(url);
        this.ws = ws;

        ws.onopen = () => {
          this.backoff = 0;
          this.setStatus("open");
          const payload = {
            ...this.currentHelloPayload(),
            type: "hello",
            token,
          };
          ws.send(JSON.stringify(payload));
          resolve();
        };

        ws.onmessage = (ev) => {
          if (this.ws !== ws) return;
          try {
            const frame = JSON.parse(ev.data) as TransportMessage;
            this.handlers.forEach(handler => handler(frame));
          } catch (err) {
            console.error("Failed to parse websocket message", err);
          }
        };

        ws.onclose = (ev) => {
          if (this.ws !== ws) return;
          if (ev.code === 4001) {
            this.setStatus("auth-failed");
            reject(new Error("auth-failed"));
            return;
          }
          this.setStatus("closed");
          if (this.intentionalClose) return;
          this.scheduleReconnect();
        };

        ws.onerror = () => {
          if (this.ws !== ws) return;
          this.setStatus("error");
        };
      } catch (err) {
        this.setStatus("error");
        reject(err);
      }
    });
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
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.setStatus("closed");
  }

  public send(message: TransportMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(message));
    }
  }
}
