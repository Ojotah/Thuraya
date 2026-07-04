"use client";
// Sensor privacy surface (S-28, components.md §2.4.6 + design-system.md §2.9 group 3): honest
// mic/camera/screen indicator pills, plus the kept placeholder accelerometer stream proving the
// device -> daemon -> other-device fan-out path (§17.1 P4). Real capture is P7/P8.
import { useEffect, useRef, useState } from "react";
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n } from "../../src/i18n/index.tsx";
import { GlassCard, Icon, Button } from "./ui/index.ts";

type SensorState = "live" | "muted";

function Pill({
  icon,
  label,
  state,
  square = false,
}: {
  icon: "mic" | "mic-off" | "camera" | "square";
  label: string;
  state: SensorState;
  square?: boolean;
}): React.ReactElement {
  const live = state === "live";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "7px",
        fontSize: "12px",
        padding: "var(--space-1) var(--space-3)",
        borderRadius: "var(--radius-full)",
        background: "var(--th-scrim-3)",
        backdropFilter: live ? "blur(12px)" : undefined,
        border: `1px solid ${live ? "var(--th-tier3-border)" : "var(--th-border)"}`,
        color: live ? "var(--text-primary)" : "var(--th-text-4)",
      }}
    >
      <span
        aria-hidden
        className={live ? "th-breathe" : undefined}
        style={{
          width: "7px",
          height: "7px",
          borderRadius: square ? "2px" : "var(--radius-full)",
          background: live ? (square ? "var(--th-gold)" : "var(--th-tier3-text)") : "transparent",
          boxShadow: live ? (square ? undefined : "var(--th-glow-red)") : undefined,
        }}
      />
      <Icon name={icon} size={12} style={{ color: live ? "var(--th-tier3-text-soft)" : "var(--th-text-4)" }} />
      <span>{label}</span>
    </span>
  );
}

export function SensorPanel(): React.ReactElement {
  const { sendSensorSample, sensorLog, deviceId } = useWs();
  const { t } = useI18n();
  const [streaming, setStreaming] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tRef = useRef(0);

  useEffect(() => {
    if (streaming) {
      timerRef.current = setInterval(() => {
        tRef.current += 1;
        const angle = tRef.current / 5;
        sendSensorSample("accelerometer", {
          x: Number(Math.sin(angle).toFixed(3)),
          y: Number(Math.cos(angle).toFixed(3)),
          z: 9.81,
        });
      }, 500);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streaming]);

  return (
    <GlassCard as="section" deep aria-label={t("sensorTitle")} style={{ padding: "var(--space-5)", display: "flex", flexDirection: "column", gap: "var(--space-4)" }}>
      <h2 style={{ margin: 0, fontSize: "var(--text-title)" }}>{t("sensorTitle")}</h2>

      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--space-2)" }}>
        <Pill icon="mic" label={t("sensors.micLiveHint")} state="live" />
        <Pill icon="camera" label={t("sensors.hardMutedHint")} state="muted" />
        <Pill icon="square" label={t("sensors.screenLiveHint")} state="live" square />
      </div>
      <p style={{ margin: 0, fontSize: "12px", color: "var(--text-tertiary)" }}>{t("sensors.wakeWordHint")}</p>

      <div style={{ height: "1px", background: "var(--border-subtle)" }} />

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <span style={{ fontSize: "13px", fontWeight: 600 }}>{t("sensors.accelTitle")}</span>
        <div>
          <Button variant={streaming ? "danger" : "primary"} onClick={() => setStreaming((s) => !s)}>
            {streaming ? t("sensors.accelStop") : t("sensors.accelStart")}
          </Button>
        </div>
        <div className="th-scroll" style={{ maxHeight: "160px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-1)" }}>
          {sensorLog.filter((e) => e.fromDevice !== deviceId).length === 0 && (
            <span style={{ fontSize: "12px", color: "var(--text-faint)" }}>{t("sensors.accelEmpty")}</span>
          )}
          {sensorLog
            .filter((e) => e.fromDevice !== deviceId)
            .slice(-8)
            .map((e, i) => (
              <div key={i} dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--text-tertiary)", textAlign: "start" }}>
                [{e.fromDevice}] {e.sensor}: {JSON.stringify(e.sample)}
              </div>
            ))}
        </div>
      </div>
    </GlassCard>
  );
}
