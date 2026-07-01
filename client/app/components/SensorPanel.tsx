"use client";
import { useEffect, useRef, useState } from "react";
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n } from "../../src/i18n/index.tsx";

// Streams a sensor PLACEHOLDER (§17.1 P4: "stream a sensor placeholder from any device").
// Real accelerometer/camera/mic capture is P7/P8; here a synthetic waveform proves the
// device -> daemon -> other-device fan-out path end to end.
export function SensorPanel() {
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
    <section className="panel" aria-label={t("sensorTitle")}>
      <h2>{t("sensorTitle")}</h2>
      <div className="field-row">
        <button className={streaming ? "danger" : "primary"} onClick={() => setStreaming((s) => !s)}>
          {streaming ? t("sensorStop") : t("sensorStart")}
        </button>
      </div>
      <div className="log-list">
        {sensorLog.filter((e) => e.fromDevice !== deviceId).length === 0 && <span className="muted">{t("sensorLogEmpty")}</span>}
        {sensorLog
          .filter((e) => e.fromDevice !== deviceId)
          .slice(-8)
          .map((e, i) => (
            <div key={i}>
              [{e.fromDevice}] {e.sensor}: {JSON.stringify(e.sample)}
            </div>
          ))}
      </div>
    </section>
  );
}
