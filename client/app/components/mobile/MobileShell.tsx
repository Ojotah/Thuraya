"use client";
// Mobile companion (S-77, §10.1) — a distinct, chat-first experience. NEVER the spatial sky:
// the phone issues tasks and shows evidence/confirmation. Light starfield (density 0.45).
import { useState } from "react";
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { SkyCanvas, Pleiades } from "../../../src/lib/sky/react.tsx";
import { Input } from "../ui/Input.tsx";
import { Button } from "../ui/Button.tsx";
import { Icon } from "../ui/icons.tsx";
import { Segmented } from "../ui/Segmented.tsx";
import { MobileConfirmCard } from "./MobileConfirmCard.tsx";
import { TaskTrigger } from "./TaskTrigger.tsx";
import { EvidenceViewer } from "./EvidenceViewer.tsx";
import { ApprovalsList } from "./ApprovalsList.tsx";

type Tab = "chat" | "tasks" | "evidence" | "approvals";

export default function MobileShell(): React.ReactElement {
  const { t } = useI18n();
  const { messages, sendChat, pendingConfirm, status } = useWs();
  const [tab, setTab] = useState<Tab>("chat");
  const [draft, setDraft] = useState("");

  return (
    <div style={{ position: "relative", minBlockSize: "100vh", inlineSize: "100%", background: "var(--th-bg-phone)", display: "flex", flexDirection: "column" }}>
      <SkyCanvas density={0.45} style={{ position: "fixed", inset: 0, zIndex: 0 }} />

      <header style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: "var(--space-3)", padding: "var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span style={{ inlineSize: "32px", blockSize: "32px" }}><Pleiades state={status === "open" ? "idle" : "offline"} scale={1} /></span>
        <span className="th-gold-text" style={{ fontFamily: "var(--th-display)", fontSize: "var(--text-title)" }}>{t("shell.wordmark")}</span>
        <span className="th-overline" style={{ marginInlineStart: "auto" }}>{t("mobile.title")}</span>
      </header>

      <main className="th-scroll" style={{ position: "relative", zIndex: 1, flex: 1, overflowY: "auto", padding: "var(--space-4)", display: "flex", flexDirection: "column", gap: "var(--space-3)" }}>
        {tab === "chat" && (
          <>
            {messages.length === 0 && <p className="muted">{t("chat.empty")}</p>}
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.role === "user" ? "flex-end" : "flex-start",
                  maxInlineSize: "85%",
                  padding: "var(--space-2) var(--space-3)",
                  borderRadius: "16px",
                  background: m.role === "user" ? "var(--th-gold-wash-2)" : "var(--th-glass)",
                  border: `1px solid ${m.role === "user" ? "var(--th-border-gold)" : "var(--th-border)"}`,
                  color: m.role === "user" ? "var(--th-gold-hi)" : "var(--th-mist)",
                }}
              >
                {m.text}
              </div>
            ))}
            {pendingConfirm && pendingConfirm.request.tier !== "read" && (
              <MobileConfirmCard req={pendingConfirm} />
            )}
          </>
        )}
        {tab === "tasks" && <TaskTrigger />}
        {tab === "evidence" && <EvidenceViewer />}
        {tab === "approvals" && <ApprovalsList />}
      </main>

      {tab === "chat" && (
        <div style={{ position: "relative", zIndex: 1, display: "flex", gap: "var(--space-2)", padding: "var(--space-3)", borderBlockStart: "1px solid var(--th-border)" }}>
          <Button variant="ghost" size="icon" aria-label={t("chat.voiceHint")}><Icon name="mic" size={18} /></Button>
          <Input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={t("chat.placeholder")} onKeyDown={(e) => { if (e.key === "Enter" && draft.trim()) { sendChat(draft); setDraft(""); } }} />
          <Button variant="primary" onClick={() => { if (draft.trim()) { sendChat(draft); setDraft(""); } }}>{t("chat.send")}</Button>
        </div>
      )}

      <nav style={{ position: "relative", zIndex: 1, display: "flex", justifyContent: "center", padding: "var(--space-2)", borderBlockStart: "1px solid var(--th-border)" }}>
        <Segmented
          size="s"
          value={tab}
          onChange={(v) => setTab(v as Tab)}
          options={[
            { value: "chat", label: t("chat.assistant") },
            { value: "tasks", label: t("mobile.tasks") },
            { value: "evidence", label: t("mobile.evidence") },
            { value: "approvals", label: t("mobile.approvals") },
          ]}
        />
      </nav>
    </div>
  );
}
