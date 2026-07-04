"use client";
// Image viewer — «الشعرى» SIRIUS · IMAGE (viewers.md §4.1). Zoom 50–300%, rotate 90° steps.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon } from "../ui/index.ts";
import { ViewerFrame } from "./ViewerFrame.tsx";

export function ImageViewer({
  src,
  filename = "sunset.heic",
  sizeLabel = "4.2MB",
  onClose,
}: {
  src: string;
  filename?: string;
  sizeLabel?: string;
  onClose?: () => void;
}): React.ReactElement {
  const { t, num } = useI18n();
  const [zoom, setZoom] = useState(100);
  const [rot, setRot] = useState(0);

  const zoomIn = () => setZoom((z) => Math.min(300, z + 25));
  const zoomOut = () => setZoom((z) => Math.max(50, z - 25));
  const rotate = () => setRot((r) => r + 90);

  return (
    <ViewerFrame starNameAr="الشعرى" monoTag="SIRIUS · IMAGE" float="A" onClose={onClose}>
      <div
        style={{
          height: "210px",
          overflow: "hidden",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "var(--th-stage-bg)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={filename}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            transform: `scale(${zoom / 100}) rotate(${rot}deg)`,
            transition: "transform var(--th-med) var(--th-expo)",
            cursor: "grab",
          }}
        />
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "9px var(--space-4)",
          borderTop: "1px solid var(--th-border)",
        }}
      >
        <div style={{ display: "flex", gap: "var(--space-2)" }}>
          <button type="button" onClick={zoomOut} aria-label={t("viewers.zoom")} style={toolBtn()}>
            −
          </button>
          <button type="button" onClick={zoomIn} aria-label={t("viewers.zoom")} style={toolBtn()}>
            +
          </button>
          <button type="button" onClick={rotate} aria-label={t("viewers.rotate")} style={toolBtn()}>
            <Icon name="rotate-cw" size={13} />
          </button>
        </div>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--th-text-4)" }}>
          {num(zoom)}٪ · {filename} · {sizeLabel}
        </span>
      </div>
    </ViewerFrame>
  );
}

function toolBtn(): React.CSSProperties {
  return {
    width: "30px",
    height: "30px",
    borderRadius: "9px",
    border: "1px solid var(--th-border-strong)",
    background: "var(--th-fill-2)",
    color: "var(--th-mist)",
    fontSize: "15px",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
  };
}
