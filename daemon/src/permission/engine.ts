// THE SINGLE CHOKE POINT (§8). Every tool call — Node or MCP, whatever modality formed it —
// passes through guardExecute(). Nothing else in the daemon may call tool.execute() directly.
// This is where blast-radius tiers are enforced, confirmations are confidence-gated (§4.3),
// snapshots are taken before destructive filesystem actions, the audit log is written, and the
// cost governor (§13.7) sits as a sibling for model-call spend. Deny by default; fail safe.
//
// Tier behavior (§8):
//   read        → auto-execute, log only
//   reversible  → execute, log, one-tap undo available (snapshot backs it)
//   destructive → EXPLICIT high-confidence confirm EVERY time (no "always allow"); snapshot
//                 BEFORE the action so undo can restore it
//   system      → confirm + secondary check (passphrase re-entry)
import { createHash } from "node:crypto";
import type { ToolResult } from "@thuraya/shared";
import type { Tool, Tier } from "../tools/registry.ts";
import type { ToolCall } from "../model/types.ts";
import type { ChatMessage, ModelCapabilities } from "../model/types.ts";
import type { Modality } from "../orchestrator.ts";
import { AuditLog } from "./audit.ts";
import { SnapshotManager } from "./snapshot.ts";
import { SensorGate } from "./sensors.ts";
import { CostGovernor, type PreflightResult } from "./cost.ts";
import { effectiveTier } from "./tiers.ts";
import { DEFAULT_CONFIDENCE_THRESHOLD, type Confirmer } from "./confirm.ts";

export interface GuardContext {
  modality: Modality;
  skyId?: string | null;
  /** true when this call's arguments derive from untrusted content (file/OCR/web) — §8. */
  untrusted?: boolean;
}

export interface GuardResult {
  outcome: "executed" | "blocked";
  effectiveTier: Tier;
  content: Record<string, unknown>;
  undo: ToolResult["undo"];
  error: ToolResult["error"];
  confidence: number | null;
}

export interface SecurityEngineDeps {
  audit: AuditLog;
  snapshots: SnapshotManager;
  sensors: SensorGate;
  cost: CostGovernor;
  confirmer: Confirmer;
  /** Plaintext secondary passphrase for system-critical actions; hashed on construction. */
  systemPassphrase?: string;
  confidenceThreshold?: number;
  log?: (m: string) => void;
}

export class SecurityEngine {
  readonly audit: AuditLog;
  readonly snapshots: SnapshotManager;
  readonly sensors: SensorGate;
  readonly cost: CostGovernor;
  private confirmer: Confirmer;
  private passphraseHash: string | null;
  private threshold: number;
  private log: (m: string) => void;

  constructor(deps: SecurityEngineDeps) {
    this.audit = deps.audit;
    this.snapshots = deps.snapshots;
    this.sensors = deps.sensors;
    this.cost = deps.cost;
    this.confirmer = deps.confirmer;
    this.passphraseHash = deps.systemPassphrase ? sha256(deps.systemPassphrase) : null;
    this.threshold = deps.confidenceThreshold ?? DEFAULT_CONFIDENCE_THRESHOLD;
    this.log = deps.log ?? (() => {});
  }

  /** Swap the confirmation strategy (e.g. wire an interactive prompt channel). */
  setConfirmer(c: Confirmer): void {
    this.confirmer = c;
  }

