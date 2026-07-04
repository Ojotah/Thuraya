"use client";
// App launcher + running-apps strip (S-68, web-control.md §2.3 LAUNCHER card). 8 tiles using
// --th-tile-* colors, plus a "running now" chip row with a focused gold dot. Design-static:
// clicking a tile/chip only sets local focus state, no engine calls.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/index.ts";

interface Tile {
  key: string;
  labelKey: string;
  glyph: string;
  bg: string;
  fg: string;
}

const TILES: Tile[] = [
  { key: "chat", labelKey: "control.appChat", glyph: "✦", bg: "var(--gradient-gold)", fg: "var(--text-on-gold)" },
  { key: "files", labelKey: "control.appFiles", glyph: "▸", bg: "var(--th-tile-info)", fg: "var(--th-info-hi)" },
  { key: "terminal", labelKey: "control.appTerminal", glyph: "‹›", bg: "var(--th-tile-success)", fg: "var(--th-success-hi)" },
  { key: "web", labelKey: "control.appWeb", glyph: "◍", bg: "var(--th-tile-purple)", fg: "var(--th-code-keyword)" },
  { key: "media", labelKey: "control.appMedia", glyph: "▶", bg: "var(--th-tile-red)", fg: "var(--th-tier3-text)" },
  { key: "calendar", labelKey: "control.appCalendar", glyph: "▦", bg: "var(--th-tile-gold)", fg: "var(--th-gold-mid)" },
  { key: "notes", labelKey: "control.appNotes", glyph: "✎", bg: "var(--th-tile-mist)", fg: "var(--th-mist)" },
  { key: "settings", labelKey: "control.appSettings", glyph: "⚙", bg: "var(--th-tile-neutral)", fg: "var(--text-tertiary)" },
];

type RunningKey = "chat" | "terminal" | "files";

const RUNNING: { key: RunningKey; labelKey: string; focused?: boolean }[] = [
  { key: "chat", labelKey: "control.runningFocused", focused: true },
  { key: "terminal", labelKey: "control.runningNitaq" },
  { key: "files", labelKey: "control.runningSimak" },
];

export function Launcher(): React.ReactElement {
  const { t } = useI18n();
  const [focused, setFocused] = useState<RunningKey>("chat");
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <GlassCard>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "11px var(--space-4)",
          borderBlockEnd: "1px solid var(--th-border)",
        }}
      >
        <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
          <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("control.launcherTitle")}</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
            {t("control.launcherTag")}
          </span>
        </span>
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)" }}>
          {t("control.launcherShortcut")}
        </span>
      </div>

      <div style={{ padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "var(--space-2)" }}>
          {TILES.map((tile) => {
            const isHover = hovered === tile.key;
            return (
              <button
                key={tile.key}
                type="button"
                onMouseEnter={() => setHovered(tile.key)}
                onMouseLeave={() => setHovered((h) => (h === tile.key ? null : h))}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "6px",
                  padding: "10px 4px",
                  borderRadius: "var(--radius-md)",
                  cursor: "pointer",
                  border: `1px solid ${isHover ? "var(--th-border-gold)" : "transparent"}`,
                  background: isHover ? "var(--th-gold-wash-1)" : "transparent",
                }}
              >
                <span
                  aria-hidden
                  style={{
                    width: "38px",
                    height: "38px",
                    borderRadius: "var(--radius-md)",
                    background: tile.bg,
                    color: tile.fg,
                    fontSize: "16px",
                    display: "grid",
                    placeItems: "center",
                    boxShadow: "var(--shadow-sm)",
                  }}
                >
                  {tile.glyph}
                </span>
                <span style={{ fontSize: "10.5px", color: "var(--text-tertiary)" }}>{t(tile.labelKey)}</span>
              </button>
            );
          })}
        </div>

        <div style={{ borderBlockStart: "1px solid var(--th-border)", paddingBlockStart: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".16em", color: "var(--th-text-4)" }}>
            {t("control.runningLabel")}
          </span>
          <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
            {RUNNING.map((r) => {
              const isFocused = focused === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setFocused(r.key)}
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "7px",
                    fontSize: "11.5px",
                    padding: "5px var(--space-3)",
                    borderRadius: "var(--radius-full)",
                    cursor: "pointer",
                    color: "var(--text-primary)",
                    border: `1px solid ${isFocused ? "var(--th-border-gold)" : "var(--th-border)"}`,
                    background: isFocused ? "var(--th-gold-wash-2)" : "transparent",
                  }}
                >
                  <span
                    aria-hidden
                    style={{
                      width: "6px",
                      height: "6px",
                      borderRadius: "var(--radius-full)",
                      background: isFocused ? "var(--th-gold)" : "var(--th-success)",
                      boxShadow: isFocused ? "0 0 6px rgba(212,161,58,.8)" : "none",
                    }}
                  />
                  {t(r.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </GlassCard>
  );
}
