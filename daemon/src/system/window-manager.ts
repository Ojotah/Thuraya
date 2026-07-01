// WindowManager adapter (§14). Interface + per-DE implementations. Detect at startup,
// pick the right adapter, degrade gracefully when tools are absent — never assume the env.
//
// Adapters:
//   KWinAdapter   — Wayland + KDE: qdbus6 + KWin JS scripting (focus, move, resize, list)
//   X11Adapter    — X11: xdotool (focus, move, resize, list) + xprop for listing
//   NullAdapter   — headless / no tools: reports limitation, never silently skips
import { execFileSync, execSync } from "node:child_process";
import { writeFileSync, unlinkSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getDisplay, detectAvailableTools } from "./display.ts";

export interface WindowInfo {
  id: string;           // backend-specific identifier
  title: string;
  className: string;
  pid: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
}

export interface WindowManager {
  readonly backend: string;
  readonly available: boolean;
  /** Human-readable explanation of what's available / what's missing. */
  readonly note: string;
  listWindows(): Promise<WindowInfo[]>;
  focusWindow(id: string): Promise<{ ok: boolean; error?: string }>;
  moveWindow(id: string, x: number, y: number): Promise<{ ok: boolean; error?: string }>;
  resizeWindow(id: string, width: number, height: number): Promise<{ ok: boolean; error?: string }>;
  closeWindow(id: string): Promise<{ ok: boolean; error?: string }>;
}

// ── KWin / KDE Wayland adapter ───────────────────────────────────────────────

class KWinAdapter implements WindowManager {
  readonly backend = "kwin-dbus";
  readonly available = true;
  readonly note: string;

  constructor(private readonly qdbus6: string) {
    this.note = `KDE/KWin detected; using qdbus6 (${qdbus6}) + KWin scripting for window management.`;
  }

  private qdbus(...args: string[]): string {
    return execFileSync(this.qdbus6, ["org.kde.KWin", ...args], {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 5000,
    }).trim();
  }

  /** Load and run a KWin JS script, then unload it. Returns nothing — KWin's API is fire-and-forget. */
  private runKWinScript(js: string): void {
    const tmp = join(tmpdir(), `thuraya-kwin-${Date.now()}.js`);
    try {
      writeFileSync(tmp, js, "utf8");
      // loadScript returns a script ID; we use the plugin name so we can unload by name.
      const name = `thuraya-p3-${Date.now()}`;
      const id = this.qdbus("/Scripting", "loadScript", tmp, name).trim();
      if (id && !isNaN(Number(id))) {
        this.qdbus(`/Scripting/Script${id}`, "run");
      }
      this.qdbus("/Scripting", "unloadScript", name);
    } finally {
      try { unlinkSync(tmp); } catch { /* ok */ }
    }
  }

  async listWindows(): Promise<WindowInfo[]> {
    // Use DISPLAY=:0 xprop to list XWayland windows as the KWin scripting API
    // doesn't produce machine-readable stdout. This covers most desktop apps.
    const display = getDisplay();
    if (!display.x11Display) return [];
    try {
      const ids = execFileSync("xprop", ["-display", display.x11Display, "-root", "_NET_CLIENT_LIST"], {
        encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 3000,
      }).trim().replace(/.*#\s*/, "").split(",").map((s) => s.trim()).filter(Boolean);

      const windows: WindowInfo[] = [];
      for (const wid of ids) {
        try {
          const info = execFileSync("xprop", ["-display", display.x11Display!, "-id", wid], {
            encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 2000,
          });
          const title = (info.match(/_NET_WM_NAME.*?= "([^"]*)"/) ?? info.match(/WM_NAME.*?= "([^"]+)"/))?.[1] ?? "";
          const cls = info.match(/WM_CLASS.*?= "([^"]+)"/)?.[1] ?? "";
          const pid = Number(info.match(/_NET_WM_PID.*?= (\d+)/)?.[1] ?? 0);
          windows.push({ id: wid, title, className: cls, pid });
        } catch { /* skip window we can't read */ }
      }
      return windows;
    } catch {
      return [];
    }
  }

