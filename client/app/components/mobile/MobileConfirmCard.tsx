"use client";
// Mobile tier-3 evidence + confirm card (§10.1) — evidence lines come BEFORE the buttons.
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs, type ConfirmRequest } from "../../../src/lib/ws.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Button } from "../ui/Button.tsx";
import { TierBadge } from "../ui/TierBadge.tsx";
import { Icon } from "../ui/icons.tsx";

// Sample evidence lines (design-static; a real destructive request carries these in params).
const EVIDENCE = ["IMG_2481 (1).jpg · 12.1MB", "IMG_2482.jpg · 9.4MB", "clip_final.mp4 · 88MB"];

export function MobileConfirmCard({ req }: { req: ConfirmRequest }): React.ReactElement {
  const { t } = useI18n();
  const { respondConfirm } = useWs();
  const { requestId, request } = req;
  return (
    <GlassCard deep glow={request.tier === "system" ? "crit" : "red"} style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <TierBadge tier={request.tier} />
        <strong style={{ fontFamily: "var(--th-display)" }}>{t("tier3.title")}</strong>
      </div>
      <p style={{ margin: 0, color: "var(--th-mist)" }}>{request.summary}</p>
      {/* evidence box FIRST (§10.1) — what will be affected, before any button */}
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", padding: "var(--space-3)", borderRadius: "var(--radius-sm)", background: "var(--th-well)", border: "1px solid var(--th-border)" }}>
        <span className="th-overline" style={{ fontSize: "10px" }}>{t("mobile.evidence")}</span>
        {EVIDENCE.map((e, i) => (
          <span key={i} dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--th-text-3)", textAlign: "start" }}>{e}</span>
        ))}
        <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{t("mobile.evidenceMore", { n: 3 })}</span>
      </div>
      {/* then the recovery guarantee */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", color: "var(--th-success-hi)", fontSize: "var(--text-body-sm)" }}>
        <Icon name="shield-check" size={16} />{t("tier3.recovery")}
      </div>
      <div style={{ display: "flex", gap: "var(--space-2)" }}>
        <Button variant="danger" onClick={() => respondConfirm(requestId, true, 1)}>{t("tier3.confirm")}</Button>
        <Button variant="ghost" onClick={() => respondConfirm(requestId, false, 1)}>{t("tier3.cancel")}</Button>
      </div>
    </GlassCard>
  );
}
