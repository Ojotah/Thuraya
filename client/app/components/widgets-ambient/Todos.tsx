"use client";
// Todos — النيّر · مهام (terminal-widgets.md §2.3.9), Phase 4: REAL.
// Live from the daemon PIM store (list_todos/add_todo/toggle_todo). Optimistic toggle; add via
// an inline input. Honest empty state.
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { useWidgetData } from "./useWidgetData.ts";

interface Todo { id: string; text: string; done: boolean; due?: string | null }
interface TodosData { ok?: boolean; todos?: Todo[] }

export function Todos(): React.ReactElement {
  const { t, num } = useI18n();
  const { callTool } = useWs();
  const { data, loading, refresh } = useWidgetData<TodosData>("list_todos", {}, 5 * 60 * 1000);
  const [adding, setAdding] = useState("");
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});

  const todos = data?.todos ?? [];
  const doneCount = todos.filter((td) => optimistic[td.id] ?? td.done).length;

  const toggle = async (td: Todo) => {
    const next = !(optimistic[td.id] ?? td.done);
    setOptimistic((o) => ({ ...o, [td.id]: next }));
    await callTool("toggle_todo", { id: td.id, done: next });
    refresh();
  };
  const add = async () => {
    if (!adding.trim()) return;
    await callTool("add_todo", { text: adding.trim() });
    setAdding("");
    refresh();
  };

  return (
    <div className="th-enter-streak" style={{ borderRadius: "var(--radius-lg)", background: "var(--th-glass)", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", border: "1px solid var(--th-glass-border)", padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column", gap: "7px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "12px" }}>✦</span>
        <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary)" }}>{t("ambient.todos.title")}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9px", color: "var(--th-text-4)", marginInlineStart: "auto" }}>{num(doneCount)}/{num(todos.length)}</span>
      </div>
      {loading && todos.length === 0 && <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{t("ambient.loading")}…</span>}
      {!loading && todos.length === 0 && <span style={{ fontSize: "11px", color: "var(--th-text-4)" }}>{t("ambient.todos.empty")}</span>}
      {todos.map((td) => {
        const done = optimistic[td.id] ?? td.done;
        return (
          <div key={td.id} onClick={() => void toggle(td)} role="checkbox" aria-checked={done} tabIndex={0}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") void toggle(td); }}
            style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "9px" }}>
            <span aria-hidden style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: "17px", height: "17px", borderRadius: "var(--radius-sm)", border: `1px solid ${done ? "var(--th-gold)" : "var(--th-border-strong)"}`, background: done ? "var(--gradient-gold)" : "transparent", color: "var(--text-on-gold)", fontSize: "10px", transition: "all var(--th-fast)" }}>{done ? "✓" : ""}</span>
            <span style={{ fontSize: "12px", color: done ? "var(--th-text-4)" : "var(--th-mist)", textDecoration: done ? "line-through" : "none" }}>{td.text}</span>
          </div>
        );
      })}
      <form onSubmit={(e) => { e.preventDefault(); void add(); }} style={{ display: "flex", gap: "6px", marginTop: "2px" }}>
        <input value={adding} onChange={(e) => setAdding(e.target.value)} placeholder={t("ambient.todos.add")}
          style={{ flex: 1, minWidth: 0, background: "var(--th-well)", border: "1px solid var(--th-border)", borderRadius: "var(--radius-sm)", color: "var(--text-primary)", fontSize: "11.5px", padding: "4px 8px", fontFamily: "var(--th-body)" }} />
      </form>
    </div>
  );
}
