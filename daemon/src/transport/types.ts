export interface IDaemonTransport {
  setHandler(handler: ITransportHandler): void;
  start(): Promise<void> | void;
  stop(): Promise<void> | void;
  send(connectionId: string, payload: unknown): void;
}

export interface ITransportHandler {
  onConnect(connectionId: string): void;
  onDisconnect(connectionId: string): void;
  onMessage(connectionId: string, message: unknown): Promise<void>;
}
