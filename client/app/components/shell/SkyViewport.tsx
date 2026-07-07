"use client";
// The sky viewport (Living Sky enhancement): the sky becomes a NAVIGABLE SPACE — drag the
// empty sky to pan, wheel/pinch to zoom toward the cursor, double-click to fly home. The
// world layer (stars + constellation lines) carries one transform; the starfield canvas
// drifts at a fraction of it for parallax depth. Stars keep their own drag/resize physics —
// StarWindow converts pointer deltas through the same view scale.
//
// Coordinate model: star geometry is WORLD px (unchanged). screen = world * scale + pan.
// The view is clamped so the home region always overlaps the screen — you can't get lost.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { formatPercent } from "../../../src/lib/numerals.ts";
import { Icon } from "../ui/icons.tsx";

export interface SkyView {
  x: number;
  y: number;
  scale: number;
}

export const SKY_MIN_SCALE = 0.35;
export const SKY_MAX_SCALE = 2.5;
const WHEEL_ZOOM_SPEED = 0.0016;
const KEEP_VISIBLE_PX = 80; // some of the sky's world must always stay on screen
const RESET_MS = 340;

const HOME: SkyView = { x: 0, y: 0, scale: 1 };

export interface WorldBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/** The sky's FIXED world area: the home frame expanded to what min-zoom can see (centered).
    Stars live and drag inside this rect regardless of the current zoom/pan. */
export function skyWorldBounds(frame: { w: number; h: number }): WorldBounds {
  const mx = (frame.w * (1 / SKY_MIN_SCALE - 1)) / 2;
  const my = (frame.h * (1 / SKY_MIN_SCALE - 1)) / 2;
  return { minX: -mx, minY: -my, maxX: frame.w + mx, maxY: frame.h + my };
}

function clampView(v: SkyView, frame: { w: number; h: number }): SkyView {
  const scale = Math.min(SKY_MAX_SCALE, Math.max(SKY_MIN_SCALE, v.scale));
  // The world rect maps to [min*scale + pan, max*scale + pan] on screen — keep at least
  // KEEP_VISIBLE_PX of it visible, but allow panning right up to the world's far edges.
  const b = skyWorldBounds(frame);
  const x = Math.min(frame.w - KEEP_VISIBLE_PX - b.minX * scale, Math.max(KEEP_VISIBLE_PX - b.maxX * scale, v.x));
  const y = Math.min(frame.h - KEEP_VISIBLE_PX - b.minY * scale, Math.max(KEEP_VISIBLE_PX - b.maxY * scale, v.y));
  return { x, y, scale };
}

export interface SkyViewport {
  view: SkyView;
  panning: boolean;
  /** Transform style for the world layer (stars + constellation lines). */
  worldStyle: CSSProperties;
  /** Parallax transform for the starfield-canvas wrapper (a fraction of the world motion). */
  backdropStyle: CSSProperties;
  /** Spread on the pan-capture layer (the empty sky behind the stars). */
  panProps: { onPointerDown: (e: React.PointerEvent) => void; onDoubleClick: () => void };
  zoomIn: () => void;
  zoomOut: () => void;
  reset: () => void;
  /** Pan by a screen-px delta (clamped) — used by the star-drag edge auto-pan. */
  panBy: (dx: number, dy: number) => void;
  /** The sky's fixed world area — star drag/resize clamp to THIS, not the visible rect. */
  worldBounds: WorldBounds;
  /** world → screen, for effects fired from outside the world layer (e.g. the acting flare). */
  toScreen: (p: { x: number; y: number }) => { x: number; y: number };
  /** The visible region in world coordinates — new stars should be placed inside it. */
  worldRect: { x: number; y: number; w: number; h: number };
}

