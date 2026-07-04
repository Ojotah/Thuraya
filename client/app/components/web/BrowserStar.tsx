"use client";
// Browser star العذارى ADHARA (S-66, web-control.md §2.2). Glass shell: tabs, omnibox
// (thuraya:// LTR), a 3-mode switcher (cited AI search / light page-view island / reader
// mode), and a bookmarks/history footer. All sample data is static per spec.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { Icon, Segmented } from "../ui/index.ts";

type WebMode = "search" | "page" | "reader";

export function BrowserStar(): React.ReactElement {
  const { t } = useI18n();
  const [mode, setMode] = useState<WebMode>("search");
  const [activeTab, setActiveTab] = useState<"search" | "docs">("search");
  const [readerScale, setReaderScale] = useState(0);

  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "var(--radius-xl)",
        background: "var(--th-glass)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        border: "1px solid var(--th-glass-border)",
        boxShadow: "var(--shadow-lg)",
        overflow: "hidden",
      }}
    >
      {/* Tab strip */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          padding: "10px var(--space-4) 0 var(--space-4)",
          borderBlockEnd: "1px solid var(--th-border)",
        }}
      >
        <div dir="ltr" style={{ display: "flex", alignItems: "flex-end", gap: "3px" }}>
          <button
            type="button"
            onClick={() => setActiveTab("search")}
            style={tabStyle(activeTab === "search")}
          >
            <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "10px" }}>✦</span>
            {t("web.tabActive")}
            <span aria-hidden style={{ color: "var(--th-text-4)" }}>×</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("docs")}
            style={tabStyle(activeTab === "docs")}
          >
            {t("web.tabInactive")}
            <span aria-hidden style={{ color: "var(--th-text-4)" }}>×</span>
          </button>
          <button
            type="button"
            title={t("web.newTab")}
            aria-label={t("web.newTab")}
            style={{
              width: "26px",
              height: "26px",
              marginBlockEnd: "4px",
              borderRadius: "var(--radius-sm)",
              border: "1px dashed var(--th-border)",
              background: "transparent",
              color: "var(--th-text-4)",
              cursor: "pointer",
            }}
          >
            +
          </button>
        </div>
        <div style={{ display: "flex", gap: "var(--space-2)", paddingBlockEnd: "var(--space-2)", color: "var(--th-text-4)" }}>
          <Icon name="bookmark" size={14} aria-label={t("web.bookmarksIcon")} />
          <Icon name="history" size={14} aria-label={t("web.historyIcon")} />
        </div>
      </div>

      {/* Omnibox */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-3)",
          padding: "var(--space-3) var(--space-4)",
          borderBlockEnd: "1px solid var(--th-border)",
          background: "var(--th-scrim-1)",
        }}
      >
        <button type="button" aria-label={t("web.back")} style={navBtnStyle(false)}>‹</button>
        <button type="button" aria-label={t("web.forward")} disabled style={navBtnStyle(true)}>›</button>
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            gap: "var(--space-3)",
            padding: "var(--space-2) var(--space-4)",
            borderRadius: "var(--radius-full)",
            background: "var(--th-fill-2)",
            border: "1px solid var(--th-border-strong)",
            minWidth: 0,
          }}
        >
          <Icon name="lock" size={12} style={{ color: "var(--th-success)", flexShrink: 0 }} />
          <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "12px", color: "var(--th-mist)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {t("web.omniboxUrl")}
          </span>
          <span
            style={{
              marginInlineStart: "auto",
              fontFamily: "var(--th-mono)",
              fontSize: "9.5px",
              color: "var(--th-text-4)",
              border: "1px solid var(--th-border)",
              borderRadius: "6px",
              padding: "2px 7px",
              flexShrink: 0,
            }}
          >
            {t("web.shortcut")}
          </span>
        </div>
        <Segmented
          size="s"
          value={mode}
          onChange={(v) => setMode(v as WebMode)}
          options={[
            { value: "search", label: t("web.modeSearch") },
            { value: "page", label: t("web.modePage") },
            { value: "reader", label: t("web.modeReader") },
          ]}
        />
      </div>

      {/* Mode body */}
      {mode === "search" && <SearchMode key="search" />}
      {mode === "page" && <PageMode key="page" />}
      {mode === "reader" && <ReaderMode key="reader" scale={readerScale} onScale={setReaderScale} />}

      {/* Footer */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "var(--space-2)",
          padding: "9px var(--space-4)",
          borderBlockStart: "1px solid var(--th-border)",
          background: "var(--th-scrim-1)",
          fontSize: "11px",
          color: "var(--th-text-4)",
        }}
      >
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".14em" }}>{t("web.bookmarksLabel")}</span>
        <span style={bookmarkChipStyle()}>{t("web.bookmark1")}</span>
        <span style={bookmarkChipStyle()}>{t("web.bookmark2")}</span>
        <span style={{ marginInlineStart: "auto", fontFamily: "var(--th-mono)", fontSize: "9.5px" }}>{t("web.historyNote")}</span>
      </div>
    </div>
  );
}

