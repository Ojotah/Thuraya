"use client";
// Diff star النظام ALNILAM (S-64, terminal-widgets.md §2.2.2). Side-by-side⇄inline
// Segmented toggle, red/green hunks, approve/reject actions.
//
// P14 wiring: accepts an optional `diff` prop shaped like daemon/src/terminal/parse.ts's
// `ParsedDiff` (a plain data type, duplicated here as a client-side interface so this
// component has no dependency on the daemon package — the caller is responsible for getting
// a ParsedDiff from the daemon, e.g. via a terminal-data/turn envelope, and passing it down).
// Omitting `diff` keeps the original static sample so the design gallery keeps working
// unchanged.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Segmented } from "../ui/index.ts";

type DiffMode = "side" | "inline";

export type DiffLineKind = "context" | "add" | "del";

export interface DiffStarHunkLine {
  kind: DiffLineKind;
  text: string;
  oldLine: number | null;
  newLine: number | null;
}

export interface DiffStarHunk {
  header: string;
  lines: DiffStarHunkLine[];
}

export interface DiffStarFile {
  path: string;
  status: "created" | "modified" | "deleted" | "renamed";
  hunks: DiffStarHunk[];
  additions: number;
  deletions: number;
}

export interface DiffStarData {
  files: DiffStarFile[];
  totalAdditions: number;
  totalDeletions: number;
}

export interface DiffStarProps {
  diff?: DiffStarData;
  onApprove?: () => void;
  onReject?: () => void;
}

const SAMPLE_FILE: DiffStarFile = {
  path: "sky_engine.py",
  status: "modified",
  additions: 24,
  deletions: 9,
  hunks: [
    {
      header: "@@ -12,4 +12,5 @@",
      lines: [
        { kind: "context", text: "def drift(self, t):", oldLine: 12, newLine: 12 },
        { kind: "del", text: "    return sin(t)", oldLine: 13, newLine: null },
        { kind: "add", text: "    d = self.depth", oldLine: null, newLine: 13 },
        { kind: "add", text: "    return sin(t) * d", oldLine: null, newLine: 14 },
        { kind: "context", text: "  # depth-aware", oldLine: 14, newLine: 15 },
      ],
    },
  ],
};

const SAMPLE_DIFF: DiffStarData = { files: [SAMPLE_FILE], totalAdditions: 24, totalDeletions: 9 };

export function DiffStar({ diff, onApprove, onReject }: DiffStarProps = {}): React.ReactElement {
  const { t } = useI18n();
  const [mode, setMode] = useState<DiffMode>("side");
  const data = diff ?? SAMPLE_DIFF;
  const file = data.files[0];
  const statLine = `+${data.totalAdditions} −${data.totalDeletions} (${data.files.length} file${data.files.length === 1 ? "" : "s"})`;

  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "20px",
        background: "var(--th-glass)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: "1px solid var(--th-glass-border)",
        boxShadow: "var(--shadow-lg)",
        overflow: "hidden",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "11px 16px",
          borderBlockEnd: "1px solid var(--th-border)",
          gap: "var(--space-3)",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: 0 }}>
          <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
          <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("terminal.diffStarName")}</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
            {t("terminal.diffStarTag")}
          </span>
        </span>
        <Segmented
          size="s"
          value={mode}
          onChange={(v) => setMode(v as DiffMode)}
          options={[
            { value: "side", label: t("terminal.diffSide") },
            { value: "inline", label: t("terminal.diffInline") },
          ]}
        />
      </div>

      {file ? (
        mode === "side" ? (
          <SideBySideDiff key="side" file={file} />
        ) : (
          <InlineDiff key="inline" file={file} />
        )
      ) : (
        <div style={{ padding: "16px", fontSize: "12.5px", color: "var(--th-text-4)" }}>No changes.</div>
      )}

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "9px 16px",
          borderBlockStart: "1px solid var(--th-border)",
          background: "var(--th-scrim-1)",
          gap: "var(--space-3)",
        }}
      >
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
          {statLine}
        </span>
        <span style={{ display: "flex", gap: "var(--space-2)", flexShrink: 0 }}>
          <button
            type="button"
            onClick={onApprove}
            style={{
              fontSize: "11.5px",
              fontWeight: 600,
              padding: "6px 14px",
              borderRadius: "9px",
              border: "none",
              background: "var(--gradient-gold)",
              color: "var(--text-on-gold)",
              cursor: "pointer",
            }}
          >
            {t("terminal.diffApprove")}
          </button>
          <button
            type="button"
            onClick={onReject}
            style={{
              fontSize: "11.5px",
              padding: "6px 12px",
              borderRadius: "9px",
              border: "1px solid var(--th-tier3-border)",
              background: "var(--th-tier3-soft)",
              color: "var(--th-tier3-text)",
              cursor: "pointer",
            }}
          >
            {t("terminal.diffReject")}
          </button>
        </span>
      </div>
    </div>
  );
}

