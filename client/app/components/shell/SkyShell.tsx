"use client";
// The Sky Shell (S-29) — the client's home: a night sky you navigate. Interaction model
// after the Phase 1 pivot (THURAYA-PLAN.md): THE MODEL LIGHTS THE STARS. The old user
// "+ menu" is retired — stars are born from validated star-lifecycle events on the stream
// (open/update/close/collapse/reopen), and the shell renders/animates them:
//  • the model opens a star → it appears (daemon-assigned identity + astronomical name);
//  • update → its content evolves in place; close → it lingers as a dormant closed star;
//  • collapse → it transforms back into the sky; reopen → it re-expands.
// The user still MOVES stars (drag, physical coords so RTL isn't inverted), RAISES them,
// and can dismiss/restore them — spatial state stays client-side.
// Chat/confirm/live widgets come from the ws context (daemon).
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { StarEvent } from "@thuraya/shared";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { SkyCanvas, Pleiades } from "../../../src/lib/sky/react.tsx";
import { type StarName } from "../../../src/lib/starNames.ts";
import { StarWindow, type StarGeometry, type StarDepth, type SnapLine } from "./StarWindow.tsx";
import { ConstellationLayer, type StarPoint } from "./ConstellationLayer.tsx";
import { SkySwitcher } from "./SkySwitcher.tsx";
import { Overview, type OverviewSky } from "./Overview.tsx";
import { EmptySky } from "./EmptySky.tsx";
import { DormantChips, type DormantStar } from "./DormantChips.tsx";
import { ActingFlare, type ActingFlareHandle } from "./ActingFlare.tsx";
import { Hud } from "./Hud.tsx";
// Remove SkyNamePill import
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

// The frozen star-kind catalog — the TYPE comes from the generated star-lifecycle contract
// (@thuraya/shared), so any catalog drift between schema and shell is a compile error.
type StarKind = StarEvent["kind"];

