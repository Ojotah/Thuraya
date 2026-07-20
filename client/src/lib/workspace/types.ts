export interface WorkspaceRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ViewportState {
  x: number;
  y: number;
  scale: number;
}

export interface Point {
  x: number;
  y: number;
}

export interface SnapLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface WorldBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface DragState {
  offX: number;
  offY: number;
  downX: number;
  downY: number;
  lastX: number;
  lastY: number;
  lastT: number;
  vx: number;
  vy: number;
}

export interface ResizeState {
  startX: number;
  startY: number;
  startW: number;
  startH: number;
}