  /**
   * Guard and (if cleared) execute a single tool call. This is the ONLY sanctioned way to run
   * a tool. Returns a structured result the orchestrator wraps into a validated envelope.
   */
  async guardExecute(tool: Tool, call: ToolCall, ctx: GuardContext): Promise<GuardResult> {
    const tier = effectiveTier(tool, call.args, { untrusted: ctx.untrusted });
    const skyId = ctx.skyId ?? null;

    const audit = (outcome: "executed" | "blocked", result: unknown, confidence: number | null) => {
      this.audit.record({
        sessionId: skyId,
        tool: tool.name,
        params: call.args,
        result,
        tier,
        modality: ctx.modality,
        outcome,
        confidence,
        untrusted: ctx.untrusted,
      });
    };

    // ── read: auto-execute, log only ─────────────────────────────────────────
    if (tier === "read") {
      return this.runAndAudit(tool, call, tier, ctx, null, null);
    }

    // ── reversible: execute + log + one-tap undo (snapshot the target first) ──
    if (tier === "reversible") {
      const undoHandle = this.maybeSnapshot(tool, call);
      const res = await this.runAndAudit(tool, call, tier, ctx, undoHandle?.undo ?? null, null);
      return res;
    }

    // ── destructive: EXPLICIT high-confidence confirm EVERY time ─────────────
    if (tier === "destructive") {
      const decision = await this.confirmer.confirm({
        tool: tool.name,
        tier,
        params: call.args,
        summary: describe(tool, call, tier, ctx),
        requiresPassphrase: false,
        untrusted: ctx.untrusted,
        skyId,
      });
      const cleared = decision.confirmed && decision.confidence >= this.threshold;
      if (!cleared) {
        const code = !decision.confirmed ? "confirmation_required" : "low_confidence_confirm";
        const message = !decision.confirmed
          ? `Destructive action "${tool.name}" requires explicit confirmation and was not confirmed.`
          : `Destructive action "${tool.name}" was NOT cleared: confirm confidence ${decision.confidence} < required ${this.threshold} (§4.3).`;
        audit("blocked", { code }, decision.confidence);
        this.log(`[security] BLOCKED destructive ${tool.name}: ${code} (confidence=${decision.confidence})`);
        return { outcome: "blocked", effectiveTier: tier, content: { blocked: true, code, message }, undo: null, error: { code, message }, confidence: decision.confidence };
      }
      // Snapshot BEFORE the action so undo can restore it (§8), then execute.
      const undoHandle = this.maybeSnapshot(tool, call);
      return this.runAndAudit(tool, call, tier, ctx, undoHandle?.undo ?? null, decision.confidence);
    }

    // ── system-critical: confirm + secondary passphrase check ────────────────
    if (tier === "system") {
      const decision = await this.confirmer.confirm({
        tool: tool.name,
        tier,
        params: call.args,
        summary: describe(tool, call, tier, ctx),
        requiresPassphrase: true,
        untrusted: ctx.untrusted,
        skyId,
      });
      const cleared = decision.confirmed && decision.confidence >= this.threshold;
      if (!cleared) {
        const code = !decision.confirmed ? "confirmation_required" : "low_confidence_confirm";
        const message = `System-critical action "${tool.name}" not cleared (${code}).`;
        audit("blocked", { code }, decision.confidence);
        this.log(`[security] BLOCKED system ${tool.name}: ${code} (confidence=${decision.confidence})`);
        return { outcome: "blocked", effectiveTier: tier, content: { blocked: true, code, message }, undo: null, error: { code, message }, confidence: decision.confidence };
      }
      // Secondary check: passphrase re-entry must match the configured secret.
      if (!this.checkPassphrase(decision.passphrase)) {
        const code = "secondary_check_failed";
        const message = `System-critical action "${tool.name}" blocked: passphrase re-entry did not match (§8 secondary check).`;
        audit("blocked", { code }, decision.confidence);
        this.log(`[security] BLOCKED system ${tool.name}: ${code}`);
        return { outcome: "blocked", effectiveTier: tier, content: { blocked: true, code, message }, undo: null, error: { code, message }, confidence: decision.confidence };
      }
      const undoHandle = this.maybeSnapshot(tool, call);
      return this.runAndAudit(tool, call, tier, ctx, undoHandle?.undo ?? null, decision.confidence);
    }

    // Unknown tier → fail safe.
    const message = `Unknown permission tier "${tier}" for tool ${tool.name}; denied.`;
    audit("blocked", { code: "unknown_tier" }, null);
    return { outcome: "blocked", effectiveTier: tier, content: { blocked: true, message }, undo: null, error: { code: "unknown_tier", message }, confidence: null };
  }

