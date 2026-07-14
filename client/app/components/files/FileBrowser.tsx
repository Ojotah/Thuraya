"use client";
// السماك SPICA — the file-system browser star (viewers.md §5.1), Phase 4: REAL.
// Lists a real directory over the daemon's list_files tool, navigates on click, searches over
// search_files, and opens a file by classifying it with read_file and rendering the real bytes
// (via MediaStarView + the /file endpoint) in an inline overlay. No sample data — real entries,
// honest loading/empty/denied states. The initial path comes from the star payload, else HOME.
import { useCallback, useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard, SearchPill, Segmented, type SegOption } from "../ui/index.ts";
import MediaStarView, { type MediaPayload } from "../viewers/MediaStarView.tsx";
import { EmptyFolderState, PermissionDeniedState, IndexingState } from "./FolderStates.tsx";

type ViewMode = "list" | "grid";

interface Entry {
  name: string;
  type: "dir" | "file";
  size_bytes?: number;
  mtime_ms?: number;
}

const IMAGE_EXT = /\.(png|jpe?g|gif|webp|svg|bmp|avif|ico)$/i;

interface ListResult {
  ok: boolean;
  path?: string;
  entries?: Entry[];
  error?: string;
}

const HOME = "~"; // resolved client-side to an absolute path via the first successful listing fallback

function parentOf(path: string): string {
  const trimmed = path.replace(/\/+$/, "");
  const idx = trimmed.lastIndexOf("/");
  if (idx <= 0) return "/";
  return trimmed.slice(0, idx);
}

function fmtSize(bytes: number | undefined, num: (n: number, mono?: boolean) => string): string {
  if (bytes === undefined) return "—";
  if (bytes < 1024) return `${num(bytes, true)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${num(Math.round(v * 10) / 10, true)} ${units[i]}`;
}

