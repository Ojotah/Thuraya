"use client";
// Universal progress/thinking loader (S-41, §11.9). Thinking Pleiades + rotating Arabic-first
// status verb + honest elapsed + ETA (degrades to «يعمل…», never a fake countdown).
import { useEffect, useState } from "react";
import { Pleiades, SkyCanvas } from "../../../src/lib/sky/react.tsx";
import { useI18n } from "../../../src/i18n/index.tsx";
import { formatElapsed, formatEta } from "../../../src/lib/numerals.ts";
import { ProgressBar } from "../ui/ProgressBar.tsx";

const LEXICON_KEYS = Array.from({ length: 10 }, (_, i) => `lexicon.${i + 1}`);
const ROTATE_MS = 2800;

export function Loader({
  startedAt,
  etaSeconds = null,
  label,
  caption,
  progress,
  size = 72,
}: {
  startedAt: number;
  etaSeconds?: number | null;
  label?: string;
  /** Optional task caption, e.g. «يحوّل «عرض.pptx» إلى PDF» — what the work actually is. */
  caption?: string;
  progress?: number; // 0..1 → determinate bar; omit → indeterminate
  size?: number;
}): React.ReactElement {
  const { t, lang } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  const [verbIdx, setVerbIdx] = useState(0);

  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (reduced) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const rot = setInterval(() => setVerbIdx((i) => (i + 1) % LEXICON_KEYS.length), ROTATE_MS);
    return () => { clearInterval(tick); clearInterval(rot); };
  }, [reduced]);

  const elapsedS = Math.max(0, (now - startedAt) / 1000);
  const remaining = etaSeconds != null ? Math.max(0, etaSeconds - elapsedS) : null;
  const eta = formatEta(remaining, { lang });
  const verb = label ?? t(LEXICON_KEYS[verbIdx]);

  return (
    <div
      className="th-enter-streak"
      style={{
        position: "relative", overflow: "hidden", inlineSize: "100%", minBlockSize: "160px",
        display: "flex", alignItems: "center", gap: "var(--space-4)",
        padding: "var(--space-5)", borderRadius: "var(--radius-lg)",
        background: "var(--th-bg-well)", border: "1px solid var(--th-border)",
      }}
    >
      {/* starfield backdrop behind the thinking cluster */}
      <SkyCanvas density={0.5} style={{ position: "absolute", inset: 0, zIndex: 0 }} />
      <div style={{ position: "relative", zIndex: 1, inlineSize: size, blockSize: size, flexShrink: 0 }}>
        <Pleiades state="thinking" scale={1} />
      </div>
      <div style={{ position: "relative", zIndex: 1, flex: 1, minInlineSize: 0, display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-3)", flexWrap: "wrap" }}>
          <span style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-title)", color: "var(--th-gold-hi)" }}>{verb}</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "var(--text-caption)", color: "var(--text-tertiary)" }}>
            {formatElapsed(elapsedS, { lang })}
            {eta ? ` · ${eta}` : ` · ${t("loader.working")}`}
          </span>
        </div>
        {caption && <span style={{ fontSize: "var(--text-body-sm)", color: "var(--th-text-3)" }}>{caption}</span>}
        <ProgressBar value={progress} indeterminate={progress == null} />
      </div>
    </div>
  );
}
