"""file_server — file-pipeline MCP tools (§2, §13.6) over stdio.

Provides:
  resolve_file(path)           — real MIME via libmagic/file CLI, size, sha256, permissions
  extract_document_text(path)  — PDF/docx → markdown text (input-cheapening §2.4/§13.6)
  ocr_image(path, langs)       — local Tesseract OCR, Arabic+English, no GPU required
  classify_file_handling(mime) — inline | streamable | opaque routing decision (§2.2)

Backend priority (each tries the best available, falls back gracefully):
  PDF extraction: pymupdf (fitz) → pdftotext (poppler) → LibreOffice headless
  DOCX extraction: python-docx → LibreOffice headless → unzip+XML fallback
  MIME detection: python-magic (libmagic) → `file --mime-type` CLI
  OCR: pytesseract → direct tesseract subprocess

Note: no `from __future__ import annotations` — FastMCP 1.7.x introspects real annotation
classes; stringized annotations break tool registration on Python 3.14.
"""

import hashlib
import json
import os
import shutil
import stat
import subprocess
import tempfile

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("thuraya-file-tools")


# ---------------------------------------------------------------------------
# MIME classification helpers
# ---------------------------------------------------------------------------

_INLINE_TEXT_PREFIXES = ("text/", "application/json", "application/xml",
                         "application/x-yaml", "application/yaml", "application/toml")
_INLINE_IMAGE_EXACT = {"image/png", "image/jpeg", "image/webp", "image/gif", "image/bmp", "image/tiff"}
_INLINE_DOC_EXACT = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    "application/msword",
    "application/vnd.ms-excel",
    "application/vnd.ms-powerpoint",
}
_STREAMABLE_PREFIXES = ("audio/", "video/")


def _classify(mime: str) -> str:
    if any(mime.startswith(p) for p in _STREAMABLE_PREFIXES):
        return "streamable"
    if any(mime.startswith(p) for p in _INLINE_TEXT_PREFIXES):
        return "inline"
    if mime in _INLINE_IMAGE_EXACT or mime in _INLINE_DOC_EXACT:
        return "inline"
    return "opaque"


# ---------------------------------------------------------------------------
# MIME detection: libmagic → file CLI
# ---------------------------------------------------------------------------

def _detect_mime(path: str) -> str:
    """Detect MIME by content (NOT extension). Tries python-magic first, then file CLI."""
    try:
        import magic as libmagic
        m = libmagic.Magic(mime=True)
        return m.from_file(path)
    except ImportError:
        pass
    try:
        out = subprocess.check_output(
            ["file", "--mime-type", "-b", path],
            stderr=subprocess.DEVNULL,
            timeout=5,
        )
        return out.decode().strip()
    except Exception:
        return "application/octet-stream"


# ---------------------------------------------------------------------------
# Checksum + permissions
# ---------------------------------------------------------------------------

def _sha256(path: str, chunk: int = 65536) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for block in iter(lambda: fh.read(chunk), b""):
            h.update(block)
    return h.hexdigest()


def _permissions(path: str) -> str:
    return oct(stat.S_IMODE(os.stat(path).st_mode))


# ---------------------------------------------------------------------------
# PDF text extraction: pymupdf → pdftotext → LibreOffice
# ---------------------------------------------------------------------------

def _extract_pdf_pymupdf(path: str) -> str:
    import fitz
    doc = fitz.open(path)
    parts = []
    for i in range(len(doc)):
        text = doc.load_page(i).get_text("markdown")
        if text.strip():
            parts.append(f"<!-- Page {i + 1} -->\n{text}")
    doc.close()
    return "\n\n".join(parts) if parts else "[PDF has no extractable text]"


def _extract_pdf_pdftotext(path: str) -> str:
    out = subprocess.check_output(
        ["pdftotext", "-layout", path, "-"],
        stderr=subprocess.DEVNULL,
        timeout=30,
    )
    text = out.decode("utf-8", errors="replace").strip()
    return text if text else "[pdftotext: no text found]"


def _extract_pdf_libreoffice(path: str) -> str:
    with tempfile.TemporaryDirectory() as tmpdir:
        subprocess.run(
            ["libreoffice", "--headless", "--convert-to", "txt", "--outdir", tmpdir, path],
            capture_output=True, timeout=60,
        )
        base = os.path.splitext(os.path.basename(path))[0]
        txt_path = os.path.join(tmpdir, base + ".txt")
        if os.path.exists(txt_path):
            with open(txt_path, encoding="utf-8", errors="replace") as fh:
                return fh.read().strip()
    return "[LibreOffice: extraction failed]"


def _extract_pdf(path: str) -> str:
    try:
        return _extract_pdf_pymupdf(path)
    except (ImportError, Exception):
        pass
    try:
        if shutil.which("pdftotext"):
            return _extract_pdf_pdftotext(path)
    except Exception:
        pass
    try:
        if shutil.which("libreoffice"):
            return _extract_pdf_libreoffice(path)
    except Exception:
        pass
    return "[error] No PDF extraction backend available (install pymupdf, pdftotext, or libreoffice)"


# ---------------------------------------------------------------------------
# DOCX text extraction: python-docx → LibreOffice → unzip fallback
# ---------------------------------------------------------------------------

def _extract_docx_python(path: str) -> str:
    from docx import Document
    doc = Document(path)
    paras = [p.text for p in doc.paragraphs if p.text.strip()]
    return "\n\n".join(paras) if paras else "[DOCX has no extractable text]"


