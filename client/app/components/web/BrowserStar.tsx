"use client";
// Browser star العذارى ADHARA (web-control.md §2.2), Phase 4: REAL.
// Payload-driven (the model opens/updates it) AND self-driving from the omnibox: typing a URL →
// read_page (reader mode); typing words → web_search (cited results). Clicking a result reads it.
// All page/result content is UNTRUSTED web data (invariant #9) — surfaced with a persistent
// marker and rendered as plain text, never as instructions or markup.
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { Icon, Segmented } from "../ui/index.ts";

type WebMode = "search" | "reader";
interface SearchResult { title: string; url: string; snippet: string; source?: string }
interface PageContent { url: string; title: string | null; byline: string | null; text: string; links: { text: string; href: string }[]; truncated?: boolean }
interface Tab { url: string; title: string }

export interface BrowserPayload {
  mode?: WebMode;
  query?: string;
  url?: string;
  results?: SearchResult[];
  page?: PageContent;
}

function looksLikeUrl(s: string): boolean {
  const t = s.trim();
  return /^https?:\/\//i.test(t) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/\S*)?$/i.test(t);
}
function normalizeUrl(s: string): string {
  const t = s.trim();
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

export function BrowserStar({ payload }: { payload?: Record<string, unknown> | null }): React.ReactElement {
  const { t } = useI18n();
  const { callTool } = useWs();
  const p = (payload ?? {}) as BrowserPayload;

  const [mode, setMode] = useState<WebMode>(p.mode ?? "search");
  const [omni, setOmni] = useState(p.url ?? p.query ?? "");
  const [results, setResults] = useState<SearchResult[] | null>(p.results ?? null);
  const [page, setPage] = useState<PageContent | null>(p.page ?? null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [readerScale, setReaderScale] = useState(0);
  const lastPayloadRef = useRef<string>("");

  const doSearch = useCallback(async (q: string) => {
    setMode("search"); setLoading(true); setError(null); setPage(null);
    const res = (await callTool("web_search", { query: q, limit: 10 })).content as { ok?: boolean; results?: SearchResult[]; error?: string } | undefined;
    setLoading(false);
    if (!res || res.ok === false) { setError(res?.error ?? t("web.errSearch")); setResults([]); return; }
    setResults(res.results ?? []);
  }, [callTool, t]);

  const doRead = useCallback(async (url: string) => {
    setMode("reader"); setLoading(true); setError(null);
    const res = (await callTool("read_page", { url })).content as (PageContent & { ok?: boolean; error?: string }) | undefined;
    setLoading(false);
    if (!res || res.ok === false) { setError(res?.error ?? t("web.errRead")); return; }
    const pc: PageContent = { url: res.url, title: res.title, byline: res.byline, text: res.text, links: res.links ?? [], truncated: res.truncated };
    setPage(pc);
    setOmni(res.url);
    setTabs((ts) => (ts.some((x) => x.url === res.url) ? ts : [...ts.slice(-7), { url: res.url, title: res.title ?? res.url }]));
  }, [callTool, t]);

  // React to payload the model sets/updates (open_star / update_star).
  useEffect(() => {
    const sig = JSON.stringify({ m: p.mode, q: p.query, u: p.url, r: !!p.results, pg: !!p.page });
    if (sig === lastPayloadRef.current) return;
    lastPayloadRef.current = sig;
    if (p.page) { setPage(p.page); setMode("reader"); setOmni(p.page.url); return; }
    if (p.results) { setResults(p.results); setMode("search"); if (p.query) setOmni(p.query); return; }
    if (p.url) { void doRead(p.url); return; }
    if (p.query) { void doSearch(p.query); return; }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload]);

  const submitOmni = (ev: React.FormEvent) => {
    ev.preventDefault();
    const v = omni.trim();
    if (!v) return;
    if (looksLikeUrl(v)) void doRead(normalizeUrl(v));
    else void doSearch(v);
  };

  return (
    <div className="th-enter-streak" style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "440px", borderRadius: "var(--radius-xl)", background: "var(--th-glass)", backdropFilter: "blur(20px)", WebkitBackdropFilter: "blur(20px)", border: "1px solid var(--th-glass-border)", boxShadow: "var(--shadow-lg)", overflow: "hidden" }}>
      {/* Tab strip (real, this session) */}
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", padding: "10px var(--space-4) 0 var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <div dir="ltr" style={{ display: "flex", alignItems: "flex-end", gap: "3px", overflowX: "auto", maxWidth: "80%" }}>
          {tabs.length === 0 && <span style={{ ...tabStyle(true), whiteSpace: "nowrap" }}><span aria-hidden style={{ color: "var(--th-gold)", fontSize: "10px" }}>✦</span>{t("web.newTab")}</span>}
          {tabs.map((tab) => (
            <button key={tab.url} type="button" onClick={() => void doRead(tab.url)} style={{ ...tabStyle(page?.url === tab.url), whiteSpace: "nowrap", maxWidth: "180px", overflow: "hidden", textOverflow: "ellipsis" }} title={tab.url}>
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
        <button type="button" aria-label={t("web.back")} onClick={() => { if (results) setMode("search"); }} style={navBtnStyle(!results)}>‹</button>
        <div style={{ flex: 1, display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-2) var(--space-4)", borderRadius: "var(--radius-full)", background: "var(--th-fill-2)", border: "1px solid var(--th-border-strong)", minWidth: 0 }}>
          <Icon name="lock" size={12} style={{ color: page ? "var(--th-success)" : "var(--th-text-4)", flexShrink: 0 }} />
          <input dir="ltr" value={omni} onChange={(e) => setOmni(e.target.value)} placeholder={t("web.omniboxPlaceholder")}
            style={{ flex: 1, minWidth: 0, background: "transparent", border: "none", outline: "none", fontFamily: "var(--th-mono)", fontSize: "12px", color: "var(--th-mist)" }} />
        </div>
        <Segmented size="s" value={mode} onChange={(v) => setMode(v as WebMode)} options={[{ value: "search", label: t("web.modeSearch") }, { value: "reader", label: t("web.modeReader") }]} />
      </form>

      {/* Untrusted-content marker (invariant #9) */}
      <div style={{ display: "flex", alignItems: "center", gap: "6px", padding: "5px var(--space-4)", background: "var(--th-tier3-wash, var(--th-scrim-1))", borderBlockEnd: "1px solid var(--th-border)", fontSize: "10px", color: "var(--th-text-4)" }}>
        <span aria-hidden>⚠</span><span>{t("web.untrusted")}</span>
      </div>

      {/* Body */}
      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto" }}>
        {loading && <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>{t("web.loading")}…</div>}
        {!loading && error && <div style={{ padding: "var(--space-5)", color: "var(--th-error-hi)", fontSize: "12.5px" }} dir="ltr">{error}</div>}
        {!loading && !error && mode === "search" && (
          results === null
            ? <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>{t("web.startHint")}</div>
            : <SearchResults results={results} onOpen={(u) => void doRead(u)} />
        )}
        {!loading && !error && mode === "reader" && (
          page ? <Reader page={page} scale={readerScale} onScale={setReaderScale} onOpenLink={(u) => void doRead(u)} /> : <div style={{ padding: "var(--space-6)", textAlign: "center", color: "var(--th-text-4)", fontSize: "13px" }}>{t("web.readerEmpty")}</div>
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
