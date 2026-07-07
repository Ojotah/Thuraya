"use client";
// Note — الحضار · ملاحظة (terminal-widgets.md §2.3.9), Phase 4: REAL.
// Loads the most recent note from the daemon PIM store and edits it in place (debounced save via
// edit_note); creates one on first edit when none exists. Honest empty state.
import { useEffect, useRef, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { useWidgetData } from "./useWidgetData.ts";

interface Note { id: string; title: string; body: string; updatedAt?: string }
interface NotesData { ok?: boolean; notes?: Note[] }

export function Note(): React.ReactElement {
  const { t } = useI18n();
  const { callTool } = useWs();
  const { data, refresh } = useWidgetData<NotesData>("list_notes", {}, 5 * 60 * 1000);
  const current = data?.notes?.[0] ?? null;
  const [body, setBody] = useState<string>("");
  const [id, setId] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (current && current.id !== id) { setId(current.id); setBody(current.body); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [current?.id]);

  const scheduleSave = (text: string) => {
    setBody(text);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      if (id) await callTool("edit_note", { id, body: text });
      else { const res = await callTool("add_note", { title: t("ambient.note.title"), body: text }); const n = res.content?.note as Note | undefined; if (n) setId(n.id); refresh(); }
    }, 800);
  };

  return (
    <div className="th-enter-streak" style={{ borderRadius: "var(--radius-lg)", background: "linear-gradient(160deg, var(--th-gold-wash-4), var(--th-gold-wash-1))", backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)", border: "1px solid var(--th-border-gold)", padding: "var(--space-2) var(--space-3)", display: "flex", flexDirection: "column", gap: "6px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)", fontSize: "12px" }}>✦</span>
        <span style={{ fontSize: "12px", fontWeight: 600, color: "var(--th-gold-mid)" }}>{t("ambient.note.title")}</span>
      </div>
      <textarea value={body} onChange={(e) => scheduleSave(e.target.value)} placeholder={t("ambient.note.placeholder")} rows={3}
        style={{ background: "transparent", border: "none", outline: "none", resize: "none", margin: 0, fontFamily: "var(--th-body)", fontSize: "12.5px", lineHeight: 1.8, color: "var(--th-gold-hi)" }} />
    </div>
  );
}
