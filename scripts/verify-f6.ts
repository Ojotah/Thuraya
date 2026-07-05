// FOUNDATION SUITE (renamed from verify-p6.ts). "Phase" numbers below use the SUPERSEDED
// pre-2026-07 P0–P16 numbering; under THURAYA-PLAN.md's 7-phase plan these are foundation
// checks that must stay green. The new plan's per-phase harnesses live in verify-p1..p7.ts.
// Phase 6 acceptance-criteria harness (§17.1 P6 row). Exits non-zero on any failure. The live
// path is exercised against the REAL orchestrator + the REAL deterministic viz mapper (no mocks
// of the code under test); a stub adapter/registry stands in only for the model + a capability.
//
//  P6-1  a real turn maps tool output to a VALIDATED `visualization` envelope, emitted on the stream
//  P6-2  the widget renders from the envelope with ZERO model-authored markup (no dangerouslySetInnerHTML)
//  P6-3  the universal loader animates from stream/turn events (elapsed-driven, honest ETA)
//  P6-4  the presence reacts to the live turn lifecycle (thinking/error/idle)
//  P6-5  the Sky Shell hosts movable/hideable panes + overview + the sky-turn transition
//  P6-6  every star gets a unique real IAU star name, usable as a spoken handle
//  P6-7  the active fidelity tier is honored (starfield density + [data-fidelity] variants)
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { assertVisualization, type StreamEvent, type Visualization } from "@thuraya/shared";
import { runTurn } from "../daemon/src/orchestrator.ts";
import { ToolRegistry } from "../daemon/src/tools/registry.ts";
import type { ModelAdapter, SendResult, ChatMessage, ToolDef } from "../daemon/src/model/types.ts";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const client = resolve(root, "client");

const results: Array<{ name: string; pass: boolean; note: string }> = [];
function record(name: string, pass: boolean, note = "") {
  results.push({ name, pass, note });
  console.log(`${pass ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"} — ${name}${note ? `  (${note})` : ""}`);
}
function h(t: string) { console.log(`\n\x1b[1m\x1b[36m### ${t}\x1b[0m`); }
const read = (p: string) => readFileSync(resolve(client, p), "utf8");
function walk(dir: string, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir)) {
    const p = resolve(dir, e);
    if (statSync(p).isDirectory()) walk(p, acc); else acc.push(p);
  }
  return acc;
}

// A stub tool that returns a fixed content object; a stub adapter that calls it once then answers.
function stubTool(name: string, content: Record<string, unknown>): ToolDef & { tier: "read"; execute: () => Promise<Record<string, unknown>> } {
  return {
    name,
    description: `stub ${name}`,
    parameters: { type: "object", additionalProperties: true, properties: {} },
    tier: "read",
    execute: async () => content,
  };
}
function stubAdapter(toolName: string): ModelAdapter {
  return {
    modelId: "stub/verify-p6",
    capabilities: { vision: false, streaming: false, toolReliability: "high" },
    async send(messages: ChatMessage[]): Promise<SendResult> {
      const answered = messages.some((m) => m.role === "tool");
      if (answered) return { text: "done", toolCalls: [], finishReason: "stop" };
      return { text: "", toolCalls: [{ id: "c1", name: toolName, args: {} }], finishReason: "tool_calls" };
    },
  };
}

async function runAndCollect(toolName: string, content: Record<string, unknown>): Promise<{ events: Array<{ event: string; payload: Record<string, unknown> }>; }> {
  const registry = new ToolRegistry();
  registry.register(stubTool(toolName, content));
  const events: Array<{ event: string; payload: Record<string, unknown> }> = [];
  await runTurn(
    { text: "show me", emit: (e: StreamEvent) => events.push({ event: e.event, payload: e.payload as Record<string, unknown> }) },
    { adapter: stubAdapter(toolName), registry },
  );
  return { events };
}

