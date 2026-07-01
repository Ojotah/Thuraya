// Confirmation broker + confidence gating (§4.3, §8). A destructive or system-critical
// action clears ONLY on an explicit, HIGH-confidence confirm. A low-confidence or ambiguous
// signal must NOT clear it — a misheard word or a stray gesture can never satisfy a gate.
//
// Perception (voice/gesture/vision) is not built yet (P7–P10), so a Confirmer is an injected
// strategy: in production it surfaces a clearly-worded prompt to the client and awaits a
// deliberate answer; here we can inject deterministic confirmers that simulate high- vs
// low-confidence confirms to prove the gate behaves correctly.
import type { Tier } from "../tools/registry.ts";
import type { Modality } from "../orchestrator.ts";

export const DEFAULT_CONFIDENCE_THRESHOLD = 0.85;

export interface ConfirmationRequest {
  /** What is being confirmed. */
  tool: string;
  tier: Tier;
  params: unknown;
  /** A clearly-worded, model-independent summary shown to the user (§8: "clearly-worded prompt"). */
  summary: string;
  /** true for system-critical: a secondary check (passphrase re-entry) is also required (§8). */
  requiresPassphrase: boolean;
  /** true when the proposed action derives from untrusted content (file/OCR/web) — §8. */
  untrusted?: boolean;
  /** Present for a cost-approval gate (§13.7) rather than a blast-radius gate. */
  cost?: { estTokens: number; estCost: number; reason: string };
  /** The sky this confirmation belongs to (§10 P4) — lets a transport confirmer route the
   *  prompt to the right connected device(s) instead of broadcasting blindly. */
  skyId?: string | null;
}

export interface ConfirmationDecision {
  /** Did the user affirmatively say yes? */
  confirmed: boolean;
  /** Confidence of the confirming signal, 0..1 (§4.3). Below threshold never clears a gate. */
  confidence: number;
  /** Which modality produced the confirm — recorded in the audit log. */
  modality: Modality;
  /** Secondary-check secret for system-critical actions; compared against the configured value. */
  passphrase?: string;
}

export interface Confirmer {
  confirm(req: ConfirmationRequest): Promise<ConfirmationDecision>;
}

/**
 * The production default when no interactive confirmation channel is wired: DENY BY DEFAULT.
 * Nothing destructive/system executes unless a real, deliberate confirm arrives — a missing
 * or unimplemented UI must fail closed, never open.
 */
export const denyByDefaultConfirmer: Confirmer = {
  async confirm(): Promise<ConfirmationDecision> {
    return { confirmed: false, confidence: 0, modality: "text" };
  },
};

/**
 * Test/simulation helper: a confirmer that always returns the same scripted decision.
 * Lets the verify harness stand in for the (unbuilt) perception layer with an explicit
 * high- or low-confidence confirm.
 */
export function scriptedConfirmer(decision: Partial<ConfirmationDecision> & { confirmed: boolean }): Confirmer {
  return {
    async confirm(): Promise<ConfirmationDecision> {
      return {
        confidence: decision.confidence ?? 1,
        modality: decision.modality ?? "text",
        passphrase: decision.passphrase,
        confirmed: decision.confirmed,
      };
    },
  };
}
