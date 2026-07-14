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
import { SkyCanvas } from "../../../src/lib/sky/react.tsx";
import { placeStar } from "../../../src/lib/sky/layout.ts";
import { type StarName } from "../../../src/lib/starNames.ts";
import { PleiadesPresence, describeTurnError } from "./PleiadesPresence.tsx";
import { useSkyViewport, ZoomHud } from "./SkyViewport.tsx";
import { StarWindow, type StarGeometry, type StarDepth, type SnapLine } from "./StarWindow.tsx";
import { ConstellationLayer, type StarPoint } from "./ConstellationLayer.tsx";
import { SkySwitcher } from "./SkySwitcher.tsx";
import { Overview, type OverviewSky } from "./Overview.tsx";
import { CenterEntry } from "./CenterEntry.tsx";
import { ElicitCard } from "./ElicitCard.tsx";
import { VoiceLoop } from "./VoiceLoop.tsx";
import { DormantChips, type DormantStar } from "./DormantChips.tsx";
import { ActingFlare, type ActingFlareHandle } from "./ActingFlare.tsx";
import { Hud } from "./Hud.tsx";
// Remove SkyNamePill import
import ChatStar from "../chat/ChatStar.tsx";
import ThinkingStar from "../thinking/ThinkingStar.tsx";
import { Gauges } from "../widgets/Gauges.tsx";
import { useWidgetData } from "../widgets-ambient/useWidgetData.ts";
import FileBrowser from "../files/FileBrowser.tsx";
import { TerminalStar } from "../terminal/TerminalStar.tsx";
import { BrowserStar } from "../web/BrowserStar.tsx";
import ResearchStar from "../widgets/ResearchStar.tsx";
import MemoryStar from "../widgets/MemoryStar.tsx";
import MediaStarView from "../viewers/MediaStarView.tsx";
import { SettingsPanel } from "../SettingsPanel.tsx";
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
  collapsed: boolean;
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
  settings: { role: "SETTINGS", w: 460, h: 520, icon: "focus" },
  media: { role: "MEDIA", w: 480, h: 360, icon: "file-text" },
  widget: { role: "WIDGET", w: 320, h: 280, icon: "focus" },
  thinking: { role: "THINKING", w: 400, h: 460, icon: "focus" },
};

