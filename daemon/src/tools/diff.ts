// A small, dependency-free unified-diff generator (THURAYA-PLAN.md Phase 3). Reimplemented
// clean-room in TS from the odysseus-dev pattern (§7 — pattern only, no copied source): a
// standard Myers-style LCS over lines, rendered as unified-diff hunks with a fixed context.
// edit_file / write_file return this so the daemon can (a) show the diff at the confirm gate and
// (b) derive a diff visualization deterministically (viz/map.ts) — the model never authors the
// rendered diff, exactly per invariant #7.

export interface UnifiedDiff {
  /** Unified-diff text (git-style a/… b/… headers), or "" when the inputs are identical. */
  text: string;
  added: number;
  removed: number;
  /** true when the "before" side was empty (a newly-created file). */
  newFile: boolean;
}

const MAX_DIFF_LINES = 600;
const CONTEXT = 3;

/** Longest-common-subsequence over two line arrays → the classic edit script. */
function lcsOps(a: string[], b: string[]): Array<{ kind: "eq" | "del" | "add"; text: string }> {
  const n = a.length;
  const m = b.length;
  // DP table of LCS lengths (n+1 × m+1). Fine for the file sizes edit_file deals with.
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }
  const ops: Array<{ kind: "eq" | "del" | "add"; text: string }> = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ kind: "eq", text: a[i] });
      i++; j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ kind: "del", text: a[i] });
      i++;
    } else {
      ops.push({ kind: "add", text: b[j] });
      j++;
    }
  }
  while (i < n) ops.push({ kind: "del", text: a[i++] });
  while (j < m) ops.push({ kind: "add", text: b[j++] });
  return ops;
}

/** Group the flat op list into unified-diff hunks with CONTEXT lines around each change. */
export function unifiedDiff(before: string, after: string, path: string): UnifiedDiff {
  if (before === after) return { text: "", added: 0, removed: 0, newFile: before === "" };
  const a = before === "" ? [] : before.split("\n");
  const b = after === "" ? [] : after.split("\n");
  const ops = lcsOps(a, b);

  // Find contiguous change regions and emit a hunk around each (merging when overlap ≤ 2·CONTEXT).
  const changed = ops.map((o) => o.kind !== "eq");
  const out: string[] = [`--- a/${path}`, `+++ b/${path}`];
  let added = 0;
  let removed = 0;

  let oldLine = 1;
  let newLine = 1;
  // Precompute per-op line numbers.
  const meta = ops.map((o) => {
    const rec = { ...o, oldLine, newLine };
    if (o.kind === "eq") { oldLine++; newLine++; }
    else if (o.kind === "del") { oldLine++; }
    else { newLine++; }
    return rec;
  });

  let idx = 0;
  while (idx < ops.length) {
    if (!changed[idx]) { idx++; continue; }
    // Extend to the end of this change cluster (allowing small equal gaps to merge).
    let start = idx;
    let end = idx;
    for (let k = idx; k < ops.length; k++) {
      if (changed[k]) end = k;
      else if (k - end > 2 * CONTEXT) break;
    }
    const ctxStart = Math.max(0, start - CONTEXT);
    const ctxEnd = Math.min(ops.length - 1, end + CONTEXT);
    const slice = meta.slice(ctxStart, ctxEnd + 1);
    const oldStart = slice.find((s) => s.kind !== "add")?.oldLine ?? meta[ctxStart].oldLine;
    const newStart = slice.find((s) => s.kind !== "del")?.newLine ?? meta[ctxStart].newLine;
    const oldCount = slice.filter((s) => s.kind !== "add").length;
    const newCount = slice.filter((s) => s.kind !== "del").length;
    out.push(`@@ -${oldStart},${oldCount} +${newStart},${newCount} @@`);
    for (const s of slice) {
      if (s.kind === "eq") out.push(` ${s.text}`);
      else if (s.kind === "del") { out.push(`-${s.text}`); removed++; }
      else { out.push(`+${s.text}`); added++; }
    }
    idx = ctxEnd + 1;
  }

  let truncated = false;
  if (out.length > MAX_DIFF_LINES) {
    out.length = MAX_DIFF_LINES;
    truncated = true;
    out.push(`… diff truncated at ${MAX_DIFF_LINES} lines`);
  }
  return { text: out.join("\n") + (truncated ? "" : ""), added, removed, newFile: before === "" };
}
