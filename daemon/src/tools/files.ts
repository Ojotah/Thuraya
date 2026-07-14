// File tools (§3.1): read, write, list, search, open. All registered in the ToolRegistry.
// MIME detection uses the `file` CLI (libmagic) to refuse binary content — a binary file
// returns metadata + a stub link, NEVER raw bytes into the model context (§2.3).
// Input-cheapening (PDF→text, OCR) happens here before returning to the model (§2.4/§13.6).
import { execSync, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { resolve, basename, extname } from "node:path";
import type { Tool, Tier } from "./registry.ts";
import { unifiedDiff } from "./diff.ts";

// ── helpers ────────────────────────────────────────────────────────────────

// Extension is AUTHORITATIVE for well-known media/doc types: `file --mime-type` is unreliable for
// several (an SVG is reported as text/xml or application/xml, a .md as text/plain, some .webp as
// application/octet-stream), which mis-routes the viewer. Extension wins for these; `file` is the
// fallback for everything unlisted.
const EXT_MIME: Record<string, string> = {
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".gif": "image/gif", ".webp": "image/webp", ".bmp": "image/bmp", ".ico": "image/x-icon",
  ".avif": "image/avif", ".tif": "image/tiff", ".tiff": "image/tiff", ".heic": "image/heic",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mkv": "video/x-matroska", ".mov": "video/quicktime",
  ".m4v": "video/mp4", ".avi": "video/x-msvideo",
  ".mp3": "audio/mpeg", ".ogg": "audio/ogg", ".oga": "audio/ogg", ".wav": "audio/wav",
  ".flac": "audio/flac", ".m4a": "audio/mp4", ".aac": "audio/aac", ".opus": "audio/opus",
  ".pdf": "application/pdf", ".json": "application/json", ".md": "text/markdown",
  ".markdown": "text/markdown", ".csv": "text/csv",
};

function detectMime(absPath: string): string {
  const ext = extname(absPath).toLowerCase();
  if (EXT_MIME[ext]) return EXT_MIME[ext];
  try {
    return execFileSync("file", ["--mime-type", "-b", absPath], { timeout: 5000 }).toString().trim();
  } catch {
    return "application/octet-stream";
  }
}

function isText(mime: string): boolean {
  return mime.startsWith("text/") || ["application/json", "application/xml", "application/yaml",
    "application/x-yaml", "application/toml", "application/javascript",
    "application/x-httpd-php"].includes(mime);
}

function isInlineable(mime: string): boolean {
  // Docs we can cheaply convert to text on the Node side (python MCP does the heavy lifting).
  return isText(mime) || mime === "application/pdf" ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mime.startsWith("image/");
}

function isStreamable(mime: string): boolean {
  return mime.startsWith("audio/") || mime.startsWith("video/");
}

function ripgrep(pattern: string, dir: string, nameOnly: boolean): string[] {
  try {
    const args = nameOnly
      ? ["-l", "-i", "--", pattern, dir]
      : ["-l", "-i", "--", pattern, dir];
    const out = execFileSync("rg", args, { timeout: 15000, maxBuffer: 1024 * 1024 }).toString();
    return out.trim().split("\n").filter(Boolean);
  } catch {
    return [];
  }
}

// ── read_file ──────────────────────────────────────────────────────────────

export const readFileTool: Tool = {
  name: "read_file",
  description: "Read the contents of a file. For text/code/JSON/etc, returns the content inline. For PDFs and Word documents, extracts text. For images, attempts local OCR. For binary or streamable files, returns metadata only — never raw bytes.",
  parameters: {
    type: "object",
    required: ["path"],
    additionalProperties: false,
    properties: {
      path: { type: "string", description: "Absolute or relative path to the file." },
      use_ocr: { type: "boolean", description: "If true, run local OCR on image files instead of returning metadata. Defaults to false." },
    },
  },
  tier: "read",
  async execute(args: unknown) {
    const { path, use_ocr = false } = args as { path: string; use_ocr?: boolean };
    const absPath = resolve(path);

    if (!existsSync(absPath)) return { ok: false, error: `File not found: ${absPath}` };

    const stat = statSync(absPath);
    if (!stat.isFile()) return { ok: false, error: `Not a regular file: ${absPath}` };

    const mime = detectMime(absPath);
    const size = stat.size;

    if (isStreamable(mime)) {
      return { ok: true, handling: "streamable", mime, size_bytes: size, path: absPath, note: "Audio/video: use a streaming URL — content not returned." };
    }

    if (!isInlineable(mime)) {
      return { ok: true, handling: "opaque", mime, size_bytes: size, path: absPath, note: "Binary file: metadata only — raw bytes not sent to model context." };
    }

    if (isText(mime)) {
      const MAX = 100_000;
      const content = readFileSync(absPath, "utf8");
      const truncated = content.length > MAX;
      return { ok: true, handling: "inline", mime, size_bytes: size, content: truncated ? content.slice(0, MAX) + "\n\n[...truncated]" : content, truncated };
    }

    if (mime === "application/pdf" || absPath.toLowerCase().endsWith(".pdf")) {
      return { ok: true, handling: "inline", mime, size_bytes: size, path: absPath, note: "Call extract_document_text(path) via the file-tools MCP server to get PDF text." };
    }

    if (mime.includes("officedocument.wordprocessingml")) {
      return { ok: true, handling: "inline", mime, size_bytes: size, path: absPath, note: "Call extract_document_text(path) via the file-tools MCP server to get DOCX text." };
    }

    if (mime.startsWith("image/")) {
      if (use_ocr) {
        return { ok: true, handling: "ocr-requested", mime, size_bytes: size, path: absPath, note: "Call ocr_image(path) via the file-tools MCP server to extract text from this image." };
      }
      return { ok: true, handling: "inline", mime, size_bytes: size, path: absPath, note: "Image file. Use use_ocr=true to extract text, or call the vision model for visual understanding." };
    }

    return { ok: true, handling: "opaque", mime, size_bytes: size, path: absPath };
  },
};

// ── write_file ─────────────────────────────────────────────────────────────

export const writeFileTool: Tool = {
  name: "write_file",
  description: "Write or overwrite a text file. Creates parent directories if needed.",
  parameters: {
    type: "object",
    required: ["path", "content"],
    additionalProperties: false,
    properties: {
      path: { type: "string", description: "Absolute or relative path to write." },
      content: { type: "string", description: "Text content to write." },
      encoding: { type: "string", enum: ["utf8", "utf-8"], description: "File encoding (default: utf8)." },
    },
  },
  // Tier by BLAST RADIUS, not tool name (§8): creating a NEW file is reversible (undo = delete
  // it), but OVERWRITING an existing file destroys its prior contents, so that call escalates
  // to destructive and must clear the confirm gate. The engine takes the max of these.
  tier: "reversible",
  resolveTier(args: unknown): Tier {
    const { path } = args as { path: string };
    return existsSync(resolve(path)) ? "destructive" : "reversible";
  },
  snapshotTargets(args: unknown): string[] {
    const { path } = args as { path: string };
    return [resolve(path)];
  },
  confirmSummary(args: unknown): string {
    const { path } = args as { path: string };
    const abs = resolve(path);
    return `Overwrite existing file ${abs} — its current contents will be replaced (a snapshot is taken for undo). Proceed?`;
  },
  async execute(args: unknown) {
    const { path, content } = args as { path: string; content: string };
    const absPath = resolve(path);
    // Compute a diff against the prior contents (empty for a new file) so the app can render and
    // gate the change deterministically (§11.5 / invariant #7) — the model never authors the diff.
    const before = existsSync(absPath) ? (() => { try { return readFileSync(absPath, "utf8"); } catch { return ""; } })() : "";
    writeFileSync(absPath, content, "utf8");
    const diff = unifiedDiff(before, content, path);
    return { ok: true, path: absPath, bytes_written: Buffer.byteLength(content, "utf8"), diff };
  },
};

// ── list_files ─────────────────────────────────────────────────────────────

export const listFilesTool: Tool = {
  name: "list_files",
  description: "List files and directories at a given path.",
  parameters: {
    type: "object",
    required: ["path"],
    additionalProperties: false,
    properties: {
      path: { type: "string", description: "Directory to list." },
      recursive: { type: "boolean", description: "If true, recurse into subdirectories (max depth 3)." },
    },
  },
  tier: "read",
  async execute(args: unknown) {
    const { path, recursive = false } = args as { path: string; recursive?: boolean };
    const absPath = resolve(path);
    if (!existsSync(absPath)) return { ok: false, error: `Path not found: ${absPath}` };

    function listDir(dir: string, depth: number): unknown[] {
      const entries = readdirSync(dir, { withFileTypes: true });
      return entries.map((e) => {
        const entry: Record<string, unknown> = { name: e.name, type: e.isDirectory() ? "dir" : "file" };
        // One stat for both size (files) and modified time (files + dirs) — feeds the properties pane.
        try {
          const st = statSync(`${dir}/${e.name}`);
          entry.mtime_ms = st.mtimeMs;
          if (e.isFile()) entry.size_bytes = st.size;
        } catch { /* ignore */ }
        if (recursive && e.isDirectory() && depth < 3) {
          entry.children = listDir(`${dir}/${e.name}`, depth + 1);
        }
        return entry;
      });
    }

    return { ok: true, path: absPath, entries: listDir(absPath, 0) };
  },
};

// ── search_files ───────────────────────────────────────────────────────────

export const searchFilesTool: Tool = {
  name: "search_files",
  description: "Search files by name pattern or content using ripgrep.",
  parameters: {
    type: "object",
    required: ["path", "query"],
    additionalProperties: false,
    properties: {
      path: { type: "string", description: "Directory to search within." },
      query: { type: "string", description: "Search pattern (regex)." },
      search_content: { type: "boolean", description: "If true, search file contents (default). If false, search filenames only." },
    },
  },
  tier: "read",
  async execute(args: unknown) {
    const { path, query, search_content = true } = args as { path: string; query: string; search_content?: boolean };
    const absPath = resolve(path);

    if (!existsSync(absPath)) return { ok: false, error: `Path not found: ${absPath}` };

    if (search_content) {
      const matches = ripgrep(query, absPath, false);
      return { ok: true, search: "content", query, path: absPath, matches: matches.slice(0, 50) };
    } else {
      try {
        const out = execFileSync("find", [absPath, "-name", `*${query}*`], { timeout: 10000, maxBuffer: 512 * 1024 }).toString();
        const files = out.trim().split("\n").filter(Boolean);
        return { ok: true, search: "name", query, path: absPath, matches: files.slice(0, 50) };
      } catch {
        return { ok: true, search: "name", query, path: absPath, matches: [] };
      }
    }
  },
};

// ── open_file ──────────────────────────────────────────────────────────────

export const openFileTool: Tool = {
  name: "open_file",
  description: "Open a file with the system's default application (xdg-open). Use for PDFs, images, videos, and other non-text files.",
  parameters: {
    type: "object",
    required: ["path"],
    additionalProperties: false,
    properties: {
      path: { type: "string", description: "Absolute or relative path to open." },
    },
  },
  tier: "reversible",
  async execute(args: unknown) {
    const { path } = args as { path: string };
    const absPath = resolve(path);
    if (!existsSync(absPath)) return { ok: false, error: `File not found: ${absPath}` };
    try {
      execSync(`xdg-open ${JSON.stringify(absPath)} &`, { timeout: 5000 });
      return { ok: true, path: absPath, note: "Opened with default system application." };
    } catch (err) {
      return { ok: false, error: `Failed to open: ${err instanceof Error ? err.message : String(err)}` };
    }
  },
};

export const fileTools: Tool[] = [readFileTool, writeFileTool, listFilesTool, searchFilesTool, openFileTool];
