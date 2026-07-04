"use client";
// React bindings for the shared sky engine (U2). A <canvas> registers on mount and
// unregisters on unmount; mutable props are written as data-* attributes that the engine
// re-reads each frame, so changing a Pleiades state needs no rescan. Under reduced motion
// the engine draws a single frame and markDirty() schedules one-shot redraws on prop change.
import { useEffect, useRef, type CSSProperties } from "react";
import { sky, type PleiadesState } from "./engine.ts";

/** Ambient starfield. */
export function SkyCanvas(props: {
  density?: number;
  bloom?: boolean;
  static?: boolean;
  className?: string;
  style?: CSSProperties;
  "aria-hidden"?: boolean;
}): React.ReactElement {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    sky.register(cv);
    return () => sky.unregister(cv);
  }, []);

  // Re-read attributes if density/bloom/static change after mount.
  useEffect(() => {
    if (ref.current) sky.markDirty(ref.current);
  }, [props.density, props.bloom, props.static]);

  return (
    <canvas
      ref={ref}
      data-sky="1"
      data-density={props.density ?? 1}
      {...(props.bloom ? { "data-bloom": "1" } : {})}
      {...(props.static ? { "data-static": "1" } : {})}
      className={props.className}
      aria-hidden={props["aria-hidden"] ?? true}
      style={{ display: "block", width: "100%", height: "100%", ...props.style }}
    />
  );
}

/** The Pleiades presence cluster (the assistant's face). */
export function Pleiades(props: {
  state: PleiadesState;
  scale?: number;
  lite?: boolean;
  className?: string;
  style?: CSSProperties;
  title?: string;
}): React.ReactElement {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    sky.register(cv);
    return () => sky.unregister(cv);
  }, []);

  // State/scale/lite changes are attribute writes; nudge a redraw for the reduced-motion path.
  useEffect(() => {
    if (ref.current) sky.markDirty(ref.current);
  }, [props.state, props.scale, props.lite]);

  return (
    <canvas
      ref={ref}
      data-pleiades={props.state}
      data-scale={props.scale ?? 1}
      {...(props.lite ? { "data-lite": "1" } : {})}
      className={props.className}
      role="img"
      aria-label={props.title ?? `Thuraya presence: ${props.state}`}
      style={{ display: "block", width: "100%", height: "100%", ...props.style }}
    />
  );
}

/** Manual reduced-motion override (null = follow the OS setting). */
export function setSkyReducedMotion(v: boolean | null): void {
  sky.setReducedMotion(v);
}
