"use client";
// The Sky Shell (S-29) — the client's home: a night sky you navigate. Real interaction model:
//  • stars belong to a sky; you CREATE them (＋ menu), MOVE them (drag, physical coords so RTL
//    isn't inverted), RAISE them to the front on touch, DIM them to a dormant chip, or CLOSE
//    (delete) them (collapse to a point of light).
//  • skies are created/switched/deleted; each sky owns its own stars.
// Chat/confirm/live widgets come from the ws context (daemon). Everything spatial is client state.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { SkyCanvas, Pleiades } from "../../../src/lib/sky/react.tsx";
import { assignStarName, type StarName } from "../../../src/lib/starNames.ts";
import { StarWindow, type StarGeometry, type StarDepth, type SnapLine } from "./StarWindow.tsx";
import { ConstellationLayer, type StarPoint } from "./ConstellationLayer.tsx";
import { SkySwitcher, type SkyTab } from "./SkySwitcher.tsx";
import { Overview, type OverviewSky } from "./Overview.tsx";
import { EmptySky } from "./EmptySky.tsx";
import { DormantChips, type DormantStar } from "./DormantChips.tsx";
import { ActingFlare, type ActingFlareHandle } from "./ActingFlare.tsx";
import { Hud } from "./Hud.tsx";
import { SkyNamePill } from "./SkyNamePill.tsx";
import ChatStar from "../chat/ChatStar.tsx";
import { Gauges } from "../widgets/Gauges.tsx";
import { VisualizationView } from "../widgets/VisualizationView.tsx";
import { gaugesFixture, planFlowFixture } from "../widgets/fixtures.ts";
import FileBrowser from "../files/FileBrowser.tsx";
import { TerminalStar } from "../terminal/TerminalStar.tsx";
import { BrowserStar } from "../web/BrowserStar.tsx";
import { Button } from "../ui/Button.tsx";
import { Icon, type IconName } from "../ui/icons.tsx";
import { GlassCard } from "../ui/GlassCard.tsx";

type StarKind = "chat" | "vitals" | "plan" | "note" | "files" | "terminal" | "browser";

interface StarState {
  uid: string;
  kind: StarKind;
  name: StarName;
  role: string;
  geometry: StarGeometry;
  depth: StarDepth;
  z: number;
  skyId: string;
  reopenToken: number;
  closing: boolean;
  hidden: boolean;
  flashing: boolean;
  note?: string;
}

const KIND_META: Record<StarKind, { role: string; w: number; h: number; icon: IconName; labelKey: string }> = {
  chat: { role: "CHAT", w: 380, h: 440, icon: "keyboard", labelKey: "chat.assistant" },
  vitals: { role: "VITALS", w: 300, h: 260, icon: "focus", labelKey: "widgets.gauges" },
  plan: { role: "PLAN", w: 360, h: 240, icon: "list-tree", labelKey: "widgets.plan" },
  note: { role: "NOTE", w: 260, h: 200, icon: "file-text", labelKey: "widgets.media" },
  files: { role: "FILES", w: 600, h: 420, icon: "folder", labelKey: "files.title" },
  terminal: { role: "TERMINAL", w: 560, h: 360, icon: "terminal", labelKey: "terminal.title" },
  browser: { role: "BROWSER", w: 600, h: 440, icon: "search", labelKey: "web.title" },
};
const CREATE_KINDS: StarKind[] = ["chat", "vitals", "plan", "note", "files", "terminal", "browser"];

let uidSeq = 0;
const nextUid = () => `star-${uidSeq++}`;

