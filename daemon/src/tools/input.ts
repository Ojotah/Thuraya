// Synthetic input tool (§3.2). Move cursor, click, type, key combos.
// Wayland: ydotool (requires uinput — needs the user in the 'input' group, or ydotoold running).
// X11 / XWayland: xdotool with DISPLAY env.
// Reversible tier, rate-limited, and the description makes it explicitly clear the agent is driving.
// When the backend is absent, returns an informative error — never silently fails.
import { execFileSync, spawnSync } from "node:child_process";
import type { Tool } from "./registry.ts";
import { getDisplay, hasBinary } from "../system/display.ts";

// Rate limit: at most N synthetic input calls per second.
const RATE_LIMIT_MS = 200; // 5 ops/second maximum
let _lastInputAt = 0;
function rateCheck(): { ok: boolean; waitMs: number } {
  const now = Date.now();
  const elapsed = now - _lastInputAt;
  if (elapsed < RATE_LIMIT_MS) {
    return { ok: false, waitMs: RATE_LIMIT_MS - elapsed };
  }
  _lastInputAt = now;
  return { ok: true, waitMs: 0 };
}

function detectInputBackend(): { backend: string; available: boolean; note: string; display?: string } {
  const display = getDisplay();

  // Wayland: ydotool
  if (display.server === "wayland" && hasBinary("ydotool")) {
    return { backend: "ydotool", available: true, note: "Wayland synthetic input via ydotool." };
  }

  // X11 or XWayland: xdotool
  if (display.x11Display && hasBinary("xdotool")) {
    return {
      backend: "xdotool",
      available: true,
      display: display.x11Display,
      note: `X11/XWayland synthetic input via xdotool (DISPLAY=${display.x11Display}).`,
    };
  }

  // Neither available
  let hint = "LIMITATION: no synthetic input backend available. ";
  if (display.server === "wayland") {
    hint += "Install ydotool (apt install ydotool) and ensure the ydotoold service is running, " +
      "or ensure your user is in the 'input' group. " +
      "Alternatively xdotool works via XWayland if DISPLAY is set.";
  } else if (display.server === "x11" && display.x11Display) {
    hint += "Install xdotool (apt install xdotool) for X11 synthetic input.";
  } else {
    hint += "Session is headless — no display available for synthetic input.";
  }
  return { backend: "none", available: false, note: hint };
}

function runYdotool(...args: string[]): { ok: boolean; error?: string } {
  try {
    const r = spawnSync("ydotool", args, {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 5000,
    });
    if (r.status === 0) return { ok: true };
    return { ok: false, error: (r.stderr ?? "").trim() || `exit ${r.status}` };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

function runXdotool(displayStr: string, ...args: string[]): { ok: boolean; error?: string } {
  try {
    const r = spawnSync("xdotool", args, {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 5000,
      env: { ...process.env, DISPLAY: displayStr },
    });
    if (r.status === 0) return { ok: true };
    return { ok: false, error: (r.stderr ?? "").trim() || `exit ${r.status}` };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

function performInput(action: string, args: Record<string, unknown>): { ok: boolean; error?: string; backend: string; note?: string } {
  const bi = detectInputBackend();
  if (!bi.available) {
    return { ok: false, backend: bi.backend, error: bi.note };
  }

  const check = rateCheck();
  if (!check.ok) {
    return { ok: false, backend: bi.backend, error: `Rate limited: wait ${check.waitMs}ms before next synthetic input call.` };
  }

  if (bi.backend === "ydotool") {
    if (action === "type") {
      const r = runYdotool("type", "--", String(args.text ?? ""));
      return { ...r, backend: "ydotool" };
    }
    if (action === "click") {
      const btn = args.button === "right" ? "3" : "1";
      const r = runYdotool("click", btn);
      return { ...r, backend: "ydotool" };
    }
    if (action === "move") {
      const r = runYdotool("mousemove", "--", String(args.x ?? 0), String(args.y ?? 0));
      return { ...r, backend: "ydotool" };
    }
    if (action === "key") {
      const r = runYdotool("key", "--", String(args.combo ?? ""));
      return { ...r, backend: "ydotool" };
    }
  }

  if (bi.backend === "xdotool" && bi.display) {
    if (action === "type") {
      const r = runXdotool(bi.display, "type", "--clearmodifiers", "--", String(args.text ?? ""));
      return { ...r, backend: "xdotool" };
    }
    if (action === "click") {
      const btn = args.button === "right" ? "3" : "1";
      const r = runXdotool(bi.display, "click", btn);
      return { ...r, backend: "xdotool" };
    }
    if (action === "move") {
      const r = runXdotool(bi.display, "mousemove", "--", String(args.x ?? 0), String(args.y ?? 0));
      return { ...r, backend: "xdotool" };
    }
    if (action === "key") {
      const r = runXdotool(bi.display, "key", "--clearmodifiers", "--", String(args.combo ?? ""));
      return { ...r, backend: "xdotool" };
    }
  }

  return { ok: false, backend: bi.backend, error: `Unknown action: ${action}` };
}

export const syntheticInputTool: Tool = {
  name: "synthetic_input",
  description:
    "⚠ AGENT IS DRIVING INPUT — this tool moves the cursor, clicks, types text, or sends key " +
    "combos on behalf of the user. Use to control applications that have no scriptable API. " +
    "Rate-limited (5 ops/second). Reversible tier. " +
    "Actions: 'move' (cursor to x,y), 'click' (left/right), 'type' (text), 'key' (combo e.g. 'ctrl+c').",
  parameters: {
    type: "object",
    required: ["action"],
    additionalProperties: false,
    properties: {
      action: {
        type: "string",
        enum: ["move", "click", "type", "key"],
        description: "Input action to perform.",
      },
      x: { type: "number", description: "Cursor X position (for 'move')." },
      y: { type: "number", description: "Cursor Y position (for 'move')." },
      button: { type: "string", enum: ["left", "right"], description: "Mouse button (for 'click', default 'left')." },
      text: { type: "string", description: "Text to type (for 'type')." },
      combo: { type: "string", description: "Key combo to send (for 'key', e.g. 'ctrl+c', 'Return', 'alt+F4')." },
    },
  },
  tier: "reversible",
  confirmSummary(args: unknown): string {
    const { action, text, combo, x, y, button } = args as {
      action: string; text?: string; combo?: string; x?: number; y?: number; button?: string;
    };
    if (action === "type") return `⚠ AGENT INPUT: type "${text}" into the focused window.`;
    if (action === "click") return `⚠ AGENT INPUT: ${button ?? "left"}-click at (${x ?? "current"}, ${y ?? "current"}).`;
    if (action === "move") return `⚠ AGENT INPUT: move cursor to (${x}, ${y}).`;
    if (action === "key") return `⚠ AGENT INPUT: send key combo "${combo}".`;
    return `⚠ AGENT INPUT: ${action}`;
  },
  async execute(args: unknown) {
    const a = args as { action: string; [k: string]: unknown };
    const bi = detectInputBackend();
    const result = performInput(a.action, a);
    return {
      ...result,
      action: a.action,
      backend_available: bi.available,
      backend_note: bi.note,
      indicator: "⚠ AGENT IS DRIVING INPUT — you can see cursor/keyboard movement on screen.",
    };
  },
};