export function SkyShell(): React.ReactElement {
  const { t, num, setLang, lang } = useI18n();
  const {
    status, skies, skyId, createSky, deleteSky, switchSky, turnActive,
    sendChat, turnError, starEvents, initialStars,
    arrangeDir, pendingElicit, respondElicit, closeStarOnServer,
  } = useWs();

  // Phase 2 (§1.4): star ARRANGEMENT direction follows the REQUEST language (the daemon's
  // turnLanguage frames / the sky's persisted direction) — the UI chrome language is only
  // the fallback before the first turn. Arabic → first star RIGHT; English → mirrored.
  const dir: "rtl" | "ltr" = arrangeDir ?? (lang === "ar" ? "rtl" : "ltr");
  const dirRef = useRef(dir);
  dirRef.current = dir;

  const frameRef = useRef<HTMLDivElement | null>(null);
  const [frame, setFrame] = useState({ w: 1200, h: 800 });
  // Living Sky navigation: pan (drag the empty sky) + zoom (wheel/pinch/HUD). Star geometry
  // stays in world px; the viewport carries one transform over the whole star layer.
  const vp = useSkyViewport(frameRef, frame, skyId);
  const worldRectRef = useRef(vp.worldRect);
  worldRectRef.current = vp.worldRect;
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overview, setOverview] = useState(false);

  const [hud, setHud] = useState(false);
  const flareRef = useRef<ActingFlareHandle | null>(null);
  const topZ = useRef(100);

  const [stars, setStars] = useState<StarState[]>([]);

  const localizedSkies = skies.map(s => ({ ...s, label: lang === "ar" && s.labelAr ? s.labelAr : s.label }));

  // Derive overview skies from the real ws skies
  const overviewSkies: OverviewSky[] = localizedSkies.map((s) => ({
    id: s.id,
    name: s.label,
    starCount: stars.filter((st) => st.skyId === s.id && !st.hidden).length,
    active: s.id === skyId,
    taskRunning: false, // P5
  }));

  const activeSkyLabel = localizedSkies.find((s) => s.id === skyId)?.label ?? "SKY";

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
    // When initialStars arrives from a sky switch, reset the UI state. Placement replays the
    // Phase 2 layout engine star by star (direction-aware, collision-free), so a restored sky
    // arranges exactly like one whose stars were opened live in that direction (§1.4).
    const placed: Array<{ x: number; y: number; w: number; h: number }> = [];
    const restored: StarState[] = initialStars.map((st, i) => {
      const rec = st as any;
      const meta = KIND_META[rec.kind as StarKind] || KIND_META["widget"];
      const hidden = rec.state === "closed" || rec.state === "collapsed"; // Phase 1: close-for-a-while
      const { x, y } = placeStar({ existing: placed, size: { w: meta.w, h: meta.h }, frame: { w: frame.w, h: frame.h }, dir: dirRef.current });
      if (!hidden) placed.push({ x, y, w: meta.w, h: meta.h });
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
        hidden,
        collapsed: false,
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
  const toggleCollapse = useCallback((uid: string) => {
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, collapsed: !s.collapsed, z: ++topZ.current } : s)));
  }, []);
  const reopen = useCallback((uid: string) => {
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, hidden: false, z: ++topZ.current, reopenToken: s.reopenToken + 1 } : s)));
  }, []);
  const closeStar = useCallback((uid: string) => {
    // Collapse to a point of light, then DELETE it from the sky (real removal). Model-lit stars
    // (daemon-assigned "st-…" ids) are also deleted on the daemon so they DO NOT return on a
    // reload/reconnect (the daemon otherwise resends every persisted star as initialStars);
    // app-owned local stars (e.g. settings) live only client-side, so no server call is needed.
    if (uid.startsWith("st-")) closeStarOnServer(uid);
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, closing: true } : s)));
    setTimeout(() => setStars((xs) => xs.filter((s) => s.uid !== uid)), 340);
  }, [closeStarOnServer]);

  // Phase-followup: size a preview/media star to the content it shows (image/video natural size),
  // clamped to the viewport and a sane minimum. Called once when the media element reports its size.
  const resizeStarToContent = useCallback((uid: string, contentW: number, contentH: number) => {
    if (!(contentW > 0) || !(contentH > 0)) return;
    setStars((xs) => xs.map((s) => {
      if (s.uid !== uid) return s;
      const CHROME_W = 26, CHROME_H = 96; // frame padding + header/controls
      const maxW = Math.max(320, frame.w * 0.9), maxH = Math.max(260, frame.h * 0.85);
      let w = contentW + CHROME_W, h = contentH + CHROME_H;
      const scale = Math.min(1, maxW / w, maxH / h);
      w = Math.max(300, Math.round(w * scale));
      h = Math.max(240, Math.round(h * scale));
      return { ...s, geometry: { ...s.geometry, w, h } };
    }));
  }, [frame.w, frame.h]);
  const setNote = useCallback((uid: string, text: string) => {
    setStars((xs) => xs.map((s) => (s.uid === uid ? { ...s, note: text } : s)));
  }, []);

  // Phase 5: a MANUAL entry to the app-owned settings surface. Settings is preferences chrome the
  // user is always entitled to open directly (like the thinking star, it is app-owned — this does
  // not break "the model lights the stars", which governs capability/data stars). Opening is
  // idempotent per sky: an existing settings star (open, dormant, or collapsed) is brought back
  // and raised rather than duplicated.
  const openSettingsStar = useCallback(() => {
    const meta = KIND_META.settings;
    setStars((xs) => {
      const existing = xs.find((s) => s.skyId === (skyId ?? "a") && s.kind === "settings");
      if (existing) {
        return xs.map((s) => (s.uid === existing.uid
          ? { ...s, hidden: false, closing: false, collapsed: false, flashing: true, z: ++topZ.current, reopenToken: s.reopenToken + 1 }
          : s));
      }
      const rect = worldRectRef.current;
      const inSky = xs.filter((s) => s.skyId === (skyId ?? "a") && !s.hidden);
      const placedAt = placeStar({
        existing: inSky.map((s) => ({ ...s.geometry, x: s.geometry.x - rect.x, y: s.geometry.y - rect.y })),
        size: { w: meta.w, h: meta.h },
        frame: { w: rect.w, h: rect.h },
        dir: dirRef.current,
      });
      return [...xs, {
        uid: `local-settings-${skyId ?? "a"}`, kind: "settings" as StarKind,
        name: { latin: "Mintaka", arabic: "المنطقة" }, role: meta.role, title: t("settings.title"),
        payload: null, geometry: { x: placedAt.x + rect.x, y: placedAt.y + rect.y, w: meta.w, h: meta.h },
        depth: 1 as StarDepth, z: ++topZ.current, skyId: skyId ?? "a",
        reopenToken: 1, closing: false, hidden: false, collapsed: false, flashing: true,
      }];
    });
    const uid = `local-settings-${skyId ?? "a"}`;
    setTimeout(() => setStars((xs) => xs.map((s) => (s.uid === uid || s.kind === "settings" ? { ...s, flashing: false } : s))), 900);
  }, [skyId, t]);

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
          // Phase 2: the layout engine decides where the new star lands — direction-aware
          // (request language, §1.4) and collision-free against the sky's open stars. With a
          // panned/zoomed viewport, placement happens inside the VISIBLE world rect so a new
          // star always appears on screen.
          const rect = worldRectRef.current;
          const placedAt = placeStar({
            existing: inSky.map((s) => ({ ...s.geometry, x: s.geometry.x - rect.x, y: s.geometry.y - rect.y })),
            size: { w: meta.w, h: meta.h },
            frame: { w: rect.w, h: rect.h },
            dir: dirRef.current,
          });
          const x = placedAt.x + rect.x;
          const y = placedAt.y + rect.y;
          const depth: StarDepth = ((n % 3) + 1) as StarDepth;
          return [...xs, {
            uid: ev.starId, kind: ev.kind, name: ev.name, role: meta.role,
            title: ev.title, payload: (ev.payload as Record<string, unknown> | null) ?? null,
            geometry: { x, y, w: meta.w, h: meta.h }, depth, z: ++topZ.current,
            skyId: skyId ?? "a", reopenToken: 1, closing: false, hidden: false, collapsed: false, flashing: true,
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
    // The flare lives in screen space — convert the star's world anchor through the viewport.
    flareRef.current.fire(
      vp.toScreen({ x: target.geometry.x + target.geometry.w / 2, y: target.geometry.y + 40 }),
      () => setStars((xs) => xs.map((s) => (s.uid === target.uid ? { ...s, flashing: true } : s))),
      () => setStars((xs) => xs.map((s) => ({ ...s, flashing: false }))),
    );
  }, [openStars, vp.toScreen]);

  const vpRef = useRef(vp);
  vpRef.current = vp;

  // Edge auto-pan: while a star is being dragged, pushing the pointer against a frame edge
  // pans the sky underneath — so a star can travel the WHOLE world without zooming out. The
  // synthetic pointermove makes the held star re-derive its world position from the live pan
  // (StarWindow reads the view origin per event), keeping it pinned to the cursor.
  useEffect(() => {
    if (!draggingId) return;
    const EDGE = 44;
    const SPEED = 16; // max px per frame at the very edge
    let px = 0, py = 0, seen = false, raf = 0;
    const onMove = (e: PointerEvent) => {
      if (e.isTrusted) { px = e.clientX; py = e.clientY; seen = true; }
    };
    const loop = () => {
      raf = requestAnimationFrame(loop);
      if (!seen) return;
      const f = frameRef.current?.getBoundingClientRect();
      if (!f) return;
      let dx = 0, dy = 0;
      if (px < f.left + EDGE) dx = ((f.left + EDGE - px) / EDGE) * SPEED;
      else if (px > f.right - EDGE) dx = -((px - (f.right - EDGE)) / EDGE) * SPEED;
      if (py < f.top + EDGE) dy = ((f.top + EDGE - py) / EDGE) * SPEED;
      else if (py > f.bottom - EDGE) dy = -((py - (f.bottom - EDGE)) / EDGE) * SPEED;
      if (dx || dy) {
        vpRef.current.panBy(dx, dy);
        window.dispatchEvent(new PointerEvent("pointermove", { clientX: px, clientY: py }));
      }
    };
    window.addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(loop);
    return () => {
      window.removeEventListener("pointermove", onMove);
      cancelAnimationFrame(raf);
    };
  }, [draggingId]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === "h" || e.key === "H") setHud((s) => !s);
      if (e.key === "o" || e.key === "O") setOverview((s) => !s);
      if (e.key === "+" || e.key === "=") vpRef.current.zoomIn();
      if (e.key === "-" || e.key === "_") vpRef.current.zoomOut();
      if (e.key === "0") vpRef.current.reset();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function renderStarBody(s: StarState): React.ReactElement {
    switch (s.kind) {
      case "chat": return <ChatStar />;
      case "thinking": return <ThinkingStar name={s.name} payload={s.payload} />;
      case "files": return <FileBrowser payload={s.payload} />;
      case "terminal": return <TerminalStar />;
      case "web": return <BrowserStar payload={s.payload} />;
      case "research": return <ResearchStar payload={s.payload} />;
      case "memory": return <MemoryStar payload={s.payload} />;
      case "media": return <MediaStarView payload={s.payload} onContentSize={(w, h) => resizeStarToContent(s.uid, w, h)} />;
      case "settings": return <SettingsPanel />;
      case "note":
        // ONE editable surface — the user types and the agent writes to the same note.
        return <NoteStar name={s.name} payload={s.payload} value={s.note} onChange={(v) => setNote(s.uid, v)} />;
      case "status":
        // No model payload yet → fetch REAL system vitals; a payload renders as live data.
        if (s.payload == null) return <StatusStar />;
        return <StarDataView title={s.title} payload={s.payload} />;
      case "plan":
        // No model payload yet → honest empty plan; a payload renders the evolving plan/data.
        if (s.payload == null) return <StarDataView title={s.title} payload={null} />;
        return <StarDataView title={s.title} payload={s.payload} />;
      case "widget":
        return <StarDataView title={s.title} payload={s.payload} />;
    }
  }

  return (
    <div ref={frameRef} data-parallax-frame style={{ position: "relative", minBlockSize: "100vh", inlineSize: "100%", overflow: "clip", background: "var(--th-bg-sky)", userSelect: "none" }}>
      {/* Starfield backdrop — drifts at a fraction of the viewport motion (parallax depth). */}
      <div aria-hidden style={vp.backdropStyle}>
        <SkyCanvas density={1.4} bloom style={{ position: "absolute", inset: 0 }} />
      </div>

      <header style={{ position: "fixed", top: 0, insetInline: 0, zIndex: 60, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--space-4)", padding: "var(--space-6)", pointerEvents: "none", flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", pointerEvents: "auto", padding: "0 var(--space-4)", borderRadius: "var(--radius-full)", blockSize: "64px" }}>
          <span style={{ color: "var(--th-gold)" }}>✦</span>
          <span className="th-gold-text" style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-title)", fontWeight: "var(--weight-semibold)" }}>{t("shell.wordmark")}</span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", pointerEvents: "auto", padding: "0 var(--space-2)", borderRadius: "var(--radius-full)", blockSize: "64px" }}>
          <SkySwitcher tabs={localizedSkies} value={skyId ?? ""} onChange={switchSky} />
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
            <Button variant="ghost" size="icon" title={t("settings.title")} aria-label={t("settings.title")} onClick={openSettingsStar}><Icon name="settings" size={16} /></Button>
          </div>
          <PleiadesPresence />
        </div>
      </header>

      <main key={skyId} className="th-enter-skyrot" style={{ position: "relative", zIndex: 1, minBlockSize: "100vh" }}>
        {/* The empty-sky capture layer: drag to pan, pinch to zoom, double-click to fly home.
            Stars sit above it, so star interactions never reach it. */}
        <div
          data-sky-pan
          {...vp.panProps}
          style={{ position: "absolute", inset: 0, zIndex: 0, cursor: vp.panning ? "grabbing" : "grab", touchAction: "none" }}
        />

        {/* The world layer — everything with world coordinates rides one viewport transform. */}
        <div data-sky-world style={{ ...vp.worldStyle, zIndex: 1, pointerEvents: "none" }}>
          <ConstellationLayer stars={starPoints} links={links} activeId={draggingId} frameW={frame.w} frameH={frame.h} style={{ position: "absolute", inset: 0, zIndex: 1, pointerEvents: "none", overflow: "visible" }} />

          {openStars.map((s) => (
            <StarWindow key={s.uid} id={s.uid} name={s.name} role={s.role} geometry={s.geometry} depth={s.depth} z={s.z} frameW={frame.w} frameH={frame.h} viewScale={vp.view.scale} viewOriginX={vp.worldRect.x} viewOriginY={vp.worldRect.y} worldBounds={vp.worldBounds} reopenToken={s.reopenToken} closing={s.closing} flashing={s.flashing} collapsed={s.collapsed} snapLines={snapLines} bare onMove={move} onRaise={raise} onDragStateChange={(id, d) => setDraggingId(d ? id : null)} onCollapse={toggleCollapse} onClose={closeStar}>
              {renderStarBody(s)}
            </StarWindow>
          ))}
        </div>

        {/* Phase 2 (§1.1): the sky starts EMPTY with ONLY the voice/chat entry in the middle;
            the user speaks or types and the ASSISTANT opens the stars. Once stars exist the
            same entry docks bottom-center — the sky stays voice/chat-first throughout. */}
        <CenterEntry
          centered={openStars.length === 0}
          disabled={status !== "open"}
          busy={turnActive}
          onSubmit={(text, modality) => sendChat(text, { modality })}
          hint={
            status !== "open"
              ? t("chat.offline")
              : turnError
                ? describeTurnError(turnError, t).message
                : undefined
          }
        />

        {/* Phase 2: the model's single clarifying question, voice/tap/type-answerable. */}
        {pendingElicit && (
          <ElicitCard request={pendingElicit} onAnswer={(id, answer) => respondElicit(id, answer)} />
        )}
        <VoiceLoop />

        <DormantChips stars={dormant} onReopen={reopen} />
        <ActingFlare frameW={frame.w} onHandle={(h) => (flareRef.current = h)} />
      </main>

      <ZoomHud vp={vp} />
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
    <GlassCard deep style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%" }}>
      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-2)", padding: "var(--space-4)" }}>
        {title && <div style={{ fontSize: "var(--text-body)", fontWeight: "var(--weight-semibold)", color: "var(--th-mist)" }}>{title}</div>}
        {payload == null ? (
          <span className="th-overline">{t("widgets.empty")}</span>
        ) : (
          <DataNode value={payload} />
        )}
      </div>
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

