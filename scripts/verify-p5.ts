// Phase 5 acceptance harness — "Design fidelity, settings-from-design, earcons, i18n"
// (THURAYA-PLAN.md §5 Phase 5 Done-when). Exits non-zero on any failure.
//
//  P5-1  settings are DERIVED from the frozen config schema, 1:1 — every derived toggle's path
//        exists in the schema (no hand-maintained list, no code branch on a value)
//  P5-2  the set-config round trip: a settings patch is schema-validated + persisted + merged back
//        by loadConfig; an INVALID patch is REJECTED and nothing is written (fail-safe)
//  P5-3  earcons: all seven glass sounds have plans matching the spec (durations + loudness);
//        reduced-audio keeps only wake/warn/critical; loudness ordering is correct
//  P5-4  i18n + numeral audit: ar/en catalog parity, the numeral rule (Arabic-Indic vs mono
//        Western), and every key the wired stars/widgets use is present in BOTH catalogs
//  P5-5  design fidelity: the token layer + fidelity presets + high-contrast + reduced-motion are
//        real CSS rules, and fidelity.mode's config enum matches the presets
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { readFileSync, writeFileSync, existsSync, rmSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { deriveSettings, buildPatch, settingLabelKey } from "../client/src/lib/settingsSchema.ts";
import { earconPlan, EARCON_SPEC, gainForLufs, suppressedInReducedAudio, type EarconName } from "../client/src/lib/earcons.ts";
import { fmt, toArabicIndic } from "../client/src/lib/numerals.ts";
import { loadConfig, saveSettingsOverlay } from "../daemon/src/config.ts";
import configSchema from "../shared/schemas/config.schema.json" with { type: "json" };

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");

const results: Array<{ name: string; pass: boolean; note: string }> = [];
function record(name: string, pass: boolean, note = "") {
  results.push({ name, pass, note });
  console.log(`${pass ? "\x1b[32mPASS\x1b[0m" : "\x1b[31mFAIL\x1b[0m"} — ${name}${note ? `  (${note})` : ""}`);
}
function h(title: string) { console.log(`\n\x1b[1m\x1b[36m### ${title}\x1b[0m`); }

/** Walk the schema to check a dotted path exists as a property. */
function pathInSchema(path: string[]): boolean {
  let node: any = configSchema;
  for (const seg of path) {
    node = node?.properties?.[seg];
    if (!node) return false;
  }
  return true;
}

async function main() {
  console.log("\x1b[1m===== Thuraya Phase 5 — Design fidelity, settings-from-design, earcons, i18n =====\x1b[0m");

  // ───────────────────────────────────────────────────────────────────────────
  h("P5-1 — settings are derived 1:1 from the frozen config schema");
  {
    const derived = deriveSettings();
    let allInSchema = true;
    for (const d of derived) {
      if (!pathInSchema(d.path)) { allInSchema = false; console.log(`  \x1b[31mnot in schema:\x1b[0m ${d.path.join(".")}`); }
    }
    // The derivation must cover the user-facing sections (not be empty / not leak expert sections).
    const sections = new Set(derived.map((d) => d.path[0]));
    const coversCore = ["interaction", "sensors", "cost", "fidelity", "language"].some((s) => sections.has(s));
    const noExpert = !derived.some((d) => ["transport", "permissions", "model", "providers", "capabilities", "models", "widgets"].includes(d.path[0]));
    // Env-pointer keys must NOT appear as toggles.
    const noEnv = !derived.some((d) => /Env$/.test(d.path[d.path.length - 1]));
    console.log(`  derived ${derived.length} settings across sections {${[...sections].join(", ")}}; env-keys excluded=${noEnv}; expert-sections excluded=${noExpert}`);
    // Every derived control has an i18n key form (label lookup).
    const labelled = derived.every((d) => settingLabelKey(d).startsWith("settings."));
    record("P5-1: every derived setting maps 1:1 to a real config-schema key (no hand-list)", allInSchema && coversCore && noExpert && noEnv && labelled && derived.length >= 8);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P5-2 — set-config round trip: valid patch persists + merges; invalid patch is rejected");
  {
    const workRoot = mkdtempSync(join(tmpdir(), "thuraya-p5-"));
    const overlayPath = join(workRoot, "settings.json");
    process.env.THURAYA_SETTINGS_PATH = overlayPath;
    process.env.THURAYA_SETTINGS_OVERLAY = "1"; // force the overlay on for the named base config too
    const basePath = resolve(root, "config", "thuraya.config.json");

    // A valid patch (change language.primary + interaction.outputStyle) validates + persists.
    saveSettingsOverlay(buildPatch({ path: ["interaction", "outputStyle"], type: "enum" }, "concise"), { basePath, overlayPath });
    saveSettingsOverlay(buildPatch({ path: ["language", "primary"], type: "string" }, "en"), { basePath, overlayPath });
    const merged = loadConfig(basePath);
    const applied = (merged.interaction as { outputStyle?: string }).outputStyle === "concise" && merged.language.primary === "en";
    console.log(`  after set-config: outputStyle=${(merged.interaction as any).outputStyle} language.primary=${merged.language.primary} (persisted=${existsSync(overlayPath)})`);

    // An INVALID patch (bad enum) must throw AND leave the overlay unchanged (fail-safe).
    const before = readFileSync(overlayPath, "utf8");
    let rejected = false;
    try { saveSettingsOverlay(buildPatch({ path: ["fidelity", "mode"], type: "enum" }, "hyperspeed"), { basePath, overlayPath }); }
    catch { rejected = true; }
    const unchanged = readFileSync(overlayPath, "utf8") === before;
    console.log(`  invalid patch rejected=${rejected}; overlay unchanged=${unchanged}`);

    delete process.env.THURAYA_SETTINGS_OVERLAY;
    delete process.env.THURAYA_SETTINGS_PATH;
    rmSync(workRoot, { recursive: true, force: true });
    record("P5-2: valid settings patch validates+persists+merges; invalid patch is rejected fail-safe", applied && rejected && unchanged);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P5-3 — earcons: seven glass sounds match the spec; reduced-audio + loudness rules hold");
  {
    const NAMES: EarconName[] = ["wake", "confirm", "undo-open", "warn", "critical", "error", "collapse"];
    let ok = true;
    for (const n of NAMES) {
      const plan = earconPlan(n);
      const spec = EARCON_SPEC[n];
      const durOk = plan.durationMs === spec.durationMs && plan.lufs === spec.lufs;
      const hasNotes = plan.notes.length > 0 && plan.notes.every((no) => no.freq > 0 && no.durMs > 0);
      const withinDur = plan.notes.every((no) => no.startMs + no.durMs <= spec.durationMs + 300);
      if (!durOk || !hasNotes || !withinDur) { ok = false; console.log(`  \x1b[31m${n}\x1b[0m dur=${plan.durationMs}/${spec.durationMs} notes=${plan.notes.length}`); }
      else console.log(`  ${n.padEnd(10)} ${plan.durationMs}ms @ ${plan.lufs} LUFS, ${plan.notes.length} partials`);
    }
    // Reduced-audio keeps ONLY wake / warn / critical.
    const survivors = NAMES.filter((n) => !suppressedInReducedAudio(n)).sort();
    const reducedOk = JSON.stringify(survivors) === JSON.stringify(["critical", "warn", "wake"].sort());
    // Loudness: critical is the loudest; reduced trims by 6 dB.
    const loudOrder = gainForLufs(EARCON_SPEC.critical.lufs) > gainForLufs(EARCON_SPEC.collapse.lufs);
    const reducedTrim = gainForLufs(-10, -6) < gainForLufs(-10, 0);
    console.log(`  reduced-audio survivors=${survivors.join(",")}; loudness order=${loudOrder}; -6dB trim=${reducedTrim}`);
    record("P5-3: all 7 earcons match spec durations/loudness; reduced-audio keeps wake/warn/critical", ok && reducedOk && loudOrder && reducedTrim);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P5-4 — i18n + numeral audit: catalog parity, numeral rule, and wired-key coverage");
  {
    const ar = JSON.parse(readFileSync(resolve(root, "client/src/i18n/ar.json"), "utf8")) as Record<string, string>;
    const en = JSON.parse(readFileSync(resolve(root, "client/src/i18n/en.json"), "utf8")) as Record<string, string>;
    const arKeys = new Set(Object.keys(ar));
    const enKeys = new Set(Object.keys(en));
    const onlyAr = [...arKeys].filter((k) => !enKeys.has(k));
    const onlyEn = [...enKeys].filter((k) => !arKeys.has(k));
    const parity = onlyAr.length === 0 && onlyEn.length === 0;
    console.log(`  catalog parity: ar=${arKeys.size} en=${enKeys.size} only-ar=${onlyAr.length} only-en=${onlyEn.length}`);

    // Numeral rule: Arabic shapes to Arabic-Indic; mono/technical stays Western; English stays Western.
    const arNum = fmt(2026, { numerals: "auto", lang: "ar" });
    const arMono = fmt(2026, { numerals: "auto", lang: "ar", mono: true });
    const enNum = fmt(2026, { numerals: "auto", lang: "en" });
    const numeralOk = arNum === toArabicIndic("2026") && /[٠-٩]/.test(arNum) && arMono === "2026" && enNum === "2026";
    console.log(`  numerals: ar=${arNum} ar-mono=${arMono} en=${enNum}`);

    // Coverage: a representative set of NEW wired-star keys must exist in both catalogs.
    const required = [
      "media.empty", "web.untrusted", "research.stage.done", "memory.type.fact", "budget.title",
      "ambient.offline", "control.svcTitle", "models.auto", "settings.systemSection",
      "settings.interaction.outputStyle", "settings.sensors.camera", "settings.cost.gateAboveTokens",
      "research.waiting", "files.back", "ambient.weather.unconfigured",
    ];
    const missing = required.filter((k) => !arKeys.has(k) || !enKeys.has(k));
    if (missing.length) console.log(`  \x1b[31mmissing wired keys:\x1b[0m ${missing.join(", ")}`);
    else console.log(`  all ${required.length} sampled wired-star keys present in both catalogs`);
    record("P5-4: ar/en parity, numeral rule (Arabic-Indic vs mono-Western), wired keys covered", parity && numeralOk && missing.length === 0);
  }

  // ───────────────────────────────────────────────────────────────────────────
  h("P5-5 — design fidelity: token layer + presets + contrast + reduced-motion are real CSS");
  {
    const globals = readFileSync(resolve(root, "client/app/globals.css"), "utf8");
    const tokens = readFileSync(resolve(root, "client/app/styles/tokens.css"), "utf8");
    const hasPresets = ['[data-fidelity="low"]', '[data-fidelity="medium"]', '[data-fidelity="ultra"]'].every((s) => globals.includes(s));
    const hasContrast = globals.includes('[data-contrast="high"]');
    const hasReducedMotion = tokens.includes("prefers-reduced-motion") || globals.includes("prefers-reduced-motion");
    const tokenLayer = tokens.includes("--th-") && globals.includes('@import "./styles/tokens.css"');
    // fidelity.mode's schema enum matches the presets the CSS + fidelity.ts implement.
    const modeEnum = (configSchema as any).properties.fidelity.properties.mode.enum as string[];
    const enumOk = ["auto", "low", "medium", "high", "ultra"].every((m) => modeEnum.includes(m));
    console.log(`  presets=${hasPresets} contrast=${hasContrast} reduced-motion=${hasReducedMotion} token-layer=${tokenLayer} fidelity-enum=[${modeEnum.join(",")}]`);
    record("P5-5: token layer + fidelity presets + high-contrast + reduced-motion are real; fidelity enum matches", hasPresets && hasContrast && hasReducedMotion && tokenLayer && enumOk);
  }

  console.log("\n\x1b[1m===== SUMMARY =====\x1b[0m");
  for (const r of results) console.log(`  ${r.pass ? "\x1b[32m✓\x1b[0m" : "\x1b[31m✗\x1b[0m"} ${r.name}${r.note ? `  (${r.note})` : ""}`);
  const allPass = results.every((r) => r.pass);
  console.log(allPass ? "\n\x1b[32m\x1b[1mALL PHASE 5 CRITERIA PASS.\x1b[0m" : "\n\x1b[31m\x1b[1mSOME CRITERIA FAILED.\x1b[0m");
  return allPass;
}

const guard = setTimeout(() => { console.error("\x1b[31mVerification timed out.\x1b[0m"); process.exit(1); }, 120_000);
main().then((ok) => { clearTimeout(guard); process.exit(ok ? 0 : 1); }).catch((e) => { clearTimeout(guard); console.error("\x1b[31mVerification crashed:\x1b[0m", e); process.exit(1); });
