"use client";
// Gallery / lightbox — «الفرقدان» PHERKAD · GALLERY (viewers.md §4.2).
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { ViewerFrame } from "./ViewerFrame.tsx";

export function Gallery({
  images,
  onClose,
}: {
  images: string[];
  onClose?: () => void;
}): React.ReactElement {
  const { t, num } = useI18n();
  const [idx, setIdx] = useState(0);
  const len = images.length;

  const prev = () => setIdx((i) => (i - 1 + len) % len);
  const next = () => setIdx((i) => (i + 1) % len);

  return (
    <ViewerFrame
      starNameAr="الفرقدان"
      monoTag="PHERKAD · GALLERY"
      float="B"
      onClose={onClose}
      meta={
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
          {num(idx + 1)} / {num(len)}
        </span>
      }
    >
      <div style={{ height: "172px", overflow: "hidden", background: "var(--th-stage-bg)", position: "relative" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          key={idx}
          src={images[idx]}
          alt=""
          className="th-enter-settle"
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
        <button
          type="button"
          onClick={prev}
          aria-label={t("viewers.galleryPrev")}
          style={{ ...arrowStyle(), insetInlineStart: "8px" }}
        >
          ‹
        </button>
        <button
          type="button"
          onClick={next}
          aria-label={t("viewers.galleryNext")}
          style={{ ...arrowStyle(), insetInlineEnd: "8px" }}
        >
          ›
        </button>
      </div>
      <div style={{ display: "flex", gap: "6px", padding: "10px var(--space-4)" }}>
        {images.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={i}
            src={src}
            alt=""
            onClick={() => setIdx(i)}
            style={{
              width: "56px",
              height: "38px",
              objectFit: "cover",
              borderRadius: "8px",
              cursor: "pointer",
              border: `2px solid ${i === idx ? "var(--th-gold)" : "transparent"}`,
              opacity: i === idx ? 1 : 0.55,
              transition: "all var(--th-med) var(--th-expo)",
            }}
          />
        ))}
      </div>
    </ViewerFrame>
  );
}

function arrowStyle(): React.CSSProperties {
  return {
    position: "absolute",
    top: "50%",
    transform: "translateY(-50%)",
    width: "30px",
    height: "30px",
    borderRadius: "999px",
    border: "1px solid var(--th-glass-border)",
    background: "var(--th-scrim-2)",
    backdropFilter: "blur(8px)",
    color: "var(--th-mist)",
    cursor: "pointer",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "16px",
  };
}
