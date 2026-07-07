"use client";
// Phase 4 — shared polling hook for the ambient widgets. Calls a daemon tool on an interval,
// pauses when the tab is hidden, and refreshes on focus. Every widget uses this so "live data"
// is uniform: {data, error, loading, refresh}. A tool that returns ok:false surfaces as error,
// letting each widget show an honest offline / not-configured state (never sample data).
import { useCallback, useEffect, useRef, useState } from "react";
import { useWs } from "../../../src/lib/ws.tsx";

export interface WidgetData<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  refresh: () => void;
}

export function useWidgetData<T = Record<string, unknown>>(
  tool: string,
  args: Record<string, unknown>,
  intervalMs: number,
): WidgetData<T> {
  const { callTool, status } = useWs();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const argsKey = JSON.stringify(args);
  const mountedRef = useRef(true);

  const fetchOnce = useCallback(async () => {
    if (status !== "open") return;
    const res = await callTool(tool, JSON.parse(argsKey));
    if (!mountedRef.current) return;
    setLoading(false);
    if (!res.ok) { setError(res.error ?? "error"); return; }
    const content = res.content as (T & { ok?: boolean; error?: string }) | undefined;
    if (!content || content.ok === false) { setError(content?.error ?? "unavailable"); setData(content ?? null); return; }
    setError(null);
    setData(content as T);
  }, [callTool, tool, argsKey, status]);

  useEffect(() => {
    mountedRef.current = true;
    void fetchOnce();
    const id = window.setInterval(() => { if (!document.hidden) void fetchOnce(); }, intervalMs);
    const onFocus = () => { if (!document.hidden) void fetchOnce(); };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      mountedRef.current = false;
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [fetchOnce, intervalMs]);

  return { data, error, loading, refresh: () => void fetchOnce() };
}
