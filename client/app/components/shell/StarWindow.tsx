"use client";
// Star window (S-30): a glass-card "app window" pinned on the sky. Header is the drag handle;
// close collapses to a point of light (never a rectangle-shrink); reopen streaks back in.
// 5-state matrix (rest/dragging/flash/closing/reopening) × 3 depth recipes (near/mid/far),
// per living-sky.md §3 + design-system.md §2.5. Physics constants come straight from tokens
// (--th-drag-*): lift 1.04/tilt 1.5deg while held, release glide = velocity×6 clamped ±90px,
// spring settle 480ms, clamp [4,frame-star-4]x[4,frame-60], 48px snap to a constellation line.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { StarName } from "../../../src/lib/starNames.ts";
import type { WorldBounds } from "./SkyViewport.tsx";

export type StarDepth = 1 | 2 | 3; // 1 = far, 2 = mid, 3 = near

export interface StarGeometry {
  x: number;
  y: number;
  w: number;
  h: number;
}

const DRAG_LIFT_SCALE = 1.04;
const DRAG_TILT_DEG = 1.5;
const DRAG_SETTLE_MS = 480;
const DRAG_INERTIA = 6;
const DRAG_GLIDE_CLAMP = 90;
const SNAP_RADIUS = 48;
const MIN_W = 200;
const MIN_H = 180;
const RESIZE_HANDLE_SIZE = 16;
// A collapsed star ("dormant star") shrinks to a fixed point-of-light node. Its drag/snap math
// must use THESE dims — not the star's stored full geometry.w/h — or the bounds clamp is wrong
// (a 300px window's clamp applied to a 128px node stops it well short of the sky's edges,
// which read as "can't drag the collapsed card across the zoomed sky").
const COLLAPSED_W = 128;
const COLLAPSED_H = 116;
// Screen-px a pointer may travel before a press counts as a DRAG, not a click. Below it we let
// the collapsed node's click-to-reopen fire; above it we suppress reopen so a drag never reopens.
const DRAG_CLICK_SLOP = 5;

const FLOAT_ANIM: Record<StarDepth, string> = {
  3: "th-floatA 7s ease-in-out infinite alternate",
  2: "th-floatB 9s ease-in-out infinite alternate",
  1: "th-floatC 11s ease-in-out infinite alternate",
};
// Depth recipe (S-04): near/mid/far vary blur + border + shadow together (7-channel model).
// Glass fill is the same --th-glass token at all three depths; opacity + blur + shadow carry
// the distance cue instead of inventing near-duplicate color tokens.
const DEPTH_BLUR: Record<StarDepth, string> = { 3: "20px", 2: "16px", 1: "10px" };
const DEPTH_BORDER: Record<StarDepth, string> = {
  3: "var(--th-glass-border)",
  2: "var(--th-border-strong)",
  1: "var(--th-border)",
};
const DEPTH_SHADOW: Record<StarDepth, string> = {
  3: "var(--shadow-lg), var(--th-glow-gold)",
  2: "var(--shadow-md)",
  1: "var(--shadow-sm)",
};
// Same glass token at every depth — opacity/blur/shadow carry the distance cue (S-04).
const DEPTH_GLASS: Record<StarDepth, string> = {
  3: "var(--th-glass)",
  2: "var(--th-glass)",
  1: "var(--th-glass)",
};

