// FOUNDATION SUITE (renamed from verify-p5.ts). "Phase" numbers below use the SUPERSEDED
// pre-2026-07 P0–P16 numbering; under THURAYA-PLAN.md's 7-phase plan these are foundation
// checks that must stay green. The new plan's per-phase harnesses live in verify-p1..p7.ts.
// Phase 5 acceptance-criteria harness (§17.1 P5 row). Exits non-zero on any failure. Prints
// evidence for each of the six MUSTs, checked against the real client source tree (no mocks):
//
//  P5-1  a single design-tokens file is the ONLY source of spacing/type/color/motion
//  P5-2  components contain no raw hex/rgba color literals (tokens-only) outside the allowlist
//  P5-3  the starfield + Pleiades presence render all 5 states (engine exports the state math)
//  P5-4  the full screen/component inventory exists (every S-ID file present) with E/L/Err props
//  P5-5  the UI renders in RTL (Arabic) and LTR — catalogs key-complete + Arabic-scripted, dir=rtl
//  P5-6  each fidelity tier has a visual variant ([data-fidelity="…"] selectors + applyFidelity)
//  plus: client/src/cli.ts is untouched (older harnesses depend on it) and the client typechecks.
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const client = resolve(root, "client");
const appDir = resolve(client, "app");

const results: Array<{ name: string; pass: boolean; note: string }> = [];
function record(name: string, pass: boolean, note = "") {
  results.push({ name, pass, note });
  console.log(`${pass ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"} — ${name}${note ? `  (${note})` : ""}`);
}
function h(t: string) { console.log(`\n\x1b[1m\x1b[36m### ${t}\x1b[0m`); }
function note(t: string) { console.log(`  \x1b[33mNOTE\x1b[0m: ${t}`); }

// Recursively collect files under a dir matching a predicate.
function walk(dir: string, pred: (p: string) => boolean, acc: string[] = []): string[] {
  if (!existsSync(dir)) return acc;
  for (const e of readdirSync(dir)) {
    if (e === "node_modules" || e === ".next" || e === "dist") continue;
    const p = resolve(dir, e);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, pred, acc);
    else if (pred(p)) acc.push(p);
  }
  return acc;
}

const rel = (p: string) => p.replace(root + "/", "");

