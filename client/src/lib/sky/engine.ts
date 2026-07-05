// THURAYA — shared sky/presence canvas engine (TS port of design/thuraya-sky.js).
//
// Faithful port of the original per-state math, with one architectural change for React:
// the original scanned the document once at start(); this version exposes register()/
// unregister() so dynamically-mounted <canvas> elements (star windows, remounted skies) join
// and leave a single shared rAF loop. Mutable attributes (data-pleiades state, scale, lite,
// density, bloom, static) are re-read every frame, so a state change needs no rescan.
//
// Reduced motion: a single frame is drawn (sky t=0, Pleiades t=0.8 so the cluster still looks
// alive) and the rAF loop is NOT kept running — markDirty() schedules a one-shot redraw when a
// canvas is added or its state changes.
//
// Canvas star colors — MUST stay in sync with the --th-star-*/--th-flare-core tokens in tokens.css.
export const STAR_SILVER = "#DCE4F2";
export const STAR_GOLD = "#E6C26C";
export const GRAD_MID = "#F0DA9F";
export const FLARE_CORE = "#F8ECCB";

export type PleiadesState =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "acting"
  | "error"
  | "offline";

// Pleiades geometry (7 stars, 6 constellation edges) — identical to the original.
const PTS: ReadonlyArray<readonly [number, number]> = [
  [0.34, 0.56], [0.45, 0.43], [0.54, 0.57], [0.64, 0.41], [0.72, 0.53], [0.5, 0.28], [0.4, 0.7],
];
const EDGES: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [2, 6],
];

interface Star {
  x: number; y: number; r: number; ph: number; sp: number; ly: number; g: boolean;
}
interface Item {
  cv: HTMLCanvasElement;
  kind: "sky" | "pleiades";
  stars: Star[] | null;
  density: number;
  _drawn: boolean;
}

const TAU = 6.2832;

class SkyEngine {
  private items = new Map<HTMLCanvasElement, Item>();
  private pointer = { x: 0.5, y: 0.5 };
  private parallaxBound = new WeakSet<Element>();
  private raf = 0;
  private running = false;
  private t0 = 0;
  private dpr = 1;
  private reducedOverride: boolean | null = null;

  register(cv: HTMLCanvasElement): void {
    if (this.items.has(cv)) return;
    const kind: "sky" | "pleiades" = cv.hasAttribute("data-pleiades") ? "pleiades" : "sky";
    this.items.set(cv, { cv, kind, stars: null, density: this.readDensity(cv), _drawn: false });
    this.attachParallax();
    this.kick();
  }

  unregister(cv: HTMLCanvasElement): void {
    this.items.delete(cv);
    if (this.items.size === 0) this.stop();
  }

  /** Force a one-shot redraw of a canvas (used after a state/attr change under reduced motion). */
  markDirty(cv: HTMLCanvasElement): void {
    const it = this.items.get(cv);
    if (it) it._drawn = false;
    this.kick();
  }

  setReducedMotion(v: boolean | null): void {
    this.reducedOverride = v;
    // restart under the new regime
    this.stop();
    this.kick();
  }

