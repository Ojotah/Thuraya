export interface IMessageChannel {
  onMessage(callback: (message: string) => void): void;
  onConnect(callback: () => void): void;
  onDisconnect(callback: () => void): void;
  send(message: string): void;
}

export class ElectronMainDaemonTransport {
  private handler?: any;
  private readonly connectionId = "electron-local-1";

  constructor(private channel: IMessageChannel) {}

  setHandler(handler: any): void {
    this.handler = handler;
  }

  start(): void {
    this.channel.onConnect(() => {
      this.handler?.onConnect(this.connectionId);
    });

    this.channel.onMessage((msgStr) => {
      this.handler?.onMessage(this.connectionId, msgStr).catch((err: any) => {
        console.error("[ElectronMainDaemonTransport] Error handling message:", err);
      });
    });

    this.channel.onDisconnect(() => {
      this.handler?.onDisconnect(this.connectionId);
    });
    
    // As the transport starts, assume connected since IPC is always alive
    this.handler?.onConnect(this.connectionId);
  }

  stop(): void {
    this.handler?.onDisconnect(this.connectionId);
  }

  send(connectionId: string, payload: unknown): void {
    if (connectionId !== this.connectionId) {
      console.warn(`[ElectronMainDaemonTransport] Attempted to send to unknown connection: ${connectionId}`);
      return;
    }

    try {
      this.channel.send(JSON.stringify(payload));
    } catch (err) {
      console.error("[ElectronMainDaemonTransport] Failed to serialize or send payload:", err);
    }
  }
}