export function useSkyViewport(
  frameRef: RefObject<HTMLDivElement | null>,
  frame: { w: number; h: number },
  resetKey?: string | null,
): SkyViewport {
  const [view, setViewState] = useState<SkyView>(HOME);
  const [panning, setPanning] = useState(false);
  const [animating, setAnimating] = useState(false);
  const viewRef = useRef(view);
  viewRef.current = view;
  const frameSizeRef = useRef(frame);
  frameSizeRef.current = frame;
  const animTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Switching skies snaps the viewport home — each sky starts from its own arrangement.
  useEffect(() => {
    setViewState(HOME);
  }, [resetKey]);

  const flyHome = useCallback(() => {
    setAnimating(true);
    setViewState(HOME);
    if (animTimer.current) clearTimeout(animTimer.current);
    animTimer.current = setTimeout(() => setAnimating(false), RESET_MS);
  }, []);

  /** Zoom by `factor` keeping the frame-local point (px, py) fixed. Functional update so
      bursts of wheel events / rapid clicks compose instead of reading a stale view. */
  const zoomAt = useCallback((px: number, py: number, factor: number) => {
    setViewState((v) => {
      const scale = Math.min(SKY_MAX_SCALE, Math.max(SKY_MIN_SCALE, v.scale * factor));
      if (scale === v.scale) return v;
      const wx = (px - v.x) / v.scale;
      const wy = (py - v.y) / v.scale;
      return clampView({ x: px - wx * scale, y: py - wy * scale, scale }, frameSizeRef.current);
    });
  }, []);

  const zoomCenter = useCallback((factor: number) => {
    const f = frameSizeRef.current;
    setAnimating(true);
    zoomAt(f.w / 2, f.h / 2, factor);
    if (animTimer.current) clearTimeout(animTimer.current);
    animTimer.current = setTimeout(() => setAnimating(false), RESET_MS);
  }, [zoomAt]);

  // Wheel zoom — a non-passive listener so preventDefault beats browser page-zoom/scroll.
  // Plain wheel zooms only over the open sky (the pan layer / world outside any star);
  // ctrl/cmd+wheel (incl. trackpad pinch) zooms anywhere in the frame.
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const target = e.target as HTMLElement;
      const pinch = e.ctrlKey || e.metaKey;
      const overSky = !!target.closest("[data-sky-pan]") ||
        (!!target.closest("[data-sky-world]") && !target.closest("[data-star]"));
      if (!pinch && !overSky) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = Math.exp(-e.deltaY * (pinch ? WHEEL_ZOOM_SPEED * 2 : WHEEL_ZOOM_SPEED));
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, factor);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [frameRef, zoomAt]);

  // Pan (one pointer) + pinch (two pointers) on the empty-sky capture layer.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<{ startDist: number; startScale: number } | null>(null);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gestureRef.current = { startDist: Math.hypot(a.x - b.x, a.y - b.y), startScale: viewRef.current.scale };
    }
    setPanning(true);

    const onMove = (ev: PointerEvent) => {
      const prev = pointers.current.get(ev.pointerId);
      if (!prev) return;
      const cur = { x: ev.clientX, y: ev.clientY };
      pointers.current.set(ev.pointerId, cur);
      if (pointers.current.size >= 2 && gestureRef.current) {
        // pinch: scale around the midpoint, panning with it
        const [a, b] = [...pointers.current.values()];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (gestureRef.current.startDist > 0 && dist > 0) {
          const el = frameRef.current;
          const rect = el ? el.getBoundingClientRect() : { left: 0, top: 0 };
          const mx = (a.x + b.x) / 2 - rect.left;
          const my = (a.y + b.y) / 2 - rect.top;
          const target = gestureRef.current.startScale * (dist / gestureRef.current.startDist);
          zoomAt(mx, my, target / viewRef.current.scale);
        }
      } else {
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        setViewState((v) => clampView({ ...v, x: v.x + dx, y: v.y + dy }, frameSizeRef.current));
      }
    };
    const onUp = (ev: PointerEvent) => {
      pointers.current.delete(ev.pointerId);
      if (pointers.current.size < 2) gestureRef.current = null;
      if (pointers.current.size === 0) {
        setPanning(false);
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      }
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }, [frameRef, zoomAt]);

  const transition = animating && !panning ? `transform ${RESET_MS}ms var(--th-expo)` : "none";

  const worldStyle: CSSProperties = {
    position: "absolute",
    inset: 0,
    transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
    transformOrigin: "0 0",
    transition,
    willChange: "transform",
  };

  // The starfield drifts at ~12% of the world motion — depth without re-drawing the canvas.
  const backdropStyle: CSSProperties = {
    position: "fixed",
    inset: "-6%",
    transform: `translate(${view.x * 0.12}px, ${view.y * 0.12}px) scale(${1 + (view.scale - 1) * 0.1})`,
    transformOrigin: "center",
    transition,
    zIndex: 0,
    pointerEvents: "none",
  };

  const toScreen = useCallback((p: { x: number; y: number }) => {
    const v = viewRef.current;
    return { x: p.x * v.scale + v.x, y: p.y * v.scale + v.y };
  }, []);

  return {
    view,
    panning,
    worldStyle,
    backdropStyle,
    panProps: { onPointerDown, onDoubleClick: flyHome },
    zoomIn: () => zoomCenter(1.25),
    zoomOut: () => zoomCenter(1 / 1.25),
    reset: flyHome,
    panBy: (dx: number, dy: number) => setViewState((v) => clampView({ ...v, x: v.x + dx, y: v.y + dy }, frameSizeRef.current)),
    worldBounds: skyWorldBounds(frame),
    toScreen,
    worldRect: {
      x: -view.x / view.scale,
      y: -view.y / view.scale,
      w: frame.w / view.scale,
      h: frame.h / view.scale,
    },
  };
}

