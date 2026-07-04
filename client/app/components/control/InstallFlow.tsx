"use client";
// Package-install flow, 4 stages (S-69, web-control.md §2.3 INSTALL FLOW card): voice request
// → found package → command approval (LTR code + reversible TierBadge) → live progress + done
// streak banner. Local state machine only — no engine/process calls (design-static).
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import { GlassCard, Button, TierBadge, ProgressBar, Icon } from "../ui/index.ts";

const STEP_KEYS = ["١", "٢", "٣", "٤"] as const;

export function InstallFlow(): React.ReactElement {
  const { t, num } = useI18n();
  const [step, setStep] = useState(1);
  const [pct, setPct] = useState(0);
  const [done, setDone] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => () => { if (timerRef.current != null) window.clearInterval(timerRef.current); }, []);

  function goToStep(n: number) {
    if (timerRef.current != null) { window.clearInterval(timerRef.current); timerRef.current = null; }
    setStep(n);
    setDone(false);
    if (n === 4) startInstall();
  }

  function startInstall() {
    if (timerRef.current != null) window.clearInterval(timerRef.current);
    setStep(4);
    setPct(0);
    setDone(false);
    timerRef.current = window.setInterval(() => {
      setPct((p) => {
        const next = p + 7;
        if (next >= 100) {
          if (timerRef.current != null) window.clearInterval(timerRef.current);
          setDone(true);
          return 100;
        }
        return next;
      });
    }, 350);
  }

  return (
    <GlassCard style={{ display: "flex", flexDirection: "column" }}>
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
          <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("control.installTitle")}</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
            {t("control.installTag")}
          </span>
        </span>
        <div style={{ display: "flex", gap: "6px" }}>
          {STEP_KEYS.map((label, i) => {
            const n = i + 1;
            const active = step === n;
            return (
              <button
                key={n}
                type="button"
                onClick={() => goToStep(n)}
                aria-label={`${t("control.installTitle")} ${num(n)}`}
                style={{
                  width: "22px",
                  height: "22px",
                  borderRadius: "var(--radius-full)",
                  fontFamily: "var(--th-mono)",
                  fontSize: "10px",
                  cursor: "pointer",
                  border: `1px solid ${active ? "var(--th-gold)" : "var(--th-border)"}`,
                  background: active ? "var(--gradient-gold)" : "transparent",
                  color: active ? "var(--text-on-gold)" : "var(--th-text-4)",
                }}
              >
                {num(n)}
              </button>
            );
          })}
        </div>
      </div>

      <div style={{ padding: "var(--space-4)", flex: 1 }}>
        {step === 1 && (
          <div className="th-enter-streak" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <p style={{ margin: 0, fontSize: "12.5px", color: "var(--th-mist)" }}>{t("control.installVoiceQuote")}</p>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <span style={{ inlineSize: "24px", blockSize: "20px", flexShrink: 0 }}>
                <Pleiades state="thinking" scale={1.3} />
              </span>
              <span style={{ fontSize: "12px", color: "var(--text-tertiary)" }}>{t("control.installSearching")}</span>
            </div>
            <div style={{ height: "4px", borderRadius: "var(--radius-full)", background: "var(--th-fill-3)", overflow: "hidden" }}>
              <span
                style={{
                  display: "block",
                  height: "100%",
                  width: "40%",
                  background: "linear-gradient(90deg, transparent, rgba(212,161,58,.6), transparent)",
                  backgroundSize: "200% 100%",
                  animation: "th-shimmer 1.6s linear infinite",
                }}
              />
            </div>
            <Button variant="secondary" size="s" onClick={() => goToStep(2)}>{t("control.foundPackage")}</Button>
          </div>
        )}

        {step === 2 && (
          <div className="th-enter-streak" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div
              style={{
                borderRadius: "var(--radius-lg)",
                border: "1px solid var(--th-border-gold)",
                background: "var(--th-gold-wash-1)",
                padding: "12px 14px",
                display: "flex",
                flexDirection: "column",
                gap: "5px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "12px", color: "var(--th-gold-hi)" }}>
                  {t("control.installPkgName")}
                </span>
                <span
                  style={{
                    fontFamily: "var(--th-mono)",
                    fontSize: "9px",
                    letterSpacing: ".12em",
                    padding: "2px 8px",
                    borderRadius: "var(--radius-full)",
                    border: "1px solid var(--th-success)",
                    color: "var(--th-success)",
                  }}
                >
                  {t("control.installPkgBadge")}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: "11.5px", color: "var(--th-text-3)", lineHeight: 1.7 }}>
                {t("control.installPkgDesc")}
              </p>
              <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>
                {t("control.installPkgMeta")}
              </span>
            </div>
            <p style={{ margin: 0, fontSize: "11px", color: "var(--th-text-4)" }}>{t("control.installAltNote")}</p>
            <Button variant="secondary" size="s" onClick={() => goToStep(3)}>{t("control.commandApproval")}</Button>
          </div>
        )}

        {step === 3 && (
          <div className="th-enter-streak" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div
              dir="ltr"
              style={{
                borderRadius: "var(--radius-md)",
                background: "var(--th-code-bg)",
                border: "1px solid var(--th-border-strong)",
                padding: "10px 14px",
                fontFamily: "var(--th-mono)",
                fontSize: "11px",
                lineHeight: 1.9,
                textAlign: "left",
              }}
            >
              <div style={{ color: "var(--th-code-muted)" }}>{t("control.installComment")}</div>
              <div>
                <span style={{ color: "var(--th-code-keyword)" }}>sudo</span>{" "}
                <span style={{ color: "var(--th-code-plain)" }}>apt install ffmpeg</span>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <Button variant="primary" size="s" style={{ flex: 1 }} onClick={() => startInstall()}>
                {t("control.installGo")}
              </Button>
              <Button variant="ghost" size="s" onClick={() => goToStep(2)}>{t("control.installEdit")}</Button>
              <TierBadge tier="reversible" />
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="th-enter-streak" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
            <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
              <span style={{ fontSize: "12.5px" }}>{t("control.installHeader")}</span>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
                {num(pct)}٪ · {t("control.installEta")}
              </span>
            </div>
            <ProgressBar value={pct / 100} />
            <div dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)", textAlign: "left" }}>
              {t("control.installLog")}
              {pct >= 100 && <Icon name="check" size={11} style={{ color: "var(--th-success)", verticalAlign: "middle" }} />}
            </div>
            {done && (
              <div
                className="th-enter-streak"
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "var(--space-2)",
                  padding: "9px 14px",
                  borderRadius: "var(--radius-md)",
                  background: "var(--th-tile-success)",
                  border: "1px solid rgba(34,197,94,.4)",
                }}
              >
                <Icon name="check" size={14} style={{ color: "var(--th-success)" }} />
                <span style={{ fontSize: "12px" }}>{t("control.installDone")}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </GlassCard>
  );
}
