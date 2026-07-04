# Best Win VIP — Design System

A luxury online-casino brand launching in **Myanmar**. Refined gold-on-black with a
Burmese royal sensibility. The single brand mark is a crowned **"BW" monogram** —
the **B** rendered in warm gold, the **W** in cool silver, topped by a jewelled crown,
with **"VIP"** set in gold serif caps and a small four-point sparkle.

> **Brand vibe:** restrained luxury, not Vegas neon. Deep warm blacks, polished metallic
> gold, occasional ruby and jade as accents. Bilingual English / Burmese (မြန်မာ).

---

## Sources

- `uploads/6098243168617829861.jpg` and `uploads/assets-1780658738927.jpg` — the supplied
  logo (crowned BW monogram + "VIP"). Both are the same mark. Processed into:
  - `assets/logo-bw-vip.jpg` — original
  - `assets/logo-bw-vip.png` — luminance-keyed transparent background
  - `assets/logo-bw-vip-cropped.png` — tightly cropped transparent mark (**use this one**)
- No codebase, Figma file, deck, or written brand spec was provided. The system below is
  **derived from the logo + the brief** ("luxury, Burmese vibe, online casino, Myanmar launch").
  Everything is a considered first proposal, not a transcription of an existing product —
  flag anything that should change.

---

## Content fundamentals

How Best Win VIP writes copy.

- **Voice:** confident, exclusive, hospitable — a maître d' at a private gold room, never a
  hype-man. Aspirational but calm.
- **Person:** address the player as **you**; the brand is **we** only when reassuring
  (“we pay out in minutes”). Avoid "I".
- **Casing:** Title Case for buttons and short labels (*Deposit Now*, *Become VIP*).
  UPPERCASE only for **overline labels** with wide tracking (*★ MEMBERS ONLY*, *LIVE NOW*).
  Sentence case for body copy and helper text.
- **Length:** short. CTAs are 1–3 words. Hero lines are a single phrase. No paragraphs on
  action screens; reserve sentences for a game's description or T&Cs.
- **Numbers:** always grouped with commas and tabular figures (`128,540,000`). Currency is
  **MMK / Kyats**; show the unit as a quiet gold suffix, never a `$`.
- **Bilingual:** English leads; Burmese (Noto Myanmar) sits beneath as a smaller tagline or
  toggled UI language. Example tagline: *အကောင်းဆုံး ကစားအတွေ့အကြုံ* ("the best gaming experience").
- **Emoji:** none. The brand uses the **★ star**, **◆ diamond**, and **♠ suit** glyphs and the
  crown icon as its only decorative marks — they read as heraldic, not playful.
- **Tone examples:**
  - Hero: *“Mega Jackpot — 128,540,000 · and climbing.”*
  - Reassurance: *“Instant · 0% fee”* under a payment method.
  - Empty/withdraw: *“Withdrawable: 980,000”* — plain, exact, no exclamation.
  - VIP nudge: *“★ Become VIP”* — invitation, not pressure.

---

## Visual foundations

Answers to "what does this brand look like, exactly?"

**Color.** Warm near-black canvas (`--ink-900 #0B0A08`) — never pure `#000`, always a faint warmth
so gold sits in it. A full **gold ramp** (50→900) anchored at `--gold-400 #E3B23C`, and a cooler
**silver ramp** for the "W" and secondary marks. Text is **ivory** (`#F4EFE3`), not white.
Two earned accents from the Myanmar royal palette: **jade** (`#2A9B65`, win/success) and
**ruby** (`#B0303B`, live/hot/alert). Gold always leads; jade and ruby appear only at moments of
outcome or urgency.

**Metallic gradients are the soul of the brand.** Gold surfaces use a ~177° top-lit bevel
(`--grad-gold`); gold *text* uses a higher-contrast sheen via `background-clip:text`
(`--grad-gold-text`) reserved for the wordmark, jackpot numerals, and multipliers. Silver gets its
own gradient. Light always comes from the top.

**Type.** Display = **Cinzel** (engraved Roman caps, ~.015–.02em tracking) for headings and the
wordmark. Body/UI = **Jost** (geometric humanist sans). Burmese = **Noto Serif Myanmar** (display)
and **Noto Sans Myanmar** (body), line-height ≥1.7 for stacked marks. *Substitution note: no brand
font was supplied — these are Google Fonts stand-ins; see Fonts below.*

**Backgrounds.** Solid warm-black with a soft **radial gold vignette** behind heroes and the logo
(`--grad-vignette`). No photographic backgrounds, no busy patterns. Panels use a subtle vertical
warm gradient (`--grad-panel`). Decorative oversized foil numerals ("777") may bleed off a hero at
low opacity.

**Borders.** The luxury edge is a **gold hairline**: `rgba(227,178,60,.16)` default, `.28` on cards,
`.55` on focus/active. Silver hairlines for cool/secondary surfaces. Borders are 1px, never heavy.

