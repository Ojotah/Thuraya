"use client";
// App launcher (web-control.md §2.3), Phase 4: REAL.
// Real installed applications from the daemon's list_apps tool (.desktop entries); a click
// launches via launch_app (reversible tier → confirm card). Live client-side search filter.
import { useMemo, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard, SearchPill } from "../ui/index.ts";
import { useWidgetData } from "../widgets-ambient/useWidgetData.ts";

interface App { id: string; name: string; nameAr?: string; comment?: string; exec?: string; categories?: string[] }
interface AppsData { ok?: boolean; count?: number; apps?: App[] }

const CAT_GLYPH: Record<string, string> = {
  Network: "◍", Development: "‹›", Utility: "⚙", AudioVideo: "▶", Audio: "♪", Video: "▶",
  Graphics: "◨", Office: "▤", System: "⚙", Game: "◆", Settings: "⚙",
};

function glyphFor(app: App): string {
  for (const c of app.categories ?? []) if (CAT_GLYPH[c]) return CAT_GLYPH[c];
  return "✦";
}

export function Launcher(): React.ReactElement {
  const { t, lang, num } = useI18n();
  const { callTool } = useWs();
  const { data, loading, error } = useWidgetData<AppsData>("list_apps", {}, 10 * 60 * 1000);
  const [query, setQuery] = useState("");
  const [launching, setLaunching] = useState<string | null>(null);

  const apps = data?.apps ?? [];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? apps.filter((a) => a.name.toLowerCase().includes(q) || (a.nameAr ?? "").includes(query) || (a.comment ?? "").toLowerCase().includes(q)) : apps;
    return list.slice(0, 60);
  }, [apps, query]);

  const launch = async (app: App) => {
    setLaunching(app.id);
    await callTool("launch_app", { app: app.id });
    setLaunching(null);
  };

  return (
    <GlassCard>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "11px var(--space-4)", borderBlockEnd: "1px solid var(--th-border)", gap: "var(--space-3)", flexWrap: "wrap" }}>
        <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "13px" }}>✦</span>
          <span style={{ fontSize: "13.5px", fontWeight: 600 }}>{t("control.launcherTitle")}</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>{t("control.launcherTag")}</span>
        </span>
        <SearchPill placeholder={t("control.launcherSearch")} value={query} onChange={(e) => setQuery(e.target.value)} style={{ minInlineSize: "180px" }} />
      </div>

      <div style={{ padding: "var(--space-4)" }}>
        {loading && apps.length === 0 && <div style={{ color: "var(--th-text-4)", fontSize: "12px" }}>{t("ambient.loading")}…</div>}
        {error && <div style={{ color: "var(--th-text-4)", fontSize: "12px" }}>{t("control.launcherUnavailable")}</div>}
        {!loading && apps.length > 0 && (
          <>
            <div style={{ marginBlockEnd: "var(--space-2)", fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)" }}>{num(filtered.length)} / {num(apps.length)}</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(88px, 1fr))", gap: "var(--space-3)", maxHeight: "320px", overflow: "auto" }}>
              {filtered.map((app) => (
                <button key={app.id} type="button" onClick={() => void launch(app)} disabled={launching === app.id} title={app.comment ?? app.name}
                  className="th-focusable th-interactive"
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", padding: "var(--space-3) var(--space-2)", borderRadius: "var(--radius-md)", background: "var(--th-well)", border: "1px solid var(--th-border)", cursor: "pointer", opacity: launching === app.id ? 0.5 : 1 }}>
                  <span aria-hidden style={{ fontSize: "22px", color: "var(--th-gold)" }}>{glyphFor(app)}</span>
                  <span style={{ fontSize: "10.5px", textAlign: "center", color: "var(--th-text-2)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "100%" }}>
                    {lang === "ar" && app.nameAr ? app.nameAr : app.name}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </GlassCard>
  );
}
