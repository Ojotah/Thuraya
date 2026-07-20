"use client";
import { createContext, useContext, useEffect, useMemo, ReactNode, useState } from "react";
import { ITransportService } from "./types";
import { WebSocketTransport } from "./WebSocketTransport";
import { ElectronIPCTransport } from "./ElectronIPCTransport";

const TransportContext = createContext<ITransportService | null>(null);

export function TransportProvider({ children }: { children: ReactNode }) {
  const transport = useMemo(() => {
    if (typeof window !== "undefined" && (window as any).ThurayaShell?.isElectron) {
      return new ElectronIPCTransport();
    }
    return new WebSocketTransport();
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => transport.disconnect();
  }, [transport]);

  return (
    <TransportContext.Provider value={transport}>
      {children}
    </TransportContext.Provider>
  );
}

export function useTransport(): ITransportService {
  const context = useContext(TransportContext);
  if (!context) {
    throw new Error("useTransport must be used within a TransportProvider");
  }
  return context;
}
