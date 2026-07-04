"use client";
// Tier 3 — destructive, explicit confirm every time (S-24). Modal over a scrim that dims
// the sky 66%; glass-deep card, red border + glow; recovery-snapshot strip; low-confidence
// hint; no "always allow" — by design (D26 / components.md §2.4.3 footnote).
import { useI18n } from "../../../src/i18n/index.tsx";
import { Button, GlassCard, Icon, TierBadge } from "../ui/index.ts";
import { CostApproval } from "./CostApproval.tsx";
import { ScriptPreview } from "./ScriptPreview.tsx";
import type { ConfirmRequest } from "../../../src/lib/ws.tsx";

function paramsSummary(params: unknown): string | null {
  if (params == null) return null;
  try {
    const s = typeof params === "string" ? params : JSON.stringify(params);
    return s.length > 160 ? `${s.slice(0, 160)}…` : s;
  } catch {
    return null;
  }
}

export function DestructiveDialog({
  requestId,
  request,
  onRespond,
}: {
  requestId: string;
  request: ConfirmRequest["request"];
  onRespond: (confirmed: boolean, confidence: number) => void;
}): React.ReactElement {
  const { t } = useI18n();
  const params = paramsSummary(request.params);

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "var(--th-scrim-3)",
        backdropFilter: "blur(3px)",
        padding: "var(--space-4)",
      }}
    >
      <GlassCard
        deep
        glow="red"
        className="th-enter-streak"
        style={{ inlineSize: "min(94vw, 470px)", border: "1px solid var(--th-tier3-border-strong)" }}
      >
        <div style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                inlineSize: "28px",
                blockSize: "28px",
                borderRadius: "var(--radius-full)",
                background: "var(--th-tier3-soft)",
                border: "1px solid var(--th-tier3-border-strong)",
                color: "var(--th-tier3-icon)",
              }}
            >
              <Icon name="trash-2" size={13} />
            </span>
            <TierBadge tier="destructive" />
          </div>

          <h3 style={{ margin: 0, fontFamily: "var(--th-display)", fontSize: "17px", fontWeight: "var(--weight-semibold)" }}>
            {t("tier3.title")}
          </h3>

          <p style={{ margin: 0, fontSize: "12.5px", lineHeight: 1.7, color: "var(--text-tertiary)" }}>{request.summary}</p>

          {params && (
            <div
              style={{
                fontFamily: "var(--th-mono)",
                fontSize: "11px",
                color: "var(--text-faint)",
                padding: "var(--space-2) var(--space-3)",
                borderRadius: "var(--radius-sm)",
                background: "var(--th-fill-1)",
                border: "1px solid var(--th-border)",
                overflowWrap: "anywhere",
              }}
            >
              {params}
            </div>
          )}

          {request.untrusted && (
            <div
              style={{
                display: "flex",
                gap: "var(--space-2)",
                padding: "var(--space-2) var(--space-3)",
                borderRadius: "var(--radius-md)",
                background: "var(--th-tier3-soft)",
                border: "1px solid var(--th-tier3-border)",
                color: "var(--th-tier3-text)",
                fontSize: "12.5px",
              }}
            >
              <Icon name="shield-x" size={15} />
              <span>{t("confirmUntrustedWarning")}</span>
            </div>
          )}

          <div
            style={{
              display: "flex",
              gap: "var(--space-2)",
              padding: "var(--space-2) var(--space-3)",
              borderRadius: "var(--radius-md)",
              background: "var(--th-success-soft)",
              border: "1px solid var(--th-success-border)",
              color: "var(--text-secondary)",
              fontSize: "12.5px",
            }}
          >
            <Icon name="shield-check" size={15} />
            <span>{t("tier3.recovery")}</span>
          </div>

          {request.script && (
            <ScriptPreview
              script={request.script}
              tier="destructive"
              onRun={() => onRespond(true, 1)}
              onEdit={() => onRespond(false, 1)}
              onCancel={() => onRespond(false, 1)}
            />
          )}

          {request.cost && (
            <CostApproval
              cost={request.cost}
              onApprove={() => onRespond(true, 1)}
              onCap={() => onRespond(false, 1)}
              onCancel={() => onRespond(false, 1)}
            />
          )}

          <p style={{ margin: 0, fontSize: "11.5px", color: "var(--text-faint)" }}>{t("tier3.lowConfidence")}</p>

          <div style={{ display: "flex", gap: "var(--space-2)", marginTop: "var(--space-2)" }}>
            <Button variant="danger" size="m" style={{ flex: 1 }} onClick={() => onRespond(true, 1)}>
              {t("tier3.confirm")}
            </Button>
            <Button variant="secondary" size="m" style={{ flex: 1 }} onClick={() => onRespond(false, 1)}>
              {t("tier3.cancel")}
            </Button>
          </div>
        </div>
      </GlassCard>
    </div>
  );
}
