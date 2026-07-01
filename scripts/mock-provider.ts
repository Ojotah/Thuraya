// A deterministic, offline OpenAI-compatible provider (a test double). It implements the
// real wire protocol the Vercel AI SDK speaks (POST /v1/chat/completions), so switching to
// it exercises the GENUINE adapter codepath — tool-calls, corrective retries, and the
// vision path — with no API key and no network. Two instances on two ports stand in for
// two distinct providers, proving "switch provider purely by config, no code change".
import http from "node:http";

// Kept in sync with daemon/src/model/reliability.ts CORRECTION_MARKER (black-box on purpose).
const CORRECTION_MARKER = "TOOL_SCHEMA_VALIDATION_ERROR";

type OAIMessage = { role: string; content: unknown; tool_calls?: unknown };

function textOf(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((p) => p && typeof p === "object" && (p as { type?: string }).type === "text")
      .map((p) => (p as { text?: string }).text ?? "")
      .join(" ");
  }
  return "";
}

function countImages(messages: OAIMessage[]): number {
  let n = 0;
  for (const m of messages) {
    if (Array.isArray(m.content)) {
      for (const p of m.content) {
        if (p && typeof p === "object" && (p as { type?: string }).type === "image_url") n++;
      }
    }
  }
  return n;
}

function toolCallMessage(name: string, args: object) {
  return {
    role: "assistant",
    content: null,
    tool_calls: [{ id: `call_${name}`, type: "function", function: { name, arguments: JSON.stringify(args) } }],
  };
}

function completion(model: string, message: object, finish: string) {
  return {
    id: "chatcmpl-mock",
    object: "chat.completion",
    created: 1,
    model,
    choices: [{ index: 0, message, finish_reason: finish }],
    usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
  };
}

function decide(model: string, messages: OAIMessage[]) {
  const images = countImages(messages);
  const hasToolResult = messages.some((m) => m.role === "tool");
  const sawCorrection = messages.some((m) => m.role === "user" && textOf(m.content).includes(CORRECTION_MARKER));
  const userText = textOf([...messages].reverse().find((m) => m.role === "user")?.content ?? "");

  // Vision path: image present, no tools in flight -> describe it (proves send(images) works offline).
  if (images > 0 && !hasToolResult) {
    return completion(model, { role: "assistant", content: `VISION_OK: received ${images} image(s).` }, "stop");
  }

  // Flaky model: emit a malformed tool call first, then a valid one after the correction turn.
  if (model.includes("flaky")) {
    if (hasToolResult) {
      return completion(model, { role: "assistant", content: "Done (flaky model recovered): system info retrieved." }, "stop");
    }
    if (!sawCorrection) {
      // INVALID: `verbose` must be boolean per schema; send a string to trip validation.
      return completion(model, toolCallMessage("system_info", { verbose: "yes-please" as unknown as boolean }), "tool_calls");
    }
    return completion(model, toolCallMessage("system_info", { verbose: false }), "tool_calls");
  }

  // Manual/browser-testing hook ONLY (used by scripts/dev-p4-daemon.ts + a human in the
  // client UI to exercise the real confirm round trip against a destructive tool without a
  // live reasoning model): "TRIGGER_DELETE_FILE:<path>" -> call delete_file(path).
  const deleteMatch = userText.match(/TRIGGER_DELETE_FILE:(\S+)/);
  if (deleteMatch && !hasToolResult) {
    return completion(model, toolCallMessage("delete_file", { path: deleteMatch[1] }), "tool_calls");
  }
  if (deleteMatch && hasToolResult) {
    return completion(model, { role: "assistant", content: `[${model}] delete_file call completed.` }, "stop");
  }

  // Normal models: first turn calls BOTH a Node tool (echo) and a Python MCP tool
  // (system_info); after results return, summarize in plain text.
  if (!hasToolResult) {
    return completion(
      model,
      {
        role: "assistant",
        content: null,
        tool_calls: [
          { id: "call_echo", type: "function", function: { name: "echo", arguments: JSON.stringify({ message: userText || "hello from Thuraya" }) } },
          { id: "call_sys", type: "function", function: { name: "system_info", arguments: JSON.stringify({ verbose: true }) } },
        ],
      },
      "tool_calls",
    );
  }
  return completion(model, { role: "assistant", content: `[${model}] Tools ran successfully; your system info and echo were retrieved.` }, "stop");
}

export function startMockProvider(opts: { port: number; host?: string }): Promise<http.Server> {
  const host = opts.host ?? "127.0.0.1";
  const server = http.createServer((req, res) => {
    if (!req.url?.endsWith("/chat/completions")) {
      res.statusCode = 404;
      res.end("not found");
      return;
    }
    let buf = "";
    req.on("data", (c) => (buf += c));
    req.on("end", () => {
      let body: { model?: string; messages?: OAIMessage[] };
      try {
        body = JSON.parse(buf || "{}");
      } catch {
        res.statusCode = 400;
        res.end("bad json");
        return;
      }
      const payload = decide(body.model ?? "mock", body.messages ?? []);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(payload));
    });
  });
  return new Promise((resolve) => server.listen(opts.port, host, () => resolve(server)));
}

// CLI: node --import tsx scripts/mock-provider.ts <port>
if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.argv[2] ?? 8801);
  startMockProvider({ port }).then(() => console.error(`[mock-provider] listening on :${port}`));
}