export default function FileBrowser({ payload }: { payload?: Record<string, unknown> | null }): React.ReactElement {
  const { t, num } = useI18n();
  const { callTool } = useWs();
  const payloadPath = payload?.path as string | undefined;
  const initialPath = payloadPath || (typeof window !== "undefined" ? window.localStorage.getItem("thuraya.homePath") || "" : "");

  const [path, setPath] = useState<string>(initialPath);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [state, setState] = useState<"loading" | "normal" | "empty" | "denied">("loading");
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("list");
  const [selected, setSelected] = useState<Entry | null>(null);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<string[] | null>(null);
  const [opened, setOpened] = useState<MediaPayload | null>(null);
  const [openBusy, setOpenBusy] = useState(false);

  const load = useCallback(async (target: string) => {
    setState("loading");
    setError(null);
    setSearchResults(null);
    // If no path yet, discover HOME by listing "~" (daemon resolves), then fall back to "/".
    const attempt = target || HOME;
    let res = (await callTool("list_files", { path: attempt })).content as ListResult | undefined;
    if ((!res || res.ok === false) && !target) {
      res = (await callTool("list_files", { path: "/home" })).content as ListResult | undefined;
    }
    if (!res || res.ok === false) {
      setError(res?.error ?? t("files.errLoad"));
      setState("denied");
      return;
    }
    const resolved = res.path ?? attempt;
    setPath(resolved);
    if (!target && typeof window !== "undefined") window.localStorage.setItem("thuraya.homePath", resolved);
    const list = (res.entries ?? []).slice().sort((a, b) => {
      if (a.type !== b.type) return a.type === "dir" ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    setEntries(list);
    setSelected(null);
    setState(list.length === 0 ? "empty" : "normal");
  }, [callTool, t]);

  // Load the directory ONLY when the initial path changes (mount / a new payload path) — never
  // when `load`'s identity churns. Selecting or opening a file must NOT reload the listing: the
  // preview opens in place. `load` is reached through a ref so this effect stays path-triggered.
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => { 
    const target = payloadPath || (typeof window !== "undefined" ? window.localStorage.getItem("thuraya.homePath") || "" : "");
    void loadRef.current(target); 
  }, [payloadPath]);

  const openEntry = async (e: Entry) => {
    if (e.type === "dir") {
      void load(joinPath(path, e.name));
      return;
    }
    setSelected(e);
    setOpenBusy(true);
    const full = joinPath(path, e.name);
    const res = (await callTool("read_file", { path: full })).content as
      | { ok?: boolean; handling?: string; mime?: string; size_bytes?: number; content?: string; error?: string }
      | undefined;
    setOpenBusy(false);
    if (!res || res.ok === false) {
      setError(res?.error ?? t("files.errOpen"));
      return;
    }
    setOpened({
      path: full,
      contentType: res.mime,
      title: e.name,
      sizeBytes: res.size_bytes,
      content: res.handling === "inline" ? res.content : undefined,
    });
  };

  const runSearch = async () => {
    if (!query.trim()) { setSearchResults(null); return; }
    setSearching(true);
    const res = (await callTool("search_files", { path, query, search_content: false })).content as
      | { ok?: boolean; matches?: string[] }
      | undefined;
    setSearching(false);
    setSearchResults(res?.matches ?? []);
  };

  const viewOptions: SegOption<ViewMode>[] = [
    { value: "list", label: t("files.viewList") },
    { value: "grid", label: t("files.viewGrid") },
  ];

  const crumbs = path ? path.split("/").filter(Boolean) : [];

  return (
    <GlassCard deep className="th-enter-settle" style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "420px", borderRadius: "24px" }}>
      {/* Title row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "var(--space-3) var(--space-5)", borderBlockEnd: "1px solid var(--th-border)", flexWrap: "wrap", gap: "var(--space-3)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
          <span style={{ color: "var(--th-gold)", fontSize: "14px", textShadow: "var(--th-glow-gold-strong)" }} aria-hidden>✦</span>
          <span style={{ fontSize: "14.5px", fontWeight: 600 }}>السماك</span>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: "var(--tracking-overline)", color: "var(--th-text-4)" }}>SPICA · FILES</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
          <form onSubmit={(ev) => { ev.preventDefault(); void runSearch(); }}>
            <SearchPill placeholder={t("files.search")} value={query} onChange={(e) => setQuery(e.target.value)} style={{ minInlineSize: "200px" }} />
          </form>
          <Segmented options={viewOptions} value={viewMode} onChange={setViewMode} size="s" />
        </div>
      </div>

      {/* Breadcrumb + ops */}
      <div dir="ltr" style={{ display: "flex", alignItems: "center", gap: "6px", padding: "var(--space-2) var(--space-5)", borderBlockEnd: "1px solid var(--th-border)", fontFamily: "var(--th-mono)", fontSize: "11px", color: "var(--th-text-4)", flexWrap: "wrap" }}>
        <button type="button" onClick={() => void load(parentOf(path))} disabled={!path || path === "/"} className="th-interactive" style={crumbBtn}>↑</button>
        <button type="button" onClick={() => void load("/")} className="th-interactive" style={crumbBtn}>/</button>
        {crumbs.map((c, i) => (
          <span key={i} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
            <button type="button" onClick={() => void load("/" + crumbs.slice(0, i + 1).join("/"))} className="th-interactive" style={crumbBtn}>{c}</button>
            {i < crumbs.length - 1 && <span style={{ opacity: 0.4 }}>/</span>}
          </span>
        ))}
        <span style={{ marginInlineStart: "auto", color: "var(--th-text-4)" }}>{num(entries.length)} {t("files.items")}</span>
      </div>

      {/* Body */}
      <div style={{ display: "flex", flex: 1, minBlockSize: 0, position: "relative" }}>
        <div className="th-scroll" style={{ flex: 1, padding: "var(--space-4) var(--space-5)", position: "relative", minWidth: 0, overflowY: "auto" }}>
          {opened ? (
            <div>
              <button type="button" onClick={() => setOpened(null)} className="th-interactive" style={{ ...crumbBtn, marginBlockEnd: "var(--space-3)" }}>← {t("files.back")}</button>
              <MediaStarView payload={opened as unknown as Record<string, unknown>} />
            </div>
          ) : searchResults !== null ? (
            <SearchResults results={searchResults} basePath={path} searching={searching} onOpen={(full) => void openEntry({ name: full.split("/").pop() ?? full, type: "file" })} onClear={() => setSearchResults(null)} />
          ) : state === "loading" ? (
            <IndexingState />
          ) : state === "denied" ? (
            <div><PermissionDeniedState />{error && <p style={{ color: "var(--th-error-hi)", fontSize: "12px", marginTop: "var(--space-3)" }} dir="ltr">{error}</p>}</div>
          ) : state === "empty" ? (
            <EmptyFolderState />
          ) : (
            <FileList entries={entries} viewMode={viewMode} selected={selected} onSelect={setSelected} onOpen={openEntry} num={num} busy={openBusy} />
          )}
        </div>
        {selected && !opened && (
          <FileProperties entry={selected} fullPath={joinPath(path, selected.name)} onOpen={() => void openEntry(selected)} num={num} />
        )}
      </div>
    </GlassCard>
  );
}

