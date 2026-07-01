// Window management tools (§3.2, §14). focus/move/resize (reversible); close_window via
// the WindowManager adapter which routes to KWin DBus (Wayland/KDE) or xdotool (X11).
// Never hardcode the display server — use the adapter from system/window-manager.ts.
import type { Tool } from "./registry.ts";
import { getWindowManager } from "../system/window-manager.ts";

// ── list_windows (read) ──────────────────────────────────────────────────────

export const listWindowsTool: Tool = {
  name: "list_windows",
  description:
    "List all visible windows on the current display. Returns window IDs, titles, class names, and PIDs. " +
    "Read-only. The IDs can be used with focus_window, move_window, resize_window, close_window.",
  parameters: {
    type: "object",
    additionalProperties: false,
    properties: {
      filter: { type: "string", description: "Optional title or class substring to filter by." },
    },
  },
  tier: "read",
  async execute(args: unknown) {
    const { filter } = (args ?? {}) as { filter?: string };
    const wm = getWindowManager();
    const windows = await wm.listWindows();
    const filtered = filter
      ? windows.filter(
          (w) =>
            w.title.toLowerCase().includes(filter.toLowerCase()) ||
            w.className.toLowerCase().includes(filter.toLowerCase()),
        )
      : windows;
    return { ok: true, windows: filtered, backend: wm.backend, backend_available: wm.available, note: wm.note };
  },
};

// ── focus_window (reversible) ────────────────────────────────────────────────

export const focusWindowTool: Tool = {
  name: "focus_window",
  description:
    "Bring a window to the foreground and give it keyboard focus. " +
    "Pass either a window ID (from list_windows), a window title, or an app class name. " +
    "Reversible — focus can be moved back.",
  parameters: {
    type: "object",
    required: ["id"],
    additionalProperties: false,
    properties: {
      id: {
        type: "string",
        description: "Window ID (hex, e.g. 0x100000c), title, or class name to focus.",
      },
    },
  },
  tier: "reversible",
  confirmSummary(args: unknown): string {
    const { id } = args as { id: string };
    return `Focus window: ${id}`;
  },
  async execute(args: unknown) {
    const { id } = args as { id: string };
    const wm = getWindowManager();
    if (!wm.available) {
      return { ok: false, error: wm.note, backend: wm.backend };
    }
    const result = await wm.focusWindow(id);
    return { ...result, backend: wm.backend };
  },
};

// ── move_window (reversible) ─────────────────────────────────────────────────

export const moveWindowTool: Tool = {
  name: "move_window",
  description:
    "Move a window to a new position on screen. Reversible — can be moved back. " +
    "Coordinates are in screen pixels from the top-left corner.",
  parameters: {
    type: "object",
    required: ["id", "x", "y"],
    additionalProperties: false,
    properties: {
      id: { type: "string", description: "Window ID, title, or class name." },
      x: { type: "number", description: "New X position (pixels from left edge)." },
      y: { type: "number", description: "New Y position (pixels from top edge)." },
    },
  },
  tier: "reversible",
  confirmSummary(args: unknown): string {
    const { id, x, y } = args as { id: string; x: number; y: number };
    return `Move window "${id}" to (${x}, ${y})`;
  },
  async execute(args: unknown) {
    const { id, x, y } = args as { id: string; x: number; y: number };
    const wm = getWindowManager();
    if (!wm.available) {
      return { ok: false, error: wm.note, backend: wm.backend };
    }
    const result = await wm.moveWindow(id, x, y);
    return { ...result, backend: wm.backend };
  },
};

// ── resize_window (reversible) ────────────────────────────────────────────────

export const resizeWindowTool: Tool = {
  name: "resize_window",
  description:
    "Resize a window. Reversible — can be resized back. Width and height in pixels.",
  parameters: {
    type: "object",
    required: ["id", "width", "height"],
    additionalProperties: false,
    properties: {
      id: { type: "string", description: "Window ID, title, or class name." },
      width: { type: "number", description: "New width in pixels." },
      height: { type: "number", description: "New height in pixels." },
    },
  },
  tier: "reversible",
  confirmSummary(args: unknown): string {
    const { id, width, height } = args as { id: string; width: number; height: number };
    return `Resize window "${id}" to ${width}×${height}`;
  },
  async execute(args: unknown) {
    const { id, width, height } = args as { id: string; width: number; height: number };
    const wm = getWindowManager();
    if (!wm.available) {
      return { ok: false, error: wm.note, backend: wm.backend };
    }
    const result = await wm.resizeWindow(id, width, height);
    return { ...result, backend: wm.backend };
  },
};

export const windowTools: Tool[] = [listWindowsTool, focusWindowTool, moveWindowTool, resizeWindowTool];
