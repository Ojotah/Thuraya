// The orchestrator loop (§18.6). Text/intent in -> config-selected model -> tool calls
// (validated by the reliability wrapper) -> execute via the registry -> tool-result
// envelope (validated) -> stream events out -> final text display. It is transport- and
// modality-agnostic: perception phases later hand it an intent that is indistinguishable
// from a typed request (§4.3).
import { assertStreamEvent, assertToolResult, type StreamEvent, type ToolResult, type Visualization } from "@thuraya/shared";
import { visualizationFor } from "./viz/map.ts";
import type { ImageInput, ModelAdapter, ChatMessage } from "./model/types.ts";
import { sendReliable, type AttemptInfo } from "./model/reliability.ts";
import type { ToolRegistry } from "./tools/registry.ts";
import type { SecurityEngine } from "./permission/engine.ts";

export type Modality = ToolResult["modality"];

export interface OrchestratorDeps {
  adapter: ModelAdapter;
  registry: ToolRegistry;
  /**
   * The security choke point (§8). When present, EVERY tool call is routed through
   * engine.guardExecute() — tiers enforced, destructive/system actions confidence-gated,
   * snapshots taken, audit written — and each model call is cost-pre-flighted (§13.7).
   * Optional only so Phase 0/1 harnesses that construct bare deps still run; production
   * (buildRuntime) always supplies one.
   */
  engine?: SecurityEngine;
  systemPrompt?: string;
  maxToolRounds?: number;
  log?: (msg: string) => void;
}

export interface TurnInput {
  text: string;
  modality?: Modality;
  images?: ImageInput[];
  channel?: string;
  /** The sky/session this turn belongs to — scopes the audit log + cost ledger. */
  skyId?: string | null;
  emit?: (event: StreamEvent) => void;
}

export interface TurnResult {
  finalText: string;
  toolResults: ToolResult[];
  rounds: number;
  reliability: AttemptInfo[];
}

const DEFAULT_SYSTEM =
  "You are Thuraya, a hands-free assistant. When a request needs system access, call the " +
  "appropriate tool with arguments that strictly match its JSON Schema. After tool results " +
  "return, answer the user concisely in plain text.";

// Tools whose output is UNTRUSTED input (§8): file contents, OCR/vision text, fetched web
// content. Once one runs in a turn, that turn is "tainted" and any later destructive/system
// proposal is flagged untrusted so the engine treats it with extra suspicion. This is a
// conservative over-approximation of taint flow — it can only RAISE a gate, never lower one.
const UNTRUSTED_SOURCE_TOOLS = new Set<string>([
  "read_file",
  "ocr_image",
  "extract_document_text",
  "resolve_file",
  "fetch_install_script",
  "web_search",
  "web_fetch",
]);

