// Input-cheapening pipeline (§2.4, §13.6). Before any model call, documents are
// converted to markdown/text locally, and text-bearing images go through local OCR
// (Tesseract, Arabic+English, no GPU). Only photos/scenes that truly need visual
// understanding are sent as raw images to a vision model. Near-free and offline-only.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

export type CheapenMethod = "document-extract" | "ocr" | "passthrough" | "binary-skip";

export interface CheapenResult {
  text: string | null;
  method: CheapenMethod;
  mime: string;
  path: string;
  needsVision: boolean;
}

function detectMime(absPath: string): string {
  try {
    return execFileSync("file", ["--mime-type", "-b", absPath], { timeout: 5000 }).toString().trim();
  } catch {
    return "application/octet-stream";
  }
}

function isDocument(mime: string): boolean {
  return mime === "application/pdf" ||
    mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mime === "application/msword";
}

function isImage(mime: string): boolean {
  return mime.startsWith("image/") && mime !== "image/svg+xml";
}

function isText(mime: string): boolean {
  return mime.startsWith("text/") || ["application/json", "application/xml",
    "application/yaml", "application/x-yaml", "application/toml"].includes(mime);
}

/**
 * Cheapen a single input file to the cheapest faithful representation.
 * If the file doesn't need cheapening (it's already text), returns method=passthrough.
 * If it's opaque binary, returns method=binary-skip, text=null.
 *
 * NOTE: The actual document extraction and OCR are done by calling the Python MCP tools
 * (thuraya-file-tools server). This function is the decision layer; callers must invoke
 * the appropriate MCP tools if method=document-extract or method=ocr.
 */
export function classifyInput(filePath: string): CheapenResult {
  const absPath = resolve(filePath);
  if (!existsSync(absPath)) {
    return { text: null, method: "binary-skip", mime: "unknown", path: absPath, needsVision: false };
  }

  const mime = detectMime(absPath);

  if (isText(mime)) {
    return { text: null, method: "passthrough", mime, path: absPath, needsVision: false };
  }

  if (isDocument(mime)) {
    return { text: null, method: "document-extract", mime, path: absPath, needsVision: false };
  }

  if (isImage(mime)) {
    // Heuristic: if it's a raster image, OCR it first. If the image seems photographic
    // (JPEG ≥ 100KB), also flag needsVision=true so the caller can escalate if needed.
    const size = (() => { try { return require("node:fs").statSync(absPath).size; } catch { return 0; } })();
    const likelyPhoto = mime === "image/jpeg" && size > 100_000;
    return { text: null, method: "ocr", mime, path: absPath, needsVision: likelyPhoto };
  }

  return { text: null, method: "binary-skip", mime, path: absPath, needsVision: false };
}

/**
 * Decide cheapening strategy for a batch of file paths (used by callers before a model
 * turn). Returns a map from path → CheapenResult for downstream MCP tool invocations.
 */
export function planCheapening(filePaths: string[]): Map<string, CheapenResult> {
  const plan = new Map<string, CheapenResult>();
  for (const p of filePaths) plan.set(p, classifyInput(p));
  return plan;
}
