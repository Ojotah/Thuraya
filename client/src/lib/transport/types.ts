export type TransportMessage = Record<string, unknown>;
export type TransportStatus = "connecting" | "open" | "auth-failed" | "closed" | "error";

export type TransportHandler = (message: TransportMessage) => void;
export type StatusHandler = (status: TransportStatus) => void;

export interface ITransportService {
  connect(url: string, token: string, helloPayload: () => Record<string, unknown>): Promise<void>;
  disconnect(): void;
  send(message: TransportMessage): void;
  subscribe(handler: TransportHandler): () => void;
  onStatusChange(handler: StatusHandler): () => void;
  getStatus(): TransportStatus;
}
