/* THURAYA — shared sky/presence canvas engine.
   window.ThurayaSky.start() scans the document:
     canvas[data-sky]      — starfield. data-density, data-bloom, data-static
     canvas[data-pleiades] — presence cluster. value = idle|listening|thinking|speaking|acting|error|offline
                             data-scale (0-1), data-lite (flat 2D low-tier variant)
   Returns a stop() function. Honors prefers-reduced-motion (freeze at a good frame). */
(function () {
  const PTS = [[.34, .56], [.45, .43], [.54, .57], [.64, .41], [.72, .53], [.50, .28], [.40, .70]];
  const EDGES = [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [2, 6]];

  function start(opts) {
    opts = opts || {};
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches || opts.reducedMotion;
    const pointer = { x: .5, y: .5 };
    document.querySelectorAll('[data-parallax-frame]').forEach(f => {
      f.addEventListener('mousemove', e => {
        const r = f.getBoundingClientRect();
        pointer.x = (e.clientX - r.left) / r.width;
        pointer.y = (e.clientY - r.top) / r.height;
      });
    });

    const items = [];
    document.querySelectorAll('canvas[data-sky]').forEach(cv => items.push({ cv, kind: 'sky', stars: null, density: (+cv.dataset.density || 1) * (opts.densityMul || 1), bloom: cv.hasAttribute('data-bloom'), static: cv.hasAttribute('data-static') }));
    document.querySelectorAll('canvas[data-pleiades]').forEach(cv => items.push({ cv, kind: 'pl', scale: +cv.dataset.scale || 1, lite: cv.hasAttribute('data-lite') }));

    function star(ctx, x, y, r, alpha, gold, bloom) {
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      if (bloom) { ctx.shadowColor = gold ? 'rgba(230,194,108,.95)' : 'rgba(200,215,255,.9)'; ctx.shadowBlur = r * 5; }
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
      g.addColorStop(0, '#FFFFFF');
      g.addColorStop(.35, gold ? '#F0DA9F' : '#DCE4F2');
      g.addColorStop(1, 'rgba(212,161,58,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 6.2832); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }

    function drawSky(it, t, w, h, ctx) {
      if (!it.stars) {
        const n = Math.round(w * h / 9000 * it.density);
        it.stars = Array.from({ length: n }, () => ({ x: Math.random(), y: Math.random(), r: .4 + Math.random() * 1.3, ph: Math.random() * 6.28, sp: .3 + Math.random() * 1.1, ly: Math.random() < .22 ? 2 : (Math.random() < .5 ? 1 : 0), g: Math.random() < .12 }));
      }
      ctx.clearRect(0, 0, w, h);
      const px = pointer.x - .5, py = pointer.y - .5;
      for (const s of it.stars) {
        const par = (s.ly + 1) * 7;
        const drift = it.static ? 0 : t * .0016 * (s.ly * .6 + .2);
        const x = (((s.x + drift) % 1 + 1) % 1) * w - px * par;
        const y = s.y * h - py * par;
        const a = it.static ? (.35 + .3 * (.5 + .5 * Math.sin(s.ph))) : (.25 + .5 * (.5 + .5 * Math.sin(t * s.sp + s.ph)));
        ctx.globalAlpha = a;
        if (it.bloom && s.r > 1) { ctx.shadowColor = s.g ? 'rgba(212,161,58,.9)' : 'rgba(190,210,255,.8)'; ctx.shadowBlur = 7 * s.r; } else ctx.shadowBlur = 0;
        ctx.fillStyle = s.g ? '#E6C26C' : '#DCE4F2';
        ctx.beginPath(); ctx.arc(x, y, s.r * (s.ly * .35 + .8), 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1; ctx.shadowBlur = 0;
    }

    function drawPl(it, t, w, h, ctx) {
      const st = it.cv.dataset.pleiades;
      const lite = it.lite;
      ctx.clearRect(0, 0, w, h);
      const cx = .5 * w, cy = .5 * h, S = Math.min(w, h) * it.scale;

      if (!lite && st !== 'offline') {
        const neb = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * .55);
        const nebA = st === 'idle' ? .04 : st === 'error' ? .09 : st === 'listening' ? .1 : .07;
        const nebC = (st === 'error') ? '200,30,60' : '212,161,58';
        neb.addColorStop(0, 'rgba(' + nebC + ',' + nebA + ')');
        neb.addColorStop(1, 'rgba(' + nebC + ',0)');
        ctx.fillStyle = neb; ctx.fillRect(0, 0, w, h);
      }

      let pull = 0, rot = 0, pulse = 0, jit = 0;
      if (st === 'listening') pull = .3 + .1 * Math.sin(t * 1.6);
      if (st === 'thinking') rot = t * .45;
      if (st === 'speaking') pulse = Math.abs(Math.sin(t * 2.4)) * .6 + Math.abs(Math.sin(t * 3.9)) * .4;
      if (st === 'error') jit = lite ? 0 : .008;

      const pos = PTS.map((p, i) => {
        let x = p[0] - .5, y = p[1] - .5;
        if (st === 'idle' && !lite) { x += .014 * Math.sin(t * .3 + i * 2.1); y += .014 * Math.cos(t * .26 + i * 1.4); }
        if (st === 'listening') { x *= 1 - pull; y *= 1 - pull; }
        if (st === 'thinking') { const c = Math.cos(rot), s2 = Math.sin(rot); const nx = x * c - y * s2, ny = x * s2 + y * c; x = nx; y = ny; }
        if (st === 'error') { x += (1 + .12 * Math.sin(t * 7 + i * 3)) * x * .18 + jit * Math.sin(t * 31 + i * 9); y += (1 + .12 * Math.cos(t * 6 + i * 2)) * y * .18 + jit * Math.cos(t * 29 + i * 7); }
        return [cx + x * S, cy + y * S];
      });

      // lines
      const lineC = st === 'offline' ? 'rgba(118,130,158,.14)'
        : st === 'error' ? 'rgba(200,30,60,' + (lite ? .3 : (.2 + .18 * Math.abs(Math.sin(t * 5)))) + ')'
        : st === 'acting' ? 'rgba(212,161,58,.34)' : 'rgba(199,206,219,.14)';
      ctx.strokeStyle = lineC; ctx.lineWidth = 1;
      for (let e = 0; e < EDGES.length; e++) {
        if (st === 'error' && !lite && Math.sin(t * 9 + e * 4) > .6) continue; // flicker: lines break
        const [a, b] = EDGES[e];
        ctx.beginPath(); ctx.moveTo(pos[a][0], pos[a][1]); ctx.lineTo(pos[b][0], pos[b][1]); ctx.stroke();
      }

      // stars
      for (let i = 0; i < pos.length; i++) {
        let alpha, r = S * .028 * (i === 1 || i === 3 ? 1.3 : 1);
        const gold = st !== 'offline' && st !== 'error';
        if (st === 'idle') alpha = .4 + (lite ? 0 : .12 * Math.sin(t * .5 + i));
        else if (st === 'listening') { alpha = .95; r *= 1.15; }
        else if (st === 'thinking') alpha = .35 + .6 * (.5 + .5 * Math.sin(t * 3.2 + i * 1.7));
        else if (st === 'speaking') { alpha = .55 + .45 * pulse; r *= 1 + pulse * .5; }
        else if (st === 'error') alpha = .5 + .4 * Math.abs(Math.sin(t * 5 + i));
        else if (st === 'offline') { alpha = .3; r *= .9; }
        else alpha = .8;
        if (lite) {
          ctx.globalAlpha = alpha;
          ctx.fillStyle = st === 'offline' ? '#76829E' : st === 'error' ? '#E36775' : '#C7CEDB';
          ctx.beginPath(); ctx.arc(pos[i][0], pos[i][1], r * 1.4, 0, 6.2832); ctx.fill();
          ctx.globalAlpha = 1;
        } else if (st === 'error') {
          ctx.globalAlpha = alpha;
          ctx.shadowColor = 'rgba(239,68,68,.9)'; ctx.shadowBlur = r * 4;
          ctx.fillStyle = '#FF8A97';
          ctx.beginPath(); ctx.arc(pos[i][0], pos[i][1], r * 1.3, 0, 6.2832); ctx.fill();
          ctx.shadowBlur = 0; ctx.globalAlpha = 1;
        } else {
          star(ctx, pos[i][0], pos[i][1], r, alpha, gold, st !== 'idle' && st !== 'offline');
        }
      }

      // acting comet
      if (st === 'acting' && !lite) {
        const ei = Math.floor(t * .7) % EDGES.length, prog = (t * .7) % 1;
        const [a, b] = EDGES[ei];
        const x = pos[a][0] + (pos[b][0] - pos[a][0]) * prog, y = pos[a][1] + (pos[b][1] - pos[a][1]) * prog;
        for (let k = 1; k <= 5; k++) {
          const p2 = Math.max(0, prog - k * .06);
          star(ctx, pos[a][0] + (pos[b][0] - pos[a][0]) * p2, pos[a][1] + (pos[b][1] - pos[a][1]) * p2, S * .012, .5 - k * .09, true, false);
        }
        star(ctx, x, y, S * .034, 1, true, true);
        if (prog > .85) star(ctx, pos[b][0], pos[b][1], S * .05, (prog - .85) / .15, true, true);
      }

      // listening ring
      if (st === 'listening' && !lite) {
        ctx.strokeStyle = 'rgba(212,161,58,' + (.18 + .12 * Math.sin(t * 1.6)) + ')';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(cx, cy, S * (.3 + .04 * Math.sin(t * 1.6)), 0, 6.2832); ctx.stroke();
      }

      // offline: slash badge
      if (st === 'offline') {
        ctx.strokeStyle = 'rgba(118,130,158,.6)'; ctx.lineWidth = Math.max(1.5, S * .012);
        ctx.beginPath(); ctx.arc(cx, cy, S * .4, 0, 6.2832); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - S * .28, cy + S * .28); ctx.lineTo(cx + S * .28, cy - S * .28); ctx.stroke();
      }
    }

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const t0 = performance.now();
    let raf = 0, stopped = false;
    function loop(now) {
      if (stopped) return;
      const t = reduced ? .8 : (now - t0) / 1000;
      for (const it of items) {
        const cv = it.cv;
        if (!cv.isConnected) continue;
        const rect = cv.getBoundingClientRect();
        if (rect.width === 0) continue;
        const visible = rect.bottom > -60 && rect.top < window.innerHeight + 60;
        if (!visible && it._drawn) continue;
        const w = Math.round(rect.width), h = Math.round(rect.height);
        if (cv.width !== w * dpr || cv.height !== h * dpr) { cv.width = w * dpr; cv.height = h * dpr; it.stars = null; }
        const ctx = cv.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (it.kind === 'sky') { if (it.static && it._drawn) continue; drawSky(it, t, w, h, ctx); }
        else drawPl(it, t, w, h, ctx);
        it._drawn = true;
      }
      if (!reduced) raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    return function stop() { stopped = true; cancelAnimationFrame(raf); };
  }

  window.ThurayaSky = { start };
})();
