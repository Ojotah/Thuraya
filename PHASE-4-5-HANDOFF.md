# Phase 4 + 5 — implementation handoff

Phases 4 and 5 of `THURAYA-PLAN.md` are implemented. `npm run typecheck` is green across all
four workspaces (shared/daemon/client/scripts). `verify:p1`, `verify:p2`, `verify:p3`,
`verify:p4`, `verify:p5` all pass offline (`THURAYA_SKIP_LIVE=1`). One pre-existing foundation
issue is documented at the bottom — it is **not** caused by this work.

## What Phase 4 shipped (everything wired)

Daemon (new capabilities are ordinary registry entries, tiered by blast radius, all through the
one security choke point):
- **OS control** — `daemon/src/system/control.ts`: `list_apps` (real `.desktop` scan),
  `list_services`/`service_logs`/`service_control` (systemd; control is **system**-tier),
  `network_status`/`disk_status`/`power_status` (real host reads), `power_action` (**system**),
  `media_status`/`media_control` (MPRIS via `playerctl`). Honest not-available states.
- **Live ambient data** — `daemon/src/tools/live.ts`: `get_weather` (Open-Meteo),
  `get_markets` (Stooq), `get_news` (RSS). Keyless; honest not-configured / offline states.
- **Web reader** — `daemon/src/web/reader.ts`: `read_page` (dependency-free readability;
  untrusted-marked). SSRF/scheme guard; loopback allowed only with `THURAYA_ALLOW_LOOPBACK_FETCH=1`.
- **PIM** — `daemon/src/pim/store.ts` + `daemon/src/tools/pim.ts`: notes/todos/calendar
  (persistent JSON, snapshot-backed reversible writes) + `check_email` (real local Maildir).
