"use client";
// Todos — النيّر · مهام (terminal-widgets.md §2.3.9, bottom half of the stacked notes+todo
// cell). Genuinely interactive: clicking a row toggles its done state (local, in-memory).
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";

export function Todos(): React.ReactElement {
  const { t, num } = useI18n();
  const [todos, setTodos] = useState([
    { text: t("ambient.todos.item1"), done: false },
    { text: t("ambient.todos.item2"), done: true },
    { text: t("ambient.todos.item3"), done: false },
  ]);

  const toggle = (i: number) => setTodos((cur) => cur.map((td, idx) => (idx === i ? { ...td, done: !td.done } : td)));
  const doneCount = todos.filter((t2) => t2.done).length;

  return (
    <div
      className="th-enter-streak"
      style={{
        borderRadius: "var(--radius-lg)",
        background: "var(--th-glass)",
        backdropFilter: "blur(18px)",
        WebkitBackdropFilter: "blur(18px)",
        border: "1px solid var(--th-glass-border)",
        padding: "var(--space-2) var(--space-3)",
        display: "flex",
        flexDirection: "column",
        gap: "7px",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "12px" }}>✦</span>
        <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--text-primary)" }}>{t("ambient.todos.title")}</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9px", color: "var(--th-text-4)", marginInlineStart: "auto" }}>
          {num(doneCount)}/{num(todos.length)}
        </span>
      </div>
      {todos.map((td, i) => (
        <div
          key={i}
          onClick={() => toggle(i)}
          role="checkbox"
          aria-checked={td.done}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") toggle(i);
          }}
          style={{ cursor: "pointer", display: "flex", alignItems: "center", gap: "9px" }}
        >
          <span
            aria-hidden
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: "17px",
              height: "17px",
              borderRadius: "var(--radius-sm)",
              border: `1px solid ${td.done ? "var(--th-gold)" : "var(--th-border-strong)"}`,
              background: td.done ? "var(--gradient-gold)" : "transparent",
              color: "var(--text-on-gold)",
              fontSize: "10px",
              transition: "all var(--th-fast)",
            }}
          >
            {td.done ? "✓" : ""}
          </span>
          <span
            style={{
              fontSize: "12px",
              color: td.done ? "var(--th-text-4)" : "var(--th-mist)",
              textDecoration: td.done ? "line-through" : "none",
            }}
          >
            {td.text}
          </span>
        </div>
      ))}
    </div>
  );
}
