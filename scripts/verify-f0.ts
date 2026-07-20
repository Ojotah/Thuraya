import { NodeSqliteStorage } from "../daemon/src/storage/node-sqlite.ts";
// FOUNDATION SUITE (renamed from verify-p0.ts). "Phase" numbers below use the SUPERSEDED
// pre-2026-07 P0–P16 numbering; under THURAYA-PLAN.md's 7-phase plan these are foundation
// checks that must stay green. The new plan's per-phase harnesses live in verify-p1..p7.ts.
// Phase 0 acceptance-criteria harness (§17.1, P0 row). Runs each criterion against live
// code and prints the evidence. Exits non-zero if any criterion fails.
//
//   1. send() returns text + tool calls from >=2 providers chosen PURELY by config.
//   2. a malformed tool call is caught by schema validation and auto-retried.
//   3. per-model capability flags (vision/stream) are reported.
//   4. the walking skeleton round-trips end to end.
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { startMockProvider } from "./mock-provider.ts";
import { loadConfig } from "../daemon/src/config.ts";
import { buildAdapter, reportCapabilities } from "../daemon/src/model/providers.ts";
import { buildRuntime, startWsServer } from "../daemon/src/daemon.ts";
import { sendReliable, type AttemptInfo } from "../daemon/src/model/reliability.ts";
import { runTurn } from "../daemon/src/orchestrator.ts";
import { VisionUnsupportedError } from "../daemon/src/model/types.ts";
import { ask } from "../client/src/cli.ts";
import { assertToolResult } from "@thuraya/shared";

const here = dirname(fileURLToPath(import.meta.url));
const cfgDir = resolve(here, "..", "config");
const cfgPath = (n: string) => resolve(cfgDir, n);

const results: Array<{ name: string; pass: boolean; note: string }> = [];
function record(name: string, pass: boolean, note = "") {
  results.push({ name, pass, note });
  console.log(`${pass ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"} — ${name}${note ? `  (${note})` : ""}`);
}
function h(title: string) {
  console.log(`\n\x1b[1m\x1b[36m### ${title}\x1b[0m`);
}

