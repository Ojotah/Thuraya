"use client";
// Animated file-edit summary card (S-64 companion, terminal-widgets.md §2.2.2).
// Created/modified/deleted rows with file-* icons + add/delete counts. Design-static.
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon, type IconName } from "../ui/index.ts";

type EditKind = "created" | "modified" | "deleted";

interface FileEditRow {
  path: string;
  kind: EditKind;
  adds?: number;
  dels?: number;
}

const ROWS: FileEditRow[] = [
  { path: "sky_engine.py", kind: "modified", adds: 24, dels: 9 },
  { path: "analyze.py", kind: "modified", adds: 6, dels: 2 },
  { path: "README.md", kind: "modified", adds: 3 },
];

const ICON_BY_KIND: Record<EditKind, IconName> = {
  created: "file-text",
  modified: "file-code",
  deleted: "file-x",
};

export function FileEditSummary(): React.ReactElement {
  const { t, num } = useI18n();

  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "20px",
        background: "var(--th-glass)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: "1px solid var(--th-glass-border)",
        padding: "14px 16px",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
      }}
    >
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".16em", color: "var(--th-text-4)" }}>
        {t("terminal.editSummaryLabel")}
      </span>
      {ROWS.map((row, i) => (
        <FileEditRowView key={row.path} row={row} index={i} />
      ))}
    </div>
  );

  function FileEditRowView({ row, index }: { row: FileEditRow; index: number }): React.ReactElement {
    const kindLabel =
      row.kind === "created" ? t("terminal.summaryCreated")
      : row.kind === "deleted" ? t("terminal.summaryDeleted")
      : t("terminal.summaryModified");
    return (
      <div
        className="th-enter-settle"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          fontSize: "12px",
          animationDelay: `${index * 60}ms`,
          gap: "var(--space-2)",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", minWidth: 0 }}>
          <Icon
            name={ICON_BY_KIND[row.kind]}
            size={13}
            style={{
              color:
                row.kind === "deleted" ? "var(--th-tier3-icon)"
                : row.kind === "created" ? "var(--th-success-hi)"
                : "var(--th-info-hi)",
              flexShrink: 0,
            }}
            aria-label={kindLabel}
          />
          <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--th-link)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {row.path}
          </span>
        </span>
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "11px", flexShrink: 0 }}>
          {row.adds != null && <span style={{ color: "var(--th-success-hi)" }}>+{num(row.adds, true)}</span>}
          {row.dels != null && (
            <span style={{ color: "var(--th-tier3-text)", marginInlineStart: row.adds != null ? "6px" : 0 }}>
              −{num(row.dels, true)}
            </span>
          )}
        </span>
      </div>
    );
  }
}
