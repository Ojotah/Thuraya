// Deterministic tool-output → visualization mapper (§11.1 / §11.5). The MODEL never authors
// UI: when a tool's structured content matches a known shape, the daemon derives a validated
// `visualization` envelope from it here, mechanically. The client renders it from the frozen
// widget library — zero model-authored markup (P6-ENVELOPE-1). Returns null when a result has
// no natural visualization (it then displays as text, as before).
import { type Visualization } from "@thuraya/shared";

type Content = Record<string, unknown>;

/** system_info content → a gauges visualization (real memory + disk usage). */
function gaugesFromSystemInfo(content: Content): Visualization | null {
  // MCP results arrive wrapped as { value: <parsed json> }; node tools may pass fields directly.
  const v = (content.value ?? content) as Content;
  const mem = v.memory as { total_mb?: number; used_mb?: number } | undefined;
  const disk = v.disk as { total_gb?: number; free_gb?: number } | undefined;
  const rings: Array<{ label: string; value: number; r?: number; color?: string }> = [];
  if (mem && mem.total_mb) {
    rings.push({ label: "RAM", value: clamp01((mem.used_mb ?? 0) / mem.total_mb), r: 26, color: "var(--th-info-hi)" });
  }
  if (disk && disk.total_gb) {
    rings.push({ label: "DISK", value: clamp01((disk.total_gb - (disk.free_gb ?? 0)) / disk.total_gb), r: 22, color: "var(--th-success-hi)" });
  }
  const bars: Array<{ label: string; value: number; color?: string; valueText?: string }> = [];
  if (typeof v.cpu_count === "number") {
    bars.push({ label: "CPU", value: clamp01(v.cpu_count / 32), color: "var(--th-gold)", valueText: `${v.cpu_count}` });
  }
  if (rings.length === 0 && bars.length === 0) return null;
  return { type: "gauges", stream: null, data: { rings, bars } };
}

/** list_files content → a file_tree visualization. */
function fileTreeFromListing(content: Content): Visualization | null {
  if (content.ok === false || !Array.isArray(content.entries)) return null;
  const path = typeof content.path === "string" ? content.path : "/";
  const name = path.split("/").filter(Boolean).pop() ?? path;
  interface Entry { name: string; type?: string; children?: Entry[] }
  const toNode = (e: Entry): Record<string, unknown> => ({
    name: e.name,
    kind: e.type === "dir" ? "folder" : "file",
    ...(Array.isArray(e.children) ? { children: e.children.map(toNode), expanded: true } : {}),
  });
  return {
    type: "file_tree",
    stream: null,
    data: { root: { name, kind: "folder", expanded: true, children: (content.entries as Entry[]).map(toNode) } },
  };
}

const MAPPERS: Record<string, (c: Content) => Visualization | null> = {
  system_info: gaugesFromSystemInfo,
  list_files: fileTreeFromListing,
  search_files: fileTreeFromListing,
};

/**
 * Map a successful tool result's content to a visualization, or null. Pure + deterministic —
 * the single place tool output becomes a widget. Add a case here to visualize a new tool.
 */
export function visualizationFor(toolName: string, content: Content, ok: boolean): Visualization | null {
  if (!ok) return null;
  const m = MAPPERS[toolName];
  if (!m) return null;
  try {
    return m(content);
  } catch {
    return null;
  }
}

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n));
}
