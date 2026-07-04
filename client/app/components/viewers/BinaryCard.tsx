"use client";
// Binary/unknown card — «الغول» ALGOL · BINARY (viewers.md §4.14). NEVER attempts a preview.
// Star glyph is mist, not gold, per the mockup ("the demon star" — dimmed).
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon } from "../ui/index.ts";
import { ViewerFrame } from "./ViewerFrame.tsx";

export function BinaryCard({
  filename = "firmware.bin",
  sha256 = "9f2a…c41e",
  sizeLabel = "18.2MB",
  onClose,
  onDownload,
}: {
  filename?: string;
  sha256?: string;
  sizeLabel?: string;
  onClose?: () => void;
  onDownload?: () => void;
}): React.ReactElement {
  const { t } = useI18n();
  return (
    <ViewerFrame starNameAr="الغول" monoTag="ALGOL · BINARY" gliphGold={false} onClose={onClose}>
      <div
        style={{
          padding: "14px var(--space-4)",
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-2)",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <div
          style={{
            width: "44px",
            height: "44px",
            borderRadius: "12px",
            border: "1px dashed var(--th-border-strong)",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            color: "var(--th-text-4)",
          }}
        >
          <Icon name="file-question" size={18} />
        </div>
        <span style={{ fontSize: "12.5px", color: "var(--text-primary)" }}>
          {filename} — {t("viewers.binaryName")}
        </span>
        <span
          dir="ltr"
          style={{ fontFamily: "var(--th-mono)", fontSize: "9px", color: "var(--th-text-4)", wordBreak: "break-all" }}
        >
          {t("viewers.sha256")}: {sha256} · {sizeLabel}
        </span>
        <button
          type="button"
          onClick={onDownload}
          style={{
            fontSize: "11.5px",
            padding: "7px 16px",
            borderRadius: "9px",
            border: "1px solid var(--th-border-strong)",
            background: "var(--th-fill-2)",
            color: "var(--th-mist)",
            cursor: "pointer",
          }}
        >
          {t("viewers.downloadOnly")}
        </button>
      </div>
    </ViewerFrame>
  );
}
