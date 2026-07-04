"use client";
// Blocked-page + offline degraded states (S-67, web-control.md §2.2 Card B/C). Design-static:
// two glass cards — a rule-blocked page with a م٢ one-time override, and an offline state
// showing the offline Pleiades + a saved-copy note + a manual retry.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import { Icon, Button, TierBadge } from "../ui/index.ts";

export function BlockedOffline(): React.ReactElement {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "var(--space-3)",
      }}
    >
      <BlockedCard />
      <OfflineCard />
    </div>
  );
}

function BlockedCard(): React.ReactElement {
  const { t } = useI18n();
  const [allowed, setAllowed] = useState(false);
  return (
    <div
      style={{
        borderRadius: "var(--radius-xl)",
        background: "var(--surface-card)",
        border: "1px solid var(--th-tier3-border)",
        padding: "var(--space-5)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <Icon name="shield-x" size={22} style={{ color: "var(--th-tier3-icon)" }} />
      <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--th-tier3-text)" }}>
        {t("web.blockedTitle")}
      </span>
      <p style={{ margin: 0, fontSize: "11.5px", color: "var(--th-text-4)", lineHeight: 1.7 }}>
        {t("web.blockedBody")}
      </p>
      {allowed ? (
        <span
          className="th-enter-streak"
          style={{ display: "inline-flex", alignItems: "center", gap: "var(--space-2)" }}
        >
          <Icon name="check" size={14} style={{ color: "var(--th-success)" }} />
          <TierBadge tier="reversible" />
        </span>
      ) : (
        <Button variant="secondary" size="s" onClick={() => setAllowed(true)}>
          {t("web.blockedAllow")}
        </Button>
      )}
    </div>
  );
}

function OfflineCard(): React.ReactElement {
  const { t, num } = useI18n();
  const [retrying, setRetrying] = useState(false);
  const [countdown, setCountdown] = useState(30);

  function retryNow() {
    if (retrying) return;
    setRetrying(true);
    setCountdown(30);
    window.setTimeout(() => setRetrying(false), 1400);
  }

  return (
    <div
      style={{
        borderRadius: "var(--radius-xl)",
        background: "var(--surface-card)",
        border: "1px solid var(--th-border)",
        padding: "var(--space-5)",
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
        alignItems: "center",
        textAlign: "center",
      }}
    >
      <span style={{ inlineSize: "40px", blockSize: "34px" }}>
        <Pleiades state="offline" scale={1.2} />
      </span>
      <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--text-secondary)" }}>
        {t("web.offlineTitle")}
      </span>
      <p style={{ margin: 0, fontSize: "11.5px", color: "var(--th-text-4)", lineHeight: 1.7 }}>
        {t("web.offlineBody")}
      </p>
      <Button variant="primary" size="s" loading={retrying} onClick={retryNow}>
        {retrying ? t("web.offlineRetrying") : t("web.offlineOpen")}
      </Button>
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)" }}>
        {t("web.offlineRetryNow")} · {num(countdown, true)}s
      </span>
    </div>
  );
}
