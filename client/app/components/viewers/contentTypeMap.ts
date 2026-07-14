// contentType → viewer routing (X-FILE-1/2). The daemon classifies; the client only picks the
// right star for a `contentType` string and a render mode: "inline" (render directly),
// "streamable" (signed, time-limited URL — video/audio/pdf pull from it), or "opaque"
// (metadata + signed download link; never attempt a preview — binary/unknown, and archives
// which additionally must never auto-extract, X-FILE-2).
export type RenderMode = "inline" | "streamable" | "opaque";

export type ViewerKind =
  | "image"
  | "gallery"
  | "video"
  | "audio"
  | "pdf"
  | "sheet"
  | "slides"
  | "doc"
  | "code"
  | "json"
  | "text"
  | "markdown"
  | "archive"
  | "binary"
  | "gif"
  | "svg";

export interface ViewerRoute {
  kind: ViewerKind;
  mode: RenderMode;
  /** §2.2 plan category this contentType belongs to. */
  category:
    | "images"
    | "video"
    | "audio"
    | "pdf"
    | "office"
    | "text-code"
    | "archives"
    | "binary-unknown";
}

const EXACT: Record<string, ViewerRoute> = {
  "image/gif": { kind: "gif", mode: "inline", category: "images" },
  "image/svg+xml": { kind: "svg", mode: "inline", category: "images" },
  "application/pdf": { kind: "pdf", mode: "streamable", category: "pdf" },
  "application/json": { kind: "json", mode: "inline", category: "text-code" },
  "text/markdown": { kind: "markdown", mode: "inline", category: "text-code" },
  "text/plain": { kind: "text", mode: "inline", category: "text-code" },
  "application/zip": { kind: "archive", mode: "opaque", category: "archives" },
  "application/x-tar": { kind: "archive", mode: "opaque", category: "archives" },
  "application/gzip": { kind: "archive", mode: "opaque", category: "archives" },
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": {
    kind: "sheet",
    mode: "streamable",
    category: "office",
  },
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": {
    kind: "slides",
    mode: "streamable",
    category: "office",
  },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    kind: "doc",
    mode: "streamable",
    category: "office",
  },
};

const PREFIXES: Array<{ prefix: string; route: ViewerRoute }> = [
  { prefix: "image/", route: { kind: "image", mode: "inline", category: "images" } },
  { prefix: "video/", route: { kind: "video", mode: "streamable", category: "video" } },
  { prefix: "audio/", route: { kind: "audio", mode: "streamable", category: "audio" } },
  { prefix: "text/x-", route: { kind: "code", mode: "inline", category: "text-code" } },
];

// Common code file extensions (used when a contentType arrives as e.g. text/plain but a
// filename hints at source code — the daemon may not always send a precise text/x-* type).
const CODE_EXTENSIONS = new Set([
  "js", "ts", "tsx", "jsx", "py", "rs", "go", "java", "c", "cpp", "h", "hpp",
  "cs", "rb", "php", "sh", "yml", "yaml", "toml", "css", "html", "sql",
]);

// Extension → viewer route, checked BEFORE the (sometimes wrong) contentType for media/docs so a
// mis-detected MIME (e.g. an SVG served as text/xml) still opens in the right viewer.
const EXT_ROUTE: Record<string, ViewerRoute> = {
  svg: { kind: "svg", mode: "inline", category: "images" },
  gif: { kind: "gif", mode: "inline", category: "images" },
  png: { kind: "image", mode: "inline", category: "images" },
  jpg: { kind: "image", mode: "inline", category: "images" },
  jpeg: { kind: "image", mode: "inline", category: "images" },
  webp: { kind: "image", mode: "inline", category: "images" },
  bmp: { kind: "image", mode: "inline", category: "images" },
  ico: { kind: "image", mode: "inline", category: "images" },
  avif: { kind: "image", mode: "inline", category: "images" },
  heic: { kind: "image", mode: "inline", category: "images" },
  mp4: { kind: "video", mode: "streamable", category: "video" },
  webm: { kind: "video", mode: "streamable", category: "video" },
  mkv: { kind: "video", mode: "streamable", category: "video" },
  mov: { kind: "video", mode: "streamable", category: "video" },
  m4v: { kind: "video", mode: "streamable", category: "video" },
  mp3: { kind: "audio", mode: "streamable", category: "audio" },
  ogg: { kind: "audio", mode: "streamable", category: "audio" },
  wav: { kind: "audio", mode: "streamable", category: "audio" },
  flac: { kind: "audio", mode: "streamable", category: "audio" },
  m4a: { kind: "audio", mode: "streamable", category: "audio" },
  opus: { kind: "audio", mode: "streamable", category: "audio" },
  pdf: { kind: "pdf", mode: "streamable", category: "pdf" },
};

/** Resolve the viewer + render mode for a given contentType (and optional filename hint). */
export function resolveViewer(contentType: string, filename?: string): ViewerRoute {
  const ct = contentType.split(";")[0].trim().toLowerCase();

  // Extension wins for known media/docs (mime detection is unreliable for these).
  const ext = filename?.split(".").pop()?.toLowerCase();
  if (ext && EXT_ROUTE[ext]) return EXT_ROUTE[ext];

  if (EXACT[ct]) return EXACT[ct];

  for (const { prefix, route } of PREFIXES) {
    if (ct.startsWith(prefix)) return route;
  }

  if (ct === "text/plain" && filename) {
    const ext = filename.split(".").pop()?.toLowerCase();
    if (ext && CODE_EXTENSIONS.has(ext)) {
      return { kind: "code", mode: "inline", category: "text-code" };
    }
  }

  // Unknown/unclassified → opaque binary card. Never attempt preview (X-FILE-2).
  return { kind: "binary", mode: "opaque", category: "binary-unknown" };
}
