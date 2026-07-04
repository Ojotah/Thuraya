"use client";
// Archive viewer — «القائد» ALKAID · ZIP (viewers.md §4.13). Contents list, no auto-extract.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon, type IconName } from "../ui/index.ts";
import { ViewerFrame } from "./ViewerFrame.tsx";

interface Entry {
  icon: IconName;
  name: string;
  count: string;
}

const ENTRIES: Entry[] = [
  { icon: "folder", name: "صور/", count: "١٢٠" },
  { icon: "file-text", name: "تقرير.pdf", count: "2.4MB" },
  { icon: "file-code", name: "src/", count: "٤٨" },
];

export function ArchiveViewer({
  sizeLabel = "248MB",
  onClose,
  onExtract,
}: {
  sizeLabel?: string;
  onClose?: () => void;
  onExtract?: () => void;
}): React.ReactElement {
  const { t } = useI18n();
  const [hover, setHover] = useState(false);

  return (
    <ViewerFrame
      starNameAr="القائد"
      monoTag="ALKAID · ZIP"
      gliphGold={false}
      onClose={onClose}
      meta={<span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{sizeLabel}</span>}
      bodyStyle={{ padding: "10px var(--space-4)", display: "flex", flexDirection: "column" }}
    >
      {ENTRIES.map((e, i) => (
        <div
          key={e.name}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "7px 0",
            borderBottom: i === ENTRIES.length - 1 ? "none" : "1px solid var(--th-border)",
            fontSize: "12.5px",
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--th-mist)" }}>
            <Icon name={e.icon} size={13} />
            {e.name}
          </span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{e.count}</span>
        </div>
      ))}
      <button
        type="button"
        onClick={onExtract}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        style={{
          marginTop: "var(--space-2)",
          fontSize: "12px",
          fontWeight: 600,
          padding: "var(--space-2)",
          borderRadius: "10px",
          border: "1px solid var(--th-border-gold)",
          background: hover ? "var(--th-gold-wash-4)" : "var(--th-gold-wash-2)",
          color: "var(--gold-300)",
          cursor: "pointer",
        }}
      >
        {t("viewers.extract")} ✦
      </button>
    </ViewerFrame>
  );
}