/** Status star (الصدر · SADR) with NO model payload — shows REAL host vitals: memory + disk from
 *  system_info, CPU pressure from loadavg / cpu_count (power_status), refreshed live. Honest
 *  offline state; never sample gauges. */
function StatusStar(): React.ReactElement {
  const { t } = useI18n();
  const sys = useWidgetData<{ value?: Record<string, unknown>; memory?: { total_mb: number; used_mb: number }; disk?: { total_gb: number; free_gb: number }; cpu_count?: number }>("system_info", {}, 6000);
  const power = useWidgetData<{ loadavg?: number[] | null }>("power_status", {}, 30000);
  const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
  const v = (sys.data?.value ?? sys.data ?? {}) as { memory?: { total_mb: number; used_mb: number }; disk?: { total_gb: number; free_gb: number }; cpu_count?: number };
  const memory = v.memory && v.memory.total_mb ? clamp01(v.memory.used_mb / v.memory.total_mb) : undefined;
  const disk = v.disk && v.disk.total_gb ? clamp01((v.disk.total_gb - (v.disk.free_gb ?? 0)) / v.disk.total_gb) : undefined;
  const load1 = power.data?.loadavg?.[0];
  const cpu = load1 != null && v.cpu_count ? clamp01(load1 / v.cpu_count) : undefined;
  const hasData = memory != null || disk != null || cpu != null;
  return (
    <GlassCard deep style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "220px" }}>
      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto" }}>
        {sys.loading && !hasData ? (
          <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "12px" }}>{t("ambient.loading")}…</div>
        ) : sys.error && !hasData ? (
          <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "12px" }}>{t("ambient.offline")}</div>
        ) : (
          <Gauges name="الصدر" annotation="SADR · STATUS" toolResult={{ cpu, memory, disk }} />
        )}
      </div>
    </GlassCard>
  );
}

