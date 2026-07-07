// Task classifier + per-sky router (§13.4). Near-free heuristics only — never the paid
// model. Auto mode picks among the USER'S configured models; pinned uses the named model.
// NEVER auto-escalates to a stronger/paid model. If a task looks beyond the current model,
// it recommends an upgrade but does not apply it (§13.4 "suggest, never silent switch").
import type { ThurayaConfig } from "@thuraya/shared";

export type TaskType = "chat" | "code" | "plan" | "vision" | "extract" | "safety-critical";
export type Difficulty = "low" | "medium" | "high";
export type LatencyClass = "low" | "medium" | "high";

export interface TaskClassification {
  type: TaskType;
  difficulty: Difficulty;
  needsVision: boolean;
  latencySensitive: boolean;
}

export interface ModelRoute {
  modelId: string;
  reason: string;
  suggestion?: string; // non-null when a stronger model would suit but neverAutoEscalate prevents it
}

const CODE_PATTERNS = /\b(code|implement|write|fix|debug|function|class|script|typescript|python|javascript|rust|sql|bash|shell|git|refactor|lint|test)\b/i;
const PLAN_PATTERNS = /\b(plan|design|architect|strategy|steps?|outline|organize|structure|breakdown|roadmap)\b/i;
const VISION_PATTERNS = /\b(image|photo|picture|screenshot|see|look|show|camera|what('s| is) in|describe|ocr|scan|read the|what does .* (show|say|look))\b/i;
const EXTRACT_PATTERNS = /\b(extract|parse|read from|get from|find in|summarize|translate|convert|analyze|pdf|document|file)\b/i;
const SAFETY_PATTERNS = /\b(delete|remove|uninstall|format|overwrite|drop|destroy|kill|shutdown|reboot|password|credential|sudo|root)\b/i;
const HARD_PATTERNS = /\b(complex|difficult|advanced|sophisticated|comprehensive|in-depth|detailed analysis|reason|compare|evaluate)\b/i;

/** Heuristic classification of a text turn — O(1), no model call, near-free. */
export function classifyTask(text: string, hasImages: boolean): TaskClassification {
  const lower = text.toLowerCase();

  const needsVision = hasImages || VISION_PATTERNS.test(lower);
  let type: TaskType = "chat";
  if (SAFETY_PATTERNS.test(lower)) type = "safety-critical";
  else if (CODE_PATTERNS.test(lower)) type = "code";
  else if (PLAN_PATTERNS.test(lower)) type = "plan";
  else if (EXTRACT_PATTERNS.test(lower)) type = "extract";
  else if (needsVision) type = "vision";

  const wordCount = text.split(/\s+/).length;
  let difficulty: Difficulty = "low";
  if (HARD_PATTERNS.test(lower) || wordCount > 100) difficulty = "high";
  else if (type !== "chat" || wordCount > 30) difficulty = "medium";

  const latencySensitive = type === "chat" && difficulty === "low";

  return { type, difficulty, needsVision, latencySensitive };
}

interface ModelProfile {
  id: string;
  free: boolean;
  costPerToken: number;
  latencyClass: LatencyClass;
  vision: boolean;
  toolReliability: "high" | "medium" | "low";
}

function buildProfiles(config: ThurayaConfig): ModelProfile[] {
  const registry = config.models?.registry ?? [];
  if (registry.length > 0) {
    return registry.map((entry) => ({
      id: entry.id,
      free: entry.free ?? true,
      costPerToken: entry.costPerToken ?? 0,
      latencyClass: (entry.latencyClass as LatencyClass) ?? "medium",
      vision: entry.vision ?? false,
      toolReliability: (entry.toolReliability as "high" | "medium" | "low") ?? "medium",
    }));
  }
  // Fall back to capabilities map if registry not set.
  return Object.entries(config.capabilities ?? {}).map(([id, caps]) => ({
    id,
    free: (caps.costPerToken ?? 0) === 0,
    costPerToken: caps.costPerToken ?? 0,
    latencyClass: (caps.latencyClass as LatencyClass) ?? "medium",
    vision: caps.vision ?? false,
    toolReliability: caps.toolReliability ?? "medium",
  }));
}

function score(p: ModelProfile, task: TaskClassification): number {
  let s = 0;
  if (task.needsVision && !p.vision) s -= 100;
  if (p.toolReliability === "high") s += 10;
  else if (p.toolReliability === "low") s -= 10;
  if (task.latencySensitive && p.latencyClass === "low") s += 5;
  if (task.difficulty === "low" && p.free) s += 5;
  if (task.difficulty === "high" && p.toolReliability === "high") s += 5;
  return s;
}

/**
 * Route a task to a model, entirely from config. Auto mode ranks the user's configured
 * models by a cheap heuristic and picks the best fit. Pinned mode returns the pinned
 * model unchanged. NEVER auto-escalates: if we'd prefer a paid/stronger model not in the
 * user's registry, we note it as a suggestion and use the best available free/configured one.
 */
export function routeTask(config: ThurayaConfig, task: TaskClassification, pinnedModelId?: string | null): ModelRoute {
  const routing = config.models?.routing;

  if (pinnedModelId) {
    return { modelId: pinnedModelId, reason: "pinned per sky session" };
  }

  if (!routing || routing.mode === "pinned") {
    const modelId = routing?.pinned ?? (config.model as any).chatEnv ? process.env[(config.model as any).chatEnv]! : (config.model as any).chat;
    return { modelId, reason: "pinned globally" };
  }

  // Auto mode: rank all registered models the user set up.
  const profiles = buildProfiles(config);
  if (profiles.length === 0) {
    const defaultChat = (config.model as any).chatEnv ? process.env[(config.model as any).chatEnv]! : (config.model as any).chat;
    return { modelId: defaultChat, reason: "no registry; using default chat" };
  }

  // The user's CONFIGURED DEFAULT brain (model.chat / its env) is the baseline choice — auto mode
  // prefers it and only routes AWAY for a strict task-specific win (e.g. a vision task when the
  // default lacks vision, where score() already applies a -100 penalty). This keeps invariant #1
  // honest (the configured model is the choice) and stops auto-routing from picking a different
  // registered model — e.g. a test-only mock — over the brain the user actually set up.
  const defaultId = (config.model as any).chatEnv ? process.env[(config.model as any).chatEnv] : (config.model as any).chat;
  const DEFAULT_BONUS = 50; // wins all normal routing gaps (scores span ~-10..+20), but a vision
  // mismatch (-100) still routes away to a vision-capable model — the plan's "vision fallback".
  const scoreOf = (p: ModelProfile) => score(p, task) + (p.id === defaultId ? DEFAULT_BONUS : 0);

  // Tie-break: NEVER prefer a paid model over an equally-scoring free one (§13.4 / invariant
  // "routing never auto-escalates" — reaching for the paid brain on a tie is silent escalation).
  const ranked = [...profiles].sort((a, b) => {
    const d = scoreOf(b) - scoreOf(a);
    if (d !== 0) return d;
    return Number(a.free ? 0 : 1) - Number(b.free ? 0 : 1);
  });
  const best = ranked[0];

  // Check if a non-free/stronger model would be better — emit suggestion, don't act.
  const paidOptions = profiles.filter((p) => !p.free && p.toolReliability === "high");
  const suggestion =
    task.difficulty === "high" && best.free && paidOptions.length > 0
      ? `A paid model (e.g. ${paidOptions[0].id}) may handle this better. Enable it in config to use it.`
      : undefined;

  return { modelId: best.id, reason: `auto; best-fit from ${profiles.length} registered models`, suggestion };
}
