"use client";
// The Pleiades presence corner (Phase 2 polish) — the assistant's face plus everything that
// speaks FROM it. One anchor, three surfaces (only one open at a time; the drawer wins):
//  • THINKING/PROGRESS bubble — design §06 "Thinking & progress — never silent": rotating
//    Arabic-first sky verb + honest elapsed (no fake countdown) + the live tool activity line.
//  • ERROR bubble — classified (quota / round-limit / generic) with a title, a human message,
//    and actions (retry the last request, dismiss). Every turn error is also logged as a
//    critical notice so it stays reviewable after dismissal.
//  • NOTICE drawer — important & critical messages (the ws notice feed), tier-colored, with
//    an All/Critical filter and an unread badge on the cluster.
import { useCallback, useEffect, useMemo, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs, type Notice, type TurnEvent } from "../../../src/lib/ws.tsx";
import { Pleiades } from "../../../src/lib/sky/react.tsx";
import { useVoice } from "../../../src/perception/react.tsx";
import { formatElapsed } from "../../../src/lib/numerals.ts";
import { ProgressBar } from "../ui/ProgressBar.tsx";
import { Icon } from "../ui/icons.tsx";

const LEXICON_KEYS = Array.from({ length: 10 }, (_, i) => `lexicon.${i + 1}`);
const ROTATE_MS = 2800;
const CRITICAL_TIERS = new Set(["error", "destructive", "system"]);

/** Classify a raw turn error into a human title + message (shared with the entry hint). */
export function describeTurnError(raw: string, t: (k: string) => string): { title: string; message: string } {
  const low = raw.toLowerCase();
  if (low.includes("429") || low.includes("quota") || low.includes("too many requests")) {
    return { title: t("presence.errorQuotaTitle"), message: t("chat.quotaError") };
  }
  if (low.includes("tool rounds")) {
    return { title: t("presence.errorRoundLimitTitle"), message: t("presence.errorRoundLimit") };
  }
  return { title: t("state.error"), message: raw };
}

/** The latest per-turn activity as a one-line caption — the "never silent" part. */
function activityLine(events: TurnEvent[], t: (k: string) => string): { text: string; ok: boolean } | null {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.kind === "tool") {
      const tr = e.toolResult as { ok?: boolean } | undefined;
      const ok = tr?.ok !== false;
      const name = e.toolName ?? t("presence.tool");
      return { text: `${name} — ${ok ? t("presence.toolOk") : t("presence.toolFail")}`, ok };
    }
  }
  return null;
}