function joinPath(base: string, name: string): string {
  if (!base || base === "/") return "/" + name;
  return base.replace(/\/+$/, "") + "/" + name;
}

const crumbBtn: React.CSSProperties = {
  background: "transparent", border: "1px solid var(--th-border)", borderRadius: "var(--radius-sm)",
  color: "var(--th-mist)", padding: "1px 7px", cursor: "pointer", fontFamily: "var(--th-mono)", fontSize: "11px",
};

function FileList({ entries, viewMode, selected, onSelect, onOpen, num, busy }: {
  entries: Entry[]; viewMode: ViewMode; selected: Entry | null;
  onSelect: (e: Entry) => void; onOpen: (e: Entry) => void; num: (n: number, mono?: boolean) => string; busy: boolean;
}): React.ReactElement {
  const { t } = useI18n();
  const glyph = (e: Entry) => (e.type === "dir" ? "▸" : "▤");
  if (viewMode === "grid") {
    return (
      <div className="th-enter-settle" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: "var(--space-3)" }}>
        {entries.map((e) => (
          <button key={e.name} type="button" onClick={() => onSelect(e)} onDoubleClick={() => onOpen(e)}
            className="th-focusable th-interactive"
            style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px", padding: "var(--space-3)", borderRadius: "var(--radius-sm)", background: selected?.name === e.name ? "var(--th-gold-wash-1)" : "transparent", border: `1px solid ${selected?.name === e.name ? "var(--th-border-gold)" : "transparent"}`, cursor: "pointer" }}>
            <span aria-hidden style={{ fontSize: "26px", color: e.type === "dir" ? "var(--th-gold)" : "var(--th-mist)" }}>{glyph(e)}</span>
            <span style={{ fontSize: "11px", textAlign: "center", wordBreak: "break-word", color: "var(--th-text-2)" }}>{e.name}</span>
          </button>
        ))}
      </div>
    );
  }
  return (
    <div className="th-enter-settle" style={{ display: "flex", flexDirection: "column" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: "var(--tracking-overline)", color: "var(--th-text-4)" }}>
        <span>{t("files.name")}</span><span>{t("files.size")}</span>
      </div>
      {entries.map((e) => {
        const sel = selected?.name === e.name;
        return (
          <div key={e.name} role="row" tabIndex={0} onClick={() => onSelect(e)} onDoubleClick={() => onOpen(e)}
            className="th-focusable th-interactive"
            style={{ display: "grid", gridTemplateColumns: "1fr 90px", gap: "var(--space-3)", padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", fontSize: "13px", alignItems: "center", background: sel ? "var(--th-gold-wash-1)" : "transparent", border: `1px solid ${sel ? "var(--th-border-gold)" : "transparent"}`, marginBlockEnd: "2px", cursor: "pointer" }}>
            <span style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", color: "var(--th-mist)", minWidth: 0 }}>
              <span style={{ color: e.type === "dir" ? "var(--th-gold)" : "var(--th-code-type)", flexShrink: 0 }} aria-hidden>{glyph(e)}</span>
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.name}</span>
            </span>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "10.5px", color: "var(--th-text-4)" }}>{e.type === "dir" ? "—" : fmtSizeInline(e.size_bytes, num)}</span>
          </div>
        );
      })}
      {busy && <div style={{ padding: "var(--space-3)", color: "var(--th-text-4)", fontSize: "12px" }}>{t("files.opening")}…</div>}
    </div>
  );
}

function fmtSizeInline(bytes: number | undefined, num: (n: number, mono?: boolean) => string): string {
  if (bytes === undefined) return "—";
  if (bytes < 1024) return `${num(bytes, true)} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = bytes / 1024, i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${num(Math.round(v * 10) / 10, true)} ${units[i]}`;
}

/** Functional properties/preview sidebar — real metadata (type/size/modified/path), an image
 *  thumbnail when applicable, and real actions: open in the viewer, open externally (open_file),
 *  or hand the file to the agent (a chat turn referencing its path). */