interface StarState {
  uid: string; // the daemon-assigned starId for model-lit stars
  kind: StarKind;
  name: StarName;
  role: string;
  title: string | null;
  payload: Record<string, unknown> | null;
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

// Presentation metadata per canonical kind (sizes/icons/chip label are client concerns; the
// kind catalog + name↔kind registry itself is shared/src/stars.ts).
const KIND_META: Record<StarKind, { role: string; w: number; h: number; icon: IconName }> = {
  chat: { role: "CHAT", w: 380, h: 440, icon: "keyboard" },
  status: { role: "STATUS", w: 300, h: 260, icon: "focus" },
  plan: { role: "PLAN", w: 360, h: 280, icon: "list-tree" },
  research: { role: "RESEARCH", w: 420, h: 360, icon: "search" },
  note: { role: "NOTE", w: 260, h: 200, icon: "file-text" },
  files: { role: "FILES", w: 600, h: 420, icon: "folder" },
  terminal: { role: "TERMINAL", w: 560, h: 360, icon: "terminal" },
  web: { role: "WEB", w: 600, h: 440, icon: "search" },
  memory: { role: "MEMORY", w: 360, h: 300, icon: "file-text" },
  settings: { role: "SETTINGS", w: 420, h: 380, icon: "focus" },
  media: { role: "MEDIA", w: 480, h: 360, icon: "file-text" },
  widget: { role: "WIDGET", w: 320, h: 280, icon: "focus" },
};

export function SkyShell(): React.ReactElement {
  const { t, num, setLang, lang } = useI18n();
  const { 
    status, skies, skyId, createSky, deleteSky, switchSky, turnActive, 
    sendChat, turnError, clearTurnError, starEvents, initialStars 
  } = useWs();

  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frame, setFrame] = useState({ w: 1200, h: 800 });
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overview, setOverview] = useState(false);

  const [closingError, setClosingError] = useState(false);
  const handleCloseError = useCallback(() => {
    setClosingError(true);
    setTimeout(() => {
      clearTurnError();
      setClosingError(false);
    }, 200);
  }, [clearTurnError]);
  const [hud, setHud] = useState(false);
  const flareRef = useRef<ActingFlareHandle | null>(null);
  const topZ = useRef(100);

  const [stars, setStars] = useState<StarState[]>([]);

  // Derive overview skies from the real ws skies
  const overviewSkies: OverviewSky[] = skies.map((s) => ({
    id: s.id,
    name: s.label,
    starCount: stars.filter((st) => st.skyId === s.id && !st.hidden).length,
    active: s.id === skyId,
    taskRunning: false, // P2+
  }));

  const activeSkyLabel = skies.find((s) => s.id === skyId)?.label ?? "SKY";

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

  useEffect(() => {
    // When initialStars arrives from a sky switch, reset the UI state.
    const restored: StarState[] = initialStars.map((st, i) => {
      const rec = st as any;
      const meta = KIND_META[rec.kind as StarKind] || KIND_META["widget"];
      const x = Math.min(80 + i * 40, Math.max(40, frame.w - meta.w - 40));
      const y = Math.min(90 + i * 34, Math.max(40, frame.h - 120));
      const depth: StarDepth = ((i % 3) + 1) as StarDepth;
      return {
        uid: rec.id,
        kind: rec.kind,
        name: rec.name,
        role: meta.role,
        title: rec.title,
        payload: rec.payload,
        geometry: { x, y, w: meta.w, h: meta.h },
        depth,
        z: ++topZ.current,
        skyId: rec.skyId,
        reopenToken: 1,
        closing: false,
        hidden: rec.state === "closed" || rec.state === "collapsed", // Phase 1: close-for-a-while
        flashing: false,
      };
    });
    // Filter out stars that belong to other skies, though the backend shouldn't send them
    setStars(restored.filter(s => s.skyId === skyId));
  }, [initialStars, skyId, frame.w, frame.h]);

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

  // ── the model lights the stars (Phase 1) ─────────────────────────────────────
  // Apply each validated star-lifecycle event exactly once. The daemon assigned the star's
  // identity and astronomical name; the shell derives geometry and plays the motion — the
  // model authored none of this markup.
  const appliedSeqRef = useRef(0);
  useEffect(() => {
    const fresh = starEvents.filter((e) => e.seq >= appliedSeqRef.current);
    if (fresh.length === 0) return;
    appliedSeqRef.current = starEvents[starEvents.length - 1].seq + 1;
    for (const { event: ev } of fresh) {
      if (ev.action === "open") {
        setStars((xs) => {
          if (xs.some((s) => s.uid === ev.starId)) return xs;
          const inSky = xs.filter((s) => s.skyId === skyId && !s.hidden);
          const n = inSky.length;
          const meta = KIND_META[ev.kind];
          const x = Math.min(80 + n * 40, Math.max(40, frame.w - meta.w - 40));
          const y = Math.min(90 + n * 34, Math.max(40, frame.h - 120));
          const depth: StarDepth = ((n % 3) + 1) as StarDepth;
          return [...xs, {
            uid: ev.starId, kind: ev.kind, name: ev.name, role: meta.role,
            title: ev.title, payload: (ev.payload as Record<string, unknown> | null) ?? null,
            geometry: { x, y, w: meta.w, h: meta.h }, depth, z: ++topZ.current,
            skyId: skyId ?? "a", reopenToken: 1, closing: false, hidden: false, flashing: true,
          }];
        });
        setTimeout(() => setStars((xs) => xs.map((s) => (s.uid === ev.starId ? { ...s, flashing: false } : s))), 900);
      } else if (ev.action === "update") {
        setStars((xs) => xs.map((s) => (s.uid === ev.starId
          ? { ...s, payload: (ev.payload as Record<string, unknown> | null) ?? s.payload, title: ev.title ?? s.title, flashing: true, z: ++topZ.current }
          : s)));
        setTimeout(() => setStars((xs) => xs.map((s) => (s.uid === ev.starId ? { ...s, flashing: false } : s))), 900);
      } else if (ev.action === "close") {
        // Lingers as a dormant closed star (the chip row) — not deleted.
        setStars((xs) => xs.map((s) => (s.uid === ev.starId ? { ...s, hidden: true } : s)));
      } else if (ev.action === "collapse") {
        // Transforms back into the sky: collapse animation, then leaves the window list.
        setStars((xs) => xs.map((s) => (s.uid === ev.starId ? { ...s, closing: true } : s)));
        setTimeout(() => setStars((xs) => xs.filter((s) => s.uid !== ev.starId)), 340);
      } else if (ev.action === "reopen") {
        setStars((xs) => xs.map((s) => (s.uid === ev.starId
          ? { ...s, hidden: false, closing: false, z: ++topZ.current, reopenToken: s.reopenToken + 1 }
          : s)));
      }
    }
  }, [starEvents, skyId, frame.w, frame.h]);

  // ── derived, scoped to the active sky ────────────────────────────────────────
  const skyStars = stars.filter((s) => s.skyId === skyId);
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
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function renderStarBody(s: StarState): React.ReactElement {
    switch (s.kind) {
      case "chat": return <ChatStar />;
      case "files": return <FileBrowser />;
      case "terminal": return <TerminalStar />;
      case "web": return <BrowserStar />;
      case "note":
        if (s.payload == null) return <NoteStar name={s.name} value={s.note ?? ""} onChange={(v) => setNote(s.uid, v)} />;
        return <StarDataView title={s.title} payload={s.payload} />;
      case "status":
        // No model payload yet → the designed sample; a payload renders as live data.
        if (s.payload == null) return <Gauges data={gaugesFixture.data} />;
        return <StarDataView title={s.title} payload={s.payload} />;
      case "plan":
        if (s.payload == null) return <VisualizationView visualization={planFlowFixture} />;
        return <StarDataView title={s.title} payload={s.payload} />;
      case "research":
      case "memory":
      case "settings":
      case "media":
      case "widget":
        return <StarDataView title={s.title} payload={s.payload} />;
    }
  }

  return (
    <div ref={frameRef} data-parallax-frame style={{ position: "relative", minBlockSize: "100vh", inlineSize: "100%", overflow: "clip", background: "var(--th-bg-sky)", userSelect: "none" }}>
      <SkyCanvas density={1.4} bloom style={{ position: "fixed", inset: 0, zIndex: 0 }} />

      <header style={{ position: "fixed", top: 0, insetInline: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)", padding: "var(--space-6)", pointerEvents: "none", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", pointerEvents: "auto", padding: "0 var(--space-4)", borderRadius: "var(--radius-full)", blockSize: "64px" }}>
          <span style={{ color: "var(--th-gold)" }}>✦</span>
          <span className="th-gold-text" style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-title)", fontWeight: "var(--weight-semibold)" }}>{t("shell.wordmark")}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", pointerEvents: "auto", padding: "0 var(--space-2)", borderRadius: "var(--radius-full)", blockSize: "64px" }}>
          <SkySwitcher tabs={skies} value={skyId ?? ""} onChange={switchSky} />
          <Button variant="ghost" size="icon" title={t("shell.newSky")} aria-label={t("shell.newSky")} onClick={createSky}><Icon name="plus" size={16} /></Button>
          {skies.length > 1 && (
            <Button variant="ghost" size="icon" title={t("overview.title")} aria-label={t("overview.title")} onClick={() => setOverview(true)}><Icon name="grid" size={16} /></Button>
          )}
          {skies.length > 1 && (
            <Button variant="ghost" size="icon" title={t("files.delete")} aria-label={t("files.delete")} onClick={() => { if (skyId) deleteSky(skyId); }}><Icon name="trash-2" size={15} /></Button>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-4)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", position: "relative", pointerEvents: "auto", padding: "0 var(--space-4)", borderRadius: "var(--radius-full)", blockSize: "64px" }}>
            <Button variant="ghost" size="s" onClick={demoAct}><Icon name="focus" size={14} />{t("shell.taskRunning")}</Button>
            <Button variant="ghost" size="s" onClick={() => setOverview((s) => !s)}>{t("shell.overview")}</Button>
            <Button variant={lang === "ar" ? "secondary" : "ghost"} size="s" onClick={() => setLang("ar")}>{t("shell.langAr")}</Button>
            <Button variant={lang === "en" ? "secondary" : "ghost"} size="s" onClick={() => setLang("en")}>{t("shell.langEn")}</Button>
          </div>
          <div style={{ pointerEvents: "auto", position: "relative" }}>
            <div style={{ cursor: "pointer" }}>
              <span style={{ inlineSize: "100px", blockSize: "100px", display: "block" }}>
                <Pleiades state={turnError ? "error" : turnActive ? "thinking" : "idle"} scale={1} />
              </span>
            </div>
            {turnError && (
              <div
                style={{
                  position: "absolute",
                  top: "100%",
                  right: 0,
                  marginTop: "var(--space-3)",
                  background: "var(--th-scrim-3)",
                  backdropFilter: "blur(24px)",
                  color: "var(--th-error)",
                  padding: "var(--space-4)",
                  borderRadius: "24px",
                  boxShadow: "var(--shadow-xl), 0 0 40px rgba(255, 0, 0, 0.15)",
                  width: "max-content",
                  maxWidth: "400px",
                  fontSize: "var(--text-body-sm)",
                  zIndex: 100,
                  lineHeight: 1.5,
                  border: "1px solid rgba(255, 50, 50, 0.4)",
                  transformOrigin: "calc(100% - 50px) -10px",
                  animation: closingError 
                    ? "th-collapse 0.2s ease-in forwards" 
                    : "th-collapse 0.2s ease-out reverse forwards, th-breathe 1.5s 0.2s alternate infinite ease-in-out"
                }}
              >
                {/* Speech bubble arrow/pin */}
                <div style={{ 
                  position: "absolute", 
                  top: "-6px", 
                  right: "44px", 
                  width: "12px", 
                  height: "12px", 
                  background: "var(--th-scrim-3)", 
                  backdropFilter: "blur(24px)",
                  borderTop: "1px solid rgba(255, 50, 50, 0.4)", 
                  borderLeft: "1px solid rgba(255, 50, 50, 0.4)", 
                  transform: "rotate(45deg)", 
                  zIndex: -1,
                  opacity: closingError ? 0 : 1,
                  transition: "opacity 0.2s"
                }} />

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "var(--space-4)" }}>
                  <span style={{ whiteSpace: "pre-wrap", fontWeight: "var(--weight-medium)" }}>{turnError}</span>
                  <button onClick={handleCloseError} style={{ background: "rgba(255, 50, 50, 0.2)", borderRadius: "var(--radius-full)", width: "24px", height: "24px", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(255, 50, 50, 0.4)", color: "var(--th-error)", cursor: "pointer", flexShrink: 0, transition: "background 0.2s" }}>✕</button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      <main key={skyId} className="th-enter-skyrot" style={{ position: "relative", zIndex: 1, minBlockSize: "100vh" }}>
        <ConstellationLayer stars={starPoints} links={links} activeId={draggingId} frameW={frame.w} frameH={frame.h} style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none" }} />

        {openStars.length === 0 ? (
          // The empty sky asks the ASSISTANT to light the first star (the model decides which).
          // Without a daemon connection the CTA is disabled and says why, instead of silently
          // doing nothing; while the turn runs it shows as busy.
          <EmptySky
            onLightFirstStar={() => sendChat(lang === "ar" ? "أضيئي أول نجمة" : "Light the first star")}
            disabled={status !== "open"}
            busy={turnActive}
            hint={
              status !== "open" 
                ? t("chat.offline") 
                : turnError 
                  ? (turnError.includes("429") || turnError.toLowerCase().includes("quota") || turnError.toLowerCase().includes("too many requests") ? t("chat.quotaError") : turnError)
                  : undefined
            }
          />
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
            <Overview skies={overviewSkies} onEnter={(id) => { switchSky(id); setOverview(false); }} onDelete={skies.length > 1 ? deleteSky : undefined} onCreate={createSky} />
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Generic star body for model-lit stars (Phase 1): renders the star's structured payload as
 * plain data — strings, numbers, lists, nested objects — through React text nodes only. The
 * model's payload is never interpreted as markup (nothing is ever injected as raw HTML).
 */
function StarDataView({ title, payload }: { title: string | null; payload: Record<string, unknown> | null }): React.ReactElement {
  const { t } = useI18n();
  return (
    <GlassCard deep style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", inlineSize: "100%", blockSize: "100%", padding: "var(--space-4)", overflow: "auto" }}>
      {title && <div style={{ fontSize: "var(--text-body)", fontWeight: "var(--weight-semibold)", color: "var(--th-mist)" }}>{title}</div>}
      {payload == null ? (
        <span className="th-overline">{t("widgets.empty")}</span>
      ) : (
        <DataNode value={payload} />
      )}
    </GlassCard>
  );
}

function DataNode({ value }: { value: unknown }): React.ReactElement {
  if (Array.isArray(value)) {
    return (
      <ul style={{ margin: 0, paddingInlineStart: "var(--space-5)", display: "flex", flexDirection: "column", gap: "2px" }}>
        {value.map((v, i) => (
          <li key={i} style={{ fontSize: "var(--text-body-sm)", color: "var(--text-secondary)" }}><DataNode value={v} /></li>
        ))}
      </ul>
    );
  }
  if (value !== null && typeof value === "object") {
    return (
      <dl style={{ margin: 0, display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
        {Object.entries(value as Record<string, unknown>).map(([k, v]) => (
          <div key={k} style={{ display: "flex", gap: "var(--space-2)", alignItems: "baseline" }}>
            <dt className="th-overline" style={{ fontSize: "10px", whiteSpace: "nowrap" }}>{k}</dt>
            <dd style={{ margin: 0, fontSize: "var(--text-body-sm)", color: "var(--text-secondary)" }}><DataNode value={v} /></dd>
          </div>
        ))}
      </dl>
    );
  }
  return <>{String(value)}</>;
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
