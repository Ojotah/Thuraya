# Limitless Vibes — Design System

**Limitless Vibes** is a premium event-management platform: discover events, pick exact seats on an interactive map, pay (Stripe), and walk in with a QR ticket. Organizers get a full admin dashboard (revenue, ticket sales, bookings). Target quality bar: Apple / Stripe / Airbnb Experiences — a "billion-dollar" Ticketmaster competitor. Stack it's designed for: Next.js 15 + Tailwind + Framer Motion + Supabase + Stripe. Currency is JOD (Jordan); VAT is 16%.

This system was built from a written product brief (no prior codebase or Figma). Reference repos suggested as further reading on design craft (not brand sources):
- https://github.com/VoltAgent/awesome-claude-design
- https://github.com/pbakaus/impeccable
- https://github.com/Leonxlnx/taste-skill

## CONTENT FUNDAMENTALS

- **Voice:** confident, concise, second person ("Your seats are locked in", "You're going."). The product speaks like a sharp concierge — never like a system ("We have successfully processed…" is banned).
- **Casing:** Title Case for CTAs and nav ("Explore Events", "Pay Now", "Continue to Checkout"); sentence case for body and hints. Uppercase is reserved for overline eyebrows and badges (tracked +0.18em).
- **No emoji. No exclamation marks.** Excitement comes from type scale and gold, not punctuation.
- **Numbers do the selling:** "42 seats left", "1.2M+ tickets issued", "Pay Now · 117.60 JOD". Prices always carry the currency; totals to 2 decimals. Buttons state outcomes, never "Submit".
- **Microcopy reassures at friction points:** "Seats held for 10 minutes", "Free cancellation up to 48h before the event", "Your card details never touch our servers".
- **Signature headline:** "Experience Events Without Limits" — the brand's headline pattern is a plain white phrase with the emotional tail in gradient gold ("Without Limits", "The night, upgraded.").

## VISUAL FOUNDATIONS

- **Color:** deep navy ground (`--bg-app #05163A`, deepest `#020B22` for admin sidebar/footer), cards `#0B224F`. ONE accent: gold `#D4A13A`. Gold = action + premium (primary buttons, prices, active states, VIP). Blue `#3B82F6` is informational only (normal seats/tier). Green/red strictly semantic (success/selected, danger/booked). Never introduce other hues in UI chrome; colorful imagery is allowed.
- **Gradients:** gold gradient (`--gradient-gold`, 135°) on primary buttons, VIP badges, the stage; radial navy `--gradient-hero` for heroes; `--gradient-fade-bottom` as protection over imagery. Never bluish-purple UI gradients — color belongs to posters.
- **Type:** Clash Display (semibold, −2% tracking, 1.05–1.2 leading) for every headline; Satoshi for UI/body (1.6 leading); Satoshi Black 900 for stats and prices; JetBrains Mono for booking codes, seat IDs and table numerals. Scale: 72/56/40/28/20 display, 16 body, 12 tracked-caps overline.
- **Backgrounds:** flat navy. Depth comes from elevation ramp (sunken `#081D45` → card `#0B224F` → raised `#122C61`), not texture. Imagery = abstract stage-light gradients w/ grain (see `assets/posters/`), always behind a fade or inside a 16:10/4:5 crop.
- **Glass:** glassmorphism is for *floating chrome only* — navbar, search pill, toasts, modal overlays, hero meta panels: 5–9% white fill, 10–16% white border, 20px blur. Content cards are opaque navy.
- **Borders:** 1px `rgba(255,255,255,.08)` subtle / `.16` strong (hover); gold border `rgba(212,161,58,.45)` marks selection.
- **Shadows:** deep soft dark shadows (`--shadow-card` adds a 1px inner top highlight); gold/success **glows** for selected or celebratory elements. No light-theme grey shadows.
- **Radii:** 10 chips-in-cards / 14 inputs+buttons / 20 cards / 28 modals & panels / full pills. Round, never sharp.
- **Motion:** expo-out `cubic-bezier(.16,1,.3,1)` 140–240ms for everything; gentle spring `cubic-bezier(.34,1.4,.4,1)` for seats, switches, modal entrances (480ms). Hovers: cards lift −4px + border brightens + image zooms 1.05; primary buttons lift −1px + brighten + gold glow. Press: scale .97 / brightness .96. No infinite loops.
- **Layout:** 1200px container, generous section gaps (64–128px), sticky glass navbar (72px), sticky summary asides (top 96px). Mobile-first responsive: asides stack under content ≤1024px, sidebar/nav links collapse ≤720px.
- **Cards:** opaque `--surface-card`, 1px subtle border, radius 20, `--shadow-card`, optional top-left sheen (`--gradient-card-sheen`).

