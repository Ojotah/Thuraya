"use client";
// Map — المراق / MIRACH · MAP (terminal-widgets.md §2.3.12), Phase 4: REAL.
// Real OpenStreetMap slippy tiles centered on the configured widgets.map location. Honest
// not-configured state (no location) and offline state (tiles fail to load). © OpenStreetMap.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { WidgetShell } from "./WidgetShell.tsx";

function lonToTileX(lon: number, z: number): number { return Math.floor(((lon + 180) / 360) * 2 ** z); }
function latToTileY(lat: number, z: number): number {
  const r = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** z);
}

export function MapWidget(): React.ReactElement {
  const { t } = useI18n();
  const { daemonConfig } = useWs();
  const map = daemonConfig?.widgets?.map;
  const [failed, setFailed] = useState(false);

  if (!map || typeof map.latitude !== "number" || typeof map.longitude !== "number") {
    return (
      <WidgetShell name={t("ambient.map.title")} tag={t("ambient.map.tag")}>
        <div style={{ height: "128px", display: "grid", placeItems: "center", color: "var(--th-text-4)", fontSize: "12px", padding: "var(--space-3)", textAlign: "center" }}>{t("ambient.map.unconfigured")}</div>
      </WidgetShell>
    );
  }

  const z = map.zoom ?? 12;
  const cx = lonToTileX(map.longitude, z);
  const cy = latToTileY(map.latitude, z);
  const tiles = [[cx - 1, cy - 1], [cx, cy - 1], [cx - 1, cy], [cx, cy]];

  return (
    <WidgetShell name={t("ambient.map.title")} tag={t("ambient.map.tag")} live>
      <div style={{ position: "relative", height: "128px", overflow: "hidden", background: "var(--th-night-1)" }}>
        {failed ? (
          <div style={{ height: "100%", display: "grid", placeItems: "center", color: "var(--th-text-4)", fontSize: "12px" }}>{t("ambient.offline")}</div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", width: "100%", height: "100%", opacity: 0.85 }}>
            {tiles.map(([x, y], i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={`https://tile.openstreetmap.org/${z}/${x}/${y}.png`} alt="" onError={() => setFailed(true)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ))}
          </div>
        )}
        {!failed && (
          <span aria-hidden className="th-breathe" style={{ position: "absolute", insetBlockStart: "50%", insetInlineStart: "50%", transform: "translate(-50%,-50%)", width: "12px", height: "12px", borderRadius: "var(--radius-full)", background: "var(--th-gold)", boxShadow: "0 0 0 4px rgba(212,161,58,.25), 0 0 18px rgba(212,161,58,.8)" }} />
        )}
        <span style={{ position: "absolute", insetBlockEnd: "6px", insetInlineStart: "8px", fontSize: "10px", color: "var(--th-text-3)", background: "var(--th-scrim-4)", borderRadius: "7px", padding: "2px 8px" }}>{map.label ?? t("ambient.map.caption")}</span>
        <span dir="ltr" style={{ position: "absolute", insetBlockEnd: "2px", insetInlineEnd: "4px", fontSize: "8px", color: "var(--th-text-4)" }}>© OpenStreetMap</span>
      </div>
    </WidgetShell>
  );
}
