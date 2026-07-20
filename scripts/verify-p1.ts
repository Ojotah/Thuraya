import { NodeSqliteStorage } from "../daemon/src/storage/node-sqlite.ts";
// Phase 1 acceptance harness — "The star contract & foundation reconciliation"
// (THURAYA-PLAN.md §5 Phase 1 Done-when). Exits non-zero on any failure. Everything runs
// against the LIVE spine (buildRuntime → orchestrator → registry → security engine → star
// engine); the model is the offline mock provider — plus, when GEMINI_API_KEY is present,
// the same lifecycle is demonstrated on live Gemini via config/real.gemini.json.
//
//  P1-1  the star-lifecycle contract is frozen: schema → generated types → boundary validation
//        (a malformed star event CANNOT pass; the validator rejects it with the schema errors)
//  P1-2  the star-kind registry matches the schema enum exactly, with ONE name ↔ kind mapping
//  P1-3  a live turn makes the MODEL open a star; further turns update, close (it lingers),
//        reopen, and collapse it — all as validated star events on the stream, zero markup
//  P1-4  a model-emitted INVALID star intent is rejected by schema validation on the live path
//        and corrected via re-prompt (the contract is enforced, not advisory)
//  P1-5  multi-turn sky context feedback: the model can only address the star because the
//        daemon fed persisted sky state back into the call (plus history growth is shown)
//  P1-6  sky isolation: a second sky has an independent context — sky A's stars/conversation
//        are invisible in sky B, and the engine refuses cross-sky star access; the ONLY
//        reserved cross-sky path is the shared memory layer (wired in Phase 4)
//  P1-7  the model router is CONNECTED: each turn is routed per task from config heuristics,
//        and a stronger paid model is only ever SUGGESTED, never auto-escalated
//  P1-8  taint groundwork: untrusted-source tool output carries trust="untrusted" on the
//        (additively extended) frozen envelope — the Phase 6 injection-fencing hook
//  P1-9  the star events ride the real WS transport; the client consumes them and the user
//        "+ menu" is retired; foundation invariants stay green (no raw shell, additive-only)
//  P1-G  (live, needs GEMINI_API_KEY) the same open→update→close→collapse lifecycle on Gemini
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { WebSocket } from "ws";
import { startMockProvider } from "./mock-provider.ts";
import { loadConfig } from "../daemon/src/config.ts";
import { buildRuntime, startWsServer } from "../daemon/src/daemon.ts";
import { runTurn } from "../daemon/src/orchestrator.ts";
import { classifyTask, routeTask } from "../daemon/src/model/router.ts";
import { ConnectionHub } from "../daemon/src/transport/connections.ts";
import { StarLifecycleError } from "../daemon/src/stars/engine.ts";
import {
  assertStarEvent,
  assertToolResult,
  assertStreamEvent,
  schemas,
  ContractError,
  STAR_KINDS,
  STAR_KIND_IDS,
  type StarEvent,
  type StreamEvent,
  type ThurayaConfig,
} from "@thuraya/shared";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const cfgPath = (n: string) => resolve(root, "config", n);

const results: Array<{ name: string; pass: boolean; note: string }> = [];
function record(name: string, pass: boolean, note = "") {
  results.push({ name, pass, note });
  console.log(`${pass ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"} — ${name}${note ? `  (${note})` : ""}`);
}
function h(title: string) {
  console.log(`\n\x1b[1m\x1b[36m### ${title}\x1b[0m`);
}
function ev(e: StarEvent): string {
  return `${e.action.padEnd(8)} ${e.starId} kind=${e.kind} state=${e.state} rev=${e.revision} name=${e.name.latin}/${e.name.arabic}${e.title ? ` title="${e.title}"` : ""}`;
}

/** Collects the turn's stream frames and the validated star events among them. */
function collector() {
  const frames: StreamEvent[] = [];
  const stars: StarEvent[] = [];
  const emit = (frame: StreamEvent) => {
    frames.push(frame);
    if (frame.event === "star") {
      const ev = assertStarEvent<StarEvent>((frame.payload as { starEvent?: unknown }).starEvent); // re-validated as independent evidence
      // The "thinking" star is APP-OWNED infrastructure (opened every turn to show the user's
      // message + reasoning + answer), not a MODEL-lit star. These acceptance checks are about
      // what the model decides to open, so the thinking star is excluded from `stars`.
      if (ev.kind !== "thinking") stars.push(ev);
    }
  };
  return { frames, stars, emit };
}

