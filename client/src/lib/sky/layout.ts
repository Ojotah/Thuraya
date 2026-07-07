// The star LAYOUT ENGINE (THURAYA-PLAN.md Phase 2) — where a model-lit star lands in the
// sky. The design's reference implementation hardcodes positions; this makes placement
// dynamic and deterministic:
//   • DIRECTION-AWARE (§1.4): Arabic → the FIRST star shifts to the RIGHT and stars arrange
//     right-to-left; English → the mirror. The direction comes from the request language
//     (the daemon's `turnLanguage` frame), not from the UI chrome language.
//   • COLLISION-AVOIDING: a new star lands in the first free slot scanning in arrangement
//     order (across the direction axis, then down), never overlapping an open star.
//   • DETERMINISTIC + PURE: no DOM, no randomness — the verify harness runs it headless.
// The model plays no part here (invariant #7): it declares WHAT to open; the app decides
// WHERE, and the constellation chain (creation order) is drawn between the results.

export type ArrangeDir = "rtl" | "ltr";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlaceOpts {
  /** Open stars already in the sky (their current geometry). */
  existing: Rect[];
  /** The new star's size. */
  size: { w: number; h: number };
  /** The sky frame size. */
  frame: { w: number; h: number };
  /** Arrangement direction for this turn's language (§1.4). */
  dir: ArrangeDir;
  /** Outer margin kept free around the frame edges. */
  margin?: number;
  /** Space kept free at the top (shell chrome) and bottom (dormant chips / entry). */
  top?: number;
  bottom?: number;
  /** Minimum gap between stars. */
  gap?: number;
}

const DEFAULT_MARGIN = 32;
const DEFAULT_TOP = 96;
const DEFAULT_BOTTOM = 120;
const DEFAULT_GAP = 24;

function overlaps(a: Rect, b: Rect, gap: number): boolean {
  return a.x < b.x + b.w + gap && a.x + a.w + gap > b.x && a.y < b.y + b.h + gap && a.y + a.h + gap > b.y;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/**
 * Place one new star. Scans candidate slots row by row: each row starts at the direction
 * edge (right edge for RTL, left for LTR) and steps INWARD along the arrangement direction;
 * rows step down. The first collision-free slot wins — so the first star in an empty Arabic
 * sky sits top-right, the second lands to its left, and an English sky mirrors that exactly.
 * When the sky is genuinely full, falls back to a deterministic cascade over the count
 * (clamped inside the frame) rather than refusing to place.
 */
export function placeStar(opts: PlaceOpts): { x: number; y: number } {
  const margin = opts.margin ?? DEFAULT_MARGIN;
  const top = opts.top ?? DEFAULT_TOP;
  const bottom = opts.bottom ?? DEFAULT_BOTTOM;
  const gap = opts.gap ?? DEFAULT_GAP;
  const { w, h } = opts.size;
  const fw = Math.max(opts.frame.w, w + margin * 2);
  const fh = Math.max(opts.frame.h, h + top + bottom);

  const minX = margin;
  const maxX = fw - w - margin;
  const minY = top;
  const maxY = fh - h - bottom < minY ? minY : fh - h - bottom;

  const stepX = Math.max(48, Math.round(w / 2) + gap);
  const stepY = Math.max(48, Math.round(h / 2) + gap);

  for (let y = minY; y <= maxY + 0.5; y += stepY) {
    const cy = clamp(y, minY, maxY);
    for (let off = 0; minX + off <= maxX + 0.5; off += stepX) {
      // The direction edge anchors each row: RTL scans right→left, LTR left→right.
      const cx = clamp(opts.dir === "rtl" ? maxX - off : minX + off, minX, maxX);
      const candidate: Rect = { x: cx, y: cy, w, h };
      if (!opts.existing.some((r) => overlaps(candidate, r, gap))) return { x: cx, y: cy };
    }
  }

  // Sky full: deterministic cascade by count, clamped (matches the pre-Phase-2 fallback).
  const n = opts.existing.length;
  return {
    x: clamp(opts.dir === "rtl" ? maxX - n * 40 : minX + n * 40, minX, maxX),
    y: clamp(minY + n * 34, minY, maxY),
  };
}

/**
 * Re-place a whole sky (used when restoring a sky's stars on resume/switch): folds
 * placeStar over the stars in order, so a restored sky arranges exactly like a sky
 * whose stars had been opened one by one in that direction.
 */
export function arrangeAll(sizes: Array<{ w: number; h: number }>, frame: { w: number; h: number }, dir: ArrangeDir, opts: Partial<PlaceOpts> = {}): Array<{ x: number; y: number }> {
  const placed: Rect[] = [];
  const out: Array<{ x: number; y: number }> = [];
  for (const size of sizes) {
    const p = placeStar({ ...opts, existing: placed, size, frame, dir });
    placed.push({ ...p, ...size });
    out.push(p);
  }
  return out;
}
