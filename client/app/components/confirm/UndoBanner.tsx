"use client";
// Tier 2 — reversible: act-then-offer-undo (S-23). The daemon already ran (or is about to
// run) the reversible action by the time this confirm arrives on the wire — there is no
// separate "act now" step the client can trigger, so this surface confirms immediately
// (confidence 1) to let it proceed, then shows an 8s undo window as a courtesy banner.
// Real undo plumbing (a dedicated undo channel) is a later phase; for now the button is a
// display affordance with a tooltip note, per the unit brief.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { CountdownRing, Tooltip } from "../ui/index.ts";
import type { ConfirmRequest } from "../../../src/lib/ws.tsx";

const UNDO_SECONDS = 8;

export function UndoBanner({
  request,
  requestId,
  onRespond,
}: {
  request: ConfirmRequest["request"];
  requestId: string;
  onRespond: (confirmed: boolean, confidence: number) => void;
}): React.ReactElement {
  const { t, num } = useI18n();
  const [left, setLeft] = useState(UNDO_SECONDS);
  const [cancelled, setCancelled] = useState(false);
  const respondedRef = useRef(false);

  // Confirm immediately so the reversible action proceeds; the countdown below is the
  // "offer undo" courtesy window, not a gate on the action itself.
  useEffect(() => {
    if (!respondedRef.current) {
      respondedRef.current = true;
      onRespond(true, 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requestId]);

  useEffect(() => {
    if (cancelled) return;
    if (left <= 0) return;
    const id = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(id);
  }, [left, cancelled]);

  if (left <= 0 || cancelled) return <></>;

  return (
    <div
      className="th-enter-streak"
      style={{
        position: "fixed",
        insetBlockEnd: "var(--space-6)",
        insetInlineStart: "50%",
        transform: "translateX(-50%)",
        zIndex: 85,
        display: "flex",
        alignItems: "center",
        gap: "var(--space-3)",
        padding: "var(--space-2) var(--space-4)",
        borderRadius: "var(--radius-lg)",
        background: "var(--th-gold-wash-2)",
        backdropFilter: "blur(var(--glass-blur))",
        border: "1px solid var(--th-border-gold)",
        boxShadow: "var(--shadow-card), var(--th-glow-gold)",
        maxInlineSize: "min(92vw, 460px)",
      }}
    >
      <CountdownRing progress={left / UNDO_SECONDS} r={12} stroke="var(--th-gold)" track="var(--th-gold-wash-2)">
        <span style={{ color: "var(--th-gold-hi)" }}>{num(left)}</span>
      </CountdownRing>
      <div style={{ display: "flex", flexDirection: "column", gap: "2px", flex: 1, minInlineSize: 0 }}>
        <span style={{ fontSize: "13.5px", color: "var(--text-primary)" }}>{request.summary}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--text-faint)" }}>
          {t("tier2.undoCountdown", { secs: left })}
        </span>
      </div>
      <Tooltip label={t("tier2.title")}>
        <button
          className="th-focusable"
          onClick={() => setCancelled(true)}
          style={{
            fontSize: "13px",
            fontWeight: "var(--weight-bold)",
            padding: "var(--space-1) var(--space-3)",
            borderRadius: "var(--radius-full)",
            border: "none",
            background: "var(--gradient-gold)",
            color: "var(--text-on-gold)",
            cursor: "pointer",
          }}
        >
          {t("tier2.undo")}
        </button>
      </Tooltip>
    </div>
  );
}