  private reduced(): boolean {
    if (this.reducedOverride != null) return this.reducedOverride;
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  private readDensity(cv: HTMLCanvasElement): number {
    const base = +(cv.dataset.density ?? "1") || 1;
    return base * this.tierFactor();
  }

  /** Starfield density scales with the active fidelity tier (§15.2) — the signature
      resource-aware effect: a sparser sky on low, a denser bloom on ultra. */
  private tierFactor(): number {
    if (typeof document === "undefined") return 1;
    switch (document.documentElement.dataset.fidelity) {
      case "low": return 0.4;
      case "medium": return 0.75;
      case "ultra": return 1.6;
      default: return 1; // high
    }
  }

  private attachParallax(): void {
    if (typeof document === "undefined") return;
    document.querySelectorAll("[data-parallax-frame]").forEach((f) => {
      if (this.parallaxBound.has(f)) return;
      this.parallaxBound.add(f);
      f.addEventListener("mousemove", (e) => {
        const r = (f as HTMLElement).getBoundingClientRect();
        const me = e as MouseEvent;
        this.pointer.x = (me.clientX - r.left) / r.width;
        this.pointer.y = (me.clientY - r.top) / r.height;
      });
    });
  }

  private kick(): void {
    if (typeof window === "undefined") return;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    if (this.reduced()) {
      // one-shot draw; do not keep a loop running
      cancelAnimationFrame(this.raf);
      this.raf = requestAnimationFrame(() => this.drawAll(0.8, true));
      return;
    }
    if (this.running) return;
    this.running = true;
    this.t0 = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  private stop(): void {
    this.running = false;
    if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
  }

  private loop = (now: number): void => {
    if (!this.running) return;
    const t = (now - this.t0) / 1000;
    this.drawAll(t, false);
    this.raf = requestAnimationFrame(this.loop);
  };

  private drawAll(t: number, reduced: boolean): void {
    // Re-read the DPR each pass: browser zoom / moving the window across monitors changes it.
    this.dpr = typeof window !== "undefined" ? Math.min(2, window.devicePixelRatio || 1) : this.dpr;
    for (const it of this.items.values()) {
      const cv = it.cv;
      if (!cv.isConnected) continue;
      const rect = cv.getBoundingClientRect();
      if (rect.width === 0) continue;
      const visible = rect.bottom > -60 && rect.top < window.innerHeight + 60;
      if (!visible && it._drawn) continue;
      const w = Math.round(rect.width), h = Math.round(rect.height);
      const dpr = this.dpr;
      // Compare against ROUNDED backing sizes: canvas.width truncates to an integer, so with a
      // fractional DPR (display scaling / browser zoom) `cv.width !== w * dpr` was true every
      // frame — resizing the canvas and re-rolling the whole starfield 60+ times a second (the
      // "stars swim fast" bug on scaled displays).
      const bw = Math.round(w * dpr), bh = Math.round(h * dpr);
      if (cv.width !== bw || cv.height !== bh) {
        cv.width = bw; cv.height = bh; it.stars = null;
      }
      const density = this.readDensity(cv);
      if (density !== it.density) { it.density = density; it.stars = null; }
      const ctx = cv.getContext("2d");
      if (!ctx) continue;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (it.kind === "sky") {
        const isStatic = cv.hasAttribute("data-static");
        if (isStatic && it._drawn && !reduced) continue;
        this.drawSky(it, reduced ? 0 : t, w, h, ctx);
      } else {
        this.drawPleiades(it, t, w, h, ctx);
      }
      it._drawn = true;
    }
  }

  private starGlow(
    ctx: CanvasRenderingContext2D, x: number, y: number, r: number, alpha: number, gold: boolean, bloom: boolean,
  ): void {
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (bloom) { ctx.shadowColor = gold ? "rgba(230,194,108,.95)" : "rgba(200,215,255,.9)"; ctx.shadowBlur = r * 5; }
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    g.addColorStop(0, "#FFFFFF");
    g.addColorStop(0.35, gold ? "#F0DA9F" : "#DCE4F2");
    g.addColorStop(1, "rgba(212,161,58,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r * 3, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }

  private drawSky(it: Item, t: number, w: number, h: number, ctx: CanvasRenderingContext2D): void {
    const bloom = it.cv.hasAttribute("data-bloom");
    const isStatic = it.cv.hasAttribute("data-static");
    if (!it.stars) {
      const n = Math.round((w * h) / 9000 * it.density);
      it.stars = Array.from({ length: n }, () => ({
        x: Math.random(), y: Math.random(), r: 0.4 + Math.random() * 1.3, ph: Math.random() * 6.28,
        sp: 0.3 + Math.random() * 1.1, ly: Math.random() < 0.22 ? 2 : Math.random() < 0.5 ? 1 : 0,
        g: Math.random() < 0.12,
      }));
    }
    ctx.clearRect(0, 0, w, h);
    const px = this.pointer.x - 0.5, py = this.pointer.y - 0.5;
    for (const s of it.stars) {
      const par = (s.ly + 1) * 7;
      const drift = isStatic ? 0 : t * 0.0016 * (s.ly * 0.6 + 0.2);
      const x = ((((s.x + drift) % 1) + 1) % 1) * w - px * par;
      const y = s.y * h - py * par;
      const a = isStatic
        ? 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(s.ph))
        : 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
      ctx.globalAlpha = a;
      if (bloom && s.r > 1) {
        ctx.shadowColor = s.g ? "rgba(212,161,58,.9)" : "rgba(190,210,255,.8)"; ctx.shadowBlur = 7 * s.r;
      } else ctx.shadowBlur = 0;
      ctx.fillStyle = s.g ? STAR_GOLD : STAR_SILVER;
      ctx.beginPath(); ctx.arc(x, y, s.r * (s.ly * 0.35 + 0.8), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  }

  private drawPleiades(it: Item, t: number, w: number, h: number, ctx: CanvasRenderingContext2D): void {
    const st = (it.cv.dataset.pleiades || "idle") as PleiadesState;
    const lite = it.cv.hasAttribute("data-lite");
    const scale = +(it.cv.dataset.scale ?? "1") || 1;
    ctx.clearRect(0, 0, w, h);
    const cx = 0.5 * w, cy = 0.5 * h, S = Math.min(w, h) * scale;

    if (!lite && st !== "offline") {
      const neb = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * 0.55);
      const nebA = st === "idle" ? 0.04 : st === "error" ? 0.09 : st === "listening" ? 0.1 : 0.07;
      const nebC = st === "error" ? "200,30,60" : "212,161,58";
      neb.addColorStop(0, "rgba(" + nebC + "," + nebA + ")");
      neb.addColorStop(1, "rgba(" + nebC + ",0)");
      ctx.fillStyle = neb; ctx.fillRect(0, 0, w, h);
    }

    let pull = 0, rot = 0, pulse = 0, jit = 0;
    if (st === "listening") pull = 0.3 + 0.1 * Math.sin(t * 1.6);
    if (st === "thinking") rot = t * 0.45;
    if (st === "speaking") pulse = Math.abs(Math.sin(t * 2.4)) * 0.6 + Math.abs(Math.sin(t * 3.9)) * 0.4;
    if (st === "error") jit = lite ? 0 : 0.008;

    const pos = PTS.map((p, i) => {
      let x = p[0] - 0.5, y = p[1] - 0.5;
      if (st === "idle" && !lite) { x += 0.014 * Math.sin(t * 0.3 + i * 2.1); y += 0.014 * Math.cos(t * 0.26 + i * 1.4); }
      if (st === "listening") { x *= 1 - pull; y *= 1 - pull; }
      if (st === "thinking") { const c = Math.cos(rot), s2 = Math.sin(rot); const nx = x * c - y * s2, ny = x * s2 + y * c; x = nx; y = ny; }
      if (st === "error") {
        x += (1 + 0.12 * Math.sin(t * 7 + i * 3)) * x * 0.18 + jit * Math.sin(t * 31 + i * 9);
        y += (1 + 0.12 * Math.cos(t * 6 + i * 2)) * y * 0.18 + jit * Math.cos(t * 29 + i * 7);
      }
      return [cx + x * S, cy + y * S] as [number, number];
    });

    // constellation lines
    const lineC = st === "offline" ? "rgba(118,130,158,.14)"
      : st === "error" ? "rgba(200,30,60," + (lite ? 0.3 : 0.2 + 0.18 * Math.abs(Math.sin(t * 5))) + ")"
      : st === "acting" ? "rgba(212,161,58,.34)" : "rgba(199,206,219,.14)";
    ctx.strokeStyle = lineC; ctx.lineWidth = 1;
    for (let e = 0; e < EDGES.length; e++) {
      if (st === "error" && !lite && Math.sin(t * 9 + e * 4) > 0.6) continue; // flicker: lines break
      const [a, b] = EDGES[e];
      ctx.beginPath(); ctx.moveTo(pos[a][0], pos[a][1]); ctx.lineTo(pos[b][0], pos[b][1]); ctx.stroke();
    }

    // stars
    for (let i = 0; i < pos.length; i++) {
      let alpha = 0.8;
      let r = S * 0.028 * (i === 1 || i === 3 ? 1.3 : 1);
      const gold = st !== "offline" && st !== "error";
      if (st === "idle") alpha = 0.4 + (lite ? 0 : 0.12 * Math.sin(t * 0.5 + i));
      else if (st === "listening") { alpha = 0.95; r *= 1.15; }
      else if (st === "thinking") alpha = 0.35 + 0.6 * (0.5 + 0.5 * Math.sin(t * 3.2 + i * 1.7));
      else if (st === "speaking") { alpha = 0.55 + 0.45 * pulse; r *= 1 + pulse * 0.5; }
      else if (st === "error") alpha = 0.5 + 0.4 * Math.abs(Math.sin(t * 5 + i));
      else if (st === "offline") { alpha = 0.3; r *= 0.9; }

      if (lite) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = st === "offline" ? "#76829E" : st === "error" ? "#E36775" : "#C7CEDB";
        ctx.beginPath(); ctx.arc(pos[i][0], pos[i][1], r * 1.4, 0, TAU); ctx.fill();
        ctx.globalAlpha = 1;
      } else if (st === "error") {
        ctx.globalAlpha = alpha;
        ctx.shadowColor = "rgba(239,68,68,.9)"; ctx.shadowBlur = r * 4;
        ctx.fillStyle = "#FF8A97";
        ctx.beginPath(); ctx.arc(pos[i][0], pos[i][1], r * 1.3, 0, TAU); ctx.fill();
        ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      } else {
        this.starGlow(ctx, pos[i][0], pos[i][1], r, alpha, gold, st !== "idle" && st !== "offline");
      }
    }

    // acting comet along a constellation edge
    if (st === "acting" && !lite) {
      const ei = Math.floor(t * 0.7) % EDGES.length, prog = (t * 0.7) % 1;
      const [a, b] = EDGES[ei];
      const x = pos[a][0] + (pos[b][0] - pos[a][0]) * prog, y = pos[a][1] + (pos[b][1] - pos[a][1]) * prog;
      for (let k = 1; k <= 5; k++) {
        const p2 = Math.max(0, prog - k * 0.06);
        this.starGlow(ctx, pos[a][0] + (pos[b][0] - pos[a][0]) * p2, pos[a][1] + (pos[b][1] - pos[a][1]) * p2, S * 0.012, 0.5 - k * 0.09, true, false);
      }
      this.starGlow(ctx, x, y, S * 0.034, 1, true, true);
      if (prog > 0.85) this.starGlow(ctx, pos[b][0], pos[b][1], S * 0.05, (prog - 0.85) / 0.15, true, true);
    }

    // listening ring
    if (st === "listening" && !lite) {
      ctx.strokeStyle = "rgba(212,161,58," + (0.18 + 0.12 * Math.sin(t * 1.6)) + ")";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(cx, cy, S * (0.3 + 0.04 * Math.sin(t * 1.6)), 0, TAU); ctx.stroke();
    }

    // offline: circle + slash badge
    if (st === "offline") {
      ctx.strokeStyle = "rgba(118,130,158,.6)"; ctx.lineWidth = Math.max(1.5, S * 0.012);
      ctx.beginPath(); ctx.arc(cx, cy, S * 0.4, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx - S * 0.28, cy + S * 0.28); ctx.lineTo(cx + S * 0.28, cy - S * 0.28); ctx.stroke();
    }
  }
}

/** One shared engine instance drives every registered canvas via a single rAF loop. */
export const sky = new SkyEngine();