export function PleiadesPresence(): React.ReactElement {
  const { t, lang } = useI18n();
  const {
    turnActive, turnError, clearTurnError, turnEvents, messages, sendChat,
    notices, dismissNotice,
  } = useWs();
  const voice = useVoice();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [closingDrawer, setClosingDrawer] = useState(false);
  const [showCritical, setShowCritical] = useState(false);
  const [closingError, setClosingError] = useState(false);
  const [seenCount, setSeenCount] = useState(0);

  // ── never silent: turn clock + rotating sky verb ─────────────────────────────
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [verbIdx, setVerbIdx] = useState(0);
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  useEffect(() => {
    if (turnActive) {
      setStartedAt(Date.now());
      setVerbIdx(0);
    } else {
      setStartedAt(null);
    }
  }, [turnActive]);

  useEffect(() => {
    if (!turnActive || reduced) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const rot = setInterval(() => setVerbIdx((i) => (i + 1) % LEXICON_KEYS.length), ROTATE_MS);
    return () => { clearInterval(tick); clearInterval(rot); };
  }, [turnActive, reduced]);

  // ── error bubble ─────────────────────────────────────────────────────────────
  const closeError = useCallback(() => {
    setClosingError(true);
    setTimeout(() => { clearTurnError(); setClosingError(false); }, 200);
  }, [clearTurnError]);

  const lastUserText = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === "user") return messages[i].text;
    return null;
  }, [messages]);

  const retry = useCallback(() => {
    if (!lastUserText) return;
    clearTurnError();
    sendChat(lastUserText);
  }, [lastUserText, clearTurnError, sendChat]);

  // ── notice drawer ────────────────────────────────────────────────────────────
  const criticalCount = notices.filter((n) => CRITICAL_TIERS.has(n.tier ?? "")).length;
  const unread = Math.max(0, notices.length - seenCount);
  const closeDrawer = useCallback(() => {
    setClosingDrawer(true);
    setTimeout(() => {
      setDrawerOpen(false);
      setClosingDrawer(false);
    }, 200);
  }, []);

  const toggleDrawer = useCallback(() => {
    if (closingDrawer) return;
    if (drawerOpen) {
      closeDrawer();
    } else {
      setSeenCount(notices.length);
      setDrawerOpen(true);
    }
  }, [drawerOpen, closingDrawer, notices.length, closeDrawer]);

  useEffect(() => {
    if (drawerOpen && !closingDrawer) setSeenCount(notices.length);
  }, [drawerOpen, closingDrawer, notices.length]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeDrawer(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, closeDrawer]);

  const shown = showCritical ? notices.filter((n) => CRITICAL_TIERS.has(n.tier ?? "")) : notices;

  const pleiadesState = turnError ? "error"
    : voice.state === "listening" ? "listening"
    : voice.state === "speaking" ? "speaking"
    : turnActive ? "thinking" : "idle";

  const err = turnError ? describeTurnError(turnError, t) : null;
  const activity = activityLine(turnEvents, t);
  const elapsed = startedAt != null ? formatElapsed(Math.max(0, (now - startedAt) / 1000), { lang }) : null;

  return (
    <div style={{ pointerEvents: "auto", position: "relative" }}>
      {/* the cluster is the anchor AND the drawer toggle */}
      <button
        onClick={toggleDrawer}
        className="th-focusable"
        aria-label={t("notify.title")}
        aria-expanded={drawerOpen}
        style={{ position: "relative", display: "block", inlineSize: "100px", blockSize: "100px", background: "transparent", border: "none", cursor: "pointer", padding: 0 }}
      >
        <Pleiades state={pleiadesState} scale={1} />
        {unread > 0 && !drawerOpen && (
          <span
            aria-label={t("presence.unread")}
            style={{
              position: "absolute", top: "14px", insetInlineEnd: "10px",
              minInlineSize: "18px", blockSize: "18px", padding: "0 5px",
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              borderRadius: "var(--radius-full)",
              background: criticalCount > 0 ? "var(--th-tier3-soft)" : "var(--th-gold-wash-2)",
              border: `1px solid ${criticalCount > 0 ? "var(--th-tier3-border)" : "var(--th-border-gold)"}`,
              color: criticalCount > 0 ? "var(--th-tier3-text)" : "var(--th-gold-hi)",
              fontFamily: "var(--th-mono)", fontSize: "10.5px", fontWeight: 600,
              boxShadow: criticalCount > 0 ? "0 0 10px rgba(239,68,68,.35)" : "0 0 10px rgba(212,161,58,.3)",
            }}
          >
            {unread}
          </span>
        )}
      </button>

      {/* ── notice drawer (wins the anchor while open) ── */}
      {drawerOpen ? (
        <Anchored closing={closingDrawer}>
          <div role="dialog" aria-label={t("notify.title")} style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)", inlineSize: "340px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <span className="th-overline" style={{ flex: 1 }}>{t("notify.title")}</span>
              <FilterPill active={!showCritical} onClick={() => setShowCritical(false)}>{t("presence.noticesAll")}</FilterPill>
              <FilterPill active={showCritical} critical onClick={() => setShowCritical(true)}>
                {t("presence.noticesCritical")}{criticalCount > 0 ? ` · ${criticalCount}` : ""}
              </FilterPill>
            </div>
            {shown.length === 0 ? (
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-6) 0", color: "var(--th-text-4)" }}>
                <Icon name="moon" size={22} />
                <span style={{ fontSize: "var(--text-body-sm)" }}>{t("notify.empty")}</span>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", maxBlockSize: "300px", overflowY: "auto" }}>
                {shown.slice().reverse().map((n) => <NoticeRow key={n.id} notice={n} lang={lang} onDismiss={() => dismissNotice(n.id)} dismissLabel={t("toast.dismiss")} />)}
              </div>
            )}
            {notices.length > 0 && (
              <button
                onClick={() => notices.forEach((n) => dismissNotice(n.id))}
                className="th-focusable"
                style={{ alignSelf: "flex-end", background: "transparent", border: "none", color: "var(--th-text-4)", cursor: "pointer", fontSize: "var(--text-caption)" }}
              >
                {t("notify.clearAll")}
              </button>
            )}
          </div>
        </Anchored>
      ) : err ? (
        /* ── error bubble ── */
        <Anchored closing={closingError} tone="error">
          <div role="alert" style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)", maxInlineSize: "360px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", inlineSize: "28px", blockSize: "28px", borderRadius: "var(--radius-full)", background: "var(--th-tier3-soft)", border: "1px solid var(--th-tier3-border)", color: "var(--th-tier3-text)", flexShrink: 0 }}>
                <Icon name="shield-alert" size={15} />
              </span>
              <span style={{ flex: 1, fontFamily: "var(--th-display)", fontSize: "var(--text-body)", fontWeight: "var(--weight-semibold)", color: "var(--th-tier3-text)" }}>{err.title}</span>
              <button onClick={closeError} className="th-focusable" aria-label={t("toast.dismiss")} style={{ background: "var(--th-tier3-soft)", borderRadius: "var(--radius-full)", inlineSize: "24px", blockSize: "24px", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--th-tier3-border)", color: "var(--th-tier3-text)", cursor: "pointer", flexShrink: 0 }}>
                <Icon name="x" size={13} />
              </button>
            </div>
            <span style={{ whiteSpace: "pre-wrap", fontSize: "var(--text-body-sm)", lineHeight: 1.6, color: "var(--th-mist)" }}>{err.message}</span>
            {lastUserText && (
              <div style={{ display: "flex", gap: "var(--space-2)" }}>
                <button onClick={retry} className="th-focusable" style={{ display: "inline-flex", alignItems: "center", gap: "6px", padding: "6px 14px", borderRadius: "var(--radius-full)", background: "var(--th-gold-wash-2)", border: "1px solid var(--th-border-gold)", color: "var(--th-gold-hi)", cursor: "pointer", fontFamily: "inherit", fontSize: "var(--text-body-sm)", fontWeight: "var(--weight-medium)" }}>
                  <Icon name="rotate-ccw" size={13} />
                  {t("presence.retry")}
                </button>
              </div>
            )}
          </div>
        </Anchored>
      ) : turnActive ? (
        /* ── thinking/progress bubble — never silent (design §06) ── */
        <Anchored closing={false}>
          <div role="status" aria-live="polite" style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)", inlineSize: "280px" }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: "var(--space-3)", flexWrap: "wrap" }}>
              <span style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-body-lg)", fontWeight: "var(--weight-semibold)", color: "var(--th-gold-hi)" }}>
                {t(LEXICON_KEYS[verbIdx])}
              </span>
              {elapsed && (
                <span style={{ fontFamily: "var(--th-mono)", fontSize: "var(--text-caption)", color: "var(--text-tertiary)" }}>
                  {elapsed} · {t("loader.working")}
                </span>
              )}
            </div>
            {activity && (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "var(--text-caption)", color: activity.ok ? "var(--th-text-3)" : "var(--th-tier3-text)" }}>
                <Icon name={activity.ok ? "check" : "x"} size={12} />
                <span style={{ fontFamily: "var(--th-mono)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{activity.text}</span>
              </span>
            )}
            <ProgressBar indeterminate />
          </div>
        </Anchored>
      ) : null}
    </div>
  );
}

