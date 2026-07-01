"use client";
import { useState } from "react";
import { useWs } from "../../src/lib/ws.tsx";
import { useI18n } from "../../src/i18n/index.tsx";

export function ChatPanel() {
  const { messages, sendChat, status } = useWs();
  const { t } = useI18n();
  const [text, setText] = useState("");

  const submit = () => {
    const v = text.trim();
    if (!v || status !== "open") return;
    sendChat(v);
    setText("");
  };

  return (
    <section className="panel" aria-label={t("appTitle")}>
      <div className="chat-log">
        {messages.map((m, i) => (
          <div key={i} className="chat-entry" data-role={m.role}>
            <strong>{m.role === "user" ? t("you") : t("assistant")}:</strong> {m.text}
          </div>
        ))}
      </div>
      <div className="chat-input-row">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder={t("chatPlaceholder")}
          disabled={status !== "open"}
        />
        <button className="primary" onClick={submit} disabled={status !== "open"}>
          {t("send")}
        </button>
      </div>
    </section>
  );
}
