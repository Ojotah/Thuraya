"use client";
// Settings surface (S-74, design-system.md §2.9, D24): fidelity/language/numerals/high-contrast/
// reduced-motion + a read-only model row + collapsed advanced pinning, plus the kept WS URL/token
// plumbing. Rewritten in place — keeps the existing ws/prop contract (reportFidelity, setToken,
// setWsUrl) untouched.
import { useEffect, useState } from "react";
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n, type Lang } from "../../src/i18n/index.tsx";
import {
  detectFidelityTier,
  loadFidelityMode,
  saveFidelityMode,
  resolveFidelityTier,
  applyFidelity,
  type FidelityMode,
} from "../../src/lib/fidelity.ts";
import { setSkyReducedMotion } from "../../src/lib/sky/react.tsx";
import { GlassCard, Segmented, Switch, Select, Button, Input, Icon } from "./ui/index.ts";

const MODES: FidelityMode[] = ["auto", "low", "medium", "high", "ultra"];
const NUMERALS_KEY = "thuraya.numerals";
type NumeralsSetting = "auto" | "arabic" | "western";

// Static sample models list (D24: model registry read-channel is a future concern; this is a
// compact read-only row, not a picker).
const SAMPLE_MODELS = [
  { id: "claude-opus", label: "Claude Opus", local: false },
  { id: "local-llama", label: "Llama (local)", local: true },
];

