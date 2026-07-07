// The elicitation tool (THURAYA-PLAN.md Phase 2): when a request is too ambiguous to know
// WHICH star to open (or whether to open one at all), the MODEL asks one short, voice- or
// tap-answerable clarifying question FIRST — then acts. This is the elicit-before-work
// pattern (reimplemented under Thuraya's own contracts, not copied from any vendor prompt):
// ask only when the answer materially changes what gets opened; never for clear requests.
//
// Like every capability it is an ordinary registry tool (invariant #4): schema-validated,
// guarded, audited. The QUESTION travels to the client as a validated "elicit"-channel
// stream frame (the same broadcast/await machinery as the confirmation round trip) and the
// user's ANSWER comes back as the tool result — so any model on any provider can use it.
// Fails closed: no connected client, or a timeout, returns unanswered=true (the model is
// told to proceed with its best conservative reading, not to invent an answer).
import { randomUUID } from "node:crypto";
import { assertStreamEvent, type StreamEvent } from "@thuraya/shared";
import type { Tool, ToolContext } from "./registry.ts";
import type { ConnectionHub } from "../transport/connections.ts";

export interface ElicitRequest {
  requestId: string;
  skyId: string | null;
  question: string;
  options: string[];
  reason?: string;
}

export interface ElicitAnswer {
  /** The option the user picked (verbatim), or their free-form typed/spoken answer. */
  answer: string;
  /** How they answered — perception metadata, useful for the audit trail. */
  modality?: "text" | "voice" | "tap";
}

export type ElicitAsker = (req: ElicitRequest) => Promise<ElicitAnswer | null>;

/**
 * The broker owns HOW a question reaches the user. buildRuntime constructs one in
 * fail-closed mode; the transport (main.ts / harnesses) attaches the hub once it exists —
 * mirroring how the SecurityEngine's confirmer is swapped in.
 */
export class ElicitBroker {
  private asker: ElicitAsker | null = null;
  private seq = 0;

  constructor(private log: (m: string) => void = () => {}) {}

  setAsker(asker: ElicitAsker): void {
    this.asker = asker;
  }

  /** Wire the standard transport asker: broadcast an "elicit" frame to the sky, await the answer. */
  attachHub(hub: ConnectionHub, opts: { timeoutMs?: number } = {}): void {
    const timeoutMs = opts.timeoutMs ?? 60_000;
    this.setAsker(async (req) => {
      if (!hub.hasAnyForSky(req.skyId)) {
        this.log(`[elicit] FAIL CLOSED — no client connected for sky=${req.skyId ?? "(none)"}; question unanswered`);
        return null;
      }
      const frame = assertStreamEvent<StreamEvent>({
        channel: "elicit",
        seq: this.seq++,
        event: "update",
        payload: { requestId: req.requestId, question: req.question, options: req.options, ...(req.reason ? { reason: req.reason } : {}) },
      });
      const sent = hub.broadcastToSky(req.skyId, frame);
      this.log(`[elicit] sent "${req.question}" (${req.options.length} options) to ${sent} device(s), id=${req.requestId}`);
      const answer = await hub.waitForElicit(req.requestId, timeoutMs);
      if (!answer) this.log(`[elicit] TIMEOUT after ${timeoutMs}ms waiting for ${req.requestId} — unanswered`);
      else this.log(`[elicit] ${req.requestId} answered: "${answer.answer}" (${answer.modality ?? "text"})`);
      return answer;
    });
  }

  async ask(req: ElicitRequest): Promise<ElicitAnswer | null> {
    if (!this.asker) {
      this.log(`[elicit] FAIL CLOSED — no asker attached; question unanswered`);
      return null;
    }
    return this.asker(req);
  }
}

export function createElicitTool(broker: ElicitBroker): Tool {
  return {
    name: "elicit",
    description:
      "Ask the user ONE short clarifying question before acting, when their request is genuinely ambiguous about what " +
      "to open or do (e.g. which thing they mean, or what scope they want). Provide 2-4 short answer options the user " +
      "can tap or say. Use it BEFORE opening a star for an ambiguous request — never for clear requests, and never " +
      "twice in a row. The result contains the user's answer; act on it directly.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["question", "options"],
      properties: {
        question: { type: "string", minLength: 1, maxLength: 200, description: "The clarifying question, in the user's language. Plain text." },
        options: {
          type: "array",
          minItems: 2,
          maxItems: 4,
          items: { type: "string", minLength: 1, maxLength: 60 },
          description: "Short, mutually exclusive answers the user can tap or say, in the user's language.",
        },
        reason: { type: "string", maxLength: 300, description: "One short sentence: why the request is ambiguous." },
      },
    },
    tier: "read",
    async execute(args, ctx?: ToolContext) {
      const a = args as { question: string; options: string[]; reason?: string };
      const answer = await broker.ask({
        requestId: randomUUID(),
        skyId: ctx?.skyId ?? null,
        question: a.question,
        options: a.options,
        reason: a.reason,
      });
      if (!answer) {
        return {
          unanswered: true,
          note: "The user did not answer (no connected client or timeout). Proceed with the most conservative reasonable reading of the request — do not invent an answer.",
        };
      }
      return { unanswered: false, answer: answer.answer, modality: answer.modality ?? "text" };
    },
  };
}
