"use client";
// Shared star-frame chrome for every file/media viewer (S-30 recipe, viewers.md §4 intro).
// Title bar: ✦ + Arabic star name + mono "NAME · TYPE" + optional trailing meta + the three
// control dots (تركيز · إخماد · إغلاق = focus/dim/close). Glass body radius 20px.
// Motion: ENTER th-enter-streak, HOVER lift −4px + border brighten, EXIT th-exit-collapse.
// LOW fidelity tier: no blur/float (handled by [data-fidelity="low"] .th-glass-panel in
// globals.css — this component just avoids inline overrides that would fight it).
// HC (high-contrast): opaque bg + 2px borders, same global rule.
import { useState, type CSSProperties, type ReactNode } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";

export interface ViewerFrameProps {
  starNameAr: string;
  monoTag: string;
  /** Trailing metadata in the title bar (file size, codec, page count, etc.). */
  meta?: ReactNode;
  /** Idle float animation class name (th-floatA / th-floatB / none). */
  float?: "A" | "B" | "none";
  glow?: "gold" | "red" | "none";
  gliphGold?: boolean;
  onClose?: () => void;
  onFocus?: () => void;
  onDim?: () => void;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  bodyStyle?: CSSProperties;
  gridColumn?: string;
}

export function ViewerFrame({
  starNameAr,
  monoTag,
  meta,
  float = "none",
  glow = "none",
  gliphGold = true,
  onClose,
  onFocus,
  onDim,
  children,
  className,
  style,
  bodyStyle,
  gridColumn,
}: ViewerFrameProps): React.ReactElement {
  const { t } = useI18n();
  const [hover, setHover] = useState(false);
  const [closing, setClosing] = useState(false);

  const floatAnim =
    float === "A" ? "th-floatA 8s ease-in-out infinite alternate"
    : float === "B" ? "th-floatB 9s ease-in-out infinite alternate"
    : undefined;

  const glowShadow =
    glow === "gold" ? "var(--th-glow-gold)"
    : glow === "red" ? "var(--th-glow-red)"
    : "var(--shadow-lg)";

  const handleClose = () => {
    if (!onClose) return;
    setClosing(true);
    window.setTimeout(onClose, 320);
  };

  return (
    <div
      className={`th-glass-panel th-enter-streak ${closing ? "th-exit-collapse" : ""} ${className ?? ""}`}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: "flex",
        flexDirection: "column",
        inlineSize: "100%",
        blockSize: "100%",
        minBlockSize: "360px",
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        backdropFilter: "blur(var(--glass-blur))",
        WebkitBackdropFilter: "blur(var(--glass-blur))",
        border: `1px solid ${hover ? "var(--th-border-gold)" : "var(--th-glass-border)"}`,
        boxShadow: glowShadow,
        overflow: "hidden",
        transition: "border-color var(--th-fast) var(--th-expo), transform var(--th-fast) var(--th-expo)",
        transform: hover ? "translateY(-4px)" : undefined,
        animation: floatAnim,
        gridColumn,
        ...style,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "11px var(--space-4)",
          borderBottom: "1px solid var(--th-border)",
          gap: "var(--space-2)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "9px", minWidth: 0 }}>
          <span
            aria-hidden
            style={{
              color: gliphGold ? "var(--th-gold)" : "var(--th-mist)",
              textShadow: gliphGold ? "0 0 10px rgba(212,161,58,.8)" : "none",
              fontSize: "13px",
            }}
          >
            ✦
          </span>
          <span style={{ fontSize: "13.5px", fontWeight: 600, color: "var(--text-primary)", whiteSpace: "nowrap" }}>
            {starNameAr}
          </span>
          <span
            style={{
              fontFamily: "var(--th-mono)",
              fontSize: "10px",
              letterSpacing: ".14em",
              color: "var(--th-text-4)",
              whiteSpace: "nowrap",
            }}
          >
            {monoTag}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", flexShrink: 0 }}>
          {meta}
          <div style={{ display: "flex", gap: "6px" }} role="group" aria-label={t("viewers.focus")}>
            <button
              type="button"
              onClick={onFocus}
              title={t("viewers.focus")}
              aria-label={t("viewers.focus")}
              style={dotStyle("var(--th-gold)", true)}
            />
            <button
              type="button"
              onClick={onDim}
              title={t("viewers.dim")}
              aria-label={t("viewers.dim")}
              style={dotStyle("var(--mist-600)", false)}
            />
            <button
              type="button"
              onClick={handleClose}
              title={t("viewers.close")}
              aria-label={t("viewers.close")}
              style={dotStyle("var(--mist-600)", false)}
            />
          </div>
        </div>
      </div>
      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto", ...bodyStyle }}>{children}</div>
    </div>
  );
}

function dotStyle(bg: string, glowing: boolean): CSSProperties {
  return {
    width: "8px",
    height: "8px",
    borderRadius: "50%",
    border: "none",
    padding: 0,
    background: bg,
    boxShadow: glowing ? "0 0 6px rgba(212,161,58,.8)" : "none",
    cursor: "pointer",
  };
}