/** The shared anchored popover: glass bubble pinned under the cluster with a pointer tip. */
function Anchored({ children, closing, tone }: { children: React.ReactNode; closing: boolean; tone?: "error" }): React.ReactElement {
  const border = tone === "error" ? "var(--th-tier3-border)" : "var(--th-border-strong)";
  const glow = tone === "error" ? "0 0 40px rgba(239,68,68,.16)" : "0 0 32px rgba(212,161,58,.10)";
  return (
    <div
      style={{
        position: "absolute",
        top: "100%",
        insetInlineEnd: 0,
        marginBlockStart: "var(--space-3)",
        background: "var(--th-scrim-3)",
        backdropFilter: "blur(24px)",
        padding: "var(--space-4)",
        borderRadius: "20px",
        boxShadow: `var(--shadow-lg), ${glow}`,
        inlineSize: "max-content",
        maxInlineSize: "min(90vw, 400px)",
        zIndex: 100,
        border: `1px solid ${border}`,
        transformOrigin: "calc(100% - 50px) -10px",
        animation: closing
          ? "th-collapse 0.2s ease-in forwards"
          : "th-pop-in 0.2s ease-out forwards",
      }}
    >
      {/* pointer tip toward the cluster */}
      <div
        aria-hidden
        style={{
          position: "absolute", top: "-6px", insetInlineEnd: "44px",
          inlineSize: "12px", blockSize: "12px",
          background: "var(--th-scrim-3)", backdropFilter: "blur(24px)",
          borderTop: `1px solid ${border}`, borderLeft: `1px solid ${border}`,
          transform: "rotate(45deg)", zIndex: -1,
          opacity: closing ? 0 : 1, transition: "opacity 0.2s",
        }}
      />
      {children}
    </div>
  );
}

