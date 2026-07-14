"use client";
// Phase 4 — the research star (§5 Phase 4 "a research star: background task + progress + cancel").
// Payload-driven and self-evolving: the daemon's ResearchManager writes the task state into this
// star's payload as it runs (searching → reading → synthesizing → done), and this component renders
// each stage live. Sources/findings/synthesis are UNTRUSTED web-derived data — rendered as text
// only (MarkdownLite for the synthesis; never dangerouslySetInnerHTML).
import { useI18n } from "../../../src/i18n/index.tsx";
import { useWs } from "../../../src/lib/ws.tsx";
import { GlassCard } from "../ui/index.ts";
import MarkdownLite from "../thinking/MarkdownLite.tsx";

interface Source { title: string; url: string; snippet?: string; read?: boolean; chars?: number }
interface ResearchPayload {
  question?: string;
  taskId?: string;
  stage?: "queued" | "searching" | "reading" | "synthesizing" | "done" | "failed" | "cancelled";
  progress?: number;
  sources?: Source[];
  findings?: string[];
  synthesis?: string | null;
  error?: string | null;
}

const RUNNING = new Set(["queued", "searching", "reading", "synthesizing"]);

export default function ResearchStar({ payload }: { payload?: Record<string, unknown> | null }): React.ReactElement {
  const { t, num } = useI18n();
  const { callTool } = useWs();
  const p = (payload ?? {}) as ResearchPayload;

  if (!p.question) {
    return (
      <GlassCard deep style={{ padding: "var(--space-5)", inlineSize: "100%", blockSize: "100%", display: "grid", placeItems: "center" }}>
        <span style={{ color: "var(--th-text-4)", fontSize: "13px", textAlign: "center" }}>{t("research.waiting")}</span>
      </GlassCard>
    );
  }

  const stage = p.stage ?? "queued";
  const running = RUNNING.has(stage);
  const pct = Math.round((p.progress ?? 0) * 100);

  return (
    <GlassCard deep style={{ display: "flex", flexDirection: "column", inlineSize: "100%", blockSize: "100%", minBlockSize: "360px" }}>
      <header style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", padding: "var(--space-3) var(--space-4)", borderBlockEnd: "1px solid var(--th-border)" }}>
        <span aria-hidden style={{ color: "var(--th-gold)" }}>✦</span>
        <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", letterSpacing: "var(--tracking-overline)", color: "var(--th-text-4)" }}>ALDEBARAN · RESEARCH</span>
      </header>

      <div className="th-scroll" style={{ flex: 1, minBlockSize: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: "var(--space-3)", padding: "var(--space-4)" }}>
        <h3 style={{ margin: 0, fontSize: "15px", fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.5 }}>{p.question}</h3>

      {/* Stage + progress */}
      <div style={{ display: "flex", alignItems: "center", gap: "var(--space-3)" }}>
        <span style={{ fontSize: "12px", color: stage === "failed" ? "var(--th-error-hi)" : "var(--th-mist)" }}>
          {t(`research.stage.${stage}`)}{running && "…"}
        </span>
        {running && <span style={{ fontFamily: "var(--th-mono)", fontSize: "10px", color: "var(--th-text-4)" }}>{num(pct)}%</span>}
      </div>
      {running && (
        <div style={{ height: "3px", borderRadius: "3px", background: "var(--th-well)", overflow: "hidden" }}>
          <div style={{ height: "100%", width: `${pct}%`, background: "var(--th-gold)", transition: "width var(--th-slow) var(--th-expo)" }} />
        </div>
      )}

      {p.error && <div style={{ color: "var(--th-error-hi)", fontSize: "12px" }} dir="ltr">{p.error}</div>}

      {/* Sources */}
      {p.sources && p.sources.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          <span style={{ fontFamily: "var(--th-mono)", fontSize: "9.5px", letterSpacing: ".16em", color: "var(--th-text-4)" }}>{t("research.sources")}</span>
          {p.sources.map((s, i) => {
            let host = s.url;
            try { host = new URL(s.url).hostname; } catch { /* keep */ }
            return (
              <a key={i} href={s.url} target="_blank" rel="noreferrer" style={{ display: "flex", alignItems: "center", gap: "var(--space-2)", fontSize: "12px", color: "var(--th-link)", textDecoration: "none" }}>
                <span aria-hidden style={{ color: s.read ? "var(--th-success-hi)" : "var(--th-text-4)", flexShrink: 0 }}>{s.read ? "✓" : "○"}</span>
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
                <span dir="ltr" style={{ marginInlineStart: "auto", fontFamily: "var(--th-mono)", fontSize: "9.5px", color: "var(--th-text-4)", flexShrink: 0 }}>{host}</span>
              </a>
            );
          })}
        </div>
      )}

      {/* Synthesis */}
      {p.synthesis && (
        <div style={{ borderTop: "1px solid var(--th-border)", paddingTop: "var(--space-3)", fontSize: "13px", lineHeight: 1.8 }}>
          <MarkdownLite text={p.synthesis} />
        </div>
      )}

      {/* Cancel */}
      {running && p.taskId && (
        <button type="button" onClick={() => void callTool("cancel_research", { id: p.taskId })} className="th-interactive"
          style={{ alignSelf: "flex-start", marginTop: "auto", background: "transparent", border: "1px solid var(--th-border)", borderRadius: "var(--radius-sm)", color: "var(--th-text-3)", padding: "4px 12px", fontSize: "12px", cursor: "pointer" }}>
          {t("research.cancel")}
        </button>
      )}
      </div>
    </GlassCard>
  );
}
