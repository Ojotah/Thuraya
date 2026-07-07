"use client";
// Weather — الطرف / ALTARF · WEATHER (terminal-widgets.md §2.3.2), Phase 4: REAL.
// Live from the daemon's get_weather tool (Open-Meteo, configured location). Honest states:
// not-configured (no location set) and offline (fetch failed) — never sample data.
import { useI18n } from "../../../src/i18n/index.tsx";
import { WidgetShell } from "./WidgetShell.tsx";
import { useWidgetData } from "./useWidgetData.ts";

const GLYPH: Record<string, string> = {
  clear: "☀", "mostly-clear": "🌤", "partly-cloudy": "⛅", overcast: "☁", fog: "🌫",
  drizzle: "🌦", rain: "🌧", "heavy-rain": "🌧", "freezing-rain": "🌧", snow: "❄",
  "heavy-snow": "❄", showers: "🌦", "heavy-showers": "🌧", "snow-showers": "❄",
  thunderstorm: "⛈", unknown: "·",
};

interface WeatherData {
  ok?: boolean;
  configured?: boolean;
  label?: string | null;
  current?: { temperature_c: number; humidity_pct: number; wind_kmh: number; condition: string };
  daily?: Array<{ date: string; condition: string; max_c: number; min_c: number }>;
}

export function Weather(): React.ReactElement {
  const { t, num, lang } = useI18n();
  const { data, error, loading } = useWidgetData<WeatherData>("get_weather", {}, 15 * 60 * 1000);

  const body = () => {
    if (loading && !data) return <State text={`${t("ambient.loading")}…`} />;
    if (error && data?.configured === false) return <State text={t("ambient.weather.unconfigured")} />;
    if (error || !data?.current) return <State text={t("ambient.offline")} />;
    const c = data.current;
    const dayName = (iso: string) => new Date(iso + "T00:00:00").toLocaleDateString(lang === "ar" ? "ar" : "en", { weekday: "short" });
    return (
      <div style={{ padding: "var(--space-3)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontFamily: "var(--th-mono)", fontSize: "30px", fontWeight: 700, color: "var(--th-gold-hi)" }}>{num(Math.round(c.temperature_c))}°</div>
            <div style={{ fontSize: "12px", color: "var(--th-text-3)" }}>{data.label ?? ""} · {t("ambient.weather.humidity")} {num(c.humidity_pct)}%</div>
          </div>
          <span aria-hidden className="th-breathe" style={{ fontSize: "30px" }}>{GLYPH[c.condition] ?? "·"}</span>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--th-border)", paddingTop: "var(--space-2)" }}>
          {(data.daily ?? []).slice(0, 5).map((d, i) => (
            <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "2px" }}>
              <span style={{ fontSize: "10px", color: "var(--th-text-4)" }}>{i === 0 ? t("ambient.weather.today") : dayName(d.date)}</span>
              <span style={{ fontSize: "13px" }}>{GLYPH[d.condition] ?? "·"}</span>
              <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-3)" }}>{num(Math.round(d.max_c))}°</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <WidgetShell name={t("ambient.weather.title")} tag={t("ambient.weather.tag")} live={!!data?.current} cadence={t("ambient.weather.cadence")}>
      {body()}
    </WidgetShell>
  );
}

function State({ text }: { text: string }): React.ReactElement {
  return <div style={{ padding: "var(--space-4)", textAlign: "center", color: "var(--th-text-4)", fontSize: "12px" }}>{text}</div>;
}