  async focusWindow(id: string): Promise<{ ok: boolean; error?: string }> {
    // Try to activate via KWin scripting (matches by caption or resourceName).
    const js = `
workspace.windows.forEach(function(w) {
    if (w.internalId === ${JSON.stringify(id)} || w.caption === ${JSON.stringify(id)} || w.resourceName === ${JSON.stringify(id)}) {
        workspace.activeWindow = w;
    }
});
`;
    try {
      this.runKWinScript(js);
      // Also attempt X11 activation if we have xprop and the id looks like an X11 id
      const display = getDisplay();
      if (display.x11Display && /^0x[0-9a-fA-F]+$/.test(id)) {
        execFileSync("xprop", ["-display", display.x11Display, "-id", id, "-f", "_NET_ACTIVE_WINDOW", "32x", "-set", "_NET_ACTIVE_WINDOW", id], {
          encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 2000,
        });
      }
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async moveWindow(id: string, x: number, y: number): Promise<{ ok: boolean; error?: string }> {
    const js = `
workspace.windows.forEach(function(w) {
    if (w.internalId === ${JSON.stringify(id)} || w.caption === ${JSON.stringify(id)} || w.resourceName === ${JSON.stringify(id)}) {
        w.frameGeometry = { x: ${x}, y: ${y}, width: w.frameGeometry.width, height: w.frameGeometry.height };
    }
});
`;
    try {
      this.runKWinScript(js);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async resizeWindow(id: string, width: number, height: number): Promise<{ ok: boolean; error?: string }> {
    const js = `
workspace.windows.forEach(function(w) {
    if (w.internalId === ${JSON.stringify(id)} || w.caption === ${JSON.stringify(id)} || w.resourceName === ${JSON.stringify(id)}) {
        w.frameGeometry = { x: w.frameGeometry.x, y: w.frameGeometry.y, width: ${width}, height: ${height} };
    }
});
`;
    try {
      this.runKWinScript(js);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async closeWindow(id: string): Promise<{ ok: boolean; error?: string }> {
    const js = `
workspace.windows.forEach(function(w) {
    if (w.internalId === ${JSON.stringify(id)} || w.caption === ${JSON.stringify(id)} || w.resourceName === ${JSON.stringify(id)}) {
        w.closeWindow();
    }
});
`;
    try {
      this.runKWinScript(js);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }
}

// ── X11 / xdotool adapter ────────────────────────────────────────────────────

class X11Adapter implements WindowManager {
  readonly backend = "x11-xdotool";
  readonly available = true;
  readonly note: string;

  constructor(private readonly display: string) {
    this.note = `X11 session detected; using xdotool with DISPLAY=${display} for window management.`;
  }

  private xdo(...args: string[]): string {
    return execFileSync("xdotool", args, {
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 5000,
      env: { ...process.env, DISPLAY: this.display },
    }).trim();
  }

  async listWindows(): Promise<WindowInfo[]> {
    try {
      const ids = this.xdo("search", "--onlyvisible", "--name", "").split("\n").filter(Boolean);
      return ids.map((id) => {
        try {
          const name = execFileSync("xdotool", ["getwindowname", id], {
            encoding: "utf8", stdio: ["pipe", "pipe", "pipe"],
            env: { ...process.env, DISPLAY: this.display },
          }).trim();
          const pid = Number(execFileSync("xdotool", ["getwindowpid", id], {
            encoding: "utf8", stdio: ["pipe", "pipe", "pipe"],
            env: { ...process.env, DISPLAY: this.display },
          }).trim() || 0);
          return { id, title: name, className: "", pid };
        } catch {
          return { id, title: "", className: "", pid: 0 };
        }
      });
    } catch {
      return [];
    }
  }

  async focusWindow(id: string): Promise<{ ok: boolean; error?: string }> {
    try {
      this.xdo("windowactivate", "--sync", id);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async moveWindow(id: string, x: number, y: number): Promise<{ ok: boolean; error?: string }> {
    try {
      this.xdo("windowmove", id, String(x), String(y));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async resizeWindow(id: string, width: number, height: number): Promise<{ ok: boolean; error?: string }> {
    try {
      this.xdo("windowsize", id, String(width), String(height));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }

  async closeWindow(id: string): Promise<{ ok: boolean; error?: string }> {
    try {
      this.xdo("windowclose", id);
      return { ok: true };
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  }
}

// ── Null adapter — headless / no tools ───────────────────────────────────────

class NullWindowManager implements WindowManager {
  readonly backend = "null";
  readonly available = false;
  constructor(readonly note: string) {}
  async listWindows() { return []; }
  async focusWindow(_id: string) { return { ok: false, error: this.note }; }
  async moveWindow(_id: string, _x: number, _y: number) { return { ok: false, error: this.note }; }
  async resizeWindow(_id: string, _w: number, _h: number) { return { ok: false, error: this.note }; }
  async closeWindow(_id: string) { return { ok: false, error: this.note }; }
}

// ── Factory ──────────────────────────────────────────────────────────────────

let _wm: WindowManager | null = null;

/** Build and cache the best available WindowManager adapter. */
export function getWindowManager(): WindowManager {
  if (_wm) return _wm;

  const display = getDisplay();
  const tools = detectAvailableTools();

  // Wayland + KDE + qdbus6 → KWin adapter (preferred on this system)
  if (display.server === "wayland" && display.desktop === "kde" && tools.qdbus6 && tools.kwinRunning) {
    _wm = new KWinAdapter("qdbus6");
    return _wm;
  }

  // X11 + xdotool
  if (display.server === "x11" && display.x11Display && tools.xdotool) {
    _wm = new X11Adapter(display.x11Display);
    return _wm;
  }

  // Wayland + xdotool via XWayland DISPLAY
  if (display.x11Display && tools.xdotool) {
    _wm = new X11Adapter(display.x11Display);
    return _wm;
  }

  // Headless or no tools
  let note = `LIMITATION: no window-management backend available. `;
  if (display.server === "headless") {
    note += "Session is headless (no DISPLAY or WAYLAND_DISPLAY). Window operations cannot run.";
  } else if (display.server === "wayland") {
    note += `Wayland session detected (${display.desktop}) but ydotool/qdbus6/xdotool not available. `;
    note += "Install ydotool (apt install ydotool) for synthetic input, or xdotool for XWayland window management.";
  } else {
    note += "X11 session but xdotool not installed. Install: apt install xdotool.";
  }
  _wm = new NullWindowManager(note);
  return _wm;
}

/** Reset cached adapter (for testing). */
export function resetWindowManager(): void {
  _wm = null;
}
