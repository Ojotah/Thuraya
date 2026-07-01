// Phase 0 walking-skeleton client: a text box over WebSocket. Sends one message, renders
// the streamed tool-result envelopes and the final text display, then exits. The real PWA
// (Sky Shell, perception, widgets) arrives in Phase 4+. Deliberately tiny.
import WebSocket from "ws";
import type { StreamEvent, ToolResult } from "@thuraya/shared";

export interface ClientResult {
  finalText: string;
  toolResults: ToolResult[];
}

export function ask(url: string, text: string, log: (m: string) => void = console.log): Promise<ClientResult> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const toolResults: ToolResult[] = [];
    let finalText = "";

    ws.on("open", () => {
      log(`\x1b[2m→ (text) ${text}\x1b[0m`);
      ws.send(JSON.stringify({ type: "chat", text, modality: "text" }));
    });

    ws.on("message", (buf) => {
      const ev = JSON.parse(buf.toString()) as StreamEvent;
      if (ev.event === "update") {
        const tr = (ev.payload as { toolResult?: ToolResult }).toolResult;
        if (tr) {
          toolResults.push(tr);
          const label = tr.ok ? "\x1b[32m✓\x1b[0m" : "\x1b[31m✗\x1b[0m";
          log(`  ${label} [${tr.tier}] tool result (${tr.display.kind}): ${JSON.stringify(tr.content)}`);
        }
      } else if (ev.event === "done") {
        finalText = (ev.payload as { text?: string }).text ?? "";
        log(`\x1b[36m💬 ${finalText}\x1b[0m`);
        ws.close();
        resolve({ finalText, toolResults });
      } else if (ev.event === "error") {
        const m = (ev.payload as { message?: string }).message ?? "unknown error";
        ws.close();
        reject(new Error(m));
      }
    });

    ws.on("error", reject);
  });
}

// Direct CLI usage: node --import tsx client/src/cli.ts "your message" [ws-url]
if (import.meta.url === `file://${process.argv[1]}`) {
  const text = process.argv[2] ?? "Say hello and report my system info.";
  const url = process.argv[3] ?? process.env.THURAYA_WS ?? "ws://127.0.0.1:8790";
  ask(url, text)
    .then(() => process.exit(0))
    .catch((e) => {
      console.error("client error:", e.message);
      process.exit(1);
    });
}
