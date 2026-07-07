// Neutral model-layer types. NOTHING outside daemon/src/model imports the Vercel AI SDK
// or any provider type — that is the whole point of §13 (the daemon is never written
// "for Claude"). The adapter translates these neutral shapes to/from whatever provider
// the config selected.

export type Role = "system" | "user" | "assistant" | "tool";

/** A model-agnostic tool call proposed by the model. */
export interface ToolCall {
  id: string;
  name: string;
  args: unknown; // parsed arguments (validated by the reliability wrapper before use)
}

/**
 * One conversation message. A plain text turn uses `content`. An assistant turn that
 * proposed tools carries `toolCalls`. A tool-result turn (role: "tool") carries the
 * originating id/name plus the structured result in `content` (JSON-serializable).
 */
export interface ChatMessage {
  role: Role;
  content?: string;
  toolCalls?: ToolCall[];
  toolCallId?: string; // role: "tool"
  toolName?: string; // role: "tool"
  result?: unknown; // role: "tool" — structured result value
}

/** A deliberately-captured image attached to the latest user turn (vision path, §5.5). */
export interface ImageInput {
  mediaType: string; // e.g. "image/png"
  data: string; // base64 (no data: prefix) or a data: URL
}

/** A tool definition — a plain JSON Schema, defined once (§13.2 / MCP standard). */
export interface ToolDef {
  name: string;
  description: string;
  parameters: object; // JSON Schema for the tool arguments
}

export interface SendResult {
  text: string;
  reasoning?: string;
  toolCalls: ToolCall[];
  finishReason: string;
}

/** Per-model capability flags + profile (§13.2, §13.3). */
export interface ModelCapabilities {
  vision: boolean;
  streaming: boolean;
  toolReliability: "high" | "medium" | "low";
  // §13.3 profile fields (added in P1 Step 0):
  costPerToken?: number;
  latencyClass?: "low" | "medium" | "high";
  contextSize?: number;
}

/** The one interface the rest of the daemon knows about. */
export interface ModelAdapter {
  readonly modelId: string; // "provider/model"
  readonly capabilities: ModelCapabilities;
  send(messages: ChatMessage[], tools: ToolDef[], images?: ImageInput[]): Promise<SendResult>;
}

export class VisionUnsupportedError extends Error {
  constructor(public modelId: string) {
    super(`Model "${modelId}" has no vision capability; cannot process image input.`);
    this.name = "VisionUnsupportedError";
  }
}