**Elevation.** Deep black drop shadows for depth (`--shadow-1`→`-4`). A **gold halo glow**
(`--glow-gold`) is reserved for active, selected, or *winning* states — not ambient decoration.
Gold buttons carry an **inset bevel** (`--inset-gold`): bright top edge + bronze bottom shading.

**Corner radii.** Moderate and architectural: `--r-md 14px` is the default card. **Pills**
(`--r-pill`) only for actions (buttons, chips, badges). Nothing is bubbly.

**Motion.** Calm and weighted. Easing `--ease-lux` `cubic-bezier(.22,1,.36,1)` (smooth decel).
Logo reveal: blur-in + scale-up + a single metallic **shimmer sweep** + settling gold dust.
No infinite loops on content, no bounces. Durations 140/240/480ms.

**Interaction states.**
- *Hover (gold):* brighten to `--grad-gold-bright` + add `--glow-gold`.
- *Press (gold):* shrink to `scale(.985)`, drop the outer shadow, keep the inset bevel.
- *Hover (card/game):* lift `translateY(-2px)` + gold border + halo.
- *Focus (input):* gold border + 3px `rgba(227,178,60,.14)` ring.
- *Disabled:* ink-700 fill, warm-gray-3 text, no shadow, `not-allowed`.

**Transparency & blur.** Sticky top bar and tab bar use `backdrop-filter: blur(10px)` over a
translucent warm-black, so content scrolls beneath the gold hairline. Used sparingly — only for
fixed chrome.

**Imagery vibe.** Warm, low-key, gilded. If photography is ever introduced it should be warm-toned,
high-contrast, with gold light — never cool or pastel. Today the system is illustration-free and
relies on type, metal, and light.

---

## Iconography

- **System:** a custom **Lucide-style** stroked set lives in `ui_kits/casino-app/icons.jsx` —
  24×24 viewBox, **2px** stroke, round caps and joins, `currentColor` so icons inherit gold/ivory.
  A few glyphs (crown, star, flame, chip, spade, dice) are **solid fills** where a filled mark reads
  better at small sizes. These are hand-built React components, drawn to match Lucide's geometry so
  the set can be extended from [lucide.dev](https://lucide.dev) if needed.
- **Brand glyphs:** the heraldic marks **★ (star)**, **◆ (diamond)**, **♠ (spade)**, and the
  **crown** icon double as decoration — e.g. the ornamental gold rule centers a ◆, VIP badges lead
  with a crown or ★.
- **No emoji, ever.** Unicode suit/star/diamond characters are acceptable as inline decorative
  glyphs because they read as casino heraldry, not emoji.
- **Logo as icon:** the cropped monogram (`assets/logo-bw-vip-cropped.png`) is the app icon and the
  top-bar mark. Keep ≥½ mark-height of clear space; only place it on near-black (it carries its own
  glow) or on ivory (silver W loses contrast — prefer dark).
- *Substitution flag:* no brand icon set was supplied; the Lucide-style set is a proposal. Swap to
  the real set when available.

---

## Fonts — substitution notice ⚠️

No brand font files were provided. The system currently loads **Google Fonts** via `@import` in
`colors_and_type.css`:

| Role | Font (substitute) | Why |
|---|---|---|
| Display / wordmark | **Cinzel** | Engraved Roman caps — the "VIP" luxury-serif feel |
| Body / UI | **Jost** | Refined geometric sans, elegant beside Cinzel |
| Burmese display | **Noto Serif Myanmar** | Full Burmese coverage, serif tone |
| Burmese body | **Noto Sans Myanmar** | Legible Burmese at UI sizes |

**Please confirm or send the real brand fonts.** If you have licensed display/body faces, drop the
`woff2` files in `fonts/` and swap the `@import` for `@font-face` rules — the CSS variables
(`--font-display`, `--font-body`, `--font-my-*`) are the only thing the rest of the system reads.

---

## Index — what's in this folder

| Path | What |
|---|---|
| `colors_and_type.css` | **Single source of truth** — all color, gradient, type, spacing, radius, shadow, motion tokens + semantic type classes (`.bw-h1`, `.bw-foil`, `.bw-overline`, …) |
| `Logo Reveal.html` | Animated gold-foil logo splash (1080×1080) — the requested intro/reveal |
| `assets/` | Logo files (original, transparent, cropped) |
| `preview/` | Design-System tab cards (colors, type, spacing, components, brand) |
| `ui_kits/casino-app/` | **The mobile casino app UI kit** — see its own README |
| `screenshots/` | Reference captures |
| `SKILL.md` | Agent-Skill manifest so this system works in Claude Code |

**UI kits**
- `ui_kits/casino-app/` — luxury slots/casino **mobile app**: login, lobby/jackpot, game detail,
  wallet (deposit/withdraw), VIP profile. Interactive click-through in `index.html`.

---

## How to use

1. Link `colors_and_type.css` and build with the CSS variables + `.bw-*` classes.
2. Pull UI components from `ui_kits/casino-app/components.jsx` and screens from `screens.jsx`.
3. Use `assets/logo-bw-vip-cropped.png` for the mark; keep it on dark.
4. Keep gold for primary, jade for win, ruby for live/alert — and let the black breathe.
