"use client";
// Ambient HUD pill (S-37): presence + live clock/date + CPU/RAM mini gauges + a hard mic-live
// dot. Summoned/dismissed via a keyboard shortcut + a settings-driven boolean (D25 — full
// word/gesture summon lands with the engines in P7/P9).
import { useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Presence } from "../presence/PresenceStrip.tsx";
import { formatPercent } from "../../../src/lib/numerals.ts";

function useRandomWalk(min: number, max: number, step: number, seed: number): number {
  const [v, setV] = useState(seed);
  useEffect(() => {
    const id = setInterval(() => {
      setV((cur) => Math.max(min, Math.min(max, cur + (Math.random() * 2 - 1) * step)));
    }, 1000);
    return () => clearInterval(id);
  }, [min, max, step]);
  return v;
}

export function Hud({ show }: { show: boolean }): React.ReactElement | null {
  const { t, lang, num } = useI18n();
  const [now, setNow] = useState<Date | null>(null);
  const cpu = useRandomWalk(12, 88, 4, 34);
  const ram = useRandomWalk(30, 90, 2, 58);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!show || !now) return null;

  const clockText = now.toLocaleTimeString(lang === "ar" ? "ar" : "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false });
  const dateText = now.toLocaleDateString(lang === "ar" ? "ar" : "en-GB", { weekday: "long", day: "numeric", month: "long" });

  return (
    <div
      className="th-enter-settle"
      style={{
        position: "fixed",
        insetInline: 0,
        bottom: "var(--space-6)",
        display: "flex",
        justifyContent: "center",
        zIndex: 80,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-6)",
          padding: "var(--space-3) var(--space-6)",
          borderRadius: "var(--radius-full)",
          background: "var(--th-scrim-3)",
          backdropFilter: "blur(24px)",
          WebkitBackdropFilter: "blur(24px)",
          border: "1px solid var(--th-glass-border)",
          boxShadow: "var(--shadow-lg), 0 0 40px rgba(212,161,58,.08)",
          pointerEvents: "auto",
        }}
      >
        <div style={{ inlineSize: "54px", blockSize: "54px" }}>
          <Presence state="speaking" scale={0.8} />
        </div>
        <Divider />
        <div>
          <div style={{ fontFamily: "var(--th-mono)", fontSize: "24px", fontWeight: "var(--weight-bold)", color: "var(--text-primary)" }}>
            {num(clockText, true)}
          </div>
          <div style={{ fontSize: "11.5px", color: "var(--th-text-4)" }}>{dateText}</div>
        </div>
        <Divider />
        <div>
          <div className="th-overline">{t("hud.system")}</div>
          <div style={{ display: "flex", gap: "var(--space-3)", fontFamily: "var(--th-mono)", fontSize: "12.5px", color: "var(--text-secondary)" }}>
            <span>
              CPU <span style={{ color: "var(--th-gold-mid)" }}>{formatPercent(cpu, { lang })}</span>
            </span>
            <span>
              RAM <span style={{ color: "var(--th-info)" }}>{formatPercent(ram, { lang })}</span>
            </span>
          </div>
        </div>
        <Divider />
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span
            style={{
              inlineSize: "8px",
              blockSize: "8px",
              borderRadius: "50%",
              background: "var(--th-tier3)",
              boxShadow: "var(--th-glow-red)",
            }}
          />
          <span style={{ fontSize: "11.5px", color: "var(--text-tertiary)" }}>{t("hud.micLive")}</span>
        </div>
      </div>
    </div>
  );
}

function Divider(): React.ReactElement {
  return <span style={{ inlineSize: "1px", blockSize: "36px", background: "var(--th-border-subtle)" }} />;
}
