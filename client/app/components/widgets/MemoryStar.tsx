"use client";
// Phase 4 — the memory & skills star (§5 Phase 4 "memory & skills"). The review/edit panel over
// the shared cross-sky memory layer (the single sanctioned cross-sky channel, Phase 1 boundary):
// list/edit/delete remembered facts by type, with provenance; plus the user's authored skills
// (list/read/delete). Self-loads over the tools — the payload is not required.
import { useCallback, useEffect, useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard } from "../ui/index.ts";

interface MemItem { id: string; type: "preference" | "fact" | "procedure"; text: string; source?: string; updatedAt?: string }
interface SkillItem { name: string; description: string }

export default function MemoryStar({ payload }: { payload?: Record<string, unknown> | null }): React.ReactElement {
  void payload; // self-loading panel; payload is advisory only
  const { t } = useI18n();
  const { callTool } = useWs();
  const [items, setItems] = useState<MemItem[]>([]);
  const [skills, setSkills] = useState<SkillItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [openSkill, setOpenSkill] = useState<{ name: string; body: string } | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    const [mem, sk] = await Promise.all([callTool("list_memory", {}), callTool("list_skills", {})]);
    setItems(((mem.content?.items as MemItem[]) ?? []));
    setSkills(((sk.content?.skills as SkillItem[]) ?? []));
    setLoading(false);
  }, [callTool]);

  useEffect(() => { void reload(); }, [reload]);

  const saveEdit = async (id: string) => {
    await callTool("edit_memory", { id, text: draft });
    setEditing(null);
    void reload();
  };
  const del = async (id: string) => { await callTool("delete_memory", { id }); void reload(); };
  const delSkill = async (name: string) => { await callTool("delete_skill", { name }); setOpenSkill(null); void reload(); };
  const showSkill = async (name: string) => {
    const res = await callTool("get_skill", { name });
    const s = res.content?.skill as { name: string; body: string } | undefined;
    if (s) setOpenSkill({ name: s.name, body: s.body });
  };

  const byType = (type: MemItem["type"]) => items.filter((i) => i.type === type);
  const TYPES: MemItem["type"][] = ["preference", "fact", "procedure"];

  return (
    <GlassCard deep style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "360px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-3) var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)" }}>✦</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: "var(--tracking-overline)", color: "var(--th-text-4)" }}>KOCHAB · MEMORY</span>
      </header>

      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-3)", padding: "var(--space-4)" }}>

      {loading && <span style={{ color: "var(--th-text-4)", fontSize: "12px" }}>{t("memory.loading")}…</span>}

      {!loading && items.length === 0 && <span style={{ color: "var(--th-text-4)", fontSize: "12px" }}>{t("memory.empty")}</span>}

      {!loading && TYPES.map((type) => {
        const group = byType(type);
        if (group.length === 0) return null;
        return (
          <div key={type} style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
            <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".16em", color: "var(--th-text-4)" }}>{t(`memory.type.${type}`)}</span>
            {group.map((m) => (
              <div key={m.id} style={{ display: "flex", flexDirection: "column", gap: "4px", padding: "8px 10px", borderRadius: "var(--radius-sm)", background: "var(--th-well)", border: "1px solid var(--th-border)" }}>
                {editing === m.id ? (
                  <>
                    <textarea value={draft} onChange={(e) => setDraft(e.target.value)} rows={2} style={{ background: "var(--th-fill-2)", border: "1px solid var(--th-border-strong)", borderRadius: "var(--radius-xs)", color: "var(--text-primary)", fontFamily: "var(--th-body)", fontSize: "12.5px", padding: "6px" }} />
                    <div style={{ display: "flex", gap: "var(--space-2)" }}>
                      <button type="button" onClick={() => void saveEdit(m.id)} className="th-interactive" style={smallBtn(true)}>{t("memory.save")}</button>
                      <button type="button" onClick={() => setEditing(null)} className="th-interactive" style={smallBtn(false)}>{t("memory.cancel")}</button>
                    </div>
                  </>
                ) : (
                  <>
                    <span style={{ fontSize: "12.5px", color: "var(--th-text-2)", lineHeight: 1.6 }}>{m.text}</span>
                    <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
                      {m.source && <span style={{ fontFamily: "var(--th-mono)", fontSize: "9px", color: "var(--th-text-4)", border: "1px solid var(--th-border)", borderRadius: "10px", padding: "1px 6px" }}>{m.source}</span>}
                      <button type="button" onClick={() => { setEditing(m.id); setDraft(m.text); }} className="th-interactive" style={{ ...linkBtn, marginInlineStart: "auto" }}>{t("memory.edit")}</button>
                      <button type="button" onClick={() => void del(m.id)} className="th-interactive" style={{ ...linkBtn, color: "var(--th-error-hi)" }}>{t("memory.delete")}</button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        );
      })}

      {/* Skills */}
      <div style={{ borderTop: "1px solid var(--th-border)", paddingTop: "var(--space-3)", display: "flex", flexDirection: "column", gap: "6px" }}>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".16em", color: "var(--th-text-4)" }}>{t("memory.skills")}</span>
        {skills.length === 0 && <span style={{ color: "var(--th-text-4)", fontSize: "12px" }}>{t("memory.noSkills")}</span>}
        {skills.map((s) => (
          <div key={s.name} style={{ padding: "8px 10px", borderRadius: "var(--radius-sm)", background: "var(--th-well)", border: "1px solid var(--th-border)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "var(--space-2)" }}>
              <button type="button" onClick={() => (openSkill?.name === s.name ? setOpenSkill(null) : void showSkill(s.name))} className="th-interactive" style={{ ...linkBtn, fontWeight: 600, color: "var(--th-mist)" }}>{s.name}</button>
              <button type="button" onClick={() => void delSkill(s.name)} className="th-interactive" style={{ ...linkBtn, marginInlineStart: "auto", color: "var(--th-error-hi)" }}>{t("memory.delete")}</button>
            </div>
            <span style={{ fontSize: "11.5px", color: "var(--th-text-4)" }}>{s.description}</span>
            {openSkill?.name === s.name && (
              <pre style={{ margin: "6px 0 0", whiteSpace: "pre-wrap", fontSize: "11.5px", lineHeight: 1.6, color: "var(--th-text-3)" }}>{openSkill.body}</pre>
            )}
          </div>
        ))}
      </div>
      </div>
    </GlassCard>
  );
}

const linkBtn: React.CSSProperties = { background: "transparent", border: "none", color: "var(--th-link)", fontSize: "11px", cursor: "pointer", padding: 0 };
function smallBtn(gold: boolean): React.CSSProperties {
  return { background: gold ? "var(--th-gold-wash-2)" : "transparent", border: `1px solid ${gold ? "var(--th-border-gold)" : "var(--th-border)"}`, borderRadius: "var(--radius-xs)", color: gold ? "var(--gold-300)" : "var(--th-text-3)", fontSize: "11px", padding: "3px 10px", cursor: "pointer" };
}
