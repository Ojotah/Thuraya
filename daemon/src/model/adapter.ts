// The Model Adapter (§13.2). The ONE place that touches the Vercel AI SDK. It exposes
// send(messages, tools, images?) -> { text, toolCalls } with both a text and a vision
// path, and translates the neutral shapes in ./types.ts to/from the SDK. Providers are
// constructed from config (see ./providers.ts), never chosen by a code branch on model.
import { generateText, jsonSchema, tool, type ModelMessage, type LanguageModel } from "ai";
import {
  type ChatMessage,
  type ImageInput,
  type ModelAdapter,
  type ModelCapabilities,
  type SendResult,
  type ToolCall,
  type ToolDef,
  VisionUnsupportedError,
} from "./types.ts";

/** Translate one neutral ChatMessage into a Vercel AI SDK ModelMessage. */
function toModelMessage(m: ChatMessage): ModelMessage {
  switch (m.role) {
    case "assistant":
      if (m.toolCalls && m.toolCalls.length > 0) {
        return {
          role: "assistant",
          content: m.toolCalls.map((tc) => ({
            type: "tool-call" as const,
            toolCallId: tc.id,
            toolName: tc.name,
            input: tc.args,
          })),
        };
      }
      return { role: "assistant", content: m.content ?? "" };
    case "tool":
      return {
        role: "tool",
        content: [
          {
            type: "tool-result" as const,
            toolCallId: m.toolCallId ?? "",
            toolName: m.toolName ?? "",
            output: { type: "json", value: (m.result ?? null) as never },
          },
        ],
      };
    case "system":
      return { role: "system", content: m.content ?? "" };
    case "user":
    default:
      return { role: "user", content: m.content ?? "" };
  }
}

/** Attach captured images to the latest user turn (the vision path, §5.5). */
function attachImages(messages: ModelMessage[], images: ImageInput[]): ModelMessage[] {
  const out = [...messages];
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i].role === "user") {
      const text = typeof out[i].content === "string" ? (out[i].content as string) : "";
      out[i] = {
        role: "user",
        content: [
          ...(text ? [{ type: "text" as const, text }] : []),
          ...images.map((img) => ({
            type: "image" as const,
            image: img.data,
            mediaType: img.data.startsWith("data:") ? undefined : img.mediaType,
          })),
        ],
      };
      return out;
    }
  }
  // No user turn to attach to — append one carrying just the images.
  out.push({
    role: "user",
    content: images.map((img) => ({ type: "image" as const, image: img.data, mediaType: img.mediaType })),
  });
  return out;
}

export class VercelModelAdapter implements ModelAdapter {
  constructor(
    readonly modelId: string,
    readonly capabilities: ModelCapabilities,
    private readonly model: LanguageModel,
  ) {}

  async send(messages: ChatMessage[], tools: ToolDef[], images?: ImageInput[]): Promise<SendResult> {
    if (images && images.length > 0 && !this.capabilities.vision) {
      // Graceful, typed failure — the orchestrator can degrade (route to a vision model
      // per config) instead of the daemon crashing (§13.2 "degrade gracefully").
      throw new VisionUnsupportedError(this.modelId);
    }

    // Hoist system turns into the SDK's dedicated `system` option (best practice; also
    // avoids the SDK's system-in-messages prompt-injection warning).
    const system = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content ?? "")
      .join("\n\n");
    let modelMessages = messages.filter((m) => m.role !== "system").map(toModelMessage);
    if (images && images.length > 0) modelMessages = attachImages(modelMessages, images);

    const toolsRecord =
      tools.length > 0
        ? Object.fromEntries(
            tools.map((t) => [
              t.name,
              tool({ description: t.description, inputSchema: jsonSchema(t.parameters) }),
              // No `execute`: tool calls surface to us for validation + envelope wrapping.
            ]),
          )
        : undefined;

    const result = await generateText({
      model: this.model,
      system: system || undefined,
      messages: modelMessages,
      tools: toolsRecord,
      toolChoice: toolsRecord ? "auto" : undefined,
    });

    const toolCalls: ToolCall[] = (result.toolCalls ?? []).map((tc) => ({
      id: tc.toolCallId,
      name: tc.toolName,
      args: tc.input,
    }));

    // Reasoning models (NVIDIA Nemotron, DeepSeek-style) stream a separate reasoning channel.
    // The AI SDK exposes it as `reasoningText` (a string) plus `reasoning` (an array of parts) —
    // prefer the string; fall back to joining the parts; never leak a non-string to the star.
    const r = result as unknown as {
      reasoningText?: unknown;
      reasoning?: unknown;
    };
    let reasoningStr: string | undefined;
    if (typeof r.reasoningText === "string" && r.reasoningText.length > 0) {
      reasoningStr = r.reasoningText;
    } else if (Array.isArray(r.reasoning)) {
      const joined = r.reasoning
        .map((p) => (typeof p === "string" ? p : typeof (p as { text?: unknown })?.text === "string" ? (p as { text: string }).text : ""))
        .join("");
      reasoningStr = joined.length > 0 ? joined : undefined;
    } else if (typeof r.reasoning === "string" && (r.reasoning as string).length > 0) {
      reasoningStr = r.reasoning as string;
    }

    return { text: result.text ?? "", reasoning: reasoningStr, toolCalls, finishReason: String(result.finishReason) };
  }
}
