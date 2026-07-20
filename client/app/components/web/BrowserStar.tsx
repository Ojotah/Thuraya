"use client";
// Browser star العذارى ADHARA (web-control.md §2.2), Phase 4: REAL.
// Payload-driven (the model opens/updates it) AND self-driving from the omnibox: typing a URL →
// read_page (reader mode); typing words → web_search (cited results). Clicking a result reads it.
// Phase 4+: full-page iframe rendering via the daemon's /proxy endpoint — "browse" mode shows the
// actual page (with X-Frame-Options stripped) while "reader" mode shows plain-text extraction.
// All page/result content is UNTRUSTED web data (invariant #9) — surfaced with a persistent
// marker and rendered as plain text, never as instructions or markup.
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { Icon, Segmented } from "../ui/index.ts";

import type { WebMode, SearchResult, PageContent, BrowserPayload } from "../../../src/lib/browser/types.ts";
import { BrowserManager } from "../../../src/lib/browser/BrowserManager.ts";
import { useSyncExternalStore } from "react";

export function BrowserStar({ id, payload }: { id: string; payload?: Record<string, unknown> | null }): React.ReactElement {
  const { t } = useI18n();
  const { callTool, proxyUrl } = useWs();
  
  // 1. Get or create the session
  const session = useRef(BrowserManager.getInstance().getOrCreateSession(id, {
    callTool,
    t
  })).current;

  // 2. Subscribe to session state
  const state = useSyncExternalStore(
    (onChange) => session.subscribe(onChange),
    () => session.getState(),
    () => session.getState()
  );

  const { mode, omni, results, page, browseUrl, loading, error, tabs, readerScale, iframeLoading, isReaderable } = state;

  // 3. React to AI payload changes
  useEffect(() => {
    if (payload) {
      session.syncPayload(payload as BrowserPayload);
    }
  }, [payload, session]);

  // 4. Readerability message listener
  useEffect(() => {
    if (mode !== "browse") return;
    const onMsg = (e: MessageEvent) => {
      if (e.data && e.data.type === "thuraya-readerable") {
        session.setReaderable(e.data.value);
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [mode, session]);

  const submitOmni = (ev: React.FormEvent) => {
    ev.preventDefault();
    session.submitOmni(omni);
  };

  return (
    <div className="th-enter-streak" style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "440px", borderRadius: "var(--radius-xl)", background: "var(--th-glass)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", border: "1px solid var(--th-glass-border)", boxShadow: "var(--shadow-lg)", overflow: "hidden" }}>
      {/* Tab strip (real, this session) */}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "10px var(--space-4) 0 var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <div dir="ltr" style={{ display: "flex", alignItems: "flex-end", gap: "3px", overflowX: "auto", maxWidth: "80%" }}>
          {tabs.length === 0 && <span style={{ ...tabStyle(true), whiteSpace: "nowrap" }}><span aria-hidden style={{ color: "var(--th-gold)", fontSize: "10px" }}>✦</span>{t("web.newTab")}</span>}
          {tabs.map((tab) => (
            <button key={tab.url} type="button" onClick={() => void session.doBrowse(tab.url)} style={{ ...tabStyle(browseUrl === tab.url || page?.url === tab.url), whiteSpace: "nowrap", maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis" }} title={tab.url}>
              {tab.title}
            </button>
          ))}
        </div>
        <div style={{ display: "flex", gap: "var(--space-2)", paddingBlockEnd: "var(--space-2)", color: "var(--th-text-4)" }}>
          <Icon name="history" size={14} aria-label={t("web.historyIcon")} />
        </div>
      </div>

      {/* Omnibox (live) */}
      <form onSubmit={submitOmni} style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-3) var(--space-4)", borderBlockEnd: "1px solid var(--th-border)", background: "var(--th-scrim-1)" }}>
        <button type="button" aria-label={t("web.back")} onClick={() => { if (results) session.setMode("search"); }} style={navBtnStyle(!results)}>‹</button>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-2) var(--space-4)", borderRadius: "var(--radius-full)", background: "var(--th-fill-2)", border: "1px solid var(--th-border-strong)", minWidth: 0 }}>
          <Icon name="lock" size={12} style={{ color: browseUrl || page ? "var(--th-success)" : "var(--th-text-4)", flexShrink: 0 }} />
          <input dir="ltr" value={omni} onChange={(e) => session.setOmni(e.target.value)} placeholder={t("web.omniboxPlaceholder")}
            style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", fontFamily: "var(--th-mono)", fontSize: "12px", color: "var(--th-mist)" }} />
        </div>
        <Segmented size="s" value={mode} onChange={(v) => session.setMode(v as WebMode)} options={[{ value: "search", label: t("web.modeSearch") }, { value: "browse", label: t("web.modeBrowse") ?? "Browse" }, { value: "reader", label: t("web.modeReader") }]} />
      </form>

      {/* Untrusted-content marker (invariant #9) */}
      <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "5px var(--space-4)", background: "var(--th-tier3-wash, var(--th-scrim-1))", borderBlockEnd: "1px solid var(--th-border)", fontSize: "10px", color: "var(--th-text-4)" }}>
        <span aria-hidden>⚠</span>
        <span>{t("web.untrusted")}</span>
        {mode === "browse" && browseUrl && (
          <button
            type="button"
            disabled={isReaderable === false}
            onClick={() => { if (browseUrl && isReaderable !== false) void session.doRead(browseUrl); }}
            style={{ 
              marginInlineStart: "auto", background: "transparent", border: "1px solid var(--th-border)", 
              borderRadius: "var(--radius-sm)", padding: "2px 8px", fontSize: "9.5px", 
              color: isReaderable === false ? "var(--th-text-4)" : "var(--th-text-3)", 
              cursor: isReaderable === false ? "not-allowed" : "pointer", 
              opacity: isReaderable === false ? 0.5 : 1,
              fontFamily: "var(--th-mono)", letterSpacing: ".06em",
              display: "flex", alignItems: "center", gap: "4px"
            }}
          >
            {isReaderable === true && <div style={{ width: "6px", height: "6px", borderRadius: "50%", background: "var(--th-success)", flexShrink: 0 }} />}
            {isReaderable === false ? (t("web.noReaderView") ?? "No reading view") : (t("web.switchToReader") ?? "Reader mode")}
          </button>
        )}
      </div>

      {/* Body */}
      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: mode === "browse" ? "hidden" : "auto", position: "relative" }}>
        {loading && <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>{t("web.loading")}…</div>}
        {!loading && error && <div style={{ padding: "var(--space-5)", color: "var(--th-error-hi)", fontSize: "12.5px" }} dir="ltr">{error}</div>}

        {/* Search results */}
        {!loading && !error && mode === "search" && (
          results === null
            ? <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>{t("web.startHint")}</div>
            : <SearchResults results={results} onOpen={(u) => void session.doBrowse(u)} />
        )}

        {/* Full page iframe (browse mode) */}
        {!loading && !error && mode === "browse" && browseUrl && (
          <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}>
            {iframeLoading && (
              <div style={{ padding: "var(--space-4)", textAlign: "center", color: "var(--th-text-4)", fontSize: "12px" }}>
                {t("web.loading")}…
              </div>
            )}
            <iframe
              src={proxyUrl(browseUrl)}
              sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
              onLoad={() => session.setIframeLoading(false)}
              style={{
                flex: 1,
                width: "100%",
                border: "none",
                background: "var(--th-fill-1, #fff)",
                opacity: iframeLoading ? 0 : 1,
                transition: "opacity 0.2s ease",
              }}
              title={browseUrl}
            />
          </div>
        )}
        {!loading && !error && mode === "browse" && !browseUrl && (
          <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>
            {t("web.browseEmpty") ?? "Enter a URL above to browse"}
          </div>
        )}

        {/* Reader mode */}
        {!loading && !error && mode === "reader" && (
          page ? <Reader page={page} scale={readerScale} onScale={(s) => session.setReaderScale(s)} onOpenLink={(u) => void session.doBrowse(u)} /> : <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>{t("web.readerEmpty")}</div>
        )}
      </div>
    </div>
  );
}