export async function runTurn(input: TurnInput, deps: OrchestratorDeps): Promise<TurnResult> {
  const { adapter, registry, engine } = deps;
  const modality: Modality = input.modality ?? "text";
  const channel = input.channel ?? "turn";
  const skyId = input.skyId ?? null;
  const maxRounds = deps.maxToolRounds ?? 4;
  const log = deps.log ?? (() => {});
  const reliability: AttemptInfo[] = [];

  let seq = 0;
  const emit = (event: StreamEvent["event"], payload: Record<string, unknown>) => {
    if (!input.emit) return;
    input.emit(assertStreamEvent<StreamEvent>({ channel, seq: seq++, event, payload }));
  };

  const messages: ChatMessage[] = [
    { role: "system", content: deps.systemPrompt ?? DEFAULT_SYSTEM },
    { role: "user", content: input.text },
  ];

  const toolResults: ToolResult[] = [];
  let tainted = false; // has an untrusted-source tool run this turn?

  for (let round = 0; round < maxRounds; round++) {
    // Cost governor pre-flight (§13.7): estimate this model call and gate it if over threshold
    // or budget. Runs alongside the permission tiers — a misfired call must not burn budget.
    if (engine) {
      const pf = await engine.preflightModelCall(skyId, messages, adapter.capabilities, adapter.modelId, modality);
      emit("update", { costEstimate: { tokens: pf.estimate.tokens, cost: pf.estimate.cost, model: pf.estimate.model, gated: pf.gated } });
      if (pf.blocked) {
        const msg = `Model call blocked by the cost governor: ${pf.reason}. Estimate ~${pf.estimate.tokens} tokens (~$${pf.estimate.cost.toFixed(6)}).`;
        log(`[cost] ${msg}`);
        emit("error", { message: msg, estimate: pf.estimate });
        return { finalText: msg, toolResults, rounds: round, reliability };
      }
    }

    const result = await sendReliable(adapter, messages, registry.defs(), round === 0 ? input.images : undefined, {
      onAttempt: (info) => {
        reliability.push(info);
        if (info.invalid.length > 0) {
          log(
            `[reliability] round ${round} attempt ${info.attempt}: rejected ${info.invalid.length} malformed tool call(s) -> ${info.invalid
              .map((i) => `${i.name}(${i.errors})`)
              .join(", ")}; re-prompting`,
          );
        }
      },
    });

    if (result.toolCalls.length === 0) {
      emit("done", { display: { kind: "text" }, text: result.text });
      return { finalText: result.text, toolResults, rounds: round, reliability };
    }

    // Record the assistant's (now schema-valid) tool-call turn.
    messages.push({ role: "assistant", toolCalls: result.toolCalls });

    for (const call of result.toolCalls) {
      const tool = registry.get(call.name);
      let envelope: ToolResult;
      if (!tool) {
        envelope = buildEnvelope(call.id, "read", modality, {}, null, { code: "unknown_tool", message: `No tool "${call.name}"` });
      } else if (engine) {
        // THE choke point: no tool bypasses the security engine.
        const guard = await engine.guardExecute(tool, call, { modality, skyId, untrusted: tainted });
        envelope = buildEnvelope(call.id, guard.effectiveTier, modality, guard.content, guard.undo, guard.error);
        log(`[tool] ${call.name} ${guard.outcome} tier=${guard.effectiveTier}${guard.error ? ` (${guard.error.code})` : ""}`);
      } else {
        // Backward-compatible path for harnesses that construct deps without an engine.
        try {
          const content = await tool.execute(call.args);
          envelope = buildEnvelope(call.id, tool.tier, modality, content, null, null);
          log(`[tool] ${call.name} ok -> ${JSON.stringify(content).slice(0, 120)}`);
        } catch (err) {
          envelope = buildEnvelope(call.id, tool.tier, modality, {}, null, {
            code: "tool_error",
            message: err instanceof Error ? err.message : String(err),
          });
          log(`[tool] ${call.name} error -> ${envelope.error?.message}`);
        }
      }
      if (UNTRUSTED_SOURCE_TOOLS.has(call.name)) tainted = true;
      // Deterministically derive a visualization from the tool output (§11.1) — the model never
      // authors UI. When one exists, tag the display as "visualization" and ride the validated
      // envelope on the same stream event so the client renders the widget live (P6-ENVELOPE-1).
      const viz: Visualization | null = visualizationFor(call.name, envelope.content, envelope.ok);
      if (viz) envelope = { ...envelope, display: { kind: "visualization" } };
      toolResults.push(envelope);
      emit("update", viz ? { toolResult: envelope, visualization: viz } : { toolResult: envelope });
      messages.push({ role: "tool", toolCallId: call.id, toolName: call.name, result: envelope.content });
    }
  }

  const msg = `Exceeded ${maxRounds} tool rounds without a final answer.`;
  emit("error", { message: msg });
  return { finalText: msg, toolResults, rounds: maxRounds, reliability };
}

function buildEnvelope(
  toolCallId: string,
  tier: ToolResult["tier"],
  modality: Modality,
  content: Record<string, unknown>,
  undo: ToolResult["undo"],
  error: ToolResult["error"],
): ToolResult {
  return assertToolResult<ToolResult>({
    toolCallId,
    ok: error === null,
    tier,
    modality,
    content,
    display: { kind: "text" }, // Phase 0 renders every result as a text display (§18.6).
    undo,
    error,
  });
}
