// The REAL confirmer (§4.3, §8) — carried forward from the P2 seam ("P4's transport should
// replace denyByDefaultConfirmer with one that emits a `confirmation` stream event and awaits
// a client response"). Wired via SecurityEngine.setConfirmer() in main.ts.
//
// Fails closed exactly like denyByDefaultConfirmer in the two cases perception can't yet
// cover: no client connected for the request's sky, or the round trip times out. Only an
// explicit, connected, deliberate response can clear a destructive/system gate.
import { randomUUID } from "node:crypto";
import { assertStreamEvent, type StreamEvent } from "@thuraya/shared";
import type { Confirmer, ConfirmationDecision, ConfirmationRequest } from "./confirm.ts";
import type { ConnectionHub } from "../transport/connections.ts";

export interface TransportConfirmerOpts {
  /** How long to wait for a client to answer before failing closed. Default 60s. */
  timeoutMs?: number;
  log?: (m: string) => void;
}

export class TransportConfirmer implements Confirmer {
  private seq = 0;
  private timeoutMs: number;
  private log: (m: string) => void;

  constructor(
    private hub: ConnectionHub,
    opts: TransportConfirmerOpts = {},
  ) {
    this.timeoutMs = opts.timeoutMs ?? 60_000;
    this.log = opts.log ?? (() => {});
  }

  async confirm(req: ConfirmationRequest): Promise<ConfirmationDecision> {
    const skyId = req.skyId ?? null;

    if (!this.hub.hasAnyForSky(skyId)) {
      this.log(`[confirm] FAIL CLOSED — no client connected for sky=${skyId ?? "(none)"}; "${req.tool}" denied`);
      return { confirmed: false, confidence: 0, modality: "text" };
    }

    const requestId = randomUUID();
    const event = assertStreamEvent<StreamEvent>({
      channel: "confirm",
      seq: this.seq++,
      event: "update",
      payload: { requestId, request: req as unknown as Record<string, unknown> },
    });
    const sentTo = this.hub.broadcastToSky(skyId, event);
    this.log(`[confirm] sent confirmation request ${requestId} for "${req.tool}" (tier=${req.tier}) to ${sentTo} device(s)`);

    const decision = await this.hub.waitForConfirm(requestId, this.timeoutMs);
    if (!decision) {
      this.log(`[confirm] TIMEOUT after ${this.timeoutMs}ms waiting for ${requestId} ("${req.tool}") — denied`);
      return { confirmed: false, confidence: 0, modality: "text" };
    }
    this.log(`[confirm] ${requestId} resolved: confirmed=${decision.confirmed} confidence=${decision.confidence}`);
    return decision;
  }
}
