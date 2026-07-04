"use client";
// Script preview dialog (S-27): LTR code panel + plain-language "what it will do" strip +
// tier badge + run/edit/cancel. Shown when request.script is present (typically tier-2
// reversible shell actions, per the design spec's م٢ sample).
import { useI18n } from "../../../src/i18n/index.tsx";
import { Button, Icon, TierBadge, type Tier } from "../ui/index.ts";

export function ScriptPreview({
  script,
  tier,
  onRun,
  onEdit,
  onCancel,
}: {
  script: string;
  tier: Tier;
  onRun: () => void;
  onEdit: () => void;
  onCancel: () => void;
}): React.ReactElement {
  const { t } = useI18n();
  const lines = script.split("\n");

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <div style={{ fontSize: "var(--text-body-sm)", color: "var(--text-secondary)" }}>{t("script.title")}</div>

      <div style={{ borderRadius: "var(--radius-lg)", background: "var(--th-code-bg)", border: "1px solid var(--th-border-strong)", overflow: "hidden" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "var(--space-2) var(--space-3)",
            background: "var(--th-fill-1)",
            borderBlockEnd: "1px solid var(--th-border)",
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", color: "var(--text-tertiary)" }}>
            <Icon name="terminal" size={13} />
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "11px" }}>script.sh</span>
          </span>
          <TierBadge tier={tier} />
        </div>
        <pre
          dir="ltr"
          className="th-scroll"
          style={{
            margin: 0,
            padding: "var(--space-3) var(--space-4)",
            fontFamily: "var(--th-mono)",
            fontSize: "12px",
            lineHeight: 1.9,
            textAlign: "start",
            color: "var(--th-code-plain)",
            overflowX: "auto",
          }}
        >
          {lines.map((line, i) => (
            <div key={i}>{line || " "}</div>
          ))}
        </pre>
        <div
          style={{
            display: "flex",
            gap: "var(--space-2)",
            padding: "var(--space-2) var(--space-3)",
            borderBlockStart: "1px solid var(--th-border)",
            background: "var(--th-gold-wash-1)",
          }}
        >
          <span aria-hidden style={{ color: "var(--th-gold)" }}>&#10022;</span>
          <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>{t("script.whatItDoes")}</span>
        </div>
      </div>

      <div style={{ display: "flex", gap: "var(--space-2)" }}>
        <Button variant="primary" size="m" style={{ flex: 1 }} onClick={onRun}>
          {t("script.run")}
        </Button>
        <Button variant="secondary" size="m" onClick={onEdit}>
          {t("script.edit")}
        </Button>
        <Button variant="ghost" size="m" onClick={onCancel}>
          {t("script.cancel")}
        </Button>
      </div>
    </div>
  );
}
