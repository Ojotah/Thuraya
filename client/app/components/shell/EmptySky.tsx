"use client";
// Empty-sky state (S-34): breathing ✧ glyph + "a sky with no stars yet" + a light-first-star CTA.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Button } from "../ui/index.ts";

export function EmptySky({ onLightFirstStar }: { onLightFirstStar: () => void }): React.ReactElement {
  const { t } = useI18n();
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "var(--space-3)",
        zIndex: 5,
        textAlign: "center",
      }}
    >
      <span className="th-breathe" style={{ color: "var(--th-text-4)", fontSize: "34px" }}>✧</span>
      <span style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-title)", fontWeight: "var(--weight-semibold)", color: "var(--text-tertiary)" }}>
        {t("empty.sky")}
      </span>
      <Button variant="ghost" size="m" onClick={onLightFirstStar} style={{ background: "var(--th-gold-wash-2)", borderColor: "var(--th-border-gold)", color: "var(--gold-300)" }}>
        {t("empty.skyCta")} ✦
      </Button>
    </div>
  );
}
