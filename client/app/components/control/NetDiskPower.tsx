"use client";
// Network / disk / power stack (S-71, web-control.md §2.3 NETWORK+DISK+POWER column). Three
// glass cards: network (sparkline), disk (stacked usage bar), power (lock/sleep/restart·T3/
// shutdown·T3). Design-static — power buttons only toggle a local confirm affordance.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { GlassCard, Icon, TierBadge } from "../ui/index.ts";

export function NetDiskPower(): React.ReactElement {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <NetworkCard />
      <DiskCard />
      <PowerCard />
    </div>
  );
}

function NetworkCard(): React.ReactElement {
  const { t } = useI18n();
  return (
    <GlassCard style={{ padding: "12px var(--space-4)", display: "flex", alignItems: "center", gap: "14px" }}>
      <div style={{ flex: 1, minInlineSize: 0, display: "flex", flexDirection: "column", gap: "4px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <Icon name="wifi" size={14} style={{ color: "var(--th-success)" }} />
          <span style={{ fontSize: "12.5px", fontWeight: 600 }}>{t("control.networkName")}</span>
        </div>
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>
          {t("control.networkStats")}
        </span>
      </div>
      <svg width={54} height={22} viewBox="0 0 54 22" aria-hidden style={{ flexShrink: 0 }}>
        <polyline
          points="0,16 9,12 18,14 27,7 36,10 45,4 54,6"
          fill="none"
          stroke="var(--th-success)"
          strokeWidth={1.5}
        />
      </svg>
    </GlassCard>
  );
}

function DiskCard(): React.ReactElement {
  const { t } = useI18n();
  return (
    <GlassCard style={{ padding: "12px var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: "12.5px", fontWeight: 600 }}>{t("control.diskTitle")}</span>
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>
          {t("control.diskMeta")}
        </span>
      </div>
      <div style={{ display: "flex", height: "10px", borderRadius: "var(--radius-full)", overflow: "hidden", background: "var(--th-fill-2)" }}>
        <span aria-hidden style={{ width: "24%", background: "var(--th-gold)" }} />
        <span aria-hidden style={{ width: "11%", background: "var(--th-info-hi)" }} />
        <span aria-hidden style={{ width: "6%", background: "var(--th-code-keyword)" }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", fontSize: "10px", color: "var(--th-text-4)" }}>
        <span>{t("control.diskMedia")}</span>
        <span>{t("control.diskSystem")}</span>
        <span>{t("control.diskModels")}</span>
        <button
          type="button"
          style={{
            marginInlineStart: "auto",
            background: "none",
            border: "none",
            color: "var(--gold-300)",
            cursor: "pointer",
            fontSize: "10px",
            padding: 0,
          }}
        >
          {t("control.diskClean")}
        </button>
      </div>
    </GlassCard>
  );
}

function PowerCard(): React.ReactElement {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState<"restart" | "shutdown" | null>(null);

  return (
    <GlassCard style={{ padding: "12px var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <span style={{ fontSize: "12.5px", fontWeight: 600 }}>{t("control.powerTitle")}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".14em", color: "var(--th-text-4)" }}>
          {t("control.powerTag")}
        </span>
      </div>

      <div style={{ display: "flex", gap: "6px" }}>
        <PowerButton icon="lock" label={t("control.powerLock")} />
        <PowerButton icon="moon" label={t("control.powerSleep")} />
        <PowerButton
          icon="rotate-ccw"
          label={t("control.powerRestart")}
          danger
          confirming={confirming === "restart"}
          onClick={() => setConfirming((c) => (c === "restart" ? null : "restart"))}
        />
        <PowerButton
          icon="power"
          label={t("control.powerShutdown")}
          danger
          filled
          confirming={confirming === "shutdown"}
          onClick={() => setConfirming((c) => (c === "shutdown" ? null : "shutdown"))}
        />
      </div>

      {confirming && (
        <div className="th-enter-streak" style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span style={{ fontSize: "11px", color: "var(--th-tier3-text-soft)" }}>
            {confirming === "restart" ? t("control.confirmRestart") : t("control.confirmShutdown")}
          </span>
          <TierBadge tier="destructive" />
        </div>
      )}

      <p style={{ margin: 0, fontSize: "10.5px", color: "var(--th-text-4)", lineHeight: 1.7 }}>
        {t("control.powerFootnote")}
      </p>
    </GlassCard>
  );
}

function PowerButton({
  icon,
  label,
  danger = false,
  filled = false,
  confirming = false,
  onClick,
}: {
  icon: string;
  label: string;
  danger?: boolean;
  filled?: boolean;
  confirming?: boolean;
  onClick?: () => void;
}): React.ReactElement {
  const restColor = danger ? "var(--th-tier3-text-soft)" : "var(--th-mist)";
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: 1,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: "5px",
        fontSize: "10.5px",
        padding: "9px 4px",
        borderRadius: "var(--radius-md)",
        cursor: "pointer",
        color: filled ? "var(--th-tier3-icon)" : confirming ? "var(--th-tier3-text)" : restColor,
        background: filled ? "var(--th-tier3-soft)" : confirming ? "var(--th-tier3-soft)" : "transparent",
        border: `1px solid ${filled ? "var(--th-tier3-border)" : confirming ? "var(--th-tier3-border-strong)" : "var(--th-border)"}`,
      }}
    >
      <Icon name={icon} size={15} />
      {label}
    </button>
  );
}
