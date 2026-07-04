"use client";
// Tier 1 — read-only, transient notice (S-22). Never blocks: settles in, auto-fades after
// 4s, and auto-approves (there is nothing to confirm at read tier — this is a passive
// acknowledgement of what already happened).
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon } from "../ui/index.ts";
import type { ConfirmRequest } from "../../../src/lib/ws.tsx";

const FADE_MS = 4000;

export function TierNotice({
  request,
  onDone,
}: {
  request: ConfirmRequest;
  onDone: () => void;
}): React.ReactElement | null {
  const { t } = useI18n();
  const [visible, setVisible] = useState(true);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    // Read-tier actions are already done — auto-approve immediately (confidence 1: passive).
    const fade = setTimeout(() => setVisible(false), FADE_MS);
    const close = setTimeout(() => doneRef.current(), FADE_MS + 300);
    return () => {
      clearTimeout(fade);
      clearTimeout(close);
    };
  }, []);

  return (
    <div
      role="status"
      className="th-enter-settle"
      style={{
        position: "fixed",
        insetBlockEnd: "var(--space-6)",
        insetInlineStart: "50%",
        transform: "translateX(-50%)",
        zIndex: 80,
        display: "flex",
        gap: "var(--space-3)",
        padding: "var(--space-2) var(--space-4)",
        borderRadius: "var(--radius-lg)",
        background: "var(--th-fill-2)",
        backdropFilter: "blur(var(--glass-blur))",
        border: "1px solid var(--th-border)",
        maxInlineSize: "min(90vw, 420px)",
        opacity: visible ? 1 : 0,
        transition: "opacity 4s linear",
        pointerEvents: "none",
      }}
    >
      <span style={{ color: "var(--th-tier1)", flexShrink: 0 }}>
        <Icon name="eye" size={16} />
      </span>
      <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
        <span style={{ fontSize: "13.5px", color: "var(--text-primary)" }}>{request.request.summary}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--text-faint)" }}>{t("tier1.logged")}</span>
      </div>
    </div>
  );
}