function FilterPill({ children, active, critical, onClick }: { children: React.ReactNode; active: boolean; critical?: boolean; onClick: () => void }): React.ReactElement {
  const activeColor = critical ? "var(--th-tier3-text)" : "var(--th-gold-hi)";
  const activeBorder = critical ? "var(--th-tier3-border)" : "var(--th-border-gold)";
  const activeBg = critical ? "var(--th-tier3-soft)" : "var(--th-gold-wash-2)";
  return (
    <button
      onClick={onClick}
      className="th-focusable"
      aria-pressed={active}
      style={{
        padding: "3px 10px", borderRadius: "var(--radius-full)", cursor: "pointer",
        fontFamily: "inherit", fontSize: "var(--text-caption)",
        background: active ? activeBg : "transparent",
        border: `1px solid ${active ? activeBorder : "var(--th-border)"}`,
        color: active ? activeColor : "var(--th-text-3)",
      }}
    >
      {children}
    </button>
  );
}

function NoticeRow({ notice, lang, onDismiss, dismissLabel }: { notice: Notice; lang: "ar" | "en"; onDismiss: () => void; dismissLabel: string }): React.ReactElement {
  const critical = CRITICAL_TIERS.has(notice.tier ?? "");
  const warn = notice.tier === "warn" || notice.tier === "reversible";
  const dot = critical ? "var(--th-tier3-text)" : warn ? "var(--th-gold-mid)" : "var(--th-tier1)";
  const time = new Date(notice.ts).toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", { hour: "2-digit", minute: "2-digit" });
  return (
    <div
      style={{
        display: "flex", alignItems: "flex-start", gap: "var(--space-2)",
        padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)",
        background: critical ? "var(--th-tier3-soft)" : "var(--th-fill-2)",
        border: `1px solid ${critical ? "var(--th-tier3-border)" : "var(--th-border)"}`,
      }}
    >
      <span aria-hidden style={{ inlineSize: "6px", blockSize: "6px", borderRadius: "var(--radius-full)", background: dot, boxShadow: `0 0 8px ${dot}`, marginBlockStart: "6px", flexShrink: 0 }} />
      <div style={{ flex: 1, minInlineSize: 0, display: "flex", flexDirection: "column", gap: "2px" }}>
        <span style={{ fontSize: "var(--text-body-sm)", color: critical ? "var(--th-tier3-text)" : "var(--th-mist)", overflowWrap: "anywhere" }}>{notice.text}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{time}</span>
      </div>
      <button onClick={onDismiss} className="th-focusable" aria-label={dismissLabel} style={{ background: "transparent", border: "none", color: "var(--th-text-4)", cursor: "pointer", flexShrink: 0 }}>
        <Icon name="x" size={13} />
      </button>
    </div>
  );
}

export default PleiadesPresence;
