"use client";
// Phase-5 gallery (S-84) — the demonstration surface: every inventory group rendered with live
// toggles for language (ar/en), fidelity tier, high-contrast, and reduced-motion. This is how
// the P5 §17.1 "full inventory designed, in RTL+LTR, per fidelity tier" criterion is shown.
import { useEffect, useState, type ReactNode } from "react";
import { I18nProvider, useI18n } from "../../src/i18n/index.tsx";
import { WsProvider } from "../../src/lib/ws.tsx";
import { FusionProvider } from "../../src/perception/react.tsx";
import { applyFidelity, type FidelityTier } from "../../src/lib/fidelity.ts";
import { setSkyReducedMotion } from "../../src/lib/sky/react.tsx";

import { ToastProvider, useToast } from "../components/ui/Toast.tsx";
import { Button } from "../components/ui/Button.tsx";
import { GlassCard } from "../components/ui/GlassCard.tsx";
import { Segmented } from "../components/ui/Segmented.tsx";
import { Switch } from "../components/ui/Switch.tsx";
import { TierBadge } from "../components/ui/TierBadge.tsx";
import { Chip } from "../components/ui/Chip.tsx";
import { ModalityTag } from "../components/ui/ModalityTag.tsx";
import { Input } from "../components/ui/Input.tsx";
import { SearchPill } from "../components/ui/SearchPill.tsx";
import { Checkbox } from "../components/ui/Checkbox.tsx";
import { Slider } from "../components/ui/Slider.tsx";
import { ProgressBar } from "../components/ui/ProgressBar.tsx";
import { Spinner } from "../components/ui/Spinner.tsx";
import { Skeleton } from "../components/ui/Skeleton.tsx";
import { CountdownRing } from "../components/ui/CountdownRing.tsx";
import { Icon } from "../components/ui/icons.tsx";

import { PresenceStrip } from "../components/presence/PresenceStrip.tsx";
import { Loader } from "../components/presence/Loader.tsx";

import { VisualizationView } from "../components/widgets/VisualizationView.tsx";
import { visualizationFixtures } from "../components/widgets/fixtures.ts";

import { TierNotice } from "../components/confirm/TierNotice.tsx";
import { UndoBanner } from "../components/confirm/UndoBanner.tsx";

import { ImageViewer } from "../components/viewers/ImageViewer.tsx";
import { AudioPlayer } from "../components/viewers/AudioPlayer.tsx";
import { CodeViewer } from "../components/viewers/CodeViewer.tsx";
import { BinaryCard } from "../components/viewers/BinaryCard.tsx";
import { LoadingState, UnsupportedState, CorruptedState } from "../components/viewers/DegradedStates.tsx";

import FileBrowser from "../components/files/FileBrowser.tsx";

import { Clock } from "../components/widgets-ambient/Clock.tsx";
import { Weather } from "../components/widgets-ambient/Weather.tsx";
import { Vitals } from "../components/widgets-ambient/Vitals.tsx";
import { Todos } from "../components/widgets-ambient/Todos.tsx";

import { BrowserStar } from "../components/web/BrowserStar.tsx";
import { Launcher } from "../components/control/Launcher.tsx";
import { InstallFlow } from "../components/control/InstallFlow.tsx";
import { ModelPicker } from "../components/models/ModelPicker.tsx";
import { BudgetBoard } from "../components/models/BudgetBoard.tsx";
import { TerminalStar } from "../components/terminal/TerminalStar.tsx";
import { DiffStar } from "../components/terminal/DiffStar.tsx";

import { VoiceSurface } from "../components/future/VoiceSurface.tsx";
import { CameraArView } from "../components/future/CameraArView.tsx";
import { GestureHud } from "../components/future/GestureHud.tsx";
import { Onboarding } from "../components/future/Onboarding.tsx";
import { AuditView } from "../components/timeline/AuditView.tsx";
import { NotificationCenter } from "../components/notify/NotificationCenter.tsx";

import { SettingsPanel } from "../components/SettingsPanel.tsx";
import { SensorPanel } from "../components/SensorPanel.tsx";

export default function GalleryPage() {
  return (
    <I18nProvider>
      <WsProvider>
        <ToastProvider>
          <FusionProvider>
            <Gallery />
          </FusionProvider>
        </ToastProvider>
      </WsProvider>
    </I18nProvider>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} style={{ display: "flex", flexDirection: "column", gap: "var(--space-4)", scrollMarginBlockStart: "88px" }}>
      <h2 style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-display-sm)" }}>{title}</h2>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-5)", alignItems: "flex-start" }}>{children}</div>
    </section>
  );
}

