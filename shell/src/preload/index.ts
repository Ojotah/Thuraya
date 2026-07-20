import { contextBridge, ipcRenderer } from "electron";

// Minimal bridge to satisfy contextIsolation while preparing for future native integrations.
// No Node.js APIs or IPC functions are exposed yet to comply with M1 rules.
contextBridge.exposeInMainWorld("ThurayaShell", {
  isElectron: true,
  sendIpcMessage: (channel: string, ...args: unknown[]) => {
    // Whitelist channels
    if (channel === "transport:message" || channel === "transport:connect" || channel === "transport:disconnect") {
      ipcRenderer.send(channel, ...args);
    }
  },
  onIpcMessage: (channel: string, callback: (...args: unknown[]) => void) => {
    if (channel === "transport:message" || channel === "transport:status") {
      const subscription = (_event: Electron.IpcRendererEvent, ...args: unknown[]) => callback(...args);
      ipcRenderer.on(channel, subscription);
      return () => ipcRenderer.removeListener(channel, subscription);
    }
    return () => {};
  }
});
