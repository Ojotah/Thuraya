import { app, BrowserWindow, shell, powerMonitor } from "electron";
import * as path from "path";
import * as fs from "fs";
import log from "electron-log/main";

log.initialize();
log.info("Thuraya Electron main process initializing...");

const tStart = performance.now();

// Global crash handlers
process.on("uncaughtException", (error) => {
  log.error("Uncaught Exception in Main Process:", error);
});
process.on("unhandledRejection", (reason, promise) => {
  log.error("Unhandled Rejection in Main Process:", reason, promise);
});

// Single Instance Lock
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  log.warn("Another instance is already running. Quitting.");
  app.quit();
}

const isDev = !app.isPackaged;
const STATE_FILE = path.join(app.getPath("userData"), "window-state.json");

interface WindowState {
  width: number;
  height: number;
  x?: number;
  y?: number;
  isMaximized: boolean;
  isFullScreen: boolean;
}

function getSavedWindowState(): WindowState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const data = fs.readFileSync(STATE_FILE, "utf-8");
      return JSON.parse(data) as WindowState;
    }
  } catch (e) {
    log.error("Failed to read window state", e);
  }
  return { width: 1200, height: 800, isMaximized: false, isFullScreen: false };
}

function saveWindowState(win: BrowserWindow) {
  try {
    const isMaximized = win.isMaximized();
    const isFullScreen = win.isFullScreen();
    const bounds = win.getBounds();
    const state: WindowState = {
      width: bounds.width,
      height: bounds.height,
      x: bounds.x,
      y: bounds.y,
      isMaximized,
      isFullScreen,
    };
    fs.writeFileSync(STATE_FILE, JSON.stringify(state));
  } catch (e) {
    log.error("Failed to save window state", e);
  }
}

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  const state = getSavedWindowState();

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      preload: path.join(__dirname, "../preload/index.js"),
    },
    // proper application icon will be defined here natively later
  });

  if (state.isMaximized) mainWindow.maximize();
  if (state.isFullScreen) mainWindow.setFullScreen(true);

  let debounceTimer: ReturnType<typeof setTimeout>;
  const saveState = () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      if (mainWindow && !mainWindow.isDestroyed()) {
        saveWindowState(mainWindow);
      }
    }, 500);
  };

  mainWindow.on("resize", saveState);
  mainWindow.on("move", saveState);
  mainWindow.on("maximize", saveState);
  mainWindow.on("unmaximize", saveState);
  mainWindow.on("enter-full-screen", saveState);
  mainWindow.on("leave-full-screen", saveState);

  // Security: Handle navigation and window opening
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    log.info(`Prevented new window creation. Opening externally: ${url}`);
    shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.webContents.on("will-navigate", (event, url) => {
    const isLocalhost = url.startsWith("http://localhost:3000");
    const isAppProtocol = url.startsWith("app://") || url.startsWith("file://");
    if (!isLocalhost && !isAppProtocol) {
      log.warn(`Prevented internal navigation to external URL: ${url}`);
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  // Crash Recovery
  mainWindow.webContents.on("render-process-gone", (event, details) => {
    log.error(`Render process gone! Reason: ${details.reason}, Exit Code: ${details.exitCode}`);
  });

  mainWindow.webContents.on("did-finish-load", () => {
    const tLoad = performance.now();
    log.info(`Main window loaded successfully in ${(tLoad - tStart).toFixed(2)}ms`);
  });

  mainWindow.on("closed", () => {
    mainWindow = null;
  });

  if (isDev) {
    mainWindow.loadURL("http://localhost:3000");
  } else {
    // In production we will load the static Next.js export or similar
    // We point to app:// or file:// protocol depending on the finalized structure
    // For M1, we assume an html file in the packaged app
    mainWindow.loadFile(path.join(__dirname, "../../../client/out/index.html")).catch((err) => {
      log.warn("M1: Production loading placeholder. Client needs static export.", err);
    });
  }
}

app.whenReady().then(() => {
  log.info(`Electron app ready in ${(performance.now() - tStart).toFixed(2)}ms`);
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      log.info("App activated, recreating main window");
      createWindow();
    }
  });

  powerMonitor.on("suspend", () => {
    log.info("System suspending");
  });

  powerMonitor.on("resume", () => {
    log.info("System resuming");
  });
});

app.on("second-instance", (event, commandLine, workingDirectory) => {
  log.info("Second instance launched, focusing main window");
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.on("child-process-gone", (event, details) => {
  log.error(`Child process gone! Type: ${details.type}, Reason: ${details.reason}, Name: ${details.name}`);
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
