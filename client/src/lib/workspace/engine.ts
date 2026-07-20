import { WorkspaceRect, ViewportState, Point, SnapLine, WorldBounds, DragState, ResizeState } from "./types";

export const SKY_MIN_SCALE = 0.35;
export const SKY_MAX_SCALE = 2.5;
export const DRAG_INERTIA = 6;
export const DRAG_GLIDE_CLAMP = 90;
export const SNAP_RADIUS = 48;
export const MIN_W = 200;
export const MIN_H = 180;
const KEEP_VISIBLE_PX = 80;

export class WorkspaceEngine {
  /** Clamp a value between min and max */
  public static clamp(v: number, min: number, max: number): number {
    if (max < min) return min; // frame smaller than the star — pin to the start edge
    return Math.max(min, Math.min(max, v));
  }

  /** Find the nearest point on a line segment to a given point */
  public static nearestPointOnSegment(px: number, py: number, seg: SnapLine): Point {
    const { x1, y1, x2, y2 } = seg;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return { x: x1, y: y1 };
    let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    t = Math.max(0, Math.min(1, t));
    return { x: x1 + t * dx, y: y1 + t * dy };
  }

  /** The sky's FIXED world area: the home frame expanded to what min-zoom can see (centered). */
  public static calculateWorldBounds(frame: { w: number; h: number }): WorldBounds {
    const mx = (frame.w * (1 / SKY_MIN_SCALE - 1)) / 2;
    const my = (frame.h * (1 / SKY_MIN_SCALE - 1)) / 2;
    return { minX: -mx, minY: -my, maxX: frame.w + mx, maxY: frame.h + my };
  }

  /** Clamp the viewport so that at least KEEP_VISIBLE_PX of the world is visible */
  public static clampViewport(v: ViewportState, frame: { w: number; h: number }): ViewportState {
    const scale = Math.min(SKY_MAX_SCALE, Math.max(SKY_MIN_SCALE, v.scale));
    const b = this.calculateWorldBounds(frame);
    const x = Math.min(frame.w - KEEP_VISIBLE_PX - b.minX * scale, Math.max(KEEP_VISIBLE_PX - b.maxX * scale, v.x));
    const y = Math.min(frame.h - KEEP_VISIBLE_PX - b.minY * scale, Math.max(KEEP_VISIBLE_PX - b.maxY * scale, v.y));
    return { x, y, scale };
  }

  /** Zoom by a factor keeping a target point fixed */
  public static calculateZoomAt(current: ViewportState, px: number, py: number, factor: number, frame: { w: number; h: number }): ViewportState {
    const scale = Math.min(SKY_MAX_SCALE, Math.max(SKY_MIN_SCALE, current.scale * factor));
    if (scale === current.scale) return current;
    const wx = (px - current.x) / current.scale;
    const wy = (py - current.y) / current.scale;
    return this.clampViewport({ x: px - wx * scale, y: py - wy * scale, scale }, frame);
  }

  /** Calculate edge auto-pan delta when dragging against the frame edges */
  public static calculateEdgePan(pointerX: number, pointerY: number, frameLeft: number, frameTop: number, frameRight: number, frameBottom: number): Point {
    const EDGE = 44;
    const SPEED = 16;
    let dx = 0, dy = 0;
    if (pointerX < frameLeft + EDGE) dx = ((frameLeft + EDGE - pointerX) / EDGE) * SPEED;
    else if (pointerX > frameRight - EDGE) dx = -((pointerX - (frameRight - EDGE)) / EDGE) * SPEED;
    
    if (pointerY < frameTop + EDGE) dy = ((frameTop + EDGE - pointerY) / EDGE) * SPEED;
    else if (pointerY > frameBottom - EDGE) dy = -((pointerY - (frameBottom - EDGE)) / EDGE) * SPEED;

    return { x: dx, y: dy };
  }

  /** Calculate new star geometry during an active drag move */
  public static calculateDragUpdate(
    ev: { clientX: number; clientY: number },
    d: DragState,
    currentGeo: WorkspaceRect,
    effW: number,
    effH: number,
    dragMaxY: number,
    vw: { scale: number; ox: number; oy: number; b: WorldBounds },
    now: number
  ): { newGeo: WorkspaceRect; newDragState: DragState } {
    const dt = Math.max(1, now - d.lastT);
    let nx = ev.clientX / vw.scale + vw.ox - d.offX;
    let ny = ev.clientY / vw.scale + vw.oy - d.offY;
    
    nx = this.clamp(nx, vw.b.minX + 4, vw.b.maxX - effW - 4);
    ny = this.clamp(ny, vw.b.minY + 4, dragMaxY);
    
    const vx = ((nx - d.lastX) / dt) * 16;
    const vy = ((ny - d.lastY) / dt) * 16;
    
    return {
      newGeo: { ...currentGeo, x: nx, y: ny },
      newDragState: { ...d, lastX: nx, lastY: ny, lastT: now, vx, vy }
    };
  }

  /** Calculate final star geometry and snap logic on drag release */
  public static calculateDragRelease(
    d: DragState,
    currentGeo: WorkspaceRect,
    effW: number,
    effH: number,
    dragMaxY: number,
    vw: { b: WorldBounds },
    snapLines?: SnapLine[]
  ): WorkspaceRect {
    let gx = this.clamp(d.vx * DRAG_INERTIA, -DRAG_GLIDE_CLAMP, DRAG_GLIDE_CLAMP);
    let gy = this.clamp(d.vy * DRAG_INERTIA, -DRAG_GLIDE_CLAMP, DRAG_GLIDE_CLAMP);
    
    if (Math.abs(gx) <= 4) gx = 0;
    if (Math.abs(gy) <= 4) gy = 0;
    
    const maxX = vw.b.maxX - effW - 4;
    let destX = this.clamp(d.lastX + gx, vw.b.minX + 4, maxX);
    let destY = this.clamp(d.lastY + gy, vw.b.minY + 4, dragMaxY);

    if (snapLines && snapLines.length) {
      const cx = destX + effW / 2;
      const cy = destY + effH / 2;
      for (const line of snapLines) {
        const nearest = this.nearestPointOnSegment(cx, cy, line);
        const dist = Math.hypot(nearest.x - cx, nearest.y - cy);
        if (dist <= SNAP_RADIUS) {
          destX = this.clamp(nearest.x - effW / 2, vw.b.minX + 4, maxX);
          destY = this.clamp(nearest.y - effH / 2, vw.b.minY + 4, dragMaxY);
          break;
        }
      }
    }
    
    return { ...currentGeo, x: destX, y: destY };
  }

  /** Calculate new star geometry during a resize */
  public static calculateResize(
    ev: { clientX: number; clientY: number },
    r: ResizeState,
    currentGeo: WorkspaceRect,
    vw: { scale: number; b: WorldBounds }
  ): WorkspaceRect {
    const newW = this.clamp(r.startW + (ev.clientX - r.startX) / vw.scale, MIN_W, vw.b.maxX - currentGeo.x - 4);
    const newH = this.clamp(r.startH + (ev.clientY - r.startY) / vw.scale, MIN_H, vw.b.maxY - currentGeo.y - 4);
    return { ...currentGeo, w: newW, h: newH };
  }
}
