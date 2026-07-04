"use client";
// media widget (S-50, DS §2.5 file star): poster (object-fit cover, one of /assets/*.png)
// + filename + size meta. Target of display.kind:"file"|"visualization" (media type). The
// full viewer chrome (zoom/rotate/play controls) lives in U10's viewer stars — this is the
// lightweight envelope-widget rendering, e.g. as hosted inside ChatStar / the gallery.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell, type WidgetState } from "./WidgetShell.tsx";

export interface MediaData {
  poster: string; // path under /assets or /design
  filename: string;
  sizeLabel: string; // e.g. "2.4MB"
  contentType?: string;
}

export function Media({
  data,
  stream,
  name = "المعاينة",
  annotation = "MEDIA",
  state = "ready",
}: {
  data: MediaData;
  stream?: string | null;
  name?: string;
  annotation?: string;
  state?: WidgetState;
}): React.ReactElement {
  const { t } = useI18n();
  return (
    <WidgetShell name={name} annotation={annotation} state={!data.poster ? "empty" : state}>
      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <div
          style={{
            blockSize: 140,
            borderRadius: "var(--radius-md)",
            overflow: "hidden",
            border: "1px solid var(--th-border)",
            background: "var(--th-scrim-2)",
          }}
        >
          {data.poster ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.poster} alt={data.filename} style={{ inlineSize: "100%", blockSize: "100%", objectFit: "cover", display: "block" }} />
          ) : (
            <div style={{ inlineSize: "100%", blockSize: "100%", display: "grid", placeItems: "center", color: "var(--th-text-4)", fontSize: "12px" }}>
              {t("widgets.empty")}
            </div>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", fontSize: "12px" }}>
          <span style={{ color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{data.filename}</span>
          <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
            {data.sizeLabel}
          </span>
        </div>
      </div>
      {/* P6 wires `stream` for live media state (e.g. transcoding progress). */}
    </WidgetShell>
  );
}
