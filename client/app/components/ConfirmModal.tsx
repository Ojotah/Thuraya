"use client";
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n } from "../../src/i18n/index.tsx";

// Renders + responds to a confirmation round-trip (§4.3, §8, §17.1 P4). An explicit button
// press is a deliberate, high-confidence confirm (confidence 1.0) — real perception-derived
// confidence arrives in P7-P10; a click is already about as unambiguous as a signal gets.
export function ConfirmModal() {
  const { pendingConfirm, respondConfirm } = useWs();
  const { t } = useI18n();
  if (!pendingConfirm) return null;

  const { requestId, request } = pendingConfirm;
  const tierKey = request.tier === "system" ? "confirmTier_system" : "confirmTier_destructive";

  return (
    <div className="modal-backdrop" role="alertdialog" aria-modal="true">
      <div className="modal-box" data-tier={request.tier}>
        <h2>{t("confirmTitle")}</h2>
        <p className="muted">{t(tierKey)}</p>
        <p>
          <strong>{t("confirmSummary")}</strong> {request.summary}
        </p>
        {request.untrusted && <p className="muted">{t("confirmUntrustedWarning")}</p>}
        {request.cost && (
          <p className="muted">
            ~{request.cost.estTokens} tok / ${request.cost.estCost.toFixed(6)} — {request.cost.reason}
          </p>
        )}
        <div className="field-row">
          <button className="danger" onClick={() => respondConfirm(requestId, true, 1)}>
            {t("confirmYes")}
          </button>
          <button className="secondary" onClick={() => respondConfirm(requestId, false, 1)}>
            {t("confirmNo")}
          </button>
        </div>
      </div>
    </div>
  );
}
