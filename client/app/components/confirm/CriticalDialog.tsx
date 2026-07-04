"use client";
// Tier 4 — system-critical, passphrase + long-press (S-25). Pulsing red dialog (th-glowred);
// passphrase input gates the hold button (enabled at >=4 chars); 1.5s hold-to-confirm at
// 60ms ticks x 4% (25 ticks == 100%); early release resets to 0. On completion, sends the
// passphrase back over the wire.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Button, GlassCard, Icon, Input, TierBadge } from "../ui/index.ts";
import type { ConfirmRequest } from "../../../src/lib/ws.tsx";

const TICK_MS = 60;
const TICK_PCT = 4;
const DONE_HOLD_MS = 1600;

export function CriticalDialog({
  request,
  onRespond,
}: {
  request: ConfirmRequest["request"];
  onRespond: (confirmed: boolean, confidence: number, passphrase?: string) => void;
}): React.ReactElement {
  const { t, num } = useI18n();
  const [pass, setPass] = useState("");
  const [holdPct, setHoldPct] = useState(0);
  const [holdDone, setHoldDone] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const passRef = useRef(pass);
  passRef.current = pass;

  const canHold = pass.length >= 4;

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  const holdStart = () => {
    if (!canHold || holdDone) return;
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setHoldPct((p) => {
        const next = p + TICK_PCT;
        if (next >= 100) {
          if (timerRef.current) clearInterval(timerRef.current);
          setHoldDone(true);
          setTimeout(() => {
            onRespond(true, 1, passRef.current);
            setHoldPct(0);
            setHoldDone(false);
            setPass("");
          }, DONE_HOLD_MS);
          return 100;
        }
        return next;
      });
    }, TICK_MS);
  };

  const holdEnd = () => {
    if (holdDone) return;
    if (timerRef.current) clearInterval(timerRef.current);
    setHoldPct(0);
  };

  const label = holdDone ? `✓ ${t("tier4.done")}` : holdPct > 0 ? t("tier4.holding") : t("tier4.hold");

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
        className="th-enter-streak"
        style={{
          inlineSize: "min(94vw, 470px)",
          border: "1px solid var(--th-tier4-border-strong)",
          animation: "th-glowred 1.8s ease-in-out infinite alternate",
        }}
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
                background: "var(--th-tier4-soft)",
                border: "1px solid var(--th-tier4-border-strong)",
                color: "var(--th-tier4-text)",
              }}
            >
              <Icon name="shield-alert" size={13} />
            </span>
            <TierBadge tier="system" />
          </div>

          <h3 style={{ margin: 0, fontFamily: "var(--th-display)", fontSize: "17px", fontWeight: "var(--weight-semibold)" }}>
            {t("tier4.title")}
          </h3>

          <p style={{ margin: 0, fontSize: "12.5px", lineHeight: 1.7, color: "var(--text-tertiary)" }}>{request.summary}</p>

          <label style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
            <span style={{ fontSize: "12px", color: "var(--text-secondary)" }}>{t("tier4.passphrase")}</span>
            <Input
              type="password"
              value={pass}
              onChange={(e) => setPass(e.target.value)}
              placeholder="••••••••"
              style={{ fontFamily: "var(--th-mono)", background: "var(--th-well)", border: "1px solid var(--th-tier4-border)" }}
            />
          </label>

          <button
            onMouseDown={holdStart}
            onMouseUp={holdEnd}
            onMouseLeave={holdEnd}
            onTouchStart={holdStart}
            onTouchEnd={holdEnd}
            disabled={!canHold && !holdDone}
            style={{
              position: "relative",
              overflow: "hidden",
              fontSize: "13px",
              fontWeight: "var(--weight-bold)",
              padding: "var(--space-3)",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--th-tier4-border-strong)",
              background: "var(--th-tier4-soft)",
              color: holdDone ? "var(--th-star)" : canHold ? "var(--th-tier4-text-soft)" : "rgba(255,84,112,.4)",
              cursor: canHold ? (holdDone ? "default" : "pointer") : "not-allowed",
            }}
          >
            <span
              aria-hidden
              style={{
                position: "absolute",
                inset: 0,
                background: "var(--th-grad-critical)",
                inlineSize: `${holdPct}%`,
                transition: "inline-size 60ms linear",
              }}
            />
            <span style={{ position: "relative" }}>{label} {holdPct > 0 && !holdDone ? `(${num(holdPct)}%)` : ""}</span>
          </button>

          <p style={{ margin: 0, fontSize: "11.5px", color: "var(--text-faint)" }}>{t("tier4.phoneNote")}</p>
          <p style={{ margin: 0, fontSize: "11.5px", color: "var(--text-faint)" }}>{t("tier4.voiceInsufficient")}</p>

          <Button variant="ghost" size="m" onClick={() => onRespond(false, 1)}>
            {t("tier3.cancel")}
          </Button>
        </div>
      </GlassCard>
    </div>
  );
}