function Cell({ label, children, w }: { label: string; children: ReactNode; w?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", inlineSize: w ? `${w}px` : undefined }}>
      <span className="th-overline">{label}</span>
      {children}
    </div>
  );
}

function Gallery() {
  const { t, lang, setLang } = useI18n();
  const { push } = useToast();
  const [fidelity, setFidelity] = useState<FidelityTier>("high");
  const [contrast, setContrast] = useState(false);
  const [reduced, setReduced] = useState(false);
  const now = useState(() => Date.now())[0];

  useEffect(() => { applyFidelity(fidelity); }, [fidelity]);
  useEffect(() => { document.documentElement.dataset.contrast = contrast ? "high" : ""; }, [contrast]);
  useEffect(() => { setSkyReducedMotion(reduced ? true : null); }, [reduced]);

  return (
    <div style={{ minBlockSize: "100vh", background: "var(--th-bg-page)" }}>
      {/* control bar */}
      <header style={{ position: "sticky", insetBlockStart: 0, zIndex: 90, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--space-4)", padding: "var(--space-3) var(--space-6)", background: "var(--th-scrim-4)", backdropFilter: "blur(var(--glass-blur))", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span className="th-gold-text" style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-title)" }}>الثريّا · Gallery</span>
        <Segmented size="s" value={lang} onChange={(v) => setLang(v as "ar" | "en")} options={[{ value: "ar", label: "العربية" }, { value: "en", label: "English" }]} />
        <Segmented size="s" value={fidelity} onChange={(v) => setFidelity(v as FidelityTier)} options={[{ value: "low", label: t("fidelityMode_low") }, { value: "medium", label: t("fidelityMode_medium") }, { value: "high", label: t("fidelityMode_high") }, { value: "ultra", label: t("fidelityMode_ultra") }]} />
        <label style={{ display: "flex", gap: "var(--space-2)", alignItems: "center", fontSize: "var(--text-body-sm)" }}>{t("settings.contrast")}<Switch checked={contrast} onChange={setContrast} /></label>
        <label style={{ display: "flex", gap: "var(--space-2)", alignItems: "center", fontSize: "var(--text-body-sm)" }}>{t("settings.reducedMotion")}<Switch checked={reduced} onChange={setReduced} /></label>
      </header>

      <main style={{ maxInlineSize: "var(--container-max)", marginInline: "auto", padding: "var(--space-8) var(--space-6) var(--space-24)", display: "flex", flexDirection: "column", gap: "var(--space-16)" }}>
        <Section id="foundations" title="A · Foundations">
          <Cell label="Pleiades presence — 7 states"><PresenceStrip /></Cell>
        </Section>

        <Section id="primitives" title="B · Primitives">
          <Cell label="Buttons — roles / sizes / states"><div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
            <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap", alignItems: "center" }}><Button variant="primary">{t("chat.send")}</Button><Button variant="secondary">{t("onboarding.next")}</Button><Button variant="ghost">{t("onboarding.skip")}</Button><Button variant="danger">{t("tier3.confirm")}</Button><Button variant="critical">{t("tier4.done")}</Button></div>
            <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap", alignItems: "center" }}><Button variant="primary" size="s">S</Button><Button variant="primary" size="m">M</Button><Button variant="primary" size="l">L</Button><Button variant="secondary" size="icon"><Icon name="focus" size={16} /></Button><Button variant="primary" disabled>{t("onboarding.skip")}</Button><Button variant="primary" loading>{t("loader.working")}</Button></div>
          </div></Cell>
          <Cell label="Tier badges"><div style={{ display: "flex", gap: "var(--space-2)" }}><TierBadge tier="read" /><TierBadge tier="reversible" /><TierBadge tier="destructive" /><TierBadge tier="system" /></div></Cell>
          <Cell label="Modality tags"><div style={{ display: "flex", gap: "var(--space-2)" }}><ModalityTag modality="voice" /><ModalityTag modality="gesture" /><ModalityTag modality="text" /><ModalityTag modality="vision" /></div></Cell>
          <Cell label="Chips"><div style={{ display: "flex", gap: "var(--space-2)" }}><Chip focused>Vega</Chip><Chip tone="gold">Altair</Chip><Chip tone="danger">Algol</Chip></div></Cell>
          <Cell label="Inputs" w={240}><div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}><Input placeholder={t("chat.placeholder")} /><SearchPill placeholder={t("files.search")} hint="⌘K" /></div></Cell>
          <Cell label="Controls" w={240}><div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}><Switch checked onChange={() => {}} /><Checkbox checked onChange={() => {}} label={t("mobile.approve")} /><Slider value={62} onChange={() => {}} /></div></Cell>
          <Cell label="Progress / spinners" w={240}><div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}><ProgressBar value={0.62} /><ProgressBar indeterminate /><div style={{ display: "flex", gap: "var(--space-3)" }}><Spinner /><Spinner thuraya /><CountdownRing progress={0.6} /></div></div></Cell>
          <Cell label="Skeleton" w={240}><Skeleton lines={3} /></Cell>
          <Cell label="Toast"><Button variant="secondary" onClick={() => push("success", t("toast.success"))}>{t("toast.success")}</Button></Cell>
        </Section>

        <Section id="loaders" title="E · Loader (elapsed + ETA)">
          <Cell label="Universal loader (ETA)" w={420}><Loader startedAt={now - 154000} etaSeconds={200} /></Cell>
          <Cell label="Loader (indeterminate)" w={420}><Loader startedAt={now - 41000} etaSeconds={null} /></Cell>
        </Section>

        <Section id="permissions" title="C · Permission tiers">
          <Cell label="Tier 1 notice" w={360}><TierNotice request={{ requestId: "demo1", request: { tool: "read_file", tier: "read", summary: t("tier1.logged"), requiresPassphrase: false } }} onDone={() => {}} /></Cell>
          <Cell label="Tier 2 undo" w={360}><UndoBanner request={{ tool: "write_file", tier: "reversible", summary: t("tier2.title"), requiresPassphrase: false }} requestId="demo2" onRespond={() => {}} /></Cell>
          <p className="muted" style={{ inlineSize: "100%" }}>Tier 3 / Tier 4 / cost / script dialogs are modal — drive them from the live shell via a destructive tool call.</p>
        </Section>

        <Section id="widgets" title="F · Visualization widgets (from envelopes)">
          {Object.entries(visualizationFixtures).map(([type, viz]) => (
            <Cell key={type} label={type} w={360}><VisualizationView visualization={viz} /></Cell>
          ))}
        </Section>

        <Section id="viewers" title="G · File & media viewers">
          <Cell label="Image" w={360}><ImageViewer src="/assets/poster-gold-night.png" filename="nebula.png" sizeLabel="2.4MB" /></Cell>
          <Cell label="Audio" w={360}><AudioPlayer /></Cell>
          <Cell label="Code" w={360}><CodeViewer /></Cell>
          <Cell label="Binary" w={360}><BinaryCard filename="firmware.bin" sizeLabel="8.1MB" /></Cell>
          <Cell label="Loading" w={280}><LoadingState /></Cell>
          <Cell label="Unsupported" w={280}><UnsupportedState /></Cell>
          <Cell label="Corrupted" w={280}><CorruptedState /></Cell>
        </Section>

        <Section id="files" title="H · File browser"><FileBrowser /></Section>

        <Section id="ambient" title="J · Ambient widgets">
          <Cell label="Clock" w={240}><Clock /></Cell>
          <Cell label="Weather" w={240}><Weather /></Cell>
          <Cell label="Vitals" w={240}><Vitals /></Cell>
          <Cell label="Todos" w={240}><Todos /></Cell>
        </Section>

        <Section id="web-control" title="K · Web / control / models">
          <Cell label="Browser" w={520}><BrowserStar id="gallery-browser" /></Cell>
          <Cell label="Launcher" w={360}><Launcher /></Cell>
          <Cell label="Install flow" w={360}><InstallFlow /></Cell>
          <Cell label="Model picker" w={360}><ModelPicker /></Cell>
          <Cell label="Budget" w={360}><BudgetBoard /></Cell>
        </Section>

        <Section id="terminal" title="I · Developer terminal">
          <Cell label="Terminal" w={520}><TerminalStar /></Cell>
          <Cell label="Diff" w={520}><DiffStar /></Cell>
        </Section>

        <Section id="settings" title="L · Settings & sensors">
          <Cell label="Settings" w={360}><SettingsPanel /></Cell>
          <Cell label="Sensors" w={360}><SensorPanel /></Cell>
        </Section>

        <Section id="future" title="M · Mobile & design-only surfaces">
          <Cell label="Voice [design-only]" w={480}><VoiceSurface /></Cell>
          <Cell label="Camera / AR [design-only]" w={520}><CameraArView /></Cell>
          <Cell label="Gesture [design-only]" w={480}><GestureHud /></Cell>
          <Cell label="Onboarding [design-only]" w={520}><Onboarding /></Cell>
          <Cell label="Timeline / audit" w={560}><AuditView /></Cell>
          <Cell label="Notifications" w={360}><NotificationCenter /></Cell>
          <p className="muted" style={{ inlineSize: "100%" }}>Mobile companion: open the app with a mobile device profile (or localStorage) to see the phone shell.</p>
        </Section>
      </main>
    </div>
  );
}