export interface SnapLine {
  /** A line's two endpoints in frame-local px, used for 48px snap detection (D20). */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function StarWindow({
  id,
  name,
  role,
  geometry,
  depth,
  frameW,
  frameH,
  viewScale = 1,
  viewOriginX = 0,
  viewOriginY = 0,
  worldBounds,
  reopenToken,
  closing,
  flashing,
  collapsed,
  snapLines,
  hasImage,
  imageSrc,
  bare,
  z,
  onMove,
  onRaise,
  onDragStateChange,
  onCollapse,
  onClose,
  children,
}: {
  id: string;
  name: StarName;
  role: string;
  geometry: StarGeometry;
  depth: StarDepth;
  frameW: number;
  frameH: number;
  /** Sky-viewport zoom scale — pointer deltas divide by it so a drag tracks the cursor 1:1
      on a zoomed sky. Geometry stays in world px (SkyViewport coordinate model). */
  viewScale?: number;
  /** World coordinate of the viewport's top-left — read LIVE during a drag so edge auto-pan
      can move the sky under the held star while it stays pinned to the cursor. */
  viewOriginX?: number;
  viewOriginY?: number;
  /** The sky's fixed world area — drag/resize clamp to it (NOT the currently visible rect,
      so a star can travel the whole sky without zooming out). Defaults to the frame. */
  worldBounds?: WorldBounds;
  /** Bumped each time the star reopens — remounts the entrance animation (th-streak). */
  reopenToken: number;
  closing: boolean;
  flashing?: boolean;
  snapLines?: SnapLine[];
  hasImage?: boolean;
  imageSrc?: string;
  /** Base stacking order — raised to the top on interaction so the touched star sits above the
      others (bring-to-front). Dragging boosts above everything transiently. */
  z?: number;
  /** Called on pointerdown anywhere on the star (even interactive controls) — brings it to front. */
  onRaise?: (id: string) => void;
  /** Bare mode: the child is already a fully-chromed star (ChatStar / a WidgetShell widget), so
      StarWindow provides only position + drag + enter/exit animation — no second glass frame or
      header (avoids the double-frame; the child's own ✦-header is the star header). Drag starts
      on pointerdown anywhere that isn't an interactive control. */
  bare?: boolean;
  onMove: (id: string, geo: StarGeometry) => void;
  onDragStateChange?: (id: string, dragging: boolean) => void;
  collapsed?: boolean;
  onCollapse?: (id: string) => void;
  onClose: (id: string) => void;
  children?: ReactNode;
}): React.ReactElement {
  const [resizing, setResizing] = useState(false);
  const resizeRef = useRef<{ startX: number; startY: number; startW: number; startH: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef<{ offX: number; offY: number; downX: number; downY: number; lastX: number; lastY: number; lastT: number; vx: number; vy: number } | null>(null);
  const geoRef = useRef(geometry);
  geoRef.current = geometry;
  // Read live inside the window-level drag handlers (their effect deps don't track these props).
  const collapsedRef = useRef(collapsed);
  collapsedRef.current = collapsed;
  // Set true once a press has travelled past DRAG_CLICK_SLOP — gates the collapsed node's
  // click-to-reopen so a genuine drag never snaps the star back open on release.
  const movedRef = useRef(false);
  // Effective on-screen footprint: the fixed node when collapsed, else the stored geometry.
  const effW = () => (collapsedRef.current ? COLLAPSED_W : geoRef.current.w);
  const effH = () => (collapsedRef.current ? COLLAPSED_H : geoRef.current.h);
  // Bottom clamp: an expanded star may sink most of the way off-screen while keeping its 60px
  // header reachable; a compact collapsed node must stay fully inside the world instead.
  const dragMaxY = (maxY: number) => (collapsedRef.current ? maxY - COLLAPSED_H - 4 : maxY - 60);
  // Live view transform (zoomed/panned sky): world = pointer/scale + origin. Kept in a ref so
  // the drag handlers always see the CURRENT pan/zoom (edge auto-pan changes it mid-drag).
  const fallbackBounds: WorldBounds = { minX: 0, minY: 0, maxX: frameW, maxY: frameH };
  const viewRef = useRef({ scale: viewScale, ox: viewOriginX, oy: viewOriginY, b: worldBounds ?? fallbackBounds });
  viewRef.current = { scale: viewScale, ox: viewOriginX, oy: viewOriginY, b: worldBounds ?? fallbackBounds };

  useEffect(() => {
    if (!dragging) return;

    const onPointerMove = (ev: PointerEvent) => {
      const d = dragRef.current;
      if (!d) return;
      if (!movedRef.current && Math.hypot(ev.clientX - d.downX, ev.clientY - d.downY) > DRAG_CLICK_SLOP) {
        movedRef.current = true;
      }
      const now = performance.now();
      const dt = Math.max(1, now - d.lastT);
      const vw = viewRef.current;
      let nx = ev.clientX / vw.scale + vw.ox - d.offX;
      let ny = ev.clientY / vw.scale + vw.oy - d.offY;
      nx = clamp(nx, vw.b.minX + 4, vw.b.maxX - effW() - 4);
      ny = clamp(ny, vw.b.minY + 4, dragMaxY(vw.b.maxY));
      d.vx = ((nx - d.lastX) / dt) * 16;
      d.vy = ((ny - d.lastY) / dt) * 16;
      d.lastX = nx;
      d.lastY = ny;
      d.lastT = now;
      onMove(id, { ...geoRef.current, x: nx, y: ny });
    };

    const onPointerUp = () => {
      const d = dragRef.current;
      setDragging(false);
      onDragStateChange?.(id, false);
      if (d) {
        let gx = clamp(d.vx * DRAG_INERTIA, -DRAG_GLIDE_CLAMP, DRAG_GLIDE_CLAMP);
        let gy = clamp(d.vy * DRAG_INERTIA, -DRAG_GLIDE_CLAMP, DRAG_GLIDE_CLAMP);
        if (Math.abs(gx) <= 4) gx = 0;
        if (Math.abs(gy) <= 4) gy = 0;
        const vw = viewRef.current;
        const w = effW();
        const h = effH();
        const maxX = vw.b.maxX - w - 4;
        const maxY = dragMaxY(vw.b.maxY);
        let destX = clamp(d.lastX + gx, vw.b.minX + 4, maxX);
        let destY = clamp(d.lastY + gy, vw.b.minY + 4, maxY);
        // 48px snap-to-constellation (D20): if the destination center lands within SNAP_RADIUS
        // of any known line, pull it onto the line's nearest point.
        if (snapLines && snapLines.length) {
          const cx = destX + w / 2;
          const cy = destY + h / 2;
          for (const line of snapLines) {
            const nearest = nearestPointOnSegment(cx, cy, line);
            const dist = Math.hypot(nearest.x - cx, nearest.y - cy);
            if (dist <= SNAP_RADIUS) {
              destX = clamp(nearest.x - w / 2, vw.b.minX + 4, maxX);
              destY = clamp(nearest.y - h / 2, vw.b.minY + 4, maxY);
              break;
            }
          }
        }
        onMove(id, { ...geoRef.current, x: destX, y: destY });
      }
      dragRef.current = null;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging, frameW, frameH, id]);

  // ── resize ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!resizing) return;

    const onPointerMove = (ev: PointerEvent) => {
      const r = resizeRef.current;
      if (!r) return;
      const vw = viewRef.current;
      const newW = clamp(r.startW + (ev.clientX - r.startX) / vw.scale, MIN_W, vw.b.maxX - geoRef.current.x - 4);
      const newH = clamp(r.startH + (ev.clientY - r.startY) / vw.scale, MIN_H, vw.b.maxY - geoRef.current.y - 4);
      onMove(id, { ...geoRef.current, w: newW, h: newH });
    };

    const onPointerUp = () => {
      setResizing(false);
      resizeRef.current = null;
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resizing, frameW, frameH, id]);

  const startResize = useCallback((ev: React.PointerEvent) => {
    ev.stopPropagation();
    ev.preventDefault();
    onRaise?.(id);
    resizeRef.current = {
      startX: ev.clientX,
      startY: ev.clientY,
      startW: geoRef.current.w,
      startH: geoRef.current.h,
    };
    setResizing(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const startDrag = (ev: React.PointerEvent) => {
    if (ev.button !== 0 && ev.pointerType === "mouse") return;
    // Any pointerdown on the star brings it to front — including clicks on its controls.
    onRaise?.(id);
    // In bare mode the whole pane is the drag surface — but never hijack a click on an
    // interactive control (inputs, buttons, links, role-based widgets, or opt-out nodes).
    if (bare) {
      const el = ev.target as HTMLElement;
      if (el.closest("input,textarea,select,button,a,[role='button'],[role='switch'],[role='tab'],[role='menuitem'],[data-no-drag],[data-resize-handle]")) return;
    }
    movedRef.current = false;
    dragRef.current = {
      offX: ev.clientX / viewRef.current.scale + viewRef.current.ox - geoRef.current.x,
      offY: ev.clientY / viewRef.current.scale + viewRef.current.oy - geoRef.current.y,
      downX: ev.clientX,
      downY: ev.clientY,
      lastX: geoRef.current.x,
      lastY: geoRef.current.y,
      lastT: performance.now(),
      vx: 0,
      vy: 0,
    };
    setDragging(true);
    onDragStateChange?.(id, true);
  };

  // Click-to-reopen a collapsed node — but only if the press was a click, not a drag (a drag
  // ends in a synthetic click on the same node, which would otherwise reopen what we just moved).
  const handleReopen = (e: React.MouseEvent) => {
    if (!collapsed) return;
    e.stopPropagation();
    if (movedRef.current) return;
    onCollapse?.(id);
  };

  // Stacking: the star's own `z` (raised on interaction) is the base; dragging floats it above
  // everything transiently, flashing sits just above its neighbours.
  const baseZ = z ?? depth * 10;
  const zIndex = dragging ? 100000 : flashing ? baseZ + 1 : baseZ;
  const border = dragging || flashing ? "var(--th-flash-glow)" : DEPTH_BORDER[depth];
  const shadow = dragging
    ? "var(--shadow-lg), var(--th-glow-gold-strong)"
    : flashing
      ? "var(--shadow-lg), var(--th-glow-gold-strong)"
      : DEPTH_SHADOW[depth];
  const transform = dragging ? `scale(${DRAG_LIFT_SCALE}) rotate(${DRAG_TILT_DEG}deg)` : depth === 1 ? "scale(.94)" : "none";
  // Position uses PHYSICAL left/top — the sky is a coordinate canvas, not flowed content, so a
  // star must not mirror when the UI direction flips (that was the RTL "inverted drag" bug).
  const isCollapsed = collapsed;

  // When collapsed the outer box is a transparent shell — CollapsedStar paints the whole
  // point-of-light node, so there's no second frame to fight the dormant-star treatment.
  const frameless = bare || isCollapsed;
  const transition = dragging || resizing
    ? "none"
    : `left ${DRAG_SETTLE_MS}ms var(--th-spring), top ${DRAG_SETTLE_MS}ms var(--th-spring), inline-size var(--th-settle) var(--th-expo), block-size var(--th-settle) var(--th-expo), border-radius var(--th-settle) var(--th-expo), box-shadow var(--th-med) var(--th-expo), border-color var(--th-med) var(--th-expo), background-color var(--th-settle) var(--th-expo), backdrop-filter var(--th-settle) var(--th-expo)`;

  const style: CSSProperties = {
    position: "absolute",
    // The world layer is pointer-events:none (so the pan layer sees the empty sky through
    // it) — each star re-enables its own hit-testing.
    pointerEvents: "auto",
    left: geometry.x,
    top: geometry.y,
    inlineSize: isCollapsed ? COLLAPSED_W : geometry.w,
    blockSize: isCollapsed ? COLLAPSED_H : geometry.h,
    zIndex,
    borderRadius: (bare && !isCollapsed) ? undefined : "var(--radius-lg)",
    background: frameless ? "transparent" : DEPTH_GLASS[depth],
    backdropFilter: frameless ? undefined : `blur(${DEPTH_BLUR[depth]})`,
    WebkitBackdropFilter: frameless ? undefined : `blur(${DEPTH_BLUR[depth]})`,
    border: frameless ? undefined : `1px solid ${border}`,
    boxShadow: frameless ? (!isCollapsed && (dragging || flashing) ? "var(--th-glow-gold-strong)" : undefined) : shadow,
    transition,
    transform,
    opacity: depth === 1 && !dragging ? 0.88 : 1,
    animation: closing
      ? "th-collapse var(--th-settle) var(--th-expo) both"
      : dragging
        ? undefined
        : `${reopenToken > 0 ? "th-streak var(--th-spring-d) var(--th-spring) both, " : ""}${FLOAT_ANIM[depth]}`,
    userSelect: "none",
    cursor: bare ? (dragging ? "grabbing" : "grab") : undefined,
    touchAction: bare ? "none" : undefined,
    overflow: "hidden",
  };

  const resizeHandle = (
    <div
      data-resize-handle
      data-no-drag
      onPointerDown={startResize}
      style={{
        position: "absolute",
        insetBlockEnd: 0,
        insetInlineEnd: 0,
        inlineSize: RESIZE_HANDLE_SIZE,
        blockSize: RESIZE_HANDLE_SIZE,
        cursor: "nwse-resize",
        zIndex: 3,
        display: "flex",
        alignItems: "flex-end",
        justifyContent: "flex-end",
        padding: "2px",
        touchAction: "none",
      }}
    >
      <svg width="10" height="10" viewBox="0 0 10 10" style={{ opacity: 0.45 }}>
        <line x1="9" y1="1" x2="1" y2="9" stroke="var(--th-gold)" strokeWidth="1.2" />
        <line x1="9" y1="4" x2="4" y2="9" stroke="var(--th-gold)" strokeWidth="1.2" />
        <line x1="9" y1="7" x2="7" y2="9" stroke="var(--th-gold)" strokeWidth="1.2" />
      </svg>
    </div>
  );

  // Bare: the child is a complete star; StarWindow only positions/drags/animates it. A small
  // floating control-dots cluster keeps hide/close reachable without a second header.
  if (bare) {
    return (
      <div key={`${id}-r${reopenToken}`} data-depth={depth} data-star={id} style={style} onPointerDown={startDrag}>
        <CollapsedStar name={name} role={role} collapsed={!!isCollapsed} onReopen={handleReopen} onClose={() => onClose(id)} />

        <div style={{
          opacity: isCollapsed ? 0 : 1,
          pointerEvents: isCollapsed ? "none" : "auto",
          transition: "opacity 0.3s ease",
          height: "100%",
          display: "flex",
          flexDirection: "column"
        }}>
          <div style={{ position: "absolute", insetBlockStart: "var(--space-3)", insetInlineEnd: "var(--space-3)", display: "flex", gap: "var(--space-2)", zIndex: 2, alignItems: "center" }}>
            <button title="collapse" data-no-drag onPointerDown={(e) => e.stopPropagation()} onClick={() => onCollapse?.(id)} style={{ padding: "8px", margin: "-8px", background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none" }}>
              <span style={{ inlineSize: "8px", blockSize: "8px", borderRadius: "50%", background: "var(--mist-600)", display: "block" }} />
            </button>
            <button title="close" data-no-drag onPointerDown={(e) => e.stopPropagation()} onClick={() => onClose(id)} className="th-star-close-btn" style={{ padding: "8px", margin: "-8px", background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none" }}>
              <span style={{ inlineSize: "10px", blockSize: "10px", borderRadius: "50%", background: "rgba(239,68,68,.7)", display: "block" }} />
            </button>
          </div>
          {children}
          {resizeHandle}
        </div>
        <style>{`
          .th-star-close-btn:hover span { box-shadow: 0 0 8px rgba(239,68,68,.9); }
          [data-resize-handle]:hover svg { opacity: 0.8 !important; }
        `}</style>
      </div>
    );
  }

  return (
    <div
      key={`${id}-r${reopenToken}`}
      data-depth={depth}
      data-star={id}
      style={{ ...style, display: "flex", flexDirection: "column" }}
    >
      <CollapsedStar name={name} role={role} collapsed={!!isCollapsed} onReopen={handleReopen} onClose={() => onClose(id)} />

      <div style={{
        opacity: isCollapsed ? 0 : 1,
        pointerEvents: isCollapsed ? "none" : "auto",
        transition: "opacity 0.3s ease",
        display: "flex",
        flexDirection: "column",
        flex: 1,
        minBlockSize: 0
      }}>
        <div
          onPointerDown={startDrag}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "var(--space-3) var(--space-4)",
            borderBlockEnd: "1px solid var(--th-border-subtle)",
            cursor: dragging ? "grabbing" : "grab",
            touchAction: "none",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", minInlineSize: 0 }}>
            <span style={{ color: "var(--th-gold)", textShadow: "0 0 10px rgba(212,161,58,.8)", fontSize: "13px" }}>✦</span>
            <span style={{ fontSize: "var(--text-body-sm)", fontWeight: "var(--weight-semibold)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {name.arabic}
            </span>
            <span className="th-overline" style={{ fontSize: "9.5px", letterSpacing: ".14em" }}>
              {name.latin.toUpperCase()} · {role}
            </span>
          </div>
          <div style={{ display: "flex", gap: "var(--space-2)", alignItems: "center" }}>
            <button
              title="collapse"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onCollapse?.(id)}
              style={{ padding: "8px", margin: "-8px", background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none" }}
            >
              <span style={{ inlineSize: "8px", blockSize: "8px", borderRadius: "50%", background: "var(--mist-600)", display: "block" }} />
            </button>
            <button
              title="close"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={() => onClose(id)}
              className="th-star-close-btn"
              style={{ padding: "8px", margin: "-8px", background: "transparent", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none" }}
            >
              <span style={{ inlineSize: "10px", blockSize: "10px", borderRadius: "50%", background: "rgba(239,68,68,.7)", display: "block" }} />
            </button>
          </div>
        </div>
        {hasImage && imageSrc ? (
          <img src={imageSrc} alt="" draggable={false} style={{ display: "block", inlineSize: "100%", blockSize: "150px", objectFit: "cover", pointerEvents: "none" }} />
        ) : null}
        <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto", padding: "var(--space-3) var(--space-4)", fontSize: "var(--text-body-sm)", lineHeight: "1.8", color: "var(--th-mist)" }}>
          {children}
        </div>
        {resizeHandle}
      </div>
      <style>{`
        .th-star-close-btn:hover span { box-shadow: 0 0 8px rgba(239,68,68,.9); }
        [data-resize-handle]:hover svg { opacity: 0.8 !important; }
        [data-fidelity="low"] [data-star] { backdrop-filter: none !important; -webkit-backdrop-filter: none !important; animation: none !important; background: var(--surface-card) !important; opacity: 1 !important; transform: none !important; }
      `}</style>
    </div>
  );
}

// The "dormant star" — a collapsed star's point-of-light node (living-sky.md: close/collapse
// leaves a star lingering as a bright point you can drag and reopen). It fills the collapsed
// outer box (COLLAPSED_W×COLLAPSED_H); the outer box is transparent while collapsed so this is
// the sole visual. Cross-fades to opacity 0 when expanded so the size morph reads as one motion.
// Drag is owned by the parent (pointerdown bubbles up to StarWindow.startDrag); a click reopens,
// but only when it wasn't a drag — the parent's handleReopen enforces that.
function CollapsedStar({
  name,
  role,
  collapsed,
  onReopen,
  onClose,
}: {
  name: StarName;
  role: string;
  collapsed: boolean;
  onReopen: (e: React.MouseEvent) => void;
  onClose: () => void;
}): React.ReactElement {
  return (
    <div
      className="th-dormant"
      data-collapsed={collapsed ? "true" : "false"}
      // NOT role="button": the node must remain a draggable star surface. StarWindow's bare-mode
      // drag guard refuses to start a drag on any [role='button'] (so clicks on real controls
      // don't drag) — marking the whole node a button would make it un-draggable. Reopen is a
      // click on this surface; the dedicated × button below is the only real control here.
      aria-label={`${name.arabic} — ${name.latin} · ${role}`}
      title={`${name.latin} · ${role}`}
      onClick={onReopen}
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "var(--space-1)",
        opacity: collapsed ? 1 : 0,
        pointerEvents: collapsed ? "auto" : "none",
        transition: "opacity var(--th-med) var(--th-expo), transform var(--th-med) var(--th-expo), box-shadow var(--th-med) var(--th-expo), border-color var(--th-med) var(--th-expo)",
        zIndex: 10,
      }}
    >
      <span aria-hidden className="th-dormant-halo" />
      <span aria-hidden className="th-dormant-mark">✦</span>
      <span className="th-dormant-name">{name.arabic}</span>
      <span className="th-dormant-latin">{name.latin}</span>
      <button
        type="button"
        title="close"
        data-no-drag
        className="th-dormant-close"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onClose();
        }}
      >
        <span aria-hidden>×</span>
      </button>
    </div>
  );
}

function clamp(v: number, min: number, max: number): number {
  if (max < min) return min; // frame smaller than the star — pin to the start edge
  return Math.max(min, Math.min(max, v));
}

function nearestPointOnSegment(px: number, py: number, seg: SnapLine): { x: number; y: number } {
  const { x1, y1, x2, y2 } = seg;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return { x: x1, y: y1 };
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  return { x: x1 + t * dx, y: y1 + t * dy };
}