- **Research star** — `daemon/src/research/manager.ts` + `daemon/src/tools/research.ts`:
  staged background task (search → read → synthesize on the user's model, cost-gated), evolving
  its research star live via `update_star`; pollable + cancellable.
- **Shared memory (the single cross-sky channel)** — `MemoryStore.recall()` (near-free keyword
  scoring) + `remember`/`recall_memory` tools; memories injected silently into the system prompt.
- **Skills** — `daemon/src/learning/skills.ts` + list/get/save/delete tools; a matched skill's
  instructions join the system prompt.
- **Budget board backend** — `daemon/src/tools/cost.ts` (`cost_status`).
- **Transport** — `daemon/src/transport/ws.ts`: an HTTP sibling on the same port serves `/file`
  (real bytes for the viewers, Range + token-gated + path-confined); a `ui-tool` frame lets UI
  surfaces invoke one registered tool through the same `guardExecute`; a `set-config` frame
  (Phase 5) validates+persists settings; background/scheduled star events broadcast to the sky.

Client (real, payload-driven; no sample data):
- `viewers/MediaStarView.tsx` (real image/video/audio/pdf via `fileUrl`, inline text/code/md/json).
- `files/FileBrowser.tsx` (real `list_files`/`search_files`/`read_file` navigation + open).
- `web/BrowserStar.tsx` (real `web_search`/`read_page`, omnibox, reader, untrusted marker).
- `widgets/ResearchStar.tsx`, `widgets/MemoryStar.tsx`.
- `widgets-ambient/*` rewired to `useWidgetData` polling (Weather/Vitals/Stocks/News/Todos/
  Note/Music/Calendar/MapWidget + Clock world-zones). Calc/Clock were already live.
- `control/{Launcher,ServicesLogs,NetDiskPower,InstallFlow}.tsx`, `models/{ModelPicker,BudgetBoard}.tsx`.
- `shell/SkyShell.tsx` renders research/memory/media/settings star kinds.

## What Phase 5 shipped (fidelity, settings-from-schema, earcons, i18n)

- **Settings from the frozen schema** — `client/src/lib/settingsSchema.ts` derives the settings
  UI 1:1 from `config.schema.json` (no hand list). `SettingsPanel.tsx` renders derived controls
  + writes via `setConfig` (`set-config` → `daemon/src/config.ts` `saveSettingsOverlay`, which
  deep-merges + re-validates against the same schema before persisting; invalid patch is rejected).
  Contrast + reduced-motion now persist to localStorage. Config schema gained
  `interaction.outputStyle`, `interaction.reducedAudio`, and a `widgets` section (all additive).
- **Earcons** — `client/src/lib/earcons.ts` (pure, headless plan layer + spec) and
  `earconsPlayer.ts` (WebAudio). `useEarcons.ts` binds them to state transitions; mounted in
  `app/page.tsx`. Reduced-audio keeps only wake/warn/critical at −6 dB.
- **Output-style presets** — `interaction.outputStyle` → a prompt directive in the orchestrator.
- **i18n** — 136 new keys added to `client/src/i18n/{ar,en}.json` (now 834 each, at parity).
  Numeral rule honored (num() for values, `dir="ltr"` for technical strings).
- **Fidelity/contrast/reduced-motion CSS** already existed in `globals.css`/`tokens.css`; wired.

## Verification status

- `npm run typecheck` → PASS (shared/daemon/client/scripts).
- `verify:p1` `verify:p2` `verify:p3` → PASS (offline; no regression from this work).
- `verify:p4` → PASS (10/10). `verify:p5` → PASS (5/5).
- New harnesses `scripts/verify-p4.ts`, `scripts/verify-p5.ts`; wired into `package.json`
  (`verify:p4`, `verify:p5`, and the `verify` chain).
- Live legs (`P4-G`) are GEMINI_API_KEY-gated and honor `THURAYA_SKIP_LIVE=1`.

Note: web/weather/markets/news real fetches use `curl` and need outbound network — they are
live-machine behaviors. Offline, the harness proves the extraction/tool logic + honest
not-configured/offline states instead.

---

## OPEN ISSUE (pre-existing, NOT from Phase 4/5) — foundation harnesses f0/f1/f3

### Symptom
Run standalone in a bare shell (no `.env.local` sourced):
- `verify:f0` crashes: `TypeError: Cannot read properties of undefined (reading 'indexOf')`
  at `daemon/src/model/providers.ts:26 splitId` ← `buildAdapter` got `model.chat === undefined`.
- `verify:f1` fails one assertion: "Step 0B: pinned routing always returns pinned model".
- `verify:f3` times out.
- `verify:f2` PASSES. `verify:foundation` (the serial chain) times out overall.

### Root cause (diagnosed, code-read)
These harnesses require the ambient env var **`DEFAULT_CHAT_MODEL`** to be set (normally from
`thuraya/.env.local`, which sets it to the NVIDIA production id). Two pre-existing code paths
depend on it:
1. `daemon/src/model/providers.ts` resolves the chat model as
   `config.model.chatEnv ? process.env[config.model.chatEnv]! : config.model.chat`.
   The canonical config uses `chatEnv: "DEFAULT_CHAT_MODEL"` and has **no** `chat` key, so when
   `DEFAULT_CHAT_MODEL` is unset the id is `undefined` → `splitId(undefined)` throws (f0).
2. `daemon/src/model/router.ts:110` has an **operator-precedence bug** (pre-existing):
   `const modelId = routing?.pinned ?? config.model.chatEnv ? process.env[config.model.chatEnv]! : config.model.chat;`
   `??` binds tighter than `?:`, so this parses as
   `(routing?.pinned ?? chatEnv) ? process.env[chatEnv] : config.model.chat` — i.e. it returns
   `process.env.DEFAULT_CHAT_MODEL` instead of `routing.pinned`. f1's pinned test only passes
   when `DEFAULT_CHAT_MODEL === "alpha/alpha-chat"` (the value it happens to expect).

Neither path was touched by Phase 4/5. Confirmation it is not a regression: `verify:p1/p2/p3`
exercise the same `buildRuntime → loadConfig → router → orchestrator` paths and all pass; and
the Phase-4/5 settings overlay in `loadConfig` applies **only** to the default config path
(explicit paths, which the foundation harnesses use, are byte-identical to before).

### How I tried to confirm the fix and why it stalled
- Reading the code (above) is the confident diagnosis.
- I tried to re-run f0/f1/f3 with `DEFAULT_CHAT_MODEL=alpha/alpha-chat` exported. In this
  sandbox shell, **any** Bash invocation that both sets `DEFAULT_CHAT_MODEL` and launches
  `node`/`npm` returns "Exit code 1" with no output and does not create its redirect file
  (setting the var alone + `echo` works fine; running node without the var works fine). I could
  not capture a clean pass/fail from those runs — a shell/sandbox quirk, not the code. So the
  in-environment green run of f0/f1/f3 is unconfirmed, though the code analysis is unambiguous.

### Suggested fixes for next session
1. Make the foundation harnesses self-contained like p3/p4 do: add
   `process.env.DEFAULT_CHAT_MODEL ??= "alpha/alpha-chat";` at the top of `verify-f0/f1/f3.ts`
   (and/or point the demo configs' `model.chat` at the mock instead of relying on the env).
2. Fix the real precedence bug in `router.ts:110` (and the analogous ternary at lines 117/126):
   wrap the `chatEnv ? env : chat` in parentheses so `??` cannot swallow the ternary condition:
   `const modelId = routing?.pinned ?? ((config.model as any).chatEnv ? process.env[(config.model as any).chatEnv]! : (config.model as any).chat);`
   Then `verify:f1`'s pinned assertion passes regardless of `DEFAULT_CHAT_MODEL`.
3. Re-run `npm run verify` with `.env.local` sourced (or `DEFAULT_CHAT_MODEL` exported) to get the
   full chain green; expect f0/f3 to pass once the env is present.
