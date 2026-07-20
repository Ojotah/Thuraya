import { describe, it, expect } from "vitest";
import { WorkspaceEngine } from "./engine";

describe("WorkspaceEngine", () => {
  it("clamp clamps a value between min and max", () => {
    expect(WorkspaceEngine.clamp(10, 0, 100)).toBe(10);
    expect(WorkspaceEngine.clamp(-10, 0, 100)).toBe(0);
    expect(WorkspaceEngine.clamp(110, 0, 100)).toBe(100);
    // Pin to start edge if max < min
    expect(WorkspaceEngine.clamp(10, 100, 50)).toBe(100);
  });

  it("nearestPointOnSegment finds the nearest point", () => {
    const line = { x1: 0, y1: 0, x2: 100, y2: 0 };
    expect(WorkspaceEngine.nearestPointOnSegment(50, 50, line)).toEqual({ x: 50, y: 0 });
    expect(WorkspaceEngine.nearestPointOnSegment(-50, 50, line)).toEqual({ x: 0, y: 0 });
    expect(WorkspaceEngine.nearestPointOnSegment(150, 50, line)).toEqual({ x: 100, y: 0 });
  });

  it("calculateWorldBounds expands min zoom", () => {
    const frame = { w: 1000, h: 1000 };
    const bounds = WorkspaceEngine.calculateWorldBounds(frame);
    expect(bounds.minX).toBeLessThan(0);
    expect(bounds.minY).toBeLessThan(0);
    expect(bounds.maxX).toBeGreaterThan(1000);
    expect(bounds.maxY).toBeGreaterThan(1000);
  });

  it("calculateEdgePan returns dx/dy when near edges", () => {
    const panTopLeft = WorkspaceEngine.calculateEdgePan(10, 10, 0, 0, 1000, 1000);
    expect(panTopLeft.x).toBeGreaterThan(0);
    expect(panTopLeft.y).toBeGreaterThan(0);

    const panCenter = WorkspaceEngine.calculateEdgePan(500, 500, 0, 0, 1000, 1000);
    expect(panCenter.x).toBe(0);
    expect(panCenter.y).toBe(0);

    const panBottomRight = WorkspaceEngine.calculateEdgePan(990, 990, 0, 0, 1000, 1000);
    expect(panBottomRight.x).toBeLessThan(0);
    expect(panBottomRight.y).toBeLessThan(0);
  });

  it("calculateDragRelease applies inertia and snaps", () => {
    const d = { offX: 0, offY: 0, downX: 0, downY: 0, lastX: 50, lastY: 50, lastT: 0, vx: 5, vy: 0 };
    const geo = { x: 50, y: 50, w: 100, h: 100 };
    const bounds = { minX: 0, minY: 0, maxX: 1000, maxY: 1000 };
    
    // With inertia, lastX (50) + vx (5) * INERTIA (6) = 80
    const result = WorkspaceEngine.calculateDragRelease(d, geo, 100, 100, 1000, { b: bounds });
    expect(result.x).toBe(80);
    expect(result.y).toBe(50);

    // With snap line
    const snapLines = [{ x1: 80, y1: 0, x2: 80, y2: 1000 }];
    const snapped = WorkspaceEngine.calculateDragRelease(d, geo, 100, 100, 1000, { b: bounds }, snapLines);
    // DestX (80) + w/2 (50) = cx (130).
    // Nearest point on x=80 is x=80.
    // Dist = 130 - 80 = 50. Since 50 is not <= SNAP_RADIUS (48), it does not snap!
    expect(snapped.x).toBe(80);

    // If vx was smaller, it would snap
    const d2 = { ...d, vx: 1 }; // DestX = 50 + 6 = 56. cx = 106. Dist = 106 - 80 = 26 <= 48
    const snapped2 = WorkspaceEngine.calculateDragRelease(d2, geo, 100, 100, 1000, { b: bounds }, snapLines);
    // Nearest X is 80. new x = 80 - w/2 (50) = 30
    expect(snapped2.x).toBe(30);
  });
});