## ICONOGRAPHY

- **System: [Lucide](https://lucide.dev)** via CDN UMD (`https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js`), stroke 1.75 (2 inside buttons), sized 14–20px, color inherited. Render through the `Icon` component (`components/core/Icon.jsx`) — never hand-draw SVGs.
  - This is a **flagged substitution**: the brief named no icon set; Lucide's 1.5–2px stroke geometry matches the Stripe/Apple register. Swap by replacing the CDN script + Icon wrapper if the brand adopts another set.
- Recurring vocabulary: `crown` (VIP), `ticket`, `calendar`, `map-pin`, `armchair` (seats), `qr-code`, `download`, `lock`/`shield-check` (payment trust), `sparkles` (hype), `trending-up/down` (stats).
- **No icon font, no emoji.** Unicode glyphs only as typographic separators (`·`).
- The logo is code, not an image: `Logo` component (gold `LV` tile + "Limitless *Vibes*" wordmark, "Vibes" always gradient gold). Static markup version in `guidelines/brand-logo.html`.
- Imagery placeholders: 6 canvas-generated stage-light posters + 2 wide banners in `assets/` — replace with real event photography when available (keep crops + protection fades).

## FONTS

Webfonts load from CDN (`tokens/fonts.css`): **Clash Display** + **Satoshi** (Fontshare) and **JetBrains Mono** (Google Fonts). No binaries are vendored — if offline use is needed, drop `.woff2` files into `assets/fonts/` and rewrite `tokens/fonts.css` with `@font-face` rules. Both Fontshare families were chosen for the brief's "modern premium" ask; flag if the brand owns different faces.

## INDEX

- `styles.css` — global entry; imports everything in `tokens/` + `components/components.css`.
- `tokens/` — `colors.css` (scales, semantic aliases, gradients, seat states), `typography.css`, `spacing.css`, `effects.css` (radii/shadows/glows/motion), `fonts.css`, `base.css` (body defaults + `.lv-overline`, `.lv-gold-text`, `.lv-glass` utilities).
- `components/` — React primitives, one folder per concern; each has `.jsx` + `.d.ts` + `.prompt.md` + a specimen card:
  - `core/` — Icon, Logo, Button, IconButton, Badge, Chip, Avatar
  - `forms/` — Input, Select, Switch, QuantityStepper, SearchBar
  - `cards/` — EventCard, TicketCard, StatCard
  - `booking/` — Seat, SeatLegend, QRTicket
  - `navigation/` — Navbar, Tabs, Sidebar
  - `feedback/` — Modal, Toast
- `ui_kits/web/` — full 8-screen click-through app (`index.html`); see its README.
- `templates/app-page/` — copyable starting folder for new pages on this system.
- `guidelines/` — foundation specimen cards (colors, type, spacing, brand) shown in the Design System tab.
- `assets/` — generated poster/banner imagery.
- `SKILL.md` — agent-facing usage instructions.

Components are consumed from the compiled bundle: load `_ds_bundle.js` and read `window.LimitlessVibesDesignSystem_a01bdc`.