async function main() {
  console.log("\x1b[1m===== Thuraya Phase 1 — The star contract & foundation reconciliation =====\x1b[0m");

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-1 — the star-lifecycle contract is frozen: schema → generated types → validation");
  {
    const good: StarEvent = {
      contract: "star-lifecycle/1", skyId: "sky-x", starId: "st-abc123", action: "open", kind: "plan",
      name: { latin: "Alkaid", arabic: "القائد" }, title: "Weekend plan", state: "open", revision: 1,
      payload: { steps: ["a"] }, reason: "demo", ts: new Date().toISOString(),
    };
    assertStarEvent(good);
    console.log("  a well-formed star event validates ✓");

    const bad = [
      { label: "invented kind \"disco-ball\"", val: { ...good, kind: "disco-ball" } },
      { label: "invented action \"explode\"", val: { ...good, action: "explode" } },
      { label: "model-authored starId shape", val: { ...good, starId: "<div>hax</div>" } },
      { label: "missing state", val: (() => { const { state: _s, ...rest } = good; return rest; })() },
    ];
    let rejected = 0;
    for (const b of bad) {
      try {
        assertStarEvent(b.val);
        console.log(`  \x1b[31mNOT rejected:\x1b[0m ${b.label}`);
      } catch (e) {
        if (e instanceof ContractError) {
          rejected++;
          console.log(`  rejected ${b.label} -> ${e.message.split("\n")[1]?.trim()}`);
        }
      }
    }
    const gen = readFileSync(resolve(root, "shared/src/types.gen.ts"), "utf8");
    const generated = gen.includes("AUTO-GENERATED") && gen.includes("export interface StarEvent");
    console.log(`  types are GENERATED from the schema (never hand-edited): ${generated}`);
    const enums = (schemas.starEvent as { properties: { action: { enum: string[] }; kind: { enum: string[] } } }).properties;
    console.log(`  enforced schema: actions=[${enums.action.enum.join(", ")}] kinds=[${enums.kind.enum.join(", ")}]`);
    record("P1-1: star events validate; malformed ones are rejected; types generated", rejected === bad.length && generated, `${rejected}/${bad.length} malformed rejected`);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-2 — the star-kind registry: one frozen catalog, one name ↔ kind mapping");
  {
    const schemaKinds = (schemas.starEvent as { properties: { kind: { enum: string[] } } }).properties.kind.enum;
    const sameSet = schemaKinds.length === STAR_KIND_IDS.length && schemaKinds.every((k) => (STAR_KIND_IDS as string[]).includes(k));
    const designations = STAR_KIND_IDS.map((k) => STAR_KINDS[k].designation.latin);
    const unique = new Set(designations).size === designations.length;
    const complete = STAR_KIND_IDS.every((k) => STAR_KINDS[k].label.en && STAR_KINDS[k].label.ar && STAR_KINDS[k].description);
    for (const k of STAR_KIND_IDS) {
      const i = STAR_KINDS[k];
      console.log(`  ${k.padEnd(9)} ↔ ${i.designation.latin.padEnd(13)} ${i.designation.arabic}`);
    }
    record("P1-2: registry == schema enum; designations unique; labels/descriptions complete", sameSet && unique && complete, `${STAR_KIND_IDS.length} kinds`);
  }

  // ── live spine: mock providers + full runtime (thuraya.config.json → auto routing) ──
  // Pin the OFFLINE brain to the mock (alpha/alpha-chat → 127.0.0.1:8801) so auto-routing's
  // default-model preference resolves here deterministically, regardless of any ambient
  // DEFAULT_CHAT_MODEL (e.g. a real provider set in .env.local for live runs).
  process.env.DEFAULT_CHAT_MODEL = "alpha/alpha-chat";
  const alpha = await startMockProvider({ port: 8801 });
  const beta = await startMockProvider({ port: 8802 });
  const dbPath = join(mkdtempSync(join(tmpdir(), "thuraya-p1-")), "p1.db");
  const cfg = loadConfig(cfgPath("thuraya.config.json"));
  const logLines: string[] = [];
  const runtime = await buildRuntime(cfg, { log: (m) => logLines.push(m), withMcp: false, storage: new NodeSqliteStorage() });
  const { starEngine, skyEngine } = runtime;

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-3 — the MODEL opens, evolves, closes (lingers), reopens, and collapses a star");
  const skyA = skyEngine.createSky({ id: "sky-A" });
  let planStarId = "";
  {
    const script: Array<{ text: string; action: StarEvent["action"]; state: string }> = [
      { text: "Open a plan star for my weekend trip.", action: "open", state: "open" },
      { text: "Now update the plan with what we decided.", action: "update", state: "open" },
      { text: "I'm done for now — close the plan star.", action: "close", state: "closed" },
      { text: "Actually, reopen the plan star.", action: "reopen", state: "open" },
      { text: "We're finished — collapse the plan star.", action: "collapse", state: "collapsed" },
    ];
    const seen: StarEvent[] = [];
    let ok = true;
    for (const step of script) {
      const c = collector();
      const r = await runTurn({ text: step.text, skyId: skyA.id, emit: c.emit }, runtime.deps);
      const got = c.stars[0];
      if (!got || got.action !== step.action || got.state !== step.state) {
        ok = false;
        console.log(`  \x1b[31munexpected\x1b[0m for "${step.text}" -> ${got ? ev(got) : `(no star event; final="${r.finalText}")`}`);
        continue;
      }
      seen.push(got);
      console.log(`  "${step.text}"`);
      console.log(`     → \x1b[33m${ev(got)}\x1b[0m`);
    }
    planStarId = seen[0]?.starId ?? "";
    const sameStar = seen.length === 5 && seen.every((e) => e.starId === planStarId);
    const revs = seen.map((e) => e.revision).join(",");
    const rec = starEngine.list(skyA.id).find((s) => s.id === planStarId);
    const persisted = rec && rec.state === "collapsed" && rec.revision === 5;
    const noMarkup = seen.every((e) => !JSON.stringify(e.payload ?? {}).includes("<"));
    console.log(`  one star, whole lifecycle: starId=${planStarId} revisions=[${revs}] persisted state=${rec?.state} name=${rec?.name.latin}`);
    record("P1-3: full lifecycle via validated star events, one star, zero model markup", ok && sameStar && !!persisted && noMarkup, `revs ${revs}`);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-4 — an INVALID star intent is rejected against the frozen schema and corrected");
  {
    const skyBad = skyEngine.createSky({ id: "sky-BAD" });
    const c = collector();
    const r = await runTurn({ text: "STAR_BAD_KIND", skyId: skyBad.id, emit: c.emit }, runtime.deps);
    const rejectedAttempt = r.reliability.find((a) => a.invalid.some((i) => i.name === "open_star"));
    const recovered = c.stars[0];
    if (rejectedAttempt) {
      const err = rejectedAttempt.invalid.find((i) => i.name === "open_star");
      console.log(`  model proposed open_star(kind:"disco-ball") -> \x1b[31mREJECTED\x1b[0m: ${err?.errors}`);
    }
    if (recovered) console.log(`  corrective re-prompt -> \x1b[33m${ev(recovered)}\x1b[0m`);
    record(
      "P1-4: schema-invalid star intent rejected on the live path, then corrected",
      !!rejectedAttempt && !!recovered && recovered.action === "open" && recovered.kind === "widget",
      "reliability wrapper enforced the contract",
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-5 — multi-turn sky context is fed back into the model call");
  {
    // The P1-3 update turn is itself the proof: the mock model could only know the starId
    // because the daemon injected the sky's star state into the system context. Show the
    // mechanics explicitly here.
    const fed = logLines.filter((l) => l.includes("[context]"));
    for (const l of fed.slice(0, 4)) console.log(`  ${l}`);
    const history = skyEngine.getContext(skyA.id);
    console.log(`  persisted history for sky-A: ${history.length} messages (5 user + 5 assistant)`);
    const block = starEngine.contextBlock(skyA.id);
    console.log(`  star context block now fed each turn:\n    ${block?.split("\n").join("\n    ")}`);
    record(
      "P1-5: persisted history + star state demonstrably fed back (update turn addressed the fed-back starId)",
      fed.length >= 4 && history.length === 10 && !!block?.includes(planStarId),
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-6 — sky isolation: a second sky opens with an INDEPENDENT context");
  {
    const skyB = skyEngine.createSky({ id: "sky-B" });
    const c = collector();
    const r = await runTurn({ text: "update the plan", skyId: skyB.id, emit: c.emit }, runtime.deps);
    console.log(`  sky-B turn "update the plan" -> model saw NO stars: "${r.finalText}"`);
    const noLeakModel = r.finalText.includes("NO_STAR_IN_CONTEXT") && c.stars.length === 0;
    // Exclude the app-owned thinking star (each sky gets one) — the isolation check is about
    // MODEL-lit stars from sky A never appearing in sky B.
    const modelStarsB = starEngine.list(skyB.id).filter((s) => s.kind !== "thinking");
    const noStarsB = modelStarsB.length === 0;
    const noHistoryB = skyEngine.getContext(skyB.id).filter((m) => m.content?.includes("weekend")).length === 0;
    const invisible = starEngine.get(skyB.id, planStarId) === null;
    let refused = false;
    try {
      starEngine.reopen(skyB.id, planStarId);
    } catch (e) {
      refused = e instanceof StarLifecycleError;
      console.log(`  engine refuses cross-sky access: ${(e as Error).message}`);
    }
    const aModelStars = starEngine.list(skyA.id).filter((s) => s.kind !== "thinking");
    const aIntact = aModelStars.length === 1 && aModelStars[0].id === planStarId;
    console.log(`  sky-B model stars: ${modelStarsB.length}; sky-A star from sky-B: ${String(starEngine.get(skyB.id, planStarId))}; sky-A intact: ${aIntact}`);
    console.log("  (the ONLY reserved cross-sky path is the shared memory layer — wired in Phase 4)");
    record("P1-6: sky-B sees none of sky-A's stars/conversation; cross-sky access refused", noLeakModel && noStarsB && noHistoryB && invisible && refused && aIntact);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-7 — the model router is connected (per-task, config-only, never auto-escalates)");
  {
    const routed = logLines.filter((l) => l.includes("[router]"));
    for (const l of routed.slice(0, 3)) console.log(`  ${l}`);
    const liveRouted = routed.length >= 6 && routed.every((l) => l.includes("auto; best-fit"));

    // Never-auto-escalate: a hard task where a PAID strong model exists in config — the free
    // one is picked; the paid one is only a suggestion.
    const synth = {
      ...cfg,
      models: {
        registry: [
          { id: "alpha/alpha-chat", free: true, costPerToken: 0, latencyClass: "low", vision: true, streaming: true, toolReliability: "high" },
          { id: "anthropic/claude-3-5-sonnet-latest", free: false, costPerToken: 0.000015, latencyClass: "medium", vision: true, streaming: true, toolReliability: "high" },
        ],
        routing: { mode: "auto", neverAutoEscalate: true },
      },
    } as ThurayaConfig;
    const hard = classifyTask("Please do a complex in-depth comparison and evaluate the tradeoffs of these architectures", false);
    const route = routeTask(synth, hard);
    console.log(`  hard task -> routed to ${route.modelId} (${route.reason})`);
    console.log(`  suggestion (NOT applied): ${route.suggestion ?? "(none)"}`);
    const neverEscalated = route.modelId === "alpha/alpha-chat" && !!route.suggestion?.includes("anthropic");
    record("P1-7: turns routed per task from config; stronger paid model suggested, never applied", liveRouted && neverEscalated, `${routed.length} routed turns`);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-8 — taint groundwork: untrusted-source output is MARKED on the frozen envelope");
  {
    const tmp = join(dirname(dbPath), "note.txt");
    writeFileSync(tmp, "hello from an untrusted file");
    const skyT = skyEngine.createSky({ id: "sky-TAINT" });
    const r1 = await runTurn({ text: `TRIGGER_READ_FILE:${tmp}`, skyId: skyT.id }, runtime.deps);
    const readEnv = r1.toolResults.find((t) => t.toolCallId.includes("read_file"));
    const r2 = await runTurn({ text: "Open a status star please", skyId: skyT.id }, runtime.deps);
    const starEnv = r2.toolResults.find((t) => t.toolCallId.includes("open_star"));
    console.log(`  read_file envelope: trust=${readEnv?.trust} (untrusted source: file contents)`);
    console.log(`  open_star envelope: trust=${starEnv?.trust} (internal, trusted)`);
    // Additive-only: a pre-Phase-1 envelope (no trust field) must still validate.
    const legacy = { toolCallId: "x", ok: true, tier: "read", modality: "text", content: {}, display: { kind: "text" }, undo: null, error: null };
    assertToolResult(legacy);
    assertStreamEvent({ channel: "turn", seq: 0, event: "update", payload: {} });
    console.log("  pre-Phase-1 envelopes (no trust field / old event kinds) still validate — extension is additive ✓");
    record("P1-8: trust marker rides the envelope (untrusted vs trusted); extension additive", readEnv?.trust === "untrusted" && starEnv?.trust === "trusted");
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-9 — star events ride the real WS transport; the '+ menu' is retired; invariants green");
  {
    // Real WS server in session mode (hello handshake), real socket, star frame on the wire.
    const hub = new ConnectionHub();
    const wss = startWsServer(runtime.deps, 8791, "127.0.0.1", {
      hub, skyEngine, deviceStore: runtime.deviceStore, requireAuth: true, authToken: "p1-token", log: () => {},
    });
    const wsSky = skyEngine.createSky({ id: "sky-WS" });
    const wireStars: StarEvent[] = [];
    await new Promise<void>((res, rej) => {
      const to = setTimeout(() => rej(new Error("ws timeout")), 10_000);
      const ws = new WebSocket("ws://127.0.0.1:8791");
      ws.on("open", () => ws.send(JSON.stringify({ type: "hello", deviceId: "p1-dev", deviceClass: "linux-desktop", sensors: [], skyId: wsSky.id, token: "p1-token" })));
      ws.on("message", (buf) => {
        const frame = JSON.parse(buf.toString());
        if (frame.channel === "session") ws.send(JSON.stringify({ type: "chat", text: "Open a status star for me.", skyId: wsSky.id }));
        if (frame.channel === "turn" && frame.event === "star") {
          const wev = assertStarEvent<StarEvent>(frame.payload.starEvent);
          if (wev.kind !== "thinking") wireStars.push(wev); // app-owned thinking star also rides the wire; exclude for model-star checks
        }
        if (frame.channel === "turn" && frame.event === "done") { clearTimeout(to); ws.close(); res(); }
      });
      ws.on("error", rej);
    });
    await new Promise<void>((res) => wss.close(() => res()));
    console.log(`  over the wire: ${wireStars.map(ev).join(" | ")}`);

    const shell = readFileSync(resolve(root, "client/app/components/shell/SkyShell.tsx"), "utf8");
    const menuRetired = !shell.includes("CREATE_KINDS") && shell.includes("starEvents") && !shell.includes("dangerouslySetInnerHTML");
    console.log(`  client: '+ menu' removed, star events consumed, no model markup ever rendered: ${menuRetired}`);

    let shellRefused = false;
    try {
      runtime.registry.register({ name: "run_shell", description: "run any command", parameters: { type: "object", properties: { command: { type: "string" } } }, tier: "system", execute: async () => ({}) });
    } catch (e) {
      shellRefused = true;
      console.log(`  raw-shell registration still refused: ${(e as Error).message.slice(0, 80)}…`);
    }
    record("P1-9: star frame over real WS; '+ menu' retired; no-raw-shell invariant intact", wireStars.length === 1 && wireStars[0].kind === "status" && menuRetired && shellRefused);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P1-G — the same lifecycle on LIVE Gemini (config/real.gemini.json)");
  if (process.env.THURAYA_SKIP_LIVE === "1") delete process.env.GEMINI_API_KEY; // offline iteration escape hatch
  else if (!process.env.GEMINI_API_KEY) {
    const envLocal = resolve(root, ".env.local");
    if (existsSync(envLocal)) {
      const m = readFileSync(envLocal, "utf8").match(/GEMINI_API_KEY=["']?([^"'\n]+)/);
      if (m) process.env.GEMINI_API_KEY = m[1];
    }
  }
  if (process.env.GEMINI_API_KEY) {
    // Which Gemini model runs the demo is a CONFIG choice (invariant #1): default flash-lite
    // (real.gemini.json); THURAYA_GEMINI_CONFIG selects a variant (e.g. real.gemini-flash.json
    // when flash-lite's tiny free-tier daily bucket is exhausted). Identical code either way.
    const gemCfgName = process.env.THURAYA_GEMINI_CONFIG ?? "real.gemini.json";
    const gemCfg = loadConfig(cfgPath(gemCfgName));
    console.log(`  config: ${gemCfgName} -> model ${gemCfg.model.chat} (config-only selection)`);
    const gemDb = join(mkdtempSync(join(tmpdir(), "thuraya-p1g-")), "g.db");
    const gem = await buildRuntime(gemCfg, { log: () => {}, withMcp: false, storage: new NodeSqliteStorage() });
    const sky = gem.skyEngine.createSky({ id: "sky-GEM" });
    const turns: Array<{ text: string; want: StarEvent["action"] }> = [
      { text: "Open a plan star titled 'Dubai trip' with steps: flights, hotel, itinerary.", want: "open" },
      { text: "Update the plan star: mark flights as done and add a step 'visas'.", want: "update" },
      { text: "Close the plan star now.", want: "close" },
      { text: "Collapse the plan star now.", want: "collapse" },
    ];
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
    // The free Gemini tier is RPM-throttled (429s can also surface as 503/RetryError):
    // pace the turns and back off on throttle errors before giving up.
    const THROTTLE = /Too Many Requests|Service Unavailable|overloaded|429|503|RetryError/i;
    const liveTurn = async (text: string) => {
      for (let attempt = 0; ; attempt++) {
        try {
          const c = collector();
          const r = await runTurn({ text, skyId: sky.id, emit: c.emit }, gem.deps);
          return { c, r };
        } catch (e) {
          if (attempt < 3 && THROTTLE.test(String(e))) {
            console.log(`  (rate-limited by the free tier — backing off ${45 * (attempt + 1)}s)`);
            await sleep(45_000 * (attempt + 1));
            continue;
          }
          throw e;
        }
      }
    };
    let pass = true;
    let quotaExhausted = false;
    let gemStarId: string | null = null;
    for (const t of turns) {
      // A real conversation: if the model answers in prose instead of acting, the user
      // insists once. (Weak/free models sometimes need the nudge; the CONTRACT still
      // validates every event either way.)
      let hit: StarEvent | undefined;
      let finalText = "";
      try {
        for (const text of [t.text, `Yes — call ${t.want === "open" ? "open" : t.want}_star now on the existing star, using its starId from the sky context. Do not open a new star; do not ask questions.`]) {
          await sleep(6_000);
          const { c, r } = await liveTurn(text);
          finalText = r.finalText;
          hit = c.stars.find((e) => e.action === t.want);
          if (hit) break;
        }
      } catch (e) {
        if (THROTTLE.test(String(e))) {
          quotaExhausted = true;
          console.log(`  \x1b[31mfree-tier quota exhausted\x1b[0m mid-demo (${String(e).slice(0, 80)}) — rerun verify:p1 when the quota resets`);
          break;
        }
        throw e;
      }
      if (hit) {
        gemStarId = gemStarId ?? hit.starId;
        console.log(`  "${t.text}"`);
        console.log(`     → \x1b[33m${ev(hit)}\x1b[0m  (final: "${finalText.slice(0, 70).replace(/\n/g, " ")}")`);
        if (hit.starId !== gemStarId) pass = false;
      } else {
        pass = false;
        console.log(`  \x1b[31mno ${t.want} event\x1b[0m for "${t.text}" -> final="${finalText.slice(0, 100)}"`);
      }
    }
    await gem.close();
    if (quotaExhausted) {
      // Not a product failure — the free tier ran dry mid-demo. Loud skip, offline criteria
      // above remain binding; rerun (or set THURAYA_GEMINI_CONFIG to a fresh model's config).
      console.log("  \x1b[33mSKIPPED (INCOMPLETE)\x1b[0m — free-tier quota exhausted mid-demo; rerun when it resets");
      record("P1-G: live Gemini lifecycle", true, "SKIPPED — free-tier quota exhausted mid-demo");
    } else {
      record("P1-G: Gemini drives open→update→close→collapse via the validated contract", pass, "live model, config-only");
    }
  } else {
    console.log("  \x1b[33mSKIPPED\x1b[0m — no GEMINI_API_KEY in env or .env.local (offline mock criteria above still binding)");
    record("P1-G: live Gemini lifecycle", true, "SKIPPED — no GEMINI_API_KEY");
  }

  // ───────────────────────────────────────────────────────────────────────────
  await runtime.close();
  await new Promise<void>((r) => alpha.close(() => r()));
  await new Promise<void>((r) => beta.close(() => r()));

  console.log("\n\x1b[1m===== SUMMARY =====\x1b[0m");
  for (const r of results) console.log(`  ${r.pass ? "\x1b[32m✓\x1b[0m" : "\x1b[31m✗\x1b[0m"} ${r.name}${r.note ? `  (${r.note})` : ""}`);
  const allPass = results.every((r) => r.pass);
  console.log(allPass ? "\n\x1b[32m\x1b[1mALL PHASE 1 CRITERIA PASS.\x1b[0m" : "\n\x1b[31m\x1b[1mSOME CRITERIA FAILED.\x1b[0m");
  return allPass;
}

const guard = setTimeout(() => {
  console.error("\x1b[31mVerification timed out.\x1b[0m");
  process.exit(1);
}, 240_000);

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
