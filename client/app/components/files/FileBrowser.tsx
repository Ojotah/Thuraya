"use client";
// السماك SPICA — the file-system browser star (viewers.md §5.1), Phase 4: REAL.
// Lists a real directory over the daemon's list_files tool, navigates on click, searches over
// search_files, and opens a file by classifying it with read_file and rendering the real bytes
// (via MediaStarView + the /file endpoint) in an inline overlay. No sample data — real entries,
// honest loading/empty/denied states. The initial path comes from the star payload, else HOME.
import { useCallback, useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard, SearchPill, Segmented, type SegOption } from "../ui/index.ts";
import PropertiesPane from "./PropertiesPane.tsx";
import MediaStarView, { type MediaPayload } from "../viewers/MediaStarView.tsx";
import { EmptyFolderState, PermissionDeniedState, IndexingState } from "./FolderStates.tsx";

type ViewMode = "list" | "grid";

interface Entry {
  name: string;
  type: "dir" | "file";
  size_bytes?: number;
}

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
  const initialPath = (payload?.path as string) || (typeof window !== "undefined" ? window.localStorage.getItem("thuraya.homePath") || "" : "");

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

  useEffect(() => { void load(initialPath); }, [load, initialPath]);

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
    <GlassCard style={{ borderRadius: "24px" }}>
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
      <div style={{ display: "flex", minBlockSize: "300px", position: "relative" }}>
        <div style={{ flex: 1, padding: "var(--space-4) var(--space-5)", position: "relative", minWidth: 0 }}>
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
          <PropertiesPane file={{ id: selected.name, name: selected.name, glyph: selected.type === "dir" ? "▸" : "▤", iconColor: selected.type === "dir" ? "var(--th-gold)" : "var(--th-mist)", size: fmtSize(selected.size_bytes, num), date: "" }} />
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