async function main() {
  console.log("\x1b[1m===== Thuraya Phase 0 — Acceptance Criteria Verification =====\x1b[0m");

  // Two offline providers stand in for two real providers.
  const alpha = await startMockProvider({ port: 8801 });
  const beta = await startMockProvider({ port: 8802 });

  // A single runtime (provider A) gives us the model-agnostic tool definitions + MCP tools.
  process.env.THURAYA_CONFIG = cfgPath("demo.provider-a.json");
  const runtimeA = await buildRuntime(loadConfig(cfgPath("demo.provider-a.json")), { log: () => {}, storage: new NodeSqliteStorage() });
  const toolDefs = runtimeA.registry.defs();

  // ---------------------------------------------------------------------------
  h("Criterion 1 — send() returns text + tool calls from ≥2 providers, config-only switch");
  {
    const cfgA = loadConfig(cfgPath("demo.provider-a.json"));
    const cfgB = loadConfig(cfgPath("demo.provider-b.json"));
    console.log(`config A model.chat = ${cfgA.model.chat}`);
    console.log(`config B model.chat = ${cfgB.model.chat}`);
    console.log("(the ONLY difference is the config file — buildAdapter/send code is identical)\n");

    const adapterA = buildAdapter(cfgA, "chat"); // IDENTICAL construction path...
    const adapterB = buildAdapter(cfgB, "chat"); // ...only the config differs.

    // Direct send(): show the raw { text, toolCalls } return for each provider.
    const msg = [{ role: "user" as const, content: "Echo 'hi' and report my system info." }];
    const rawA = await adapterA.send(msg, toolDefs);
    const rawB = await adapterB.send(msg, toolDefs);
    console.log(`send() @ ${adapterA.modelId} -> toolCalls=[${rawA.toolCalls.map((c) => c.name).join(", ")}] finish=${rawA.finishReason}`);
    console.log(`send() @ ${adapterB.modelId} -> toolCalls=[${rawB.toolCalls.map((c) => c.name).join(", ")}] finish=${rawB.finishReason}`);

    // Full turn: show the final TEXT each provider produces after tools run.
    const turnA = await runTurn({ text: "Echo 'hi' and report my system info." }, { adapter: adapterA, registry: runtimeA.registry });
    const turnB = await runTurn({ text: "Echo 'hi' and report my system info." }, { adapter: adapterB, registry: runtimeA.registry });
    console.log(`\nfull turn @ ${adapterA.modelId}: text="${turnA.finalText}" (${turnA.toolResults.length} tool results)`);
    console.log(`full turn @ ${adapterB.modelId}: text="${turnB.finalText}" (${turnB.toolResults.length} tool results)`);

    const ok =
      rawA.toolCalls.length > 0 && rawB.toolCalls.length > 0 &&
      turnA.finalText.length > 0 && turnB.finalText.length > 0 &&
      turnA.toolResults.length > 0 && turnB.toolResults.length > 0 &&
      adapterA.modelId !== adapterB.modelId;
    record("Criterion 1: text + tool calls from 2 config-selected providers", ok, `${adapterA.modelId} & ${adapterB.modelId}`);

    // Bonus: prove a THIRD provider kind (real Anthropic) is config-selectable with no code change.
    const cfgAnthropic = loadConfig(cfgPath("../config/thuraya.config.json")); // canonical -> anthropic/*
    const adapterC = buildAdapter(cfgAnthropic, "chat");
    console.log(`\ncanonical config selects a 3rd provider kind with zero code change: ${adapterC.modelId}`);
    if (process.env.ANTHROPIC_API_KEY) {
      try {
        const live = await adapterC.send([{ role: "user", content: "Reply with the single word: ok" }], []);
        console.log(`  live Anthropic send() -> text="${live.text.slice(0, 40)}"`);
      } catch (e) {
        console.log(`  live Anthropic call attempted but errored: ${(e as Error).message.slice(0, 80)}`);
      }
    } else {
      console.log("  (live Anthropic call skipped — no ANTHROPIC_API_KEY; provider is wired & config-selectable)");
    }
  }

  // ---------------------------------------------------------------------------
  h("Criterion 2 — malformed tool call caught by schema validation and auto-retried");
  {
    const cfgFlaky = loadConfig(cfgPath("demo.flaky.json"));
    console.log(`flaky model (from config) = ${cfgFlaky.model.chat} (toolReliability=low)`);
    const adapter = buildAdapter(cfgFlaky, "chat");
    const attempts: AttemptInfo[] = [];
    const result = await sendReliable(
      adapter,
      [{ role: "user", content: "report my system info" }],
      toolDefs,
      undefined,
      { onAttempt: (a) => attempts.push(a) },
    );
    for (const a of attempts) {
      if (a.invalid.length > 0) {
        console.log(`  attempt ${a.attempt}: REJECTED malformed call -> ${a.invalid.map((i) => `${i.name}: ${i.errors}`).join("; ")}  (re-prompting)`);
      } else {
        console.log(`  attempt ${a.attempt}: ACCEPTED ${a.toolCalls} valid tool call(s)`);
      }
    }
    const caughtThenRecovered =
      attempts.some((a) => a.invalid.length > 0) && attempts.some((a) => a.accepted && a.toolCalls > 0) && result.toolCalls.length > 0;
    record("Criterion 2: malformed tool call caught + auto-retried to a valid call", caughtThenRecovered, `${attempts.length} attempts`);
  }

  // ---------------------------------------------------------------------------
  h("Criterion 3 — per-model capability flags (vision/stream) reported + graceful degrade");
  {
    const canonical = loadConfig(cfgPath("../config/thuraya.config.json"));
    const caps = reportCapabilities(canonical);
    console.log("reported capability flags (from config, per model):");
    for (const [id, c] of Object.entries(caps)) {
      console.log(`  ${id.padEnd(38)} vision=${String(c.vision).padEnd(5)} streaming=${String(c.streaming).padEnd(5)} toolReliability=${c.toolReliability}`);
    }
    const allReported = Object.values(caps).every(
      (c) => typeof c.vision === "boolean" && typeof c.streaming === "boolean" && ["high", "medium", "low"].includes(c.toolReliability),
    );

    // Vision PATH exercised offline: image -> a vision-capable model succeeds; a text-only model degrades.
    const pngB64 =
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const image = { mediaType: "image/png", data: pngB64 };

    const visionAdapter = buildAdapter(loadConfig(cfgPath("demo.provider-a.json")), "chat"); // alpha, vision=true
    const visionResult = await visionAdapter.send([{ role: "user", content: "What is in this image?" }], [], [image]);
    console.log(`\nvision path @ ${visionAdapter.modelId} (vision=true): send(images) -> "${visionResult.text}"`);

    const textOnly = buildAdapter(loadConfig(cfgPath("demo.provider-b.json")), "chat"); // beta, vision=false
    let degraded = false;
    try {
      await textOnly.send([{ role: "user", content: "What is in this image?" }], [], [image]);
    } catch (e) {
      degraded = e instanceof VisionUnsupportedError;
      console.log(`vision path @ ${textOnly.modelId} (vision=false): gracefully degraded -> ${(e as Error).name}`);
    }

    const ok = allReported && visionResult.text.includes("VISION_OK") && degraded;
    record("Criterion 3: capability flags reported + vision path works / degrades by flag", ok);
  }

  // ---------------------------------------------------------------------------
  h("Criterion 4 — walking skeleton round-trips end to end (client -WS-> daemon -> tools -> envelope)");
  {
    const wss = startWsServer(runtimeA.deps, 8790);
    const collected: string[] = [];
    const r = await ask("ws://127.0.0.1:8790", "Echo 'hello' and report my system info.", (m) => collected.push(m));
    await new Promise<void>((res) => wss.close(() => res()));

    // Every envelope re-validated against the frozen contract as independent evidence.
    let allValid = true;
    for (const tr of r.toolResults) {
      try {
        assertToolResult(tr);
      } catch {
        allValid = false;
      }
    }
    const usedNodeTool = r.toolResults.some((t) => t.toolCallId.includes("echo"));
    const usedMcpTool = r.toolResults.some((t) => t.toolCallId.includes("sys"));
    console.log(`  tool-result envelopes: ${r.toolResults.length} (Node echo=${usedNodeTool}, Python MCP system_info=${usedMcpTool})`);
    console.log(`  all envelopes valid against frozen contract: ${allValid}`);
    console.log(`  final text display: "${r.finalText}"`);
    const ok = r.toolResults.length >= 2 && r.finalText.length > 0 && allValid && usedNodeTool && usedMcpTool;
    record("Criterion 4: walking skeleton round-trips end to end", ok);
  }

  // ---------------------------------------------------------------------------
  await runtimeA.close();
  await new Promise<void>((r) => alpha.close(() => r()));
  await new Promise<void>((r) => beta.close(() => r()));

  console.log("\n\x1b[1m===== SUMMARY =====\x1b[0m");
  for (const r of results) console.log(`  ${r.pass ? "\x1b[32m✓\x1b[0m" : "\x1b[31m✗\x1b[0m"} ${r.name}`);
  const allPass = results.every((r) => r.pass);
  console.log(allPass ? "\n\x1b[32m\x1b[1mALL PHASE 0 CRITERIA PASS.\x1b[0m" : "\n\x1b[31m\x1b[1mSOME CRITERIA FAILED.\x1b[0m");
  return allPass;
}

const guard = setTimeout(() => {
  console.error("\x1b[31mVerification timed out.\x1b[0m");
  process.exit(1);
}, 90_000);

main()
  .then((ok) => {
    clearTimeout(guard);
    process.exit(ok ? 0 : 1);
  })
  .catch((e) => {
    clearTimeout(guard);
    console.error("\x1b[31mVerification crashed:\x1b[0m", e);
    process.exit(1);
  });
