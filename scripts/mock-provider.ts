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

/**
 * Read the star ids the daemon fed back in the SYSTEM message's sky-context block (Phase 1).
 * The mock can only address a star if the daemon really fed the sky state back into the model
 * call — which is exactly what verify:p1 uses this to prove.
 */
function starIdsFromContext(messages: OAIMessage[]): Array<{ id: string; kind: string; state: string }> {
  const system = textOf(messages.find((m) => m.role === "system")?.content ?? "");
  const out: Array<{ id: string; kind: string; state: string }> = [];
  for (const m of system.matchAll(/- starId=(st-[a-z0-9]+) kind=(\w+) state=(\w+)/g)) {
    out.push({ id: m[1], kind: m[2], state: m[3] });
  }
  return out;
}

function decide(model: string, messages: OAIMessage[]) {
  const images = countImages(messages);
  const hasToolResult = messages.some((m) => m.role === "tool");
  const sawCorrection = messages.some((m) => m.role === "user" && textOf(m.content).includes(CORRECTION_MARKER));
  const userText = textOf([...messages].reverse().find((m) => m.role === "user")?.content ?? "");

  // ── Phase 1: deterministic star-lifecycle scenarios (the model lights the stars) ──
  // Trigger phrases are specific enough that no pre-Phase-1 harness prompt matches them.
  // Keyed on the last NON-correction user message: with sky history fed back (Phase 1),
  // earlier requests are also user messages, and a corrective retry appends one more.
  const lastRealUser = textOf(
    [...messages].reverse().find((m) => m.role === "user" && !textOf(m.content).includes(CORRECTION_MARKER))?.content ?? "",
  );
  // The empty-sky CTA ("Light the first star" / "أضيئي أول نجمة"): the MODEL decides — it
  // lights a chat star so the conversation has a home. Mirrors what a live model does.
  if (/light the first star|أضيئي أول نجمة/i.test(lastRealUser)) {
    if (hasToolResult) {
      return completion(model, { role: "assistant", content: "The first star is lit — speak or type, and I'll open what you need. ✦" }, "stop");
    }
    return completion(
      model,
      toolCallMessage("open_star", { kind: "chat", title: "Thuraya", reason: "the user asked to light the first star — a conversation star" }),
      "tool_calls",
    );
  }

  // ── Phase 2: elicit-before-work — an AMBIGUOUS request asks ONE question first ──
  // "Open something for me" names no star: the model must call elicit, then open the star
  // the ANSWER names. Three rounds: elicit -> open_star(answer) -> final text.
  if (/open something for me|افتحي شيئًا لي|افتحي شيئا لي/i.test(lastRealUser)) {
    const toolTexts = messages.filter((m) => m.role === "tool").map((m) => textOf(m.content));
    const opened = toolTexts.some((t) => t.includes('"starId"'));
    const answered = toolTexts.find((t) => t.includes('"unanswered"'));
    if (opened) {
      return completion(model, { role: "assistant", content: "ELICITED_STAR_OPENED: opened what you chose. ✦" }, "stop");
    }
    if (answered) {
      const unanswered = answered.includes('"unanswered":true');
      if (unanswered) {
        // Fail-closed contract: no invented answer — the conservative reading is to NOT open.
        return completion(model, { role: "assistant", content: "ELICIT_UNANSWERED: you didn't answer, so I opened nothing. Ask again when ready." }, "stop");
      }
      const kind = /plan/i.test(answered) ? "plan" : "status";
      return completion(
        model,
        toolCallMessage("open_star", { kind, title: kind === "plan" ? "Weekend plan" : "System status", reason: "opened per the elicited answer" }),
        "tool_calls",
      );
    }
    return completion(
      model,
      toolCallMessage("elicit", {
        question: "Which star should I open?",
        options: ["status", "plan"],
        reason: "the request does not say what to open",
      }),
      "tool_calls",
    );
  }

  // ── Phase 2: an ARABIC request opens the correct star; the reply carries think-tags +
  // markdown ON PURPOSE so the voice path must strip them before speaking (verify:p2). ──
  if (/نجمة الحالة/.test(lastRealUser)) {
    if (hasToolResult) {
      return completion(
        model,
        {
          role: "assistant",
          content:
            "<think>طلب المستخدم حالة النظام — فتحتُ نجمة الحالة، لا داعي لسؤال.</think>" +
            "أضأتُ **نجمة الحالة** ✦\n\n```js\nconsole.log(\"vitals\");\n```\n- كل الأنظمة تعمل",
        },
        "stop",
      );
    }
    return completion(
      model,
      toolCallMessage("open_star", { kind: "status", title: "حالة النظام", payload: { widget: "vitals" }, reason: "طلب المستخدم حالة النظام" }),
      "tool_calls",
    );
  }

  const starTrigger =
    /\b(status star|plan star|update the plan|close the plan|collapse the plan|reopen the plan|STAR_BAD_KIND)\b/i.exec(lastRealUser)?.[0];
  if (starTrigger) {
    if (hasToolResult) {
      return completion(model, { role: "assistant", content: `Star action complete (${starTrigger.toLowerCase()}).` }, "stop");
    }
    const t = starTrigger.toLowerCase();
    const known = starIdsFromContext(messages);
    const plan = known.find((s) => s.kind === "plan") ?? known[0];
    if (t === "star_bad_kind") {
      // INVALID on purpose: "disco-ball" is not in the frozen star-kind catalog. The
      // reliability wrapper must reject this against open_star's schema and re-prompt;
      // after the correction turn we emit a valid call.
      if (!sawCorrection) return completion(model, toolCallMessage("open_star", { kind: "disco-ball", title: "Nope" }), "tool_calls");
      return completion(model, toolCallMessage("open_star", { kind: "widget", title: "Recovered widget", reason: "corrected after schema rejection" }), "tool_calls");
    }
    if (t === "status star") {
      return completion(model, toolCallMessage("open_star", { kind: "status", title: "System status", payload: { widget: "vitals" }, reason: "user asked for system status" }), "tool_calls");
    }
    if (t === "plan star") {
      return completion(model, toolCallMessage("open_star", { kind: "plan", title: "Weekend plan", payload: { steps: ["book tickets"], done: 0 }, reason: "user wants to plan" }), "tool_calls");
    }
    if (t === "update the plan" && plan) {
      return completion(model, toolCallMessage("update_star", { starId: plan.id, payload: { steps: ["book tickets", "pack bags"], done: 1 }, reason: "plan evolved" }), "tool_calls");
    }
    if (t === "close the plan" && plan) {
      return completion(model, toolCallMessage("close_star", { starId: plan.id, reason: "user finished planning" }), "tool_calls");
    }
    if (t === "collapse the plan" && plan) {
      return completion(model, toolCallMessage("collapse_star", { starId: plan.id, reason: "no longer needed this session" }), "tool_calls");
    }
    if (t === "reopen the plan" && plan) {
      return completion(model, toolCallMessage("reopen_star", { starId: plan.id, reason: "user wants it back" }), "tool_calls");
    }
    // A star was addressed but the sky context contains none — say so (proves isolation).
    return completion(model, { role: "assistant", content: "NO_STAR_IN_CONTEXT: this sky has no such star." }, "stop");
  }

  // ── Phase 3: a MODEL-DECIDED multi-step developer task inside stars (§5 Phase 3 Done-when). ──
  // "run the dev task on <file>": explore (grep) → open a plan star → edit the file (gated diff) →
  // run code to verify the change → update the plan → done. The step is derived from how many
  // tool-call turns have already happened, so the sequence is deterministic across rounds.
  const devTask = /run the dev task on (\S+)/i.exec(lastRealUser);
  if (devTask) {
    const file = devTask[1];
    const dir = file.replace(/\/[^/]+$/, "") || ".";
    const step = messages.filter((m) => m.role === "assistant" && Array.isArray(m.tool_calls)).length;
    // The plan star was opened THIS turn, so it is not yet in the system context block (that is
    // rebuilt only next turn). Recover its id from the open_star tool RESULT the daemon fed back.
    let planId: string | undefined;
    for (const m of messages) {
      if (m.role !== "tool") continue;
      const mt = textOf(m.content);
      const pm = mt.match(/"kind":"plan"[^}]*"starId":"(st-[a-z0-9-]+)"|"starId":"(st-[a-z0-9-]+)"[^}]*"kind":"plan"/);
      if (pm) planId = pm[1] ?? pm[2];
    }
    const plan = planId ? { id: planId } : starIdsFromContext(messages).find((s) => s.kind === "plan");
    if (step === 0) {
      return completion(
        model,
        {
          role: "assistant",
          content: null,
          tool_calls: [
            { id: "call_plan", type: "function", function: { name: "open_star", arguments: JSON.stringify({ kind: "plan", title: "Fix greeting", payload: { steps: ["find the greeting", "change it", "verify"], done: 0 }, reason: "multi-step dev task" }) } },
            { id: "call_grep", type: "function", function: { name: "grep_files", arguments: JSON.stringify({ pattern: "hello", path: dir }) } },
          ],
        },
        "tool_calls",
      );
    }
    if (step === 1) {
      return completion(model, toolCallMessage("edit_file", { path: file, old_string: "hello", new_string: "bonjour" }), "tool_calls");
    }
    if (step === 2) {
      // Verify by running code that re-reads the file (system-tier, gated) — the command surface.
      const calls: object[] = [
        { id: "call_verify", type: "function", function: { name: "run_code", arguments: JSON.stringify({ language: "python", code: `print(open(${JSON.stringify(file)}).read())` }) } },
      ];
      if (plan) calls.push({ id: "call_upd", type: "function", function: { name: "update_star", arguments: JSON.stringify({ starId: plan.id, payload: { steps: ["find the greeting", "change it", "verify"], done: 3 }, reason: "task complete" }) } });
      return completion(model, { role: "assistant", content: null, tool_calls: calls }, "tool_calls");
    }
    return completion(model, { role: "assistant", content: "DEV_TASK_DONE: found the greeting, changed hello→bonjour, and verified it. ✦" }, "stop");
  }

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

  // Manual/browser-testing hook ONLY (used by scripts/dev-daemon.ts + a human in the
  // client UI to exercise the real confirm round trip against a destructive tool without a
  // live reasoning model): "TRIGGER_DELETE_FILE:<path>" -> call delete_file(path).
  const deleteMatch = userText.match(/TRIGGER_DELETE_FILE:(\S+)/);
  if (deleteMatch && !hasToolResult) {
    return completion(model, toolCallMessage("delete_file", { path: deleteMatch[1] }), "tool_calls");
  }
  if (deleteMatch && hasToolResult) {
    return completion(model, { role: "assistant", content: `[${model}] delete_file call completed.` }, "stop");
  }

  // Deterministic hook for the Phase 1 taint-marker check: read a file (an untrusted source).
  const readMatch = userText.match(/TRIGGER_READ_FILE:(\S+)/);
  if (readMatch && !hasToolResult) {
    return completion(model, toolCallMessage("read_file", { path: readMatch[1] }), "tool_calls");
  }
  if (readMatch && hasToolResult) {
    return completion(model, { role: "assistant", content: `[${model}] read_file call completed.` }, "stop");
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
