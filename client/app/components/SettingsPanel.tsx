"use client";
import { useEffect, useState } from "react";
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n, type Lang } from "../../src/i18n/index.tsx";
import { detectFidelityTier, loadFidelityMode, saveFidelityMode, resolveFidelityTier, type FidelityMode } from "../../src/lib/fidelity.ts";

const MODES: FidelityMode[] = ["auto", "low", "medium", "high", "ultra"];

export function SettingsPanel() {
  const { lang, setLang, t } = useI18n();
  const { deviceClass, reportFidelity, token, setToken, status, wsUrl, setWsUrl } = useWs();
  const [mode, setMode] = useState<FidelityMode>("auto");
  const [tokenInput, setTokenInput] = useState("");
  const [urlInput, setUrlInput] = useState("");

  useEffect(() => setMode(loadFidelityMode()), []);
  useEffect(() => setTokenInput(token), [token]);
  useEffect(() => setUrlInput(wsUrl), [wsUrl]);

  const detected = deviceClass ? detectFidelityTier(deviceClass) : null;
  const resolved = deviceClass ? resolveFidelityTier(mode, deviceClass) : null;

  useEffect(() => {
    if (deviceClass && resolved) reportFidelity(mode, resolved);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, deviceClass]);

  const applyMode = (m: FidelityMode) => {
    setMode(m);
    saveFidelityMode(m);
  };

  return (
    <section className="panel" aria-label={t("settingsTitle")}>
      <h2>{t("settingsTitle")}</h2>

      <div className="field-row">
        <label htmlFor="lang-select">{t("languageLabel")}</label>
        <select id="lang-select" value={lang} onChange={(e) => setLang(e.target.value as Lang)}>
          <option value="ar">العربية</option>
          <option value="en">English</option>
        </select>
      </div>

      <div className="field-row">
        <label htmlFor="fidelity-select">{t("fidelityLabel")}</label>
        <select id="fidelity-select" value={mode} onChange={(e) => applyMode(e.target.value as FidelityMode)}>
          {MODES.map((m) => (
            <option key={m} value={m}>
              {t(`fidelityMode_${m}`)}
            </option>
          ))}
        </select>
        {detected && (
          <span className="muted">
            ({t("detectedTier")}: {t(`fidelityMode_${detected}`)})
          </span>
        )}
      </div>

      {status === "auth-failed" && (
        <div className="field-row">
          <label htmlFor="token-input">{t("tokenPrompt")}</label>
          <input id="token-input" value={tokenInput} onChange={(e) => setTokenInput(e.target.value)} />
          <button className="secondary" onClick={() => setToken(tokenInput)}>
            {t("tokenSubmit")}
          </button>
        </div>
      )}

      <details>
        <summary className="muted">{t("wsUrlLabel")}</summary>
        <div className="field-row">
          <input value={urlInput} onChange={(e) => setUrlInput(e.target.value)} />
          <button className="secondary" onClick={() => setWsUrl(urlInput)}>
            {t("tokenSubmit")}
          </button>
        </div>
      </details>
    </section>
  );
}