function lineStyleFor(kind: DiffLineKind, side: "old" | "new"): { background?: string; color?: string } {
  if (kind === "del" && side === "old") return { background: "var(--th-tier3-soft)", color: "var(--th-tier3-text-soft)" };
  if (kind === "add" && side === "new") return { background: "var(--th-success-soft)", color: "var(--th-success-hi)" };
  return { color: "var(--th-code-plain)" };
}

function SideBySideDiff({ file }: { file: DiffStarFile }): React.ReactElement {
  const hunk = file.hunks[0];
  const oldLines = hunk?.lines.filter((l) => l.kind !== "add") ?? [];
  const newLines = hunk?.lines.filter((l) => l.kind !== "del") ?? [];
  return (
    <div
      dir="ltr"
      className="th-enter-settle"
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        fontFamily: "var(--th-mono)",
        fontSize: "11px",
        lineHeight: 1.9,
      }}
    >
      <div style={{ borderInlineEnd: "1px solid var(--th-border)", padding: "12px 14px", background: "var(--th-tier3-soft)" }}>
        {hunk && <div style={{ color: "var(--th-code-muted)" }}>{hunk.header}</div>}
        {oldLines.map((l, i) => {
          const style = lineStyleFor(l.kind, "old");
          return (
            <div key={i}>
              <span style={{ background: style.background, color: style.color, borderRadius: "4px", padding: style.background ? "0 4px" : undefined }}>
                {l.kind === "del" ? "− " : "  "}
                {l.text}
              </span>
            </div>
          );
        })}
      </div>
      <div style={{ padding: "12px 14px", background: "var(--th-success-soft)" }}>
        {hunk && <div style={{ color: "var(--th-code-muted)" }}>{hunk.header}</div>}
        {newLines.map((l, i) => {
          const style = lineStyleFor(l.kind, "new");
          return (
            <div key={i}>
              <span style={{ background: style.background, color: style.color, borderRadius: "4px", padding: style.background ? "0 4px" : undefined }}>
                {l.kind === "add" ? "+ " : "  "}
                {l.text}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function InlineDiff({ file }: { file: DiffStarFile }): React.ReactElement {
  return (
    <div dir="ltr" className="th-enter-settle" style={{ padding: "12px 14px", fontFamily: "var(--th-mono)", fontSize: "11px", lineHeight: 1.9 }}>
      {file.hunks.map((hunk, hi) => (
        <div key={hi}>
          <div style={{ color: "var(--th-code-muted)" }}>{hunk.header}</div>
          {hunk.lines.map((l, i) => {
            if (l.kind === "context") {
              return (
                <div key={i} style={{ color: "var(--th-code-plain)" }}>
                  &nbsp;&nbsp;{l.text}
                </div>
              );
            }
            const style = l.kind === "del" ? lineStyleFor("del", "old") : lineStyleFor("add", "new");
            return (
              <div key={i}>
                <span style={{ background: style.background, color: style.color, borderRadius: "4px", padding: "0 4px" }}>
                  {l.kind === "del" ? "−" : "+"}&nbsp;&nbsp;&nbsp;&nbsp;{l.text}
                </span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
