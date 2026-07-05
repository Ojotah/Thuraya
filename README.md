<div align="center">

# ✦ Thuraya (الثريا)

**Hands-free, multimodal personal-assistant OS interface**

*Named after the Pleiades star cluster — your machine's night sky.*

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/typescript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Python](https://img.shields.io/badge/python-3.11+-yellow.svg)](https://www.python.org/)

</div>

---

## Overview

Thuraya is a full personal assistant that lets you do **anything** on your machine with **zero physical interaction** — driven by voice, camera vision, and gestures — wrapped in a modern, creative, live visualization layer themed after the **night sky**.

The keyboard and mouse are a fallback, not the primary interface.

### Key Principles

- 🌟 **Model-Agnostic** — Works with any LLM: Claude, GPT, Gemini, local models via Ollama, or any OpenAI-compatible endpoint. BYO-key, free-first.
- 🎙️ **Multimodal Input** — Voice, camera, gestures, gaze, and text — all fused into a single intent.
- 🔒 **Security-First** — Tiered permission system (read → reversible → destructive → system-critical), append-only audit log, filesystem snapshots before destructive ops.
- 🖥️ **Multi-Device** — One daemon on your machine, accessible from any device over a secure tunnel.
- 🌐 **Arabic + English** — RTL-first, bilingual by design.
- 💰 **Cost-Aware** — Local input cheapening, budget gates, smart routing — never silently burns your model budget.

---

## Architecture

```
[Any device: phone / laptop / tablet / room camera + mic]
   ├─ Sensors:  microphone · camera · (optional) depth/gaze
   └─ Display:  chat + live HUD + reactive avatar
        │  (HTTPS/WebSocket for control · WebRTC for audio/video)
        ▼
[Client — PWA, same UI everywhere]
   ├─ Edge perception (low-latency, on-device):
   │     wake-word · hand/gesture tracking · face landmarks · VAD
   └─ Renderer: widgets · HUD · avatar · AR overlay
        │
        ▼
[Orchestrator daemon — always-on, runs on your Linux box]
   ├─ Perception fusion (voice + vision + gesture → one intent)
   ├─ Session/context manager
   ├─ Model Adapter (text + vision, provider-agnostic)
   ├─ Tool registry (MCP servers)
   ├─ Permission engine + sensor-privacy gate
   ├─ Cost governor + smart router
   └─ Audit log + snapshot manager
        │
        ▼
[OS-level execution: filesystem, process control, packages, windows, devices]
```

---

## Monorepo Layout

```
thuraya/
├─ config/                  # Runtime config: model selection, sensors, fidelity, language
│  ├─ thuraya.config.json   # Canonical config (selects model by config, not code)
│  └─ demo.*.json           # Demo variants — differ only by model.chat
├─ shared/                  # @thuraya/shared — Frozen contracts
│  ├─ schemas/              # JSON Schemas (source of truth)
│  └─ src/                  # Generated TypeScript types + validators
├─ daemon/                  # @thuraya/daemon — Orchestrator
│  └─ src/
│     ├─ model/             # Model adapter, providers, router, classifier
│     ├─ tools/             # Tool registry + built-in tools (MCP)
│     ├─ permission/        # Security engine, tiers, audit, snapshots, cost governor
│     ├─ session/           # Session/context/device management
│     ├─ transport/         # WebSocket + WebRTC transport layer
│     ├─ system/            # OS control: display, window manager, package manager
│     └─ file/              # File pipeline: resolve, convert, preview
├─ sidecar/                 # thuraya-sidecar — Python MCP servers over stdio
│  └─ thuraya_sidecar/      # OS tools, vision tools, device tools
├─ client/                  # @thuraya/client — Next.js PWA
│  ├─ app/                  # Next.js App Router pages
│  └─ src/                  # Client source (perception, render, design)
├─ scripts/                 # Dev/demo/verification harness
│  ├─ skeleton.ts           # Walking skeleton (end-to-end round-trip)
│  ├─ verify-p*.ts          # Per-phase acceptance harnesses (new 7-phase plan)
│  ├─ verify-f*.ts          # Foundation suite (pre-replan checks; must stay green)
│  ├─ mock-provider.ts      # Local mock model provider (no API key needed)
│  └─ install-service.sh    # systemd service installer
└─ deploy/                  # Deployment config
   └─ thuraya-daemon.service # systemd unit file
```

---

## Current Status

| Phase | Description | Status |
|-------|------------|--------|
| **P0** | Model-agnostic + multimodal foundation, walking skeleton | ✅ Complete |
| **P1** | Core daemon + file pipeline + model registry + router | ✅ Complete |
| **P2** | Permission & security engine + sensor privacy + cost governor | ✅ Complete |
| **P3** | App/process/package control + web-search fallback | ✅ Complete |
| **P4** | Remote access + client scaffold + media transport | ✅ Complete |
| **P5** | Design system + night-sky theme tokens | 🔲 Planned |
| **P6** | Visual widgets + reactive Pleiades avatar | 🔲 Planned |
| **P7** | Voice interaction (wake word, STT, TTS, barge-in) | 🔲 Planned |
| **P8** | Camera & computer vision | 🔲 Planned |
| **P9** | Gesture & air control | 🔲 Planned |
| **P10** | Perception fusion + AR overlay | 🔲 Planned |

---

## Prerequisites

- **Node.js** ≥ 20
- **npm** (ships with Node.js)
- **Python** ≥ 3.11 + [uv](https://docs.astral.sh/uv/) (for the sidecar)
- **Linux** (Kubuntu/KDE recommended, works on X11 and Wayland)

### Optional

- An API key for your preferred model provider (Anthropic, OpenAI, Google, etc.)
- [Tailscale](https://tailscale.com/) or [WireGuard](https://www.wireguard.com/) for multi-device access

---

## Setup

```bash
# 1. Clone the repo
git clone https://github.com/Ojotah/Thuraya.git
cd Thuraya

# 2. Install Node.js dependencies (workspaces: shared, daemon, client)
npm install

# 3. Generate TypeScript types from JSON Schemas
npm run build:types

# 4. Set up the Python sidecar (requires uv)
cd sidecar && uv sync && cd ..

# 5. (Optional) Copy and configure your environment
cp .env.example .env.local
# Edit .env.local with your API keys
```

---

## Configuration

All configuration lives in `config/thuraya.config.json`. Model selection is **config, never a code branch**.

Key sections:
- **`models.registry`** — Register any model: cloud, OpenAI-compatible, or local
- **`models.routing`** — Auto or pinned routing, never auto-escalates
- **`cost`** — Budget per sky, budget per day, token gate threshold
- **`permissions`** — Confirm destructive ops, require passphrase for system-critical
- **`sensors`** — Camera, mic, cloud vision toggles
- **`language`** — Primary language (Arabic), enabled languages, numeral style
- **`fidelity`** — Auto/manual performance tier (low → ultra)

---

## Commands

```bash
# Walking skeleton — full end-to-end round-trip (text → daemon → tools → envelope)
npm run skeleton

# Phase verification harness (THURAYA-PLAN.md 7-phase numbering)
npm run verify             # foundation suite + all new-plan phase harnesses
npm run verify:p1          # Phase 1 — the star-lifecycle contract (adds a live Gemini leg with GEMINI_API_KEY)
npm run verify:foundation  # pre-replan foundation checks (verify-f0..f6 + verify-phases)

# TypeScript type-checking across all projects
npm run typecheck

# Start the daemon for development (Phase 4+)
npm run dev:daemon

# Test with Gemini (requires GEMINI_API_KEY in .env.local)
npm run demo:gemini
```

Everything runs offline with the mock provider (`scripts/mock-provider.ts`), so the full adapter/tool/envelope spine is exercised without any API key.

---

## Security Model

Thuraya uses a **blast-radius-based** permission system:

| Tier | Examples | Behavior |
|------|----------|----------|
| **Read-only** | List files, read content, check status | Auto-execute, log only |
| **Reversible** | Create file, move file, open app | Execute, notify, one-tap undo |
| **Destructive** | Delete, overwrite, uninstall | Explicit confirmation every time |
| **System-critical** | Boot, users/perms, firewall | Confirmation + passphrase re-entry |

Additional safeguards:
- Append-only audit log of every tool call (with originating modality)
- Filesystem snapshots before destructive operations
- No raw shell access exposed to the model
- Cost governor gates spend above configurable thresholds
- Remote access only over WireGuard/Tailscale, never raw ports

---

## The Night Sky — Design Language

Thuraya's UI vocabulary is the **night sky**:

- **Sky** — A workspace / virtual desktop
- **Star** — Any floating window, widget, app, or pane opened in a sky
- **Constellation** — A named group of related stars
- **Pleiades (Thuraya)** — The assistant's reactive presence: a star cluster that signals state
- **Overview** — Zoomed-out view of all skies and their stars

Every star **floats and is part of the sky** — depth-layered, drifting, glowing, connected by constellation lines — never flat opaque rectangles.

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Shared contracts** | JSON Schema → generated TypeScript types |
| **Daemon** | Node.js, TypeScript, MCP protocol |
| **Sidecar** | Python 3.11+, MCP over stdio |
| **Client** | Next.js (App Router), React, TypeScript |
| **Transport** | WebSocket (control/chat), WebRTC (media) |
| **Database** | Embedded SQLite (local, no external service) |
| **Build** | npm workspaces, tsx, uv |

---

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

Please ensure:
- `npm run typecheck` passes
- Relevant `npm run verify:p*` tests pass
- New tools include JSON Schema, permission tier, and (if visual) a visualization type

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<div align="center">

*Built with ☪ under the Pleiades*

**الثريا — نجمك في سماء التكنولوجيا**

</div>
