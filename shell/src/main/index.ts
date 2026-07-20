import { app, BrowserWindow } from "electron";
import * as path from "path";
import * as fs from "fs";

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
    console.error("Failed to read window state", e);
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
    console.error("Failed to save window state", e);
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
      console.warn("M1: Production loading placeholder. Client needs static export.", err);
    });
  }
}

app.whenReady().then(() => {
  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
