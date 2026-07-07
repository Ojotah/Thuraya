"use client";
// Music — فم الحوت / FOMALHAUT · MUSIC (terminal-widgets.md §2.3.8), Phase 4: REAL.
// Live from the daemon's media_status (MPRIS via playerctl); transport buttons call media_control.
// Honest "no player" state when nothing is running.
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { Icon } from "../ui/index.ts";
import { WidgetShell } from "./WidgetShell.tsx";
import { useWidgetData } from "./useWidgetData.ts";

interface Playing { status: string; title: string | null; artist: string | null; album: string | null; position_s?: number | null; length_us?: number | null }
interface MediaData { ok?: boolean; players?: string[]; playing?: Playing | null }

export function Music(): React.ReactElement {
  const { t } = useI18n();
  const { callTool } = useWs();
  const { data, error, loading, refresh } = useWidgetData<MediaData>("media_status", {}, 5000);

  const ctl = async (action: string) => { await callTool("media_control", { action }); refresh(); };
  const p = data?.playing;
  const noPlayer = error || !data?.players || data.players.length === 0 || !p;

  return (
    <WidgetShell name={t("ambient.music.title")} tag={t("ambient.music.tag")} live={!noPlayer}>
      <div style={{ padding: "var(--space-2) var(--space-3)" }}>
        {loading && !data ? (
          <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{t("ambient.loading")}…</span>
        ) : noPlayer ? (
          <span style={{ fontSize: "12px", color: "var(--th-text-4)" }}>{t("ambient.music.noPlayer")}</span>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
            <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "6px", minWidth: 0 }}>
              <div style={{ fontSize: "12.5px", fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p!.title ?? "—"}</div>
              <div style={{ fontSize: "10.5px", color: "var(--th-text-4)" }}>{p!.artist ?? ""}</div>
              <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
                <button onClick={() => void ctl("previous")} className="th-focusable" aria-label={t("ambient.music.prev")} style={ghostBtn}>⏮</button>
                <button onClick={() => void ctl("play-pause")} className="th-focusable" aria-label={t("ambient.music.playPause")}
                  style={{ width: "30px", height: "30px", borderRadius: "var(--radius-full)", border: "none", background: "var(--gradient-gold)", color: "var(--text-on-gold)", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
                  <Icon name={p!.status === "Playing" ? "pause" : "play"} size={13} />
                </button>
                <button onClick={() => void ctl("next")} className="th-focusable" aria-label={t("ambient.music.next")} style={ghostBtn}>⏭</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </WidgetShell>
  );
}

const ghostBtn: React.CSSProperties = { border: "none", background: "transparent", color: "var(--th-mist)", fontSize: "13px", cursor: "pointer" };