def _extract_docx_libreoffice(path: str) -> str:
    with tempfile.TemporaryDirectory() as tmpdir:
        subprocess.run(
            ["libreoffice", "--headless", "--convert-to", "txt", "--outdir", tmpdir, path],
            capture_output=True, timeout=60,
        )
        base = os.path.splitext(os.path.basename(path))[0]
        txt_path = os.path.join(tmpdir, base + ".txt")
        if os.path.exists(txt_path):
            with open(txt_path, encoding="utf-8", errors="replace") as fh:
                return fh.read().strip()
    return "[LibreOffice: extraction failed]"


def _extract_docx_unzip(path: str) -> str:
    """Last-resort: unzip and grep document.xml."""
    import zipfile
    import re
    with zipfile.ZipFile(path) as zf:
        if "word/document.xml" not in zf.namelist():
            return "[DOCX: no document.xml found]"
        xml = zf.read("word/document.xml").decode("utf-8", errors="replace")
    # Strip XML tags and return plain text
    text = re.sub(r"<[^>]+>", " ", xml)
    text = " ".join(text.split())
    return text if text.strip() else "[DOCX: no text content]"


def _extract_docx(path: str) -> str:
    try:
        return _extract_docx_python(path)
    except (ImportError, Exception):
        pass
    try:
        if shutil.which("libreoffice"):
            return _extract_docx_libreoffice(path)
    except Exception:
        pass
    try:
        return _extract_docx_unzip(path)
    except Exception as e:
        return f"[error] DOCX extraction failed: {e}"


# ---------------------------------------------------------------------------
# OCR: pytesseract → tesseract subprocess
# ---------------------------------------------------------------------------

def _ocr_pytesseract(path: str, langs: str) -> str:
    import pytesseract
    from PIL import Image
    img = Image.open(path)
    return pytesseract.image_to_string(img, lang=langs).strip()


def _ocr_subprocess(path: str, langs: str) -> str:
    with tempfile.NamedTemporaryFile(suffix=".txt", delete=False) as tmp:
        out_base = tmp.name.replace(".txt", "")
    try:
        subprocess.run(
            ["tesseract", path, out_base, "-l", langs],
            capture_output=True, timeout=60,
        )
        txt_path = out_base + ".txt"
        if os.path.exists(txt_path):
            with open(txt_path, encoding="utf-8", errors="replace") as fh:
                return fh.read().strip()
    finally:
        for p in [out_base + ".txt"]:
            if os.path.exists(p):
                os.unlink(p)
    return "[tesseract: no output]"


# ---------------------------------------------------------------------------
# MCP tools
# ---------------------------------------------------------------------------

@mcp.tool()
def resolve_file(path: str) -> str:
    """Detect the real MIME type of a file (by content, never by extension), plus size,
    SHA-256 checksum, Unix permissions, and the recommended handling mode.

    Args:
        path: Absolute or relative filesystem path to the file.

    Returns JSON with keys: mime, size_bytes, sha256, permissions, handling
    where handling is one of: inline | streamable | opaque
    """
    if not os.path.exists(path):
        return json.dumps({"error": f"File not found: {path}"})
    if not os.path.isfile(path):
        return json.dumps({"error": f"Not a regular file: {path}"})

    mime = _detect_mime(path)
    return json.dumps({
        "mime": mime,
        "size_bytes": os.path.getsize(path),
        "sha256": _sha256(path),
        "permissions": _permissions(path),
        "handling": _classify(mime),
    })


@mcp.tool()
def extract_document_text(path: str) -> str:
    """Extract text from a document as plain text/markdown — the input-cheapening step (§2.4).
    Supports PDF (pymupdf → pdftotext → LibreOffice) and Word .docx (python-docx → LibreOffice).
    Raw binary never enters model context.

    Args:
        path: Absolute path to the document.

    Returns the extracted text content.
    """
    if not os.path.exists(path):
        return f"[error] File not found: {path}"

    mime = _detect_mime(path)

    if mime == "application/pdf" or path.lower().endswith(".pdf"):
        return _extract_pdf(path)

    if (mime == "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            or path.lower().endswith(".docx")):
        return _extract_docx(path)

    return f"[error] Unsupported format for text extraction: {mime}"


@mcp.tool()
def ocr_image(path: str, langs: str = "ara+eng") -> str:
    """Run local Tesseract OCR on an image (§2.4 input-cheapening). Supports Arabic and
    English without GPU or cloud. Uses pytesseract if available, falls back to tesseract CLI.

    Args:
        path:  Absolute path to the image file.
        langs: Tesseract language string, e.g. 'ara+eng' (default) or 'eng'.

    Returns the OCR-extracted text.
    """
    if not os.path.exists(path):
        return f"[error] File not found: {path}"

    try:
        return _ocr_pytesseract(path, langs)
    except ImportError:
        pass
    except Exception as e:
        return f"[error] pytesseract: {e}"

    if shutil.which("tesseract"):
        try:
            return _ocr_subprocess(path, langs)
        except Exception as e:
            return f"[error] tesseract: {e}"

    return "[error] No OCR backend available (install pytesseract+Pillow or ensure tesseract is on PATH)"


@mcp.tool()
def classify_file_handling(mime_type: str) -> str:
    """Return the recommended handling mode for a MIME type: inline, streamable, or opaque.

    Args:
        mime_type: The MIME type string, e.g. 'application/pdf' or 'video/mp4'.

    Returns JSON with keys: handling (inline|streamable|opaque), reason
    """
    handling = _classify(mime_type)
    reasons = {
        "inline": "content can be extracted and sent directly to the model",
        "streamable": "audio/video — use a signed streaming URL, never load into context",
        "opaque": "binary or unknown — return metadata + link only, never bytes into context",
    }
    return json.dumps({"handling": handling, "reason": reasons[handling]})


def main() -> None:
    mcp.run()


if __name__ == "__main__":
    main()
