"use client";
// Acting flare choreography (S-36): a gold flare born at the Pleiades cluster's center, gliding
// 700ms expo to a target star, which then flashes gold. Timeline 60/800/2000ms; dir-aware origin
// (near inline-start in RTL). Skips entirely under reduced motion (living-sky.md §3e/§8.8).
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";

export interface FlareTarget {
  x: number;
  y: number;
}

export interface ActingFlareHandle {
  /** Fire the choreography toward a target star center (frame-local px). Calls onArrive at the
      800ms mark (flash the target) and onSettle at 2000ms (return to idle). */
  fire: (target: FlareTarget, onArrive: () => void, onSettle: () => void) => void;
}

export function ActingFlare({
  frameW,
  onHandle,
}: {
  frameW: number;
  onHandle: (h: ActingFlareHandle) => void;
}): React.ReactElement | null {
  const { dir } = useI18n();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [visible, setVisible] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const reducedMotion = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    onHandle({
      fire: (target, onArrive, onSettle) => {
        timers.current.forEach(clearTimeout);
        timers.current = [];
        if (reducedMotion) {
          onArrive();
          timers.current.push(setTimeout(onSettle, 200));
          return;
        }
        // Born at the Pleiades center: near inline-start in RTL, near inline-end in LTR.
        const startX = dir === "rtl" ? 60 : frameW - 60;
        const startY = 54;
        setPos({ x: startX, y: startY });
        setVisible(true);
        timers.current.push(
          setTimeout(() => setPos({ x: target.x, y: target.y }), 60),
          setTimeout(() => {
            setVisible(false);
            onArrive();
          }, 800),
          setTimeout(onSettle, 2000),
        );
      },
    });
    return () => timers.current.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dir, frameW]);

  if (!visible || !pos) return null;

  return (
    <div
      aria-hidden="true"
      style={{
        position: "absolute",
        insetInlineStart: pos.x,
        top: pos.y,
        inlineSize: "14px",
        blockSize: "14px",
        margin: "-7px",
        borderRadius: "50%",
        background: "var(--th-flare-core)",
        boxShadow: "0 0 18px 6px rgba(230,194,108,.85), 0 0 44px 14px rgba(212,161,58,.4)",
        zIndex: 90,
        pointerEvents: "none",
        transition: "inset-inline-start 700ms var(--th-expo), top 700ms var(--th-expo)",
      }}
    />
  );
}