function FileProperties({ entry, fullPath, onOpen, num }: { entry: Entry; fullPath: string; onOpen: () => void; num: (n: number, mono?: boolean) => string }): React.ReactElement {
  const { t, lang } = useI18n();
  const { callTool, fileUrl, sendChat } = useWs();
  const isImage = entry.type === "file" && IMAGE_EXT.test(entry.name);
  const modified = entry.mtime_ms
    ? new Intl.DateTimeFormat(lang === "ar" ? "ar" : "en", { dateStyle: "medium", timeStyle: "short" }).format(new Date(entry.mtime_ms))
    : "—";

  return (
    <aside className="th-scroll" style={{ inlineSize: "210px", flexShrink: 0, borderInlineStart: "1px solid var(--th-border)", padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)", overflowY: "auto" }}>
      <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: "var(--tracking-overline)", color: "var(--th-text-4)" }}>{t("files.info")}</span>

      <div style={{ blockSize: "96px", borderRadius: "var(--radius-sm)", background: "var(--th-code-bg)", border: "1px solid var(--th-border)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
        {isImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={fileUrl(fullPath)} alt={entry.name} style={{ maxInlineSize: "100%", maxBlockSize: "100%", objectFit: "contain" }} />
        ) : (
          <span aria-hidden style={{ color: entry.type === "dir" ? "var(--th-gold)" : "var(--th-mist)", fontSize: "26px" }}>{entry.type === "dir" ? "▸" : "▤"}</span>
        )}
      </div>

      <p style={{ margin: 0, fontSize: "12.5px", fontWeight: 600, wordBreak: "break-word" }}>{entry.name}</p>

      <dl style={{ margin: 0, display: "flex", flexDirection: "column", gap: "var(--space-1)", fontSize: "11px", color: "var(--th-text-4)" }}>
        <PropRow label={t("files.type")} value={entry.type === "dir" ? t("files.folder") : t("files.file")} />
        {entry.type === "file" && <PropRow label={t("files.size")} value={fmtSize(entry.size_bytes, num)} mono />}
        <PropRow label={t("files.modified")} value={modified} mono />
      </dl>
      <div dir="ltr" style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)", wordBreak: "break-all", lineHeight: 1.6 }}>{fullPath}</div>

      <div style={{ display: "flex", flexDirection: "column", gap: "var(--space-1)", marginBlockStart: "auto" }}>
        {entry.type === "file" && <button type="button" onClick={onOpen} className="th-interactive" style={propBtn(true)}>{t("files.open")}</button>}
        <button type="button" onClick={() => void callTool("open_file", { path: fullPath })} className="th-interactive" style={propBtn(false)}>{t("files.openExternal")}</button>
        <button type="button" onClick={() => sendChat(t("files.askAgentPrompt", { path: fullPath }))} className="th-interactive" style={propBtn(false)}>{t("files.askAgent")}</button>
      </div>
    </aside>
  );
}

function PropRow({ label, value, mono }: { label: string; value: string; mono?: boolean }): React.ReactElement {
  return (
    <div style={{ display: "flex", justifyContent: "space-between", gap: "var(--space-2)" }}>
      <dt>{label}:</dt>
      <dd style={{ margin: 0, color: "var(--text-tertiary)", ...(mono ? { fontFamily: "var(--th-mono)" } : {}), textAlign: "end" }}>{value}</dd>
    </div>
  );
}

function propBtn(primary: boolean): React.CSSProperties {
  return {
    inlineSize: "100%", padding: "6px 10px", borderRadius: "var(--radius-sm)", fontSize: "11.5px", cursor: "pointer",
    border: `1px solid ${primary ? "var(--th-border-gold)" : "var(--th-border)"}`,
    background: primary ? "var(--th-gold-wash-2)" : "transparent",
    color: primary ? "var(--gold-300)" : "var(--th-text-3)",
  };
}

function SearchResults({ results, basePath, searching, onOpen, onClear }: {
  results: string[]; basePath: string; searching: boolean; onOpen: (full: string) => void; onClear: () => void;
}): React.ReactElement {
  const { t, num } = useI18n();
  return (
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBlockEnd: "var(--space-3)" }}>
        <span style={{ fontSize: "12px", color: "var(--th-text-4)" }}>{searching ? `${t("files.searching")}…` : `${num(results.length)} ${t("files.results")}`}</span>
        <button type="button" onClick={onClear} className="th-interactive" style={crumbBtn}>✕ {t("files.clear")}</button>
      </div>
      {results.map((r) => (
        <div key={r} role="row" tabIndex={0} onClick={() => onOpen(r)} className="th-focusable th-interactive" dir="ltr"
          style={{ padding: "var(--space-2) var(--space-3)", borderRadius: "var(--radius-sm)", fontFamily: "var(--th-mono)", fontSize: "11.5px", color: "var(--th-mist)", cursor: "pointer", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {r.replace(basePath, "").replace(/^\//, "") || r}
        </div>
      ))}
    </div>
  );
}