function SearchMode(): React.ReactElement {
  const { t, num } = useI18n();
  return (
    <div className="th-enter-streak" style={{ padding: "var(--space-4) 18px", display: "flex", gap: "14px" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span aria-hidden style={{ fontSize: "13px", color: "var(--th-gold)" }}>✦</span>
          <span style={{ fontSize: "13px", color: "var(--th-mist)" }}>{t("web.searchStatus")}</span>
        </div>
        <div
          style={{
            borderRadius: "var(--radius-lg)",
            background: "var(--surface-card)",
            border: "1px solid var(--th-border-gold)",
            padding: "14px var(--space-4)",
            display: "flex",
            flexDirection: "column",
            gap: "var(--space-2)",
            boxShadow: "var(--th-glow-gold)",
          }}
        >
          <p style={{ margin: 0, fontSize: "13.5px", lineHeight: 1.8, color: "var(--text-primary)" }}>
            {t("web.answerText", { code: "" })}
            <code style={{ fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--gold-300)", background: "var(--th-gold-wash-2)", padding: "1px 6px", borderRadius: "5px" }}>
              {t("web.answerCode")}
            </code>
          </p>
          <div style={{ display: "flex", gap: "var(--space-2)", flexWrap: "wrap" }}>
            <span style={citationStyle(true)}>{t("web.citation1")}</span>
            <span style={citationStyle(true)}>{t("web.citation2")}</span>
            <span style={citationStyle(false)}>{t("web.citation3")}</span>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <ResultCard bg="var(--th-info-hi)" fg="var(--th-night-0)" letter="M" domain={t("web.result1Domain")} trust={t("web.result1Trust")} title={t("web.result1Title")} snippet={t("web.result1Snippet")} />
          <ResultCard bg="var(--th-success-hi)" fg="var(--th-night-0)" letter="W" domain={t("web.result2Domain")} trust={t("web.result2Trust")} title={t("web.result2Title")} snippet={t("web.result2Snippet")} />
        </div>
      </div>
      <div style={{ width: "150px", flexShrink: 0, display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
        <span style={filterLabelStyle()}>{t("web.filterLabel")}</span>
        <FilterButton active>{t("web.filterAll")}</FilterButton>
        <FilterButton>{t("web.filterDocs")}</FilterButton>
        <FilterButton>{t("web.filterArticles")}</FilterButton>
        <FilterButton>{t("web.filterDiscussion")}</FilterButton>
        <span style={{ ...filterLabelStyle(), marginTop: "var(--space-2)" }}>{t("web.timeLabel")}</span>
        <FilterButton>{t("web.timePastYear")}</FilterButton>
      </div>
    </div>
  );
}

function ResultCard({ bg, fg, letter, domain, trust, title, snippet }: { bg: string; fg: string; letter: string; domain: string; trust: string; title: string; snippet: string }): React.ReactElement {
  return (
    <div style={{ borderRadius: "14px", border: "1px solid var(--th-border)", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "4px", cursor: "pointer" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <span aria-hidden style={{ width: "16px", height: "16px", borderRadius: "4px", background: bg, color: fg, fontSize: "9px", fontWeight: 700, display: "grid", placeItems: "center" }}>{letter}</span>
        <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{domain}</span>
        <span style={{ marginInlineStart: "auto", fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-success)" }}>{trust}</span>
      </div>
      <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--th-link)" }}>{title}</span>
      <span style={{ fontSize: "12px", color: "var(--th-text-3)", lineHeight: 1.7 }}>{snippet}</span>
    </div>
  );
}

function FilterButton({ children, active = false }: { children: React.ReactNode; active?: boolean }): React.ReactElement {
  return (
    <button
      type="button"
      style={{
        fontSize: "11.5px",
        padding: "7px 12px",
        borderRadius: "10px",
        border: `1px solid ${active ? "var(--th-border-gold)" : "var(--th-border)"}`,
        background: active ? "var(--th-gold-wash-2)" : "transparent",
        color: active ? "var(--gold-300)" : "var(--th-text-3)",
        textAlign: "start",
        cursor: "pointer",
      }}
    >
      {children}
    </button>
  );
}

function PageMode(): React.ReactElement {
  const { t } = useI18n();
  // Deliberate light-theme island (D9/note 15): NEVER theme-invert this — it depicts
  // rendered web content, not app chrome.
  return (
    <div className="th-enter-streak" style={{ padding: "var(--space-4) 18px" }}>
      <div style={{ borderRadius: "var(--radius-lg)", background: "var(--th-webpage-bg)", overflow: "hidden", boxShadow: "var(--shadow-md)" }}>
        <div style={{ height: "90px", background: `linear-gradient(120deg, ${"var(--th-webpage-link)"}, ${"var(--th-webpage-accent)"})`, display: "flex", alignItems: "center", padding: "0 24px" }}>
          <span style={{ fontFamily: "var(--th-display)", fontSize: "19px", color: "var(--th-star)" }}>{t("web.pageSiteTitle")}</span>
        </div>
        <div style={{ padding: "18px 24px", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
          <span style={{ fontSize: "16px", fontWeight: 700, color: "var(--th-webpage-ink)" }}>{t("web.pageArticleTitle")}</span>
          <span style={{ fontSize: "12.5px", lineHeight: 1.9, color: "var(--th-webpage-muted)" }}>{t("web.pageExcerpt")}</span>
          <div style={{ display: "flex", gap: "14px", marginTop: "4px" }}>
            <span aria-hidden style={{ width: "120px", height: "56px", borderRadius: "8px", background: "var(--th-webpage-line)" }} />
            <span aria-hidden style={{ width: "120px", height: "56px", borderRadius: "8px", background: "var(--th-webpage-line2)" }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function ReaderMode({ scale, onScale }: { scale: number; onScale: (n: number) => void }): React.ReactElement {
  const { t } = useI18n();
  return (
    <div className="th-enter-streak" style={{ padding: "24px 90px", background: "var(--th-scrim-2)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", marginBottom: "14px" }}>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".18em", padding: "3px 10px", borderRadius: "var(--radius-full)", border: "1px solid var(--th-border-gold)", color: "var(--gold-300)" }}>
          {t("web.readerBadge")}
        </span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{t("web.readerMeta")}</span>
        <div style={{ marginInlineStart: "auto", display: "flex", gap: "var(--space-2)", color: "var(--th-text-4)", fontFamily: "var(--th-mono)", fontSize: "11px" }}>
          <button type="button" onClick={() => onScale(Math.max(-2, scale - 1))} style={readerStepBtn()}>{t("web.readerFontDown")}</button>
          <button type="button" onClick={() => onScale(Math.min(3, scale + 1))} style={readerStepBtn()}>{t("web.readerFontUp")}</button>
        </div>
      </div>
      <h3 style={{ margin: "0 0 10px 0", fontFamily: "var(--th-display)", fontSize: `${24 + scale * 2}px`, fontWeight: 600, color: "var(--text-primary)" }}>
        {t("web.readerTitle")}
      </h3>
      <p style={{ fontSize: `${14.5 + scale * 1.5}px`, lineHeight: 2.1, color: "var(--th-mist)" }}>{t("web.readerBody")}</p>
    </div>
  );
}

function tabStyle(active: boolean): React.CSSProperties {
  return {
    display: "flex",
    alignItems: "center",
    gap: "var(--space-2)",
    padding: "var(--space-2) var(--space-4)",
    borderRadius: "12px 12px 0 0",
    background: active ? "var(--th-gold-wash-2)" : "transparent",
    border: `1px solid ${active ? "var(--th-border-gold)" : "var(--th-border)"}`,
    borderBlockEnd: "none",
    fontSize: "12px",
    color: active ? "var(--text-primary)" : "var(--th-text-4)",
    cursor: "pointer",
  };
}

function navBtnStyle(disabled: boolean): React.CSSProperties {
  return {
    width: "28px",
    height: "28px",
    borderRadius: "var(--radius-sm)",
    border: "1px solid var(--th-border)",
    background: "transparent",
    color: "var(--text-primary)",
    opacity: disabled ? 0.4 : 1,
    cursor: disabled ? "not-allowed" : "pointer",
  };
}

function citationStyle(hoverable: boolean): React.CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: "6px",
    fontSize: "11px",
    padding: "4px 11px",
    borderRadius: "var(--radius-full)",
    border: "1px solid var(--th-border-strong)",
    color: "var(--th-text-3)",
    cursor: hoverable ? "pointer" : "default",
  };
}

function filterLabelStyle(): React.CSSProperties {
  return {
    fontFamily: "var(--th-mono)",
    fontSize: "9.5px",
    letterSpacing: ".16em",
    color: "var(--th-text-4)",
  };
}

function bookmarkChipStyle(): React.CSSProperties {
  return {
    display: "inline-flex",
    alignItems: "center",
    gap: "5px",
    padding: "3px 10px",
    borderRadius: "var(--radius-full)",
    border: "1px solid var(--th-border)",
    cursor: "pointer",
  };
}

function readerStepBtn(): React.CSSProperties {
  return {
    border: "1px solid var(--th-border)",
    background: "transparent",
    color: "inherit",
    borderRadius: "7px",
    padding: "3px 9px",
    cursor: "pointer",
  };
}