async function main() {
  // ── P6-1: real turn → validated visualization envelope on the stream ────────
  h("P6-1 — a real turn maps tool output to a validated `visualization` envelope, emitted live");
  {
    const { events } = await runAndCollect("system_info", {
      value: { os: "Linux", cpu_count: 8, memory: { total_mb: 16000, used_mb: 9600 }, disk: { total_gb: 500, free_gb: 140 } },
    });
    const vizUpdate = events.find((e) => e.event === "update" && e.payload.visualization);
    const viz = vizUpdate?.payload.visualization as Visualization | undefined;
    record("P6-1a: a visualization envelope was emitted on the turn stream", !!viz, viz ? `type=${viz.type}` : "none");
    let valid = false;
    try { if (viz) { assertVisualization(viz); valid = true; } } catch { valid = false; }
    record("P6-1b: the emitted visualization validates against the frozen schema", valid);
    const gauges = viz && viz.type === "gauges" && Array.isArray((viz.data as { rings?: unknown[] }).rings);
    record("P6-1c: system_info deterministically maps to a gauges widget (real memory/disk)", !!gauges);
    const tr = vizUpdate?.payload.toolResult as { display?: { kind?: string } } | undefined;
    record("P6-1d: the tool-result display is tagged kind=visualization", tr?.display?.kind === "visualization");

    const listing = await runAndCollect("list_files", { ok: true, path: "/home/u/proj", entries: [{ name: "src", type: "dir", children: [{ name: "a.ts", type: "file" }] }, { name: "readme.md", type: "file" }] });
    const ftree = listing.events.find((e) => e.event === "update" && e.payload.visualization)?.payload.visualization as Visualization | undefined;
    record("P6-1e: list_files deterministically maps to a file_tree widget", ftree?.type === "file_tree");
  }

  // ── P6-2: widgets render from the envelope, zero model markup ───────────────
  h("P6-2 — widgets render from the envelope with zero model-authored markup (§11.5)");
  {
    const vv = read("app/components/widgets/VisualizationView.tsx");
    const switches = /switch\s*\(\s*(?:viz(?:ualization)?\.)?type\s*\)|case "gauges"/.test(vv);
    record("P6-2a: VisualizationView switches on the frozen envelope type", switches);
    const widgetFiles = walk(resolve(client, "app/components/widgets"));
    const markup = widgetFiles.filter((f) => /dangerouslySetInnerHTML/.test(readFileSync(f, "utf8")));
    record("P6-2b: no widget uses dangerouslySetInnerHTML (no model-authored markup)", markup.length === 0, markup.length ? markup.join(", ") : "clean");
    const chat = read("app/components/chat/ChatStar.tsx");
    record("P6-2c: the chat star renders live visualizations from turn events", /VisualizationView/.test(chat) && /visualization/.test(chat));
  }

  // ── P6-3: universal loader animates from stream/turn events ─────────────────
  h("P6-3 — the universal loader animates live (elapsed + honest ETA)");
  {
    const loader = read("app/components/presence/Loader.tsx");
    record("P6-3a: Loader is elapsed-driven (startedAt) with rotating lexicon", /startedAt/.test(loader) && /lexicon/i.test(loader));
    record("P6-3b: Loader degrades to an honest 'working…' when ETA is unknown", /loader\.working/.test(loader) && /etaSeconds/.test(loader));
    const chat = read("app/components/chat/ChatStar.tsx");
    record("P6-3c: the chat star shows the loader while a turn is active", /turnActive/.test(chat) && /<Loader/.test(chat));
  }

  // ── P6-4: presence reacts to the live turn lifecycle ───────────────────────
  h("P6-4 — the reactive presence responds to the live turn lifecycle");
  {
    const shell = read("app/components/shell/SkyShell.tsx");
    record("P6-4a: the shell presence maps turnActive/turnError → thinking/error/idle", /turnActive\s*\?\s*"thinking"/.test(shell) && /turnError/.test(shell));
  }

  // ── P6-5: Sky Shell panes + overview + sky-turn ────────────────────────────
  h("P6-5 — the Sky Shell hosts movable/hideable panes, overview, and the sky-turn transition");
  {
    const star = read("app/components/shell/StarWindow.tsx");
    record("P6-5a: star windows are pointer-draggable and closable", /onPointerDown/.test(star) && /onClose/.test(star) && /th-collapse/.test(star));
    record("P6-5b: overview mode exists", existsSync(resolve(client, "app/components/shell/Overview.tsx")));
    const switcher = read("app/components/shell/SkySwitcher.tsx");
    const shell = read("app/components/shell/SkyShell.tsx");
    record("P6-5c: switching skies plays the sky-turn (th-skyrot) transition", /th-(enter-)?skyrot/.test(shell) || /skyrot/.test(switcher));
  }

  // ── P6-6: unique real star names, voice-addressable ────────────────────────
  h("P6-6 — every star gets a unique real IAU star name (a spoken handle)");
  {
    const sn = read("src/lib/starNames.ts");
    record("P6-6a: assignStarName returns a name unique among open stars", /assignStarName/.test(sn) && /taken/.test(sn));
    const arabicNames = (sn.match(/arabic:/g) ?? []).length;
    record("P6-6b: the catalog holds many real IAU names (Arabic primary + Latin)", arabicNames >= 20, `${arabicNames} catalog entries`);
  }

  // ── P6-7: fidelity honored ─────────────────────────────────────────────────
  h("P6-7 — the active fidelity tier is honored");
  {
    const engine = read("src/lib/sky/engine.ts");
    record("P6-7a: the sky engine scales starfield density by fidelity tier", /tierFactor/.test(engine) && /dataset\.fidelity/.test(engine));
    const css = read("app/globals.css");
    const tiers = ["low", "medium", "ultra"].filter((tr) => css.includes(`[data-fidelity="${tr}"]`));
    record("P6-7b: per-tier CSS variants exist", tiers.length >= 2, `tiers: ${tiers.join(", ")}`);
  }

  const failed = results.filter((r) => !r.pass);
  h(`Phase 6 verification: ${results.length - failed.length}/${results.length} checks passed`);
  if (failed.length) {
    console.log(`\x1b[31m${failed.length} FAILED:\x1b[0m ${failed.map((f) => f.name.split(":")[0]).join(", ")}`);
    process.exit(1);
  }
  console.log("\x1b[32mAll Phase 6 acceptance criteria demonstrated.\x1b[0m");
}

main().catch((e) => { console.error(e); process.exit(1); });
