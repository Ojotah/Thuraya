// The star tools (THURAYA-PLAN.md Phase 1) — how the MODEL lights the stars. These are the
// inversion of the old user "+ menu": the model declares intent (which star kind, what payload,
// what transition) through ordinary registry tools, so star intent gets the same JSON-Schema
// validation + corrective retry (reliability.ts) and the same guardExecute choke point + audit
// trail as every other capability. The StarEngine turns the intent into a validated StarEvent;
// the client renders and animates it. The model never authors markup (§8/§11.5): payloads are
// structured data rendered by the frozen widget library.
//
// Tier: "read" — opening/moving UI in the user's own sky has no system blast radius. The
// engine still audits every call.
import type { Tool, ToolContext } from "./registry.ts";
import { STAR_KINDS, STAR_KIND_IDS, type StarKind } from "@thuraya/shared";
import { StarEngine, StarLifecycleError } from "../stars/engine.ts";

// The "thinking" star is APP-OWNED — the orchestrator narrates the sky's live thought stream
// into it (user message → reasoning → answer). The model must never open or manage it, so it
// is excluded from every model-facing kind enum and from the kind guide.
const MODEL_STAR_KIND_IDS = STAR_KIND_IDS.filter((k) => k !== "thinking");

const KIND_GUIDE = MODEL_STAR_KIND_IDS.map((k) => `${k} = ${STAR_KINDS[k].description}`).join(" | ");

const PAYLOAD_SCHEMA = {
  type: "object",
  description:
    "Structured display data for the star — plain data only (text, numbers, lists, nested objects). NEVER markup/HTML; the app renders it.",
} as const;

function skyOf(ctx: ToolContext | undefined): string {
  const skyId = ctx?.skyId ?? null;
  if (!skyId) {
    throw new Error("This turn has no sky; star tools are only available inside a sky session.");
  }
  return skyId;
}

/** Uniform structured content for the tool-result envelope (model-facing summary of the event). */
function content(ev: { starId: string; kind: string; state: string; revision: number; name: { latin: string; arabic: string }; title: string | null }) {
  return {
    ok: true,
    star: { starId: ev.starId, kind: ev.kind, state: ev.state, revision: ev.revision, name: ev.name, title: ev.title },
  };
}

function rethrow(err: unknown): never {
  if (err instanceof StarLifecycleError) throw new Error(err.message);
  throw err;
}

export function createStarTools(stars: StarEngine): Tool[] {
  const openStar: Tool = {
    name: "open_star",
    description:
      "Open a new star (a floating glass window) in the user's sky to show them something. YOU decide when a request " +
      "deserves a star and which kind fits — the user never picks from a menu. Kinds: " +
      KIND_GUIDE +
      ". The app assigns the star's id and name and renders the payload; you provide intent and data only.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["kind"],
      properties: {
        kind: { type: "string", enum: [...MODEL_STAR_KIND_IDS], description: "Which star kind to open." },
        title: { type: "string", maxLength: 120, description: "Short plain-text title for the star." },
        payload: PAYLOAD_SCHEMA,
        reason: { type: "string", maxLength: 300, description: "One short sentence: why this star, for this request." },
      },
    },
    tier: "read",
    async execute(args, ctx) {
      const a = args as { kind: StarKind; title?: string; payload?: Record<string, unknown>; reason?: string };
      try {
        const ev = stars.open(skyOf(ctx), a.kind, { title: a.title ?? null, payload: a.payload ?? null, reason: a.reason ?? null });
        return content(ev);
      } catch (err) {
        rethrow(err);
      }
    },
  };

  const updateStar: Tool = {
    name: "update_star",
    description:
      "Update an OPEN star's content — the star evolves as the conversation continues (a plan rewrites itself, research " +
      "fills in, results grow). Use the starId from the sky context. The new payload REPLACES the star's payload.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["starId", "payload"],
      properties: {
        starId: { type: "string", description: "The star to update (from the sky context)." },
        payload: PAYLOAD_SCHEMA,
        title: { type: "string", maxLength: 120, description: "Optionally retitle the star." },
        reason: { type: "string", maxLength: 300 },
      },
    },
    tier: "read",
    async execute(args, ctx) {
      const a = args as { starId: string; payload: Record<string, unknown>; title?: string; reason?: string };
      try {
        const ev = stars.update(skyOf(ctx), a.starId, a.payload, { title: a.title, reason: a.reason ?? null });
        return content(ev);
      } catch (err) {
        rethrow(err);
      }
    },
  };

  const closeStar: Tool = {
    name: "close_star",
    description:
      "Close an open star when the user is done with it. It collapses to a bright point and LINGERS as a closed star in " +
      "the sky for a while — it can be reopened. Not a delete.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["starId"],
      properties: {
        starId: { type: "string" },
        reason: { type: "string", maxLength: 300 },
      },
    },
    tier: "read",
    async execute(args, ctx) {
      const a = args as { starId: string; reason?: string };
      try {
        return content(stars.close(skyOf(ctx), a.starId, { reason: a.reason ?? null }));
      } catch (err) {
        rethrow(err);
      }
    },
  };

  const collapseStar: Tool = {
    name: "collapse_star",
    description:
      "Collapse a star fully back into the sky — it animates and transforms into a background star. Use when its content " +
      "is no longer needed this session. It can still be reopened later.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["starId"],
      properties: {
        starId: { type: "string" },
        reason: { type: "string", maxLength: 300 },
      },
    },
    tier: "read",
    async execute(args, ctx) {
      const a = args as { starId: string; reason?: string };
      try {
        return content(stars.collapse(skyOf(ctx), a.starId, { reason: a.reason ?? null }));
      } catch (err) {
        rethrow(err);
      }
    },
  };

  const reopenStar: Tool = {
    name: "reopen_star",
    description: "Reopen a closed or collapsed star — it re-expands with a meteor-streak entrance, keeping its name and content.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["starId"],
      properties: {
        starId: { type: "string" },
        reason: { type: "string", maxLength: 300 },
      },
    },
    tier: "read",
    async execute(args, ctx) {
      const a = args as { starId: string; reason?: string };
      try {
        return content(stars.reopen(skyOf(ctx), a.starId, { reason: a.reason ?? null }));
      } catch (err) {
        rethrow(err);
      }
    },
  };

  return [openStar, updateStar, closeStar, collapseStar, reopenStar];
}
