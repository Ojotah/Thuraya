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
import { deriveSettings, readSetting, buildPatch, settingLabelKey, type SettingDescriptor } from "../../src/lib/settingsSchema.ts";

const MODES: FidelityMode[] = ["auto", "low", "medium", "high", "ultra"];
const NUMERALS_KEY = "thuraya.numerals";
const CONTRAST_KEY = "thuraya.contrast";
const REDUCED_MOTION_KEY = "thuraya.reducedMotion";
type NumeralsSetting = "auto" | "arabic" | "western";

// Phase 5: the config-authoritative settings are DERIVED from the frozen schema (1:1, no
// hand-list). The crafted quick-controls above give instant client effect for a few keys; the
// rest render from this derivation and persist through set-config. Skip the keys the quick
// controls already own to avoid duplicate rows.
const CRAFTED_PATHS = new Set(["language.primary", "language.numerals", "fidelity.mode"]);
const DERIVED = deriveSettings().filter((d) => !CRAFTED_PATHS.has(d.path.join(".")));

export function SettingsPanel(): React.ReactElement {
  const { lang, setLang, t } = useI18n();
  const { deviceClass, reportFidelity, token, setToken, status, wsUrl, setWsUrl, setConfig, daemonConfig } = useWs();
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
    // Phase 5: restore persisted contrast + reduced-motion so they survive a reload.
    const c = window.localStorage.getItem(CONTRAST_KEY) === "1";
    setContrast(c);
    document.documentElement.dataset.contrast = c ? "high" : "normal";
    const rm = window.localStorage.getItem(REDUCED_MOTION_KEY) === "1";
    setReducedMotion(rm);
    if (rm) setSkyReducedMotion(true);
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
    setConfig(buildPatch({ path: ["fidelity", "mode"], type: "enum" }, m)); // config-authoritative too
  };

  const applyNumerals = (n: NumeralsSetting) => {
    setNumerals(n);
    window.localStorage.setItem(NUMERALS_KEY, n);
    setConfig(buildPatch({ path: ["language", "numerals"], type: "enum" }, n));
  };

  const applyLang = (l: Lang) => {
    setLang(l);
    setConfig(buildPatch({ path: ["language", "primary"], type: "string" }, l));
  };

  const toggleContrast = (v: boolean) => {
    setContrast(v);
    document.documentElement.dataset.contrast = v ? "high" : "normal";
    window.localStorage.setItem(CONTRAST_KEY, v ? "1" : "0");
  };

  const toggleReducedMotion = (v: boolean) => {
    setReducedMotion(v);
    setSkyReducedMotion(v);
    window.localStorage.setItem(REDUCED_MOTION_KEY, v ? "1" : "0");
  };

  // Phase 5: write one schema-derived config key through set-config (validated daemon-side).
  const writeDerived = (d: SettingDescriptor, value: unknown) => {
    if (d.path[1] === "reducedAudio") window.localStorage.setItem("thuraya.reducedAudio", value ? "1" : "0");
    setConfig(buildPatch(d, value));
  };

  return (
    <GlassCard
      as="section"
      deep
      className="th-enter-settle"
      style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "420px" }}
    >
      <header
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-2)",
          padding: "var(--space-3) var(--space-4)",
          borderBlockEnd: "1px solid var(--th-border)",
        }}
      >
        <span aria-hidden style={{ color: "var(--th-gold)", textShadow: "0 0 10px rgba(212,161,58,.8)", fontSize: "13px" }}>
          &#10022;
        </span>
        <span style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-body-lg)", fontWeight: "var(--weight-semibold)" }}>
          {t("settings.title")}
        </span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--text-faint)" }}>
          SYSTEM &middot; SETTINGS
        </span>
      </header>

      <div
        className="th-scroll"
        style={{ flex: 1, minBlockSize: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-5)", padding: "var(--space-4)" }}
      >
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
            onChange={(v) => applyLang(v as Lang)}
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

        {/* Phase 5: config-authoritative settings, DERIVED 1:1 from the frozen schema. Every
            control below maps to exactly one config key and persists through set-config. */}
        <section style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
          <span style={{ fontSize: "16px", fontWeight: 600 }}>{t("settings.systemSection")}</span>
          {DERIVED.map((d) => (
            <DerivedControl key={d.path.join(".")} d={d} value={readSetting(daemonConfig as Record<string, unknown> | null, d)} onChange={(v) => writeDerived(d, v)} />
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

/** One schema-derived control (enum → segmented/select, boolean → switch, number/string →
 *  input). Label + description come from i18n keyed by the config path. */
function DerivedControl({ d, value, onChange }: { d: SettingDescriptor; value: unknown; onChange: (v: unknown) => void }): React.ReactElement {
  const { t } = useI18n();
  const label = t(settingLabelKey(d));
  const row = (control: React.ReactNode) => (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)" }}>
      <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <span style={{ fontSize: "14px" }}>{label}</span>
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--text-faint)" }}>{d.path.join(".")}</span>
      </div>
      {control}
    </div>
  );

  if (d.type === "boolean") {
    return row(<Switch checked={!!value} onChange={(v) => onChange(v)} label={label} />);
  }
  if (d.type === "enum" && d.enum) {
    if (d.enum.length <= 3) return row(<Segmented options={d.enum.map((e) => ({ value: e, label: t(`settings.opt.${e}`) !== `settings.opt.${e}` ? t(`settings.opt.${e}`) : e }))} value={String(value ?? d.enum[0])} onChange={(v) => onChange(v)} size="s" />);
    return row(<Select aria-label={label} value={String(value ?? d.enum[0])} onChange={(e) => onChange(e.target.value)} options={d.enum.map((e) => ({ value: e, label: e }))} />);
  }
  if (d.type === "number") {
    return row(<Input type="number" value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} style={{ width: "120px" }} />);
  }
  return row(<Input value={value == null ? "" : String(value)} onChange={(e) => onChange(e.target.value)} style={{ width: "160px" }} />);
}