export function SkyShell(): React.ReactElement {
  const { t, num, setLang, lang } = useI18n();
  const { skyId, resumed, historyLength, turnActive, turnError } = useWs();

  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frame, setFrame] = useState({ w: 1200, h: 800 });
  const topZ = useRef(10);
  const skyCounter = useRef(3);

  const [skies, setSkies] = useState<SkyTab[]>([
    { id: "a", label: "SKY-01" },
    { id: "b", label: "SKY-02" },
    { id: "c", label: "SKY-03" },
  ]);
  const [activeSky, setActiveSky] = useState("a");
  const [stars, setStars] = useState<StarState[]>(() => seedStars());
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overview, setOverview] = useState(false);
  const [hud, setHud] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const flareRef = useRef<ActingFlareHandle | null>(null);

  function seedStars(): StarState[] {
    const taken = new Set<string>();
    const mk = (kind: StarKind, x: number, y: number, depth: StarDepth): StarState => {
      const name = assignStarName(taken);
      taken.add(name.latin);
      return { uid: nextUid(), kind, name, role: KIND_META[kind].role, geometry: { x, y, w: KIND_META[kind].w, h: KIND_META[kind].h }, depth, z: ++topZ.current, skyId: "a", reopenToken: 0, closing: false, hidden: false, flashing: false };
    };
    return [mk("chat", 60, 96, 3), mk("vitals", 520, 130, 2), mk("plan", 320, 470, 1)];
  }

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    // Never accept a degenerate 0×0 measurement (pre-layout, or a headless/detached frame) —
    // it would collapse the drag clamp and pin every star to the origin. Keep the last good size.
    const measure = () => {
      const w = el.clientWidth, h = el.clientHeight;
      if (w > 0 && h > 0) setFrame({ w, h });
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);

  // ── mutations ──────────────────────────────────────────────────────────────
  const raise = useCallback((uid: string) => {
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, z: ++topZ.current } : s)));
  }, []);
  const move = useCallback((uid: string, geo: StarGeometry) => {
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, geometry: geo } : s)));
  }, []);
  const hide = useCallback((uid: string) => setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, hidden: true } : s))), []);
  const reopen = useCallback((uid: string) => {
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, hidden: false, z: ++topZ.current, reopenToken: s.reopenToken + 1 } : s)));
  }, []);
  const closeStar = useCallback((uid: string) => {
    // collapse to a point of light, then DELETE it from the sky (real removal).
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, closing: true } : s)));
    setTimeout(() => setStars((xs) => xs.filter((s) => s.uid !== uid)), 340);
  }, []);
  const setNote = useCallback((uid: string, text: string) => {
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, note: text } : s)));
  }, []);

  const createStar = useCallback((kind: StarKind) => {
    setCreateOpen(false);
    setStars((xs) => {
      const inSky = xs.filter((s) => s.skyId === activeSky);
      const taken = new Set(inSky.map((s) => s.name.latin));
      const name = assignStarName(taken);
      const n = inSky.length;
      const meta = KIND_META[kind];
      const x = Math.min(80 + n * 40, Math.max(40, frame.w - meta.w - 40));
      const y = Math.min(90 + n * 34, Math.max(40, frame.h - 120));
      const depth: StarDepth = ((n % 3) + 1) as StarDepth;
      return [...xs, { uid: nextUid(), kind, name, role: meta.role, geometry: { x, y, w: meta.w, h: meta.h }, depth, z: ++topZ.current, skyId: activeSky, reopenToken: 1, closing: false, hidden: false, flashing: false, note: kind === "note" ? "" : undefined }];
    });
  }, [activeSky, frame.w, frame.h]);

  const createSky = useCallback(() => {
    skyCounter.current += 1;
    const id = `sky-${skyCounter.current}`;
    const label = `SKY-${String(skyCounter.current).padStart(2, "0")}`;
    setSkies((s) => [...s, { id, label }]);
    setActiveSky(id);
  }, []);
  const deleteSky = useCallback((id: string) => {
    setSkies((s) => {
      if (s.length <= 1) return s; // never delete the last sky
      const remaining = s.filter((x) => x.id !== id);
      setStars((xs) => xs.filter((st) => st.skyId !== id));
      setActiveSky((cur) => (cur === id ? remaining[0].id : cur));
      return remaining;
    });
  }, []);

  // ── derived, scoped to the active sky ────────────────────────────────────────
  const skyStars = stars.filter((s) => s.skyId === activeSky);
  const openStars = skyStars.filter((s) => !s.hidden);
  const dormant: DormantStar[] = skyStars.filter((s) => s.hidden).map((s) => ({ id: s.uid, name: s.name }));

  const starPoints: StarPoint[] = openStars.map((s) => ({ id: s.uid, x: s.geometry.x, y: s.geometry.y, w: s.geometry.w, h: s.geometry.h, open: true }));
  // Constellation = a chain through the sky's open stars in creation order.
  const links = useMemo<ReadonlyArray<readonly [string, string]>>(
    () => openStars.slice(1).map((s, i) => [openStars[i].uid, s.uid] as const),
    [openStars],
  );
  const snapLines: SnapLine[] = useMemo(() => {
    const byId = new Map(starPoints.map((p) => [p.id, p]));
    const out: SnapLine[] = [];
    for (const [a, b] of links) {
      const pa = byId.get(a), pb = byId.get(b);
      if (pa && pb) out.push({ x1: pa.x + pa.w / 2, y1: pa.y + pa.h / 2, x2: pb.x + pb.w / 2, y2: pb.y + pb.h / 2 });
    }
    return out;
  }, [starPoints, links]);

  const demoAct = useCallback(() => {
    const target = openStars[openStars.length - 1] ?? openStars[0];
    if (!target || !flareRef.current) return;
    flareRef.current.fire(
      { x: target.geometry.x + target.geometry.w / 2, y: target.geometry.y + 40 },
      () => setStars((xs) => xs.map((s) => (s.uid === target.uid ? { ...s, flashing: true } : s))),
      () => setStars((xs) => xs.map((s) => ({ ...s, flashing: false }))),
    );
  }, [openStars]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "h" || e.key === "H") setHud((s) => !s);
      if (e.key === "o" || e.key === "O") setOverview((s) => !s);
      if (e.key === "n" || e.key === "N") setCreateOpen((s) => !s);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const overviewSkies: OverviewSky[] = skies.map((sk) => ({
    id: sk.id,
    name: sk.label,
    starCount: stars.filter((s) => s.skyId === sk.id && !s.hidden).length,
    active: sk.id === activeSky,
    taskRunning: false,
  }));

  function renderStarBody(s: StarState): React.ReactElement {
    switch (s.kind) {
      case "chat": return <ChatStar />;
      case "vitals": return <Gauges data={gaugesFixture.data} />;
      case "plan": return <VisualizationView visualization={planFlowFixture} />;
      case "files": return <FileBrowser />;
      case "terminal": return <TerminalStar />;
      case "browser": return <BrowserStar />;
      case "note": return <NoteStar name={s.name} value={s.note ?? ""} onChange={(v) => setNote(s.uid, v)} />;
    }
  }

  return (
    <div ref={frameRef} data-parallax-frame style={{ position: "relative", minBlockSize: "100vh", inlineSize: "100%", overflow: "clip", background: "var(--th-bg-sky)", userSelect: "none" }}>
      <SkyCanvas density={1.4} bloom style={{ position: "fixed", inset: 0, zIndex: 0 }} />

      <header style={{ position: "sticky", top: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)", padding: "var(--space-3) var(--space-6)", background: "var(--th-scrim-2)", backdropFilter: "blur(var(--glass-blur))", borderBlockEnd: "1px solid var(--th-border)", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <span style={{ color: "var(--th-gold)" }}>✦</span>
          <span className="th-gold-text" style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-title)", fontWeight: "var(--weight-semibold)" }}>{t("shell.wordmark")}</span>
          <SkyNamePill skyName={skies.find((s) => s.id === activeSky)?.label ?? "SKY"} skyIndex={skies.findIndex((s) => s.id === activeSky) + 1} starCount={openStars.length} />
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <SkySwitcher tabs={skies} value={activeSky} onChange={setActiveSky} />
          <Button variant="ghost" size="icon" title={t("shell.newSky")} aria-label={t("shell.newSky")} onClick={createSky}><Icon name="plus" size={16} /></Button>
          {skies.length > 1 && (
            <Button variant="ghost" size="icon" title={t("files.delete")} aria-label={t("files.delete")} onClick={() => deleteSky(activeSky)}><Icon name="trash-2" size={15} /></Button>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", position: "relative" }}>
          <Button variant="primary" size="s" onClick={() => setCreateOpen((s) => !s)}><Icon name="plus" size={14} />{t("empty.skyCta")}</Button>
          {createOpen && (
            <GlassCard deep style={{ position: "absolute", insetBlockStart: "calc(100% + 8px)", insetInlineEnd: 0, zIndex: 80, padding: "var(--space-2)", display: "flex", flexDirection: "column", gap: "2px", minInlineSize: "180px" }}>
              {CREATE_KINDS.map((k) => (
                <button key={k} data-no-drag onClick={() => createStar(k)} className="th-interactive th-focusable" style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-3)", border: "none", background: "transparent", borderRadius: "var(--radius-xs)", cursor: "pointer", color: "var(--text-secondary)", textAlign: "start", fontSize: "var(--text-body-sm)" }}>
                  <Icon name={KIND_META[k].icon} size={15} style={{ color: "var(--th-gold)" }} />{t(KIND_META[k].labelKey)}
                </button>
              ))}
            </GlassCard>
          )}
          <Button variant="ghost" size="s" onClick={demoAct}><Icon name="focus" size={14} />{t("shell.taskRunning")}</Button>
          <Button variant="ghost" size="s" onClick={() => setOverview((s) => !s)}>{t("shell.overview")}</Button>
          <Button variant={lang === "ar" ? "secondary" : "ghost"} size="s" onClick={() => setLang("ar")}>{t("shell.langAr")}</Button>
          <Button variant={lang === "en" ? "secondary" : "ghost"} size="s" onClick={() => setLang("en")}>{t("shell.langEn")}</Button>
          <span style={{ inlineSize: "34px", blockSize: "34px" }}><Pleiades state={turnError ? "error" : turnActive ? "thinking" : "idle"} scale={1} /></span>
        </div>
      </header>

      <main key={activeSky} className="th-enter-skyrot" style={{ position: "relative", zIndex: 1, minBlockSize: "calc(100vh - 64px)" }}>
        <ConstellationLayer stars={starPoints} links={links} activeId={draggingId} frameW={frame.w} frameH={frame.h} style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none" }} />

        {resumed && historyLength > 0 && (
          <div style={{ position: "absolute", insetInlineStart: "50%", top: "var(--space-4)", transform: "translateX(-50%)", zIndex: 40 }}>
            <span className="th-overline" style={{ background: "var(--th-glass-chip)", padding: "var(--space-1) var(--space-3)", borderRadius: "var(--radius-full)", border: "1px solid var(--th-border)" }}>{t("historyRestored", { count: num(historyLength) })}</span>
          </div>
        )}

        {openStars.length === 0 ? (
          <EmptySky onLightFirstStar={() => createStar("chat")} />
        ) : (
          openStars.map((s) => (
            <StarWindow key={s.uid} id={s.uid} name={s.name} role={s.role} geometry={s.geometry} depth={s.depth} z={s.z} frameW={frame.w} frameH={frame.h} reopenToken={s.reopenToken} closing={s.closing} flashing={s.flashing} snapLines={snapLines} bare onMove={move} onRaise={raise} onDragStateChange={(id, d) => setDraggingId(d ? id : null)} onHide={hide} onClose={closeStar}>
              {renderStarBody(s)}
            </StarWindow>
          ))
        )}

        <DormantChips stars={dormant} onReopen={reopen} />
        <ActingFlare frameW={frame.w} onHandle={(h) => (flareRef.current = h)} />
      </main>

      <Hud show={hud} />
      {overview && (
        <div style={{ position: "fixed", inset: 0, zIndex: 70, background: "var(--th-scrim-4)", backdropFilter: "blur(6px)", display: "grid", placeItems: "center", padding: "var(--space-8)" }} onClick={() => setOverview(false)}>
          <div onClick={(e) => e.stopPropagation()} style={{ inlineSize: "min(100%, 900px)" }}>
            <Overview skies={overviewSkies} onEnter={(id) => { setActiveSky(id); setOverview(false); }} onDelete={skies.length > 1 ? deleteSky : undefined} onCreate={createSky} />
          </div>
        </div>
      )}
    </div>
  );
}

/** A functional sticky-note star — editable text, persisted in shell state. */
function NoteStar({ name, value, onChange }: { name: StarName; value: string; onChange: (v: string) => void }): React.ReactElement {
  const { t } = useI18n();
  return (
    <GlassCard deep glow="gold" style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "180px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-3) var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
        <span style={{ fontSize: "var(--text-body-sm)", fontWeight: "var(--weight-semibold)" }}>{name.arabic}</span>
        <span className="th-overline" style={{ fontSize: "9.5px" }}>{name.latin.toUpperCase()} · NOTE</span>
      </header>
      <textarea
        data-no-drag
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("widgets.empty")}
        style={{ flex: 1, resize: "none", border: "none", outline: "none", background: "transparent", color: "var(--th-mist)", fontFamily: "var(--th-body)", fontSize: "var(--text-body-sm)", lineHeight: "var(--leading-body)", padding: "var(--space-4)", textAlign: "start" }}
      />
    </GlassCard>
  );
}

export default SkyShell;