export function SettingsPanel(): React.ReactElement {
  const { lang, setLang, t } = useI18n();
  const { deviceClass, reportFidelity, token, setToken, status, wsUrl, setWsUrl } = useWs();
  const [mode, setMode] = useState<FidelityMode>("auto");
  const [tokenInput, setTokenInput] = useState("");
  const [urlInput, setUrlInput] = useState("");
  const [numerals, setNumerals] = useState<NumeralsSetting>("auto");
  const [contrast, setContrast] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(false); // camera defaults OFF → shows the alert state

  useEffect(() => setMode(loadFidelityMode()), []);
  useEffect(() => setTokenInput(token), [token]);
  useEffect(() => setUrlInput(wsUrl), [wsUrl]);
  useEffect(() => {
    const stored = window.localStorage.getItem(NUMERALS_KEY);
    if (stored === "auto" || stored === "arabic" || stored === "western") setNumerals(stored);
    setContrast(document.documentElement.dataset.contrast === "high");
  }, []);

  const detected = deviceClass ? detectFidelityTier(deviceClass) : null;
  const resolved = deviceClass ? resolveFidelityTier(mode, deviceClass) : detected;

  useEffect(() => {
    if (deviceClass && resolved) {
      applyFidelity(resolved);
      reportFidelity(mode, resolved);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, deviceClass]);

  const applyMode = (m: FidelityMode) => {
    setMode(m);
    saveFidelityMode(m);
  };

  const applyNumerals = (n: NumeralsSetting) => {
    setNumerals(n);
    window.localStorage.setItem(NUMERALS_KEY, n);
  };

  const toggleContrast = (v: boolean) => {
    setContrast(v);
    document.documentElement.dataset.contrast = v ? "high" : "normal";
  };

  const toggleReducedMotion = (v: boolean) => {
    setReducedMotion(v);
    setSkyReducedMotion(v);
  };

  return (
    <GlassCard as="section" deep style={{ maxWidth: "720px", padding: "var(--space-6)" }}>
      <h2 style={{ margin: "0 0 var(--space-5) 0", fontSize: "var(--text-title)" }}>{t("settings.title")}</h2>

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-5)" }}>
        {/* Fidelity tier */}
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: "var(--space-3)" }}>
            <span style={{ fontSize: "16px", fontWeight: 600 }}>{t("settings.fidelity")}</span>
            <span style={{ fontSize: "12px", color: "var(--text-faint)" }}>{t("settings.perDevice")}</span>
          </div>
          <Segmented
            options={MODES.map((m) => ({ value: m, label: t(`fidelityMode_${m}`) + (m === "auto" ? " ✦" : "") }))}
            value={mode}
            onChange={applyMode}
          />
          <p style={{ margin: 0, fontSize: "13px", lineHeight: 1.7, color: "var(--text-tertiary)" }}>
            {t(`settings.fidelityDesc_${mode}`)}
          </p>
          {detected && mode === "auto" && (
            <p style={{ margin: 0, fontSize: "12px", color: "var(--text-faint)" }}>
              {t("detectedTier")}: {t(`fidelityMode_${detected}`)}
            </p>
          )}
        </section>

        <div style={{ height: "1px", background: "var(--border-subtle)" }} />

        {/* Language */}
        <section style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
            <span style={{ fontSize: "16px", fontWeight: 600 }}>{t("settings.language")}</span>
            <span style={{ fontSize: "12.5px", color: "var(--text-faint)" }}>{t("shell.command")}</span>
          </div>
          <Segmented
            options={[
              { value: "ar", label: "العربية" },
              { value: "en", label: "English" },
            ]}
            value={lang}
            onChange={(v) => setLang(v as Lang)}
          />
        </section>

        <div style={{ height: "1px", background: "var(--border-subtle)" }} />

        {/* Numerals */}
        <section style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)" }}>
          <span style={{ fontSize: "16px", fontWeight: 600 }}>{t("settings.numerals")}</span>
          <Select
            aria-label={t("settings.numerals")}
            value={numerals}
            onChange={(e) => applyNumerals(e.target.value as NumeralsSetting)}
            options={[
              { value: "auto", label: t("settings.numerals_auto") },
              { value: "arabic", label: t("settings.numerals_arabic") },
              { value: "western", label: t("settings.numerals_western") },
            ]}
          />
        </section>

        <div style={{ height: "1px", background: "var(--border-subtle)" }} />

        {/* High contrast + reduced motion */}
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)" }}>
            <span style={{ fontSize: "14px" }}>{t("settings.contrast")}</span>
            <Switch checked={contrast} onChange={toggleContrast} label={t("settings.contrast")} />
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)" }}>
            <span style={{ fontSize: "14px" }}>{t("settings.reducedMotion")}</span>
            <Switch checked={reducedMotion} onChange={toggleReducedMotion} label={t("settings.reducedMotion")} />
          </div>
        </section>

        <div style={{ height: "1px", background: "var(--border-subtle)" }} />

        {/* Sensors (S-28 / D24): mic + camera switches; camera OFF surfaces the alert state. */}
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <span style={{ fontSize: "16px", fontWeight: 600 }}>{t("sensorTitle")}</span>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <Icon name={micOn ? "mic" : "mic-off"} size={17} style={{ color: micOn ? "var(--th-gold)" : "var(--th-text-4)" }} />
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "14px" }}>{t("sensors.mic")}</span>
                <span style={{ fontSize: "12px", color: micOn ? "var(--th-text-4)" : "var(--th-tier3-text)" }}>{micOn ? t("sensors.live") : t("sensors.muted")}</span>
              </div>
            </div>
            <Switch checked={micOn} onChange={setMicOn} label={t("sensors.mic")} />
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <Icon name="camera" size={17} style={{ color: cameraOn ? "var(--th-gold)" : "var(--th-tier3)" }} />
              <div style={{ display: "flex", flexDirection: "column" }}>
                <span style={{ fontSize: "14px", color: cameraOn ? "var(--text-primary)" : "var(--th-tier3-text)" }}>{t("sensors.camera")}</span>
                <span style={{ fontSize: "12px", color: cameraOn ? "var(--th-text-4)" : "var(--th-tier3-icon)" }}>{cameraOn ? t("sensors.live") : t("sensors.cameraOff")}</span>
              </div>
            </div>
            <Switch checked={cameraOn} onChange={setCameraOn} label={t("sensors.camera")} />
          </div>
        </section>

        <div style={{ height: "1px", background: "var(--border-subtle)" }} />

        {/* Model (compact, read-only) */}
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <span style={{ fontSize: "16px", fontWeight: 600 }}>{t("settings.model")}</span>
          {SAMPLE_MODELS.map((m) => (
            <div key={m.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "13px" }}>
              <span style={{ color: m.local ? "var(--th-success-hi)" : "var(--text-secondary)" }}>{m.label}</span>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--text-faint)" }}>
                {m.local ? "local" : "cloud"}
              </span>
            </div>
          ))}
        </section>

        {/* Advanced per-axis pinning (design-static, D24) */}
        <details open={advancedOpen} onToggle={(e) => setAdvancedOpen((e.target as HTMLDetailsElement).open)}>
          <summary style={{ cursor: "pointer", fontSize: "13px", color: "var(--text-tertiary)" }}>{t("settings.advanced")}</summary>
          <div style={{ marginTop: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            {(["sky", "presence", "widgets"] as const).map((axis) => (
              <div key={axis} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12.5px" }}>
                <span style={{ color: "var(--text-tertiary)" }}>{axis}</span>
                <Select
                  aria-label={axis}
                  defaultValue="auto"
                  options={[{ value: "auto", label: t("fidelityMode_auto") }, ...MODES.slice(1).map((m) => ({ value: m, label: t(`fidelityMode_${m}`) }))]}
                />
              </div>
            ))}
          </div>
        </details>

        {status === "auth-failed" && (
          <>
            <div style={{ height: "1px", background: "var(--border-subtle)" }} />
            <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
              <label htmlFor="token-input" style={{ fontSize: "14px" }}>{t("tokenPrompt")}</label>
              <div style={{ display: "flex", gap: "var(--space-2)" }}>
                <Input id="token-input" value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} style={{ flex: 1 }} />
                <Button variant="secondary" onClick={() => setToken(tokenInput)}>{t("tokenSubmit")}</Button>
              </div>
            </section>
          </>
        )}

        <details>
          <summary style={{ cursor: "pointer", fontSize: "13px", color: "var(--text-tertiary)" }}>{t("settings.wsUrl")}</summary>
          <div style={{ marginTop: "var(--space-2)", display: "flex", gap: "var(--space-2)" }}>
            <Input value={urlInput} onChange={(e) => setUrlInput(e.target.value)} style={{ flex: 1 }} />
            <Button variant="secondary" onClick={() => setWsUrl(urlInput)}>{t("settings.wsApply")}</Button>
          </div>
        </details>
      </div>
    </GlassCard>
  );
}