/** A functional sticky-note star — ONE editable surface shared by the user and the agent.
 *  The agent writes by opening/updating the note with a body payload; the user writes by typing.
 *  The user's local edit wins once they touch it; until then the agent's text (payload.body /
 *  text / content) is shown, so both paths land in the same note. */
function NoteStar({ name, payload, value, onChange }: { name: StarName; payload: Record<string, unknown> | null; value: string | undefined; onChange: (v: string) => void }): React.ReactElement {
  const { t } = useI18n();
  const agentText = (() => {
    const p = payload ?? {};
    const v = (p as Record<string, unknown>).body ?? (p as Record<string, unknown>).text ?? (p as Record<string, unknown>).content;
    return typeof v === "string" ? v : undefined;
  })();
  const agentTitle = typeof (payload as Record<string, unknown> | null)?.title === "string" ? String((payload as Record<string, unknown>).title) : undefined;
  // value (the user's local edit) wins once defined; otherwise show what the agent wrote.
  const display = value !== undefined ? value : (agentText ?? "");
  return (
    <GlassCard deep glow="gold" style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "180px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-3) var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
        <span style={{ fontSize: "var(--text-body-sm)", fontWeight: "var(--weight-semibold)" }}>{agentTitle ?? name.arabic}</span>
        <span className="th-overline" style={{ fontSize: "9.5px" }}>{name.latin.toUpperCase()} · NOTE</span>
      </header>
      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, display: "flex", flexDirection: "column", overflowY: "auto" }}>
        <textarea
          data-no-drag
          value={display}
          onChange={(e) => onChange(e.target.value)}
          placeholder={t("note.placeholder")}
          style={{ flex: 1, minBlockSize: "120px", resize: "none", border: "none", outline: "none", background: "transparent", color: "var(--th-mist)", fontFamily: "var(--th-body)", fontSize: "var(--text-body-sm)", lineHeight: "var(--leading-body)", padding: "var(--space-4)", textAlign: "start" }}
        />
      </div>
    </GlassCard>
  );
}

export default SkyShell;