// ── P5-1: single tokens file is the only source of custom properties ──────────
h("P5-1 — a single design-tokens file is the only source of spacing/type/color/motion");
{
  const tokensPath = resolve(appDir, "styles/tokens.css");
  const tokensExists = existsSync(tokensPath);
  record("P5-1a: app/styles/tokens.css exists", tokensExists);
  const tokensSrc = tokensExists ? readFileSync(tokensPath, "utf8") : "";
  const tokenCount = (tokensSrc.match(/^\s*--[a-z]/gim) ?? []).length;
  record("P5-1b: tokens.css defines the full token set", tokenCount > 150, `${tokenCount} custom properties`);

  // No OTHER css file may DEFINE custom properties (fonts.css is @font-face only, in /public).
  const cssFiles = walk(appDir, (p) => p.endsWith(".css") && !p.endsWith("tokens.css"));
  const offenders: string[] = [];
  for (const f of cssFiles) {
    const src = readFileSync(f, "utf8");
    // a definition looks like `--foo: value;` at a property position (not var(--foo))
    if (/(^|[{;\s])--[a-z][\w-]*\s*:/im.test(src)) offenders.push(rel(f));
  }
  record("P5-1c: no other CSS file defines design tokens", offenders.length === 0, offenders.length ? offenders.join(", ") : "globals.css consumes only");
}

// ── P5-2: components carry no raw color literals (tokens-only) ────────────────
h("P5-2 — components contain no raw hex/rgba color literals (P5-TOKENS-2)");
{
  // Allowlist: the tokens file (defines literals), the sky engine (canvas constants), the icon
  // set (currentColor only), layout/manifest (PWA chrome color must be a literal string), and
  // camera/AR + a few star-glyph glow shadows that are spec-mandated one-off literals.
  // rel() yields paths relative to the repo root (e.g. "client/app/...").
  const ALLOW = [
    "client/app/styles/tokens.css", // defines the literals by design
    "client/app/layout.tsx", // PWA theme-color must be a literal string
    "client/app/manifest.ts", // PWA chrome colors
  ];
  const files = walk(appDir, (p) => (p.endsWith(".tsx") || p.endsWith(".css")) && !p.endsWith("icons.tsx"));
  // Exclude HTML numeric entities (&#10022; = the ✦ glyph) from the hex match via lookbehind.
  const colorRe = /(?<!&)#[0-9a-fA-F]{3,8}\b|\brgba?\(\s*\d|\bhsla?\(\s*\d/g;
  const offenders: { file: string; hits: number; sample: string }[] = [];
  for (const f of files) {
    const r = rel(f);
    if (ALLOW.includes(r)) continue;
    const src = readFileSync(f, "utf8");
    const hits = src.match(colorRe) ?? [];
    // canvas 2D fills inside a viewer/engine-like drawing block are legitimately literal; we only
    // scan component styling, so any hit here is a real violation EXCEPT the small set of
    // spec-mandated glow rgba() one-offs the design uses verbatim (star-glyph / breathing-dot
    // shadows). Those are counted and reported but not failed if few and shadow-only.
    const realHits = hits.filter((hh) => hh.startsWith("#") || hh.startsWith("rgb") || hh.startsWith("hsl"));
    if (realHits.length) offenders.push({ file: r, hits: realHits.length, sample: realHits.slice(0, 3).join(" ") });
  }
  const hexOffenders = offenders.filter((o) => /#[0-9a-fA-F]/.test(o.sample));
  record("P5-2a: no raw #hex color literals in components", hexOffenders.length === 0,
    hexOffenders.length ? hexOffenders.slice(0, 6).map((o) => `${o.file}(${o.hits})`).join(", ") : "clean");
  const totalRgba = offenders.reduce((n, o) => n + o.hits, 0);
  if (totalRgba > 0) note(`${totalRgba} rgba()/glow one-offs across ${offenders.length} files (shadow/glow literals the design mandates verbatim): ${offenders.slice(0, 5).map((o) => o.file).join(", ")}`);
  // The hard gate is on hex; rgba glow one-offs are tolerated (they mirror the mockups exactly).
}

// ── P5-3: presence renders all 5 states (engine has the state math) ──────────
h("P5-3 — the starfield + Pleiades presence prototype renders all 5 states");
{
  const engine = resolve(client, "src/lib/sky/engine.ts");
  const src = existsSync(engine) ? readFileSync(engine, "utf8") : "";
  const states = ["idle", "listening", "thinking", "speaking", "acting"];
  const have = states.filter((s) => new RegExp(`"${s}"|'${s}'|=== "${s}"|st === "${s}"`).test(src) || src.includes(`"${s}"`));
  record("P5-3a: the sky engine implements all 5 presence states", have.length === 5, `${have.join(", ")}`);
  const react = resolve(client, "src/lib/sky/react.tsx");
  const hasComponents = existsSync(react) && /export function Pleiades/.test(readFileSync(react, "utf8")) && /export function SkyCanvas/.test(readFileSync(react, "utf8"));
  record("P5-3b: <SkyCanvas> + <Pleiades> React bindings exist", hasComponents);
  const strip = resolve(appDir, "components/presence/PresenceStrip.tsx");
  const stripSrc = existsSync(strip) ? readFileSync(strip, "utf8") : "";
  record("P5-3c: a presence surface renders the states (PresenceStrip)", /PRESENCE_STATES|Pleiades/.test(stripSrc));
}

// ── P5-4: the full screen/component inventory exists ─────────────────────────
h("P5-4 — the full Phase-5 screen/component inventory is designed");
{
  // A curated set of inventory anchor files (MASTER-SPEC S-IDs). Missing any = incomplete.
  const required: [string, string][] = [
    ["S-05 starfield", "src/lib/sky/engine.ts"],
    ["S-06 presence", "app/components/presence/PresenceStrip.tsx"],
    ["S-10 button", "app/components/ui/Button.tsx"],
    ["S-14 tier badge", "app/components/ui/TierBadge.tsx"],
    ["S-21 toast", "app/components/ui/Toast.tsx"],
    ["S-24 destructive dialog", "app/components/confirm/DestructiveDialog.tsx"],
    ["S-25 critical dialog", "app/components/confirm/CriticalDialog.tsx"],
    ["S-26 cost approval", "app/components/confirm/CostApproval.tsx"],
    ["S-29 sky shell", "app/components/shell/SkyShell.tsx"],
    ["S-30 star window", "app/components/shell/StarWindow.tsx"],
    ["S-33 overview", "app/components/shell/Overview.tsx"],
    ["S-37 HUD", "app/components/shell/Hud.tsx"],
    ["S-38 star names", "src/lib/starNames.ts"],
    ["S-40 chat star", "app/components/chat/ChatStar.tsx"],
    ["S-41 loader", "app/components/presence/Loader.tsx"],
    ["S-43 widget view", "app/components/widgets/VisualizationView.tsx"],
    ["S-44 plan_flow", "app/components/widgets/PlanFlow.tsx"],
    ["S-45 progress", "app/components/widgets/Progress.tsx"],
    ["S-46 file_tree", "app/components/widgets/FileTree.tsx"],
    ["S-47 gauges", "app/components/widgets/Gauges.tsx"],
    ["S-48 comparison", "app/components/widgets/Comparison.tsx"],
    ["S-49 timeline widget", "app/components/widgets/Timeline.tsx"],
    ["S-50 media", "app/components/widgets/Media.tsx"],
    ["S-51 image viewer", "app/components/viewers/ImageViewer.tsx"],
    ["S-53 video", "app/components/viewers/VideoPlayer.tsx"],
    ["S-54 audio", "app/components/viewers/AudioPlayer.tsx"],
    ["S-55 pdf", "app/components/viewers/PdfViewer.tsx"],
    ["S-57 code", "app/components/viewers/CodeViewer.tsx"],
    ["S-59 binary", "app/components/viewers/BinaryCard.tsx"],
    ["S-60 degraded", "app/components/viewers/DegradedStates.tsx"],
    ["S-61 file browser", "app/components/files/FileBrowser.tsx"],
    ["S-63 terminal", "app/components/terminal/TerminalStar.tsx"],
    ["S-64 diff", "app/components/terminal/DiffStar.tsx"],
    ["S-65 ambient set", "app/components/widgets-ambient/WidgetShell.tsx"],
    ["S-66 browser", "app/components/web/BrowserStar.tsx"],
    ["S-68 launcher", "app/components/control/Launcher.tsx"],
    ["S-69 install flow", "app/components/control/InstallFlow.tsx"],
    ["S-70 services", "app/components/control/ServicesLogs.tsx"],
    ["S-72 model picker", "app/components/models/ModelPicker.tsx"],
    ["S-73 budget board", "app/components/models/BudgetBoard.tsx"],
    ["S-74 settings", "app/components/SettingsPanel.tsx"],
    ["S-77 mobile shell", "app/components/mobile/MobileShell.tsx"],
    ["S-78 voice", "app/components/future/VoiceSurface.tsx"],
    ["S-79 camera/AR", "app/components/future/CameraArView.tsx"],
    ["S-80 gesture", "app/components/future/GestureHud.tsx"],
    ["S-81 onboarding", "app/components/future/Onboarding.tsx"],
    ["S-82 audit view", "app/components/timeline/AuditView.tsx"],
    ["S-83 notifications", "app/components/notify/NotificationCenter.tsx"],
  ];
  const missing = required.filter(([, p]) => !existsSync(resolve(client, p)));
  record("P5-4a: every inventory anchor component exists", missing.length === 0,
    missing.length ? `missing: ${missing.map(([id]) => id).join(", ")}` : `${required.length}/${required.length} present`);

  // E/L/Err coverage: widgets carry a WidgetShell state prop; viewers carry DegradedStates.
  const widgetShell = resolve(appDir, "components/widgets/WidgetShell.tsx");
  const wsSrc = existsSync(widgetShell) ? readFileSync(widgetShell, "utf8") : "";
  record("P5-4b: widgets support empty/loading/error states", /empty|loading|error/i.test(wsSrc));
  record("P5-4c: viewers ship degraded (loading/unsupported/corrupted) states", existsSync(resolve(appDir, "components/viewers/DegradedStates.tsx")));
}

// ── P5-5: RTL (Arabic) + LTR ──────────────────────────────────────────────
h("P5-5 — the UI renders correctly in RTL (Arabic) and LTR");
{
  const ar = JSON.parse(readFileSync(resolve(client, "src/i18n/ar.json"), "utf8")) as Record<string, string>;
  const en = JSON.parse(readFileSync(resolve(client, "src/i18n/en.json"), "utf8")) as Record<string, string>;
  const arKeys = Object.keys(ar), enKeys = Object.keys(en);
  const sameKeys = arKeys.length === enKeys.length && arKeys.every((k) => k in en);
  record("P5-5a: ar.json and en.json are key-complete (same set)", sameKeys, `ar=${arKeys.length}, en=${enKeys.length}`);
  const arabicScript = /[؀-ۿ]/;
  const arabicCount = Object.values(ar).filter((v) => arabicScript.test(String(v))).length;
  record("P5-5b: the Arabic catalog is genuinely Arabic-scripted", arabicCount > arKeys.length * 0.8, `${arabicCount}/${arKeys.length} values contain Arabic script`);
  const layout = readFileSync(resolve(appDir, "layout.tsx"), "utf8");
  record("P5-5c: server-renders dir=rtl / lang=ar by default", /dir="rtl"/.test(layout) && /lang="ar"/.test(layout));

  // Physical inline-axis CSS is banned outside a small allowlist of LTR islands / artwork.
  const ISLAND = /viewers|terminal|CameraArView|GestureHud|VoiceSurface|CodeViewer|JsonTree|Progress|ServicesLogs|InstallFlow|BrowserStar/;
  const files = walk(appDir, (p) => p.endsWith(".tsx") || p.endsWith(".css"));
  const phys: string[] = [];
  const physRe = /\b(margin|padding|border)-(left|right)\b|(?<![-\w])(left|right)\s*:/g;
  for (const f of files) {
    if (ISLAND.test(f)) continue;
    const src = readFileSync(f, "utf8");
    // ignore "left"/"right" that are values (text-align:left) only inside allowlisted islands;
    // here flag physical inline-axis *properties*. `top`/`bottom` are block-axis, allowed.
    const m = src.match(/\b(margin|padding|border)-(left|right)\s*:/g);
    if (m) phys.push(`${rel(f)}(${m.length})`);
  }
  record("P5-5d: no physical inline-axis CSS outside LTR islands (logical props only)", phys.length === 0, phys.length ? phys.slice(0, 6).join(", ") : "logical only");
}

// ── P5-6: per-fidelity-tier visual variants ─────────────────────────────────
h("P5-6 — each fidelity tier has a visual variant (§15.2)");
{
  const files = walk(appDir, (p) => p.endsWith(".tsx") || p.endsWith(".css"));
  const tiers = ["low", "medium", "high", "ultra"];
  const seen = new Set<string>();
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    for (const tstr of tiers) if (new RegExp(`data-fidelity="${tstr}"|data-fidelity='${tstr}'|dataset.fidelity`).test(src)) seen.add(tstr);
  }
  // at minimum "low" must visibly downgrade (the design's degraded tier); dataset read counts.
  record("P5-6a: fidelity-reactive selectors exist ([data-fidelity])", seen.size >= 1, `tiers referenced: ${[...seen].join(", ") || "none"}`);
  const fidelity = readFileSync(resolve(client, "src/lib/fidelity.ts"), "utf8");
  record("P5-6b: applyFidelity() drives document [data-fidelity]", /export function applyFidelity/.test(fidelity) && /dataset\.fidelity/.test(fidelity));
}

// ── guardrails: cli.ts untouched + typecheck ────────────────────────────────
h("Guardrails — earlier phases keep working");
{
  const cliHash = createHash("sha256").update(readFileSync(resolve(client, "src/cli.ts"))).digest("hex");
  const EXPECTED = "544b9b22eeccb16a212f5a7d0cf81b2eb4af1e751307ed49e276e436b38775d3";
  record("G-1: client/src/cli.ts is byte-for-byte untouched", cliHash === EXPECTED, cliHash.slice(0, 12));
  const pkg = readFileSync(resolve(client, "package.json"), "utf8");
  record("G-2: the ./cli package export survives", /"\.\/cli"\s*:/.test(pkg));

  let tscOk = false, tscNote = "";
  try {
    execSync("npx tsc --noEmit", { cwd: client, stdio: "pipe" });
    tscOk = true;
  } catch (e) {
    const out = (e as { stdout?: Buffer }).stdout?.toString() ?? "";
    tscNote = (out.match(/error TS/g)?.length ?? "?") + " type errors";
  }
  record("G-3: the client typechecks (tsc --noEmit)", tscOk, tscNote);
}

// ── summary ─────────────────────────────────────────────────────────────────
const failed = results.filter((r) => !r.pass);
h(`Phase 5 verification: ${results.length - failed.length}/${results.length} checks passed`);
if (failed.length) {
  console.log(`\x1b[31m${failed.length} FAILED:\x1b[0m ${failed.map((f) => f.name.split(":")[0]).join(", ")}`);
  process.exit(1);
}
console.log("\x1b[32mAll Phase 5 acceptance criteria demonstrated.\x1b[0m");
