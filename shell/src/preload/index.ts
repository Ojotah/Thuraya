import { contextBridge } from "electron";

// Minimal bridge to satisfy contextIsolation while preparing for future native integrations.
// No Node.js APIs or IPC functions are exposed yet to comply with M1 rules.
contextBridge.exposeInMainWorld("ThurayaShell", {
  isElectron: true,
  // Future IPC hooks will go here
});
