"use client";
// Dormant-star chips row (S-35): closed stars in the current sky become dashed pills below the
// frame; clicking one reopens (streaks) the star back in. Hidden entirely when none are closed.
import { useI18n } from "../../../src/i18n/index.tsx";
import type { StarName } from "../../../src/lib/starNames.ts";

export interface DormantStar {
  id: string;
  name: StarName;
}

export function DormantChips({ stars, onReopen }: { stars: DormantStar[]; onReopen: (id: string) => void }): React.ReactElement | null {
  const { t } = useI18n();
  if (stars.length === 0) return null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", marginBlockStart: "var(--space-3)", flexWrap: "wrap" }}>
      <span style={{ fontSize: "var(--text-body-sm)", color: "var(--th-text-4)" }}>{t("shell.dormantLabel")}</span>
      {stars.map((s) => (
        <button
          key={s.id}
          onClick={() => onReopen(s.id)}
          className="th-dormant-chip th-focusable"
          style={{
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            gap: "var(--space-1)",
            fontFamily: "var(--th-body)",
            fontSize: "var(--text-caption)",
            padding: "var(--space-1) var(--space-3)",
            borderRadius: "var(--radius-full)",
            border: "1px dashed var(--th-border-strong)",
            background: "transparent",
            color: "var(--text-tertiary)",
          }}
        >
          <span style={{ opacity: 0.6 }}>✦</span>
          {s.name.arabic}
        </button>
      ))}
      <style>{`
        .th-dormant-chip:hover { border-color: var(--th-border-gold); color: var(--gold-300); }
      `}</style>
    </div>
  );
}
