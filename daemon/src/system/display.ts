// Display server detection (§14). Detect at startup, never assume.
// Returns the active display server and desktop environment so window-management
// and synthetic-input backends can pick the right adapter.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

export type DisplayServer = "wayland" | "x11" | "headless";
export type DesktopEnv = "kde" | "gnome" | "xfce" | "other" | "none";

export interface DisplayInfo {
  server: DisplayServer;
  desktop: DesktopEnv;
  waylandDisplay: string | null;
  x11Display: string | null;
  /** For window/input tools to explain what's available. */
  summary: string;
}

function detectDesktop(): DesktopEnv {
  const xdgSession = process.env.XDG_SESSION_DESKTOP ?? process.env.XDG_CURRENT_DESKTOP ?? "";
  const lower = xdgSession.toLowerCase();
  if (lower.includes("kde") || lower.includes("plasma")) return "kde";
  if (lower.includes("gnome")) return "gnome";
  if (lower.includes("xfce")) return "xfce";
  // Heuristic: KWin running → KDE
  try {
    execFileSync("pgrep", ["-x", "kwin_wayland"], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    return "kde";
  } catch {
    /* not running */
  }
  try {
    execFileSync("pgrep", ["-x", "kwin_x11"], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    return "kde";
  } catch {
    /* not running */
  }
  return xdgSession ? "other" : "none";
}

/** Detect active display server + DE at daemon startup. Called once and cached. */
export function detectDisplay(): DisplayInfo {
  const wayland = process.env.WAYLAND_DISPLAY ?? null;
  const x11 = process.env.DISPLAY ?? null;
  const sessionType = (process.env.XDG_SESSION_TYPE ?? "").toLowerCase();
  const desktop = detectDesktop();

  let server: DisplayServer;
  if (sessionType === "wayland" || (wayland && !sessionType)) {
    server = "wayland";
  } else if (sessionType === "x11" || (x11 && !wayland)) {
    server = "x11";
  } else if (wayland) {
    server = "wayland";
  } else if (x11) {
    server = "x11";
  } else {
    server = "headless";
  }

  const summary =
    `display_server=${server} de=${desktop}` +
    (wayland ? ` WAYLAND_DISPLAY=${wayland}` : "") +
    (x11 ? ` DISPLAY=${x11}` : "");

  return { server, desktop, waylandDisplay: wayland, x11Display: x11, summary };
}

/** Cached result — call once at startup, reuse everywhere. */
let _cached: DisplayInfo | null = null;
export function getDisplay(): DisplayInfo {
  if (!_cached) _cached = detectDisplay();
  return _cached;
}

/** Check if a binary is on PATH. */
export function hasBinary(name: string): boolean {
  try {
    execFileSync("which", [name], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
    return true;
  } catch {
    return false;
  }
}

/** Return availability of window-management and input backends. */
export function detectAvailableTools(): {
  qdbus6: boolean;
  wmctrl: boolean;
  xdotool: boolean;
  ydotool: boolean;
  xprop: boolean;
  kwinRunning: boolean;
} {
  return {
    qdbus6: hasBinary("qdbus6"),
    wmctrl: hasBinary("wmctrl"),
    xdotool: hasBinary("xdotool"),
    ydotool: hasBinary("ydotool"),
    xprop: hasBinary("xprop"),
    kwinRunning: (() => {
      try {
        execFileSync("pgrep", ["-f", "kwin_wayland"], { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
        return true;
      } catch {
        return false;
      }
    })(),
  };
}