  /** Undo a prior reversible/destructive action by its snapshot token. Audited. */
  async undo(token: string, ctx: { modality?: Modality; skyId?: string | null } = {}): Promise<{ ok: boolean; restored: string[]; removed: string[]; error?: string }> {
    const res = this.snapshots.restore(token);
    this.audit.record({
      sessionId: ctx.skyId ?? null,
      tool: "undo",
      params: { token },
      result: res,
      tier: "reversible",
      modality: ctx.modality ?? "text",
      outcome: res.ok ? "undone" : "blocked",
      confidence: null,
    });
    return res;
  }

  /**
   * Cost pre-flight for a model call (§13.7). Estimates spend, gates over-threshold/over-budget
   * calls behind the confirmer, and records spend when cleared. Returns the PreflightResult so
   * the orchestrator can show the estimate and stop a blocked call.
   */
  async preflightModelCall(skyId: string | null, messages: ChatMessage[], caps: ModelCapabilities, model: string, modality: Modality = "text"): Promise<PreflightResult> {
    const estimate = this.cost.estimate(messages, caps, model);
    const result = await this.cost.preflight(skyId, estimate, this.confirmer, this.threshold, modality);
    if (result.approved) this.cost.record(skyId, estimate.tokens, estimate.cost, model);
    return result;
  }

  // ── internals ──────────────────────────────────────────────────────────────

  private maybeSnapshot(tool: Tool, call: ToolCall): { undo: ToolResult["undo"] } | null {
    if (typeof tool.snapshotTargets !== "function") return null;
    let targets: string[] = [];
    try {
      targets = tool.snapshotTargets(call.args) ?? [];
    } catch {
      targets = [];
    }
    if (targets.length === 0) return null;
    const handle = this.snapshots.snapshot(targets);
    return { undo: { token: handle.token, expiresAt: handle.expiresAt } };
  }

  private async runAndAudit(
    tool: Tool,
    call: ToolCall,
    tier: Tier,
    ctx: GuardContext,
    undo: ToolResult["undo"],
    confidence: number | null,
  ): Promise<GuardResult> {
    try {
      // Ambient context rides beside the model-authored args (Phase 1): skyId comes from the
      // TURN, never from the model, so a tool can never be addressed across the sky boundary.
      const content = await tool.execute(call.args, { skyId: ctx.skyId ?? null, modality: ctx.modality });
      this.audit.record({
        sessionId: ctx.skyId ?? null,
        tool: tool.name,
        params: call.args,
        result: content,
        tier,
        modality: ctx.modality,
        outcome: "executed",
        confidence,
        untrusted: ctx.untrusted,
      });
      this.log(`[security] executed ${tool.name} tier=${tier}${confidence != null ? ` confidence=${confidence}` : ""}`);
      return { outcome: "executed", effectiveTier: tier, content, undo, error: null, confidence };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.audit.record({
        sessionId: ctx.skyId ?? null,
        tool: tool.name,
        params: call.args,
        result: { error: message },
        tier,
        modality: ctx.modality,
        outcome: "executed",
        confidence,
        untrusted: ctx.untrusted,
      });
      return { outcome: "executed", effectiveTier: tier, content: {}, undo: null, error: { code: "tool_error", message }, confidence };
    }
  }

  private checkPassphrase(supplied?: string): boolean {
    if (!this.passphraseHash) return false; // no secret configured → deny system-critical (fail safe)
    if (!supplied) return false;
    return sha256(supplied) === this.passphraseHash;
  }
}

function sha256(s: string): string {
  return createHash("sha256").update(s, "utf8").digest("hex");
}

function describe(tool: Tool, call: ToolCall, tier: Tier, ctx: GuardContext): string {
  const provenance = ctx.untrusted ? " ⚠ this action was proposed from UNTRUSTED content (file/OCR/web)." : "";
  if (typeof tool.confirmSummary === "function") {
    try {
      return tool.confirmSummary(call.args) + provenance;
    } catch {
      /* fall through to generic */
    }
  }
  return `Confirm ${tier} action: ${tool.name}(${JSON.stringify(call.args)}).${provenance}`;
}