/** The zoom HUD — a small glass pill: zoom out · live percent · zoom in · fly home. */
export function ZoomHud({ vp }: { vp: SkyViewport }): React.ReactElement {
  const { t, lang } = useI18n();
  const atHome = vp.view.scale === 1 && vp.view.x === 0 && vp.view.y === 0;
  return (
    <div
      data-sky-ui
      style={{
        position: "fixed",
        insetBlockEnd: "var(--space-6)",
        insetInlineEnd: "var(--space-6)",
        zIndex: 60,
        display: "flex",
        alignItems: "center",
        gap: "2px",
        padding: "4px",
        borderRadius: "var(--radius-full)",
        background: "var(--th-glass-deep)",
        backdropFilter: "blur(var(--glass-blur))",
        border: "1px solid var(--th-border)",
        boxShadow: "var(--shadow-md)",
      }}
    >
      <HudButton label={t("sky.zoomOut")} onClick={vp.zoomOut}>
        <span aria-hidden style={{ fontSize: "14px", lineHeight: 1 }}>−</span>
      </HudButton>
      <button
        onClick={vp.reset}
        className="th-focusable"
        title={t("sky.zoomReset")}
        style={{
          minInlineSize: "48px",
          padding: "4px 6px",
          border: "none",
          background: "transparent",
          color: atHome ? "var(--th-text-3)" : "var(--th-gold-hi)",
          fontFamily: "var(--th-mono)",
          fontSize: "11.5px",
          cursor: "pointer",
          textAlign: "center",
        }}
      >
        {formatPercent(vp.view.scale * 100, { lang })}
      </button>
      <HudButton label={t("sky.zoomIn")} onClick={vp.zoomIn}>
        <span aria-hidden style={{ fontSize: "14px", lineHeight: 1 }}>+</span>
      </HudButton>
      <HudButton label={t("sky.zoomReset")} onClick={vp.reset}>
        <Icon name="focus" size={13} />
      </HudButton>
    </div>
  );
}

function HudButton({ children, label, onClick }: { children: React.ReactNode; label: string; onClick: () => void }): React.ReactElement {
  return (
    <button
      onClick={onClick}
      className="th-focusable"
      title={label}
      aria-label={label}
      style={{
        inlineSize: "28px",
        blockSize: "28px",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        borderRadius: "var(--radius-full)",
        border: "none",
        background: "transparent",
        color: "var(--th-mist)",
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}
