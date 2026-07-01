// Reliability wrapper (§13.2). Free/local models emit malformed tool calls; this keeps
// the daemon behaving identically regardless of which model answered. Every proposed tool
// call is validated against its JSON Schema BEFORE execution; on malformed output we
// re-prompt the model correctively and retry, up to a bound.
import type { ValidateFunction } from "ajv";
import { compileSchema, formatErrors } from "@thuraya/shared";
import type { ChatMessage, ImageInput, ModelAdapter, SendResult, ToolDef } from "./types.ts";

export const CORRECTION_MARKER = "TOOL_SCHEMA_VALIDATION_ERROR";

export interface AttemptInfo {
  attempt: number; // 0-based
  toolCalls: number;
  invalid: Array<{ name: string; errors: string }>;
  accepted: boolean;
}

export interface ReliabilityOptions {
  maxRetries?: number; // corrective retries after the first attempt (default 2)
  onAttempt?: (info: AttemptInfo) => void;
}

export class ToolValidationError extends Error {
  constructor(public invalid: Array<{ name: string; errors: string }>) {
    super(
      "Model produced tool calls that never validated against their schemas: " +
        invalid.map((i) => `${i.name} { ${i.errors} }`).join("; "),
    );
    this.name = "ToolValidationError";
  }
}

/**
 * send() plus schema-validation-and-corrective-retry. Returns a SendResult whose toolCalls
 * are guaranteed schema-valid (or throws ToolValidationError after exhausting retries).
 */
export async function sendReliable(
  adapter: ModelAdapter,
  messages: ChatMessage[],
  tools: ToolDef[],
  images?: ImageInput[],
  opts: ReliabilityOptions = {},
): Promise<SendResult> {
  const maxRetries = opts.maxRetries ?? 2;
  const validators = new Map<string, ValidateFunction>();
  for (const t of tools) validators.set(t.name, compileSchema(t.parameters));

  let working = [...messages];
  let lastInvalid: Array<{ name: string; errors: string }> = [];

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const result = await adapter.send(working, tools, images);

    if (result.toolCalls.length === 0) {
      opts.onAttempt?.({ attempt, toolCalls: 0, invalid: [], accepted: true });
      return result;
    }

    const invalid: Array<{ name: string; errors: string }> = [];
    for (const call of result.toolCalls) {
      const v = validators.get(call.name);
      if (!v) {
        invalid.push({ name: call.name, errors: `unknown tool "${call.name}"` });
        continue;
      }
      if (!v(call.args)) invalid.push({ name: call.name, errors: formatErrors(v.errors) });
    }

    const accepted = invalid.length === 0;
    opts.onAttempt?.({ attempt, toolCalls: result.toolCalls.length, invalid, accepted });
    if (accepted) return result;

    lastInvalid = invalid;
    // Corrective re-prompt: describe the schema violations and ask for a valid re-issue.
    // The marker lets deterministic/weak models recognize a correction turn.
    working = [
      ...working,
      {
        role: "user",
        content:
          `${CORRECTION_MARKER}: your previous tool call(s) did not match the required JSON Schema. ` +
          invalid.map((i) => `Tool "${i.name}": ${i.errors}.`).join(" ") +
          ` Re-issue the tool call with arguments that strictly satisfy the schema.`,
      },
    ];
  }

  throw new ToolValidationError(lastInvalid);
}