function SearchResults({ results, onOpen }: { results: SearchResult[]; onOpen: (url: string) => void }): React.ReactElement {
  const { t, num } = useI18n();
  if (results.length === 0) return <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>{t("web.noResults")}</div>;
  return (
    <div className="th-enter-streak" style={{ padding: "var(--space-4) 18px", display: "flex", flexDirection: "column", gap: "var(--space-2)" }}>
      <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{num(results.length)} {t("web.results")}</span>
      {results.map((r, i) => {
        let host = r.url;
        try { host = new URL(r.url).hostname; } catch { /* keep */ }
        return (
          <div key={i} role="link" tabIndex={0} onClick={() => onOpen(r.url)} className="th-interactive"
            style={{ borderRadius: "14px", border: "1px solid var(--th-border)", padding: "12px 14px", display: "flex", flexDirection: "column", gap: "4px", cursor: "pointer" }}>
            <span dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{host}</span>
            <span style={{ fontSize: "13px", fontWeight: 600, color: "var(--th-link)" }}>{r.title}</span>
            {r.snippet && <span style={{ fontSize: "12px", color: "var(--th-text-3)", lineHeight: 1.7 }}>{r.snippet}</span>}
          </div>
        );
      })}
    </div>
  );
}

function Reader({ page, scale, onScale, onOpenLink }: { page: PageContent; scale: number; onScale: (n: number) => void; onOpenLink: (u: string) => void }): React.ReactElement {
  const { t } = useI18n();
  // Render reader text as plain paragraphs; "## " lines become headings. NEVER dangerouslySetInnerHTML.
  const blocks = page.text.split(/\n{2,}/).filter((b) => b.trim());
  return (
    <div className="th-enter-streak" style={{ padding: "20px clamp(18px, 6%, 80px)", background: "var(--th-scrim-2)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", marginBottom: "14px", flexWrap: "wrap" }}>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".18em", padding: "3px 10px", borderRadius: "var(--radius-full)", border: "1px solid var(--th-border-gold)", color: "var(--gold-300)" }}>{t("web.readerBadge")}</span>
        {page.byline && <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{page.byline}</span>}
        <div style={{ marginInlineStart: "auto", display: "flex", gap: "var(--space-2)", color: "var(--th-text-4)", fontFamily: "var(--th-mono)", fontSize: "11px" }}>
          <button type="button" onClick={() => onScale(Math.max(-2, scale - 1))} style={readerStepBtn()}>A−</button>
          <button type="button" onClick={() => onScale(Math.min(4, scale + 1))} style={readerStepBtn()}>A+</button>
        </div>
      </div>
      {page.title && <h3 style={{ margin: "0 0 12px 0", fontFamily: "var(--th-display)", fontSize: `${24 + scale * 2}px`, fontWeight: 600, color: "var(--text-primary)" }}>{page.title}</h3>}
      {blocks.map((b, i) =>
        b.startsWith("## ")
          ? <h4 key={i} style={{ margin: "14px 0 6px", fontSize: `${16 + scale * 1.5}px`, color: "var(--text-primary)" }}>{b.replace(/^##\s+/, "")}</h4>
          : <p key={i} style={{ fontSize: `${14 + scale * 1.5}px`, lineHeight: 2, color: "var(--th-mist)", margin: "0 0 10px" }}>{b}</p>
      )}
      {page.truncated && <p style={{ fontSize: "11px", color: "var(--th-text-4)", fontStyle: "italic" }}>{t("web.truncated")}</p>}
      {page.links.length > 0 && (
        <div style={{ marginTop: "var(--space-4)", borderTop: "1px solid var(--th-border)", paddingTop: "var(--space-3)" }}>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".16em", color: "var(--th-text-4)" }}>{t("web.links")}</span>
          <div style={{ display: "flex", flexDirection: "column", gap: "3px", marginTop: "6px" }}>
            {page.links.slice(0, 12).map((l, i) => (
              <button key={i} type="button" onClick={() => onOpenLink(l.href)} className="th-interactive" style={{ textAlign: "start", background: "transparent", border: "none", color: "var(--th-link)", fontSize: "12px", cursor: "pointer", padding: 0 }}>{l.text}</button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function tabStyle(active: boolean): React.CSSProperties {
  return { display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-2) var(--space-4)", borderRadius: "12px 12px 0 0", background: active ? "var(--th-gold-wash-2)" : "transparent", border: `1px solid ${active ? "var(--th-border-gold)" : "var(--th-border)"}`, borderBlockEnd: "none", fontSize: "12px", color: active ? "var(--text-primary)" : "var(--th-text-4)", cursor: "pointer" };
}
function navBtnStyle(disabled: boolean): React.CSSProperties {
  return { width: "28px", height: "28px", borderRadius: "var(--radius-sm)", border: "1px solid var(--th-border)", background: "transparent", color: "var(--text-primary)", opacity: disabled ? 0.4 : 1, cursor: disabled ? "not-allowed" : "pointer" };
}
function readerStepBtn(): React.CSSProperties {
  return { border: "1px solid var(--th-border)", background: "transparent", color: "inherit", borderRadius: "7px", padding: "3px 9px", cursor: "pointer" };
}
