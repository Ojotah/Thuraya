"use client";
// Onboarding / calibration flow (S-81, D1, §15.1). DESIGN-ONLY statics — engines land P7–P9.
// 7 steps, modality-agnostic (text/tap completes everything). Step dots reuse the install-flow
// stepper vocabulary; mic-check uses the listening Pleiades; face-enroll uses an opt-in switch.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";
import { Button } from "../ui/Button.tsx";
import { Switch } from "../ui/Switch.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import { Icon, type IconName } from "../ui/icons.tsx";

const STEPS: { key: string; icon: IconName }[] = [
  { key: "onboarding.step_pairing", icon: "link" },
  { key: "onboarding.step_wake", icon: "mic" },
  { key: "onboarding.step_mic", icon: "mic" },
  { key: "onboarding.step_gesture", icon: "hand" },
  { key: "onboarding.step_face", icon: "camera" },
  { key: "onboarding.step_prefs", icon: "focus" },
];

export function Onboarding(): React.ReactElement {
  const { t, num } = useI18n();
  const [step, setStep] = useState(0);
  const [face, setFace] = useState(false);
  const isMic = step === 2;
  const isFace = step === 4;

  return (
    <GlassCard deep style={{ padding: "var(--space-6)", display: "flex", flexDirection: "column", gap: "var(--space-5)", maxInlineSize: "520px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span className="th-overline">{t("onboarding.title")}</span>
        <span className="th-overline" style={{ color: "var(--th-gold-mid)" }}>{t("designOnly")}</span>
      </div>

      {/* step dots 1..N */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        {STEPS.map((_, i) => (
          <span key={i} style={{ flex: 1, blockSize: "4px", borderRadius: "var(--radius-full)", background: i <= step ? "var(--gradient-gold)" : "var(--th-track)" }} />
        ))}
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "var(--text-caption)", color: "var(--th-text-4)" }}>{num(step + 1)}/{num(STEPS.length)}</span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-4)", minBlockSize: "180px", justifyContent: "center", textAlign: "center" }}>
        {isMic ? (
          <span style={{ inlineSize: "88px", blockSize: "88px" }}><Pleiades state="listening" scale={1} /></span>
        ) : (
          <span style={{ inlineSize: "56px", blockSize: "56px", borderRadius: "var(--radius-full)", display: "grid", placeItems: "center", background: "var(--th-gold-wash-2)", border: "1px solid var(--th-border-gold)", color: "var(--th-gold)" }}>
            <Icon name={STEPS[step].icon} size={26} />
          </span>
        )}
        <h3 style={{ margin: 0, fontFamily: "var(--th-display)" }}>{t(STEPS[step].key)}</h3>
        {isFace && (
          <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", alignItems: "center" }}>
            <Switch checked={face} onChange={setFace} label={t("onboarding.faceOptIn")} />
            <span style={{ fontSize: "var(--text-body-sm)", color: "var(--th-text-3)" }}>{t("onboarding.faceOptIn")}</span>
            <span style={{ fontSize: "var(--text-caption)", color: "var(--th-text-4)" }}>{t("onboarding.deleteAnytime")}</span>
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: "var(--space-2)", justifyContent: "space-between" }}>
        <Button variant="ghost" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>{t("onboarding.back")}</Button>
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <Button variant="ghost" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>{t("onboarding.skip")}</Button>
          <Button variant="primary" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
            {step === STEPS.length - 1 ? t("onboarding.finish") : t("onboarding.next")}
          </Button>
        </div>
      </div>
    </GlassCard>
  );
}
