/* Four steps under four ballpoint drawings (home page, the "Four steps from today to test day" list).

   The drawings are made here, in code, in one blue ballpoint on the page's own paper. A ballpoint keeps one
   weight and cannot be taken back, so each drawing is made the way a student doodles in a margin: the outline
   first, then the detail, then hatching in one direction, a cross layer where it is darker, a third direction in
   the deepest shade, and the solid parts scribbled in last. Where a firm line stops, the ball leaves a bead.
   Every mark comes from a seeded generator, so a drawing is the same on every visit.

   Swipe (or drag) across a drawing to cut it in two; the halves fall away and the step under it comes forward.
   A tap, a click, or Enter on the focused drawing cuts it too, and "Show all four" opens whatever is left.
   Nothing is timed or scored, and nothing can be missed. With reduced motion the drawings appear finished and
   simply part. Without scripting, or without a canvas, the list is just the four steps. */
(() => {
  const wrap = document.querySelector('[data-steps]');
  if (!wrap) return;
  const list = wrap.querySelector('.steps');
  const items = [...list.children];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx || !items.length) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const allBtn = document.querySelector('[data-steps-all]');
  const hint = document.querySelector('[data-steps-hint]');
  if (!allBtn || !hint) return;
  const TAU = Math.PI * 2;

  /* ---------- the ink: the page's ballpoint token, read through the canvas so any colour syntax resolves ---------- */
  const readInk = () => {
    ctx.fillStyle = getComputedStyle(wrap).color;
    ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-biro').trim() || ctx.fillStyle;
    return ctx.fillStyle;
  };
  let INK = readInk();

  /* ---------- a seeded hand ---------- */
  const rngOf = (seed) => () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  const arc = (cx, cy, rx, ry, a0, a1, n = 40) => {
    const p = [];
    for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); }
    return p;
  };
  const circle = (cx, cy, r, n = 48) => arc(cx, cy, r, r, 0, TAU, n).slice(0, -1);
  const rrect = (x, y, w, h, r) => [
    ...arc(x + w - r, y + r, r, r, -Math.PI / 2, 0, 5), ...arc(x + w - r, y + h - r, r, r, 0, Math.PI / 2, 5),
    ...arc(x + r, y + h - r, r, r, Math.PI / 2, Math.PI, 5), ...arc(x + r, y + r, r, r, Math.PI, Math.PI * 1.5, 5),
  ];
  const turn = (pts, deg, cx = 100, cy = 100) => {
    const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    return pts.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
  };
  const resample = (pts, step) => {
    const out = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], d = dist(a, b), n = Math.max(1, Math.ceil(d / step));
      for (let j = 1; j <= n; j++) out.push([a[0] + ((b[0] - a[0]) * j) / n, a[1] + ((b[1] - a[1]) * j) / n]);
    }
    return out;
  };
  /* a hand never draws a true line: each point wanders sideways on two slow waves */
  const wobble = (pts, amp, rng) => {
    const r = resample(pts, 2.5);
    const p1 = rng() * TAU, p2 = rng() * TAU, f1 = 0.03 + rng() * 0.03, f2 = 0.08 + rng() * 0.05;
    let s = 0;
    return r.map((pt, i) => {
      if (i) s += dist(r[i - 1], pt);
      const a = r[Math.max(0, i - 1)], b = r[Math.min(r.length - 1, i + 1)];
      const l = dist(a, b) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
      const o = amp * (0.7 * Math.sin(s * f1 + p1) + 0.3 * Math.sin(s * f2 + p2));
      return [pt[0] + nx * o, pt[1] + ny * o];
    });
  };
  /* parallel strokes across a region (rings filled even-odd), each stopping a hair short of the edge */
  const hatchSegs = (rings, deg, gap, rng) => {
    const a = (deg * Math.PI) / 180, c = Math.cos(-a), s = Math.sin(-a), ci = Math.cos(a), si = Math.sin(a);
    const R = rings.map((ring) => ring.map(([x, y]) => [x * c - y * s, x * s + y * c]));
    let y0 = Infinity, y1 = -Infinity;
    R.forEach((ring) => ring.forEach(([, y]) => { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }));
    const out = [];
    for (let y = y0 + gap * (0.35 + rng() * 0.4); y < y1; y += gap * (0.85 + rng() * 0.3)) {
      const xs = [];
      R.forEach((ring) => {
        for (let i = 0; i < ring.length; i++) {
          const [ax, ay] = ring[i], [bx, by] = ring[(i + 1) % ring.length];
          if ((ay <= y) !== (by <= y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
        }
      });
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const xa = xs[i] + 0.4 + rng() * 1.1, xb = xs[i + 1] - 0.4 - rng() * 1.1;
        if (xb - xa < 2.2) continue;
        out.push([[xa * ci - y * si, xa * si + y * ci], [xb * ci - y * si, xb * si + y * ci]]);
      }
    }
    return out;
  };
  const hull = (pts) => {
    const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.reverse()) { while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  };

  /* ---------- one drawing: a list of marks, in the order the pen makes them ---------- */
  const PASSES = ['line', 'detail', 'h1', 'h2', 'h3', 'fill'];
  const WEIGHT = { line: 1.7, detail: 1.2, h1: 0.95, h2: 0.95, h3: 0.95, fill: 1.3 };
  function sheet(seed) {
    const rng = rngOf(seed), marks = [], outline = [];
    const api = {
      rng,
      /* a contour: outline points also feed the cut's silhouette */
      line(pts, { pass = 'line', closed = false, bead = true, amp = 0.55, silhouette = pass === 'line' } = {}) {
        let p = pts;
        if (closed) {
          /* a closed shape drawn by hand starts anywhere and runs a little past where it began */
          const k = Math.floor(rng() * pts.length), turnPts = pts.slice(k).concat(pts.slice(0, k));
          const over = Math.max(2, Math.round(pts.length * 0.06));
          p = turnPts.concat(turnPts.slice(0, over + 1));
        }
        if (silhouette) outline.push(...pts);
        marks.push({ p: wobble(p, amp, rng), w: WEIGHT[pass], pass, bead });
      },
      hatch(rings, deg, gap, pass = 'h1') {
        for (const [a, b] of hatchSegs(rings, deg + (rng() - 0.5) * 3, gap, rng)) {
          const bow = (rng() - 0.5) * 1.4, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
          const l = dist(a, b) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
          marks.push({ p: wobble([a, [mx + nx * bow, my + ny * bow], b], 0.25, rng), w: WEIGHT[pass], pass, bead: false });
        }
      },
      /* a solid area: scribbled back and forth, close enough that the paper barely shows */
      fill(rings, deg = 35) {
        const segs = hatchSegs(rings, deg, 1.05, rng);
        segs.forEach(([a, b], i) => marks.push({ p: wobble(i % 2 ? [b, a] : [a, b], 0.15, rng), w: WEIGHT.fill, pass: 'fill', bead: false }));
      },
      done() {
        marks.sort((m, n) => PASSES.indexOf(m.pass) - PASSES.indexOf(n.pass));
        /* time per mark follows the ballpoint film: long strokes cover ground fast, short fiddly ones take longer */
        let t = 0, last = marks[0] && marks[0].pass;
        for (const m of marks) {
          m.cum = [0];
          for (let i = 1; i < m.p.length; i++) m.cum.push(m.cum[i - 1] + dist(m.p[i - 1], m.p[i]));
          m.len = m.cum[m.cum.length - 1] || 0.001;
          if (m.pass !== last) { t += 24; last = m.pass; }
          m.t0 = t; t += 2 + Math.pow(m.len, 0.85) * (m.pass === 'fill' ? 0.25 : 1); m.t1 = t;
        }
        return { marks, total: t, sil: hull(outline) };
      },
    };
    return api;
  }

  /* ---------- the four drawings, each in a 200 by 200 box ---------- */
  const DRAW = {
    /* a desk calendar page, ring-bound, the first days crossed off and test day circled twice */
    calendar() {
      const d = sheet(1301), T = (p) => turn(p, -5, 100, 108);
      const page = T(rrect(38, 42, 124, 134, 5));
      d.line(page, { closed: true });
      d.line(T([[40, 180], [160, 180]]), { amp: 0.4 });
      d.line(T([[44, 184], [156, 184]]), { amp: 0.4, pass: 'detail' });
      d.line(T([[38, 76], [162, 76]]));
      [56, 82, 118, 144].forEach((x) => {
        d.line(T(arc(x, 42, 4.6, 10, Math.PI * 0.55, Math.PI * 2.25, 22)), { pass: 'line', bead: false });
        d.line(T(circle(x, 50, 2.2, 14)), { closed: true, pass: 'detail', bead: false, silhouette: false });
      });
      /* the month band, cross-hatched dark, with the punched holes left as paper */
      d.hatch([T([[39, 43], [161, 43], [161, 75], [39, 75]]), ...[56, 82, 118, 144].map((x) => T(circle(x, 50, 3.4, 14)))], 45, 2.6, 'h1');
      d.hatch([T([[39, 43], [161, 43], [161, 75], [39, 75]]), ...[56, 82, 118, 144].map((x) => T(circle(x, 50, 3.4, 14)))], -40, 3.2, 'h2');
      /* the date grid: seven days a week, five weeks */
      const gx = (c) => 44 + c * 16, gy = (r) => 84 + r * 17.4;
      for (let c = 1; c < 7; c++) d.line(T([[gx(c), gy(0)], [gx(c), gy(5)]]), { pass: 'detail', bead: false, amp: 0.35 });
      for (let r = 0; r <= 5; r++) d.line(T([[gx(0), gy(r)], [gx(7), gy(r)]]), { pass: 'detail', bead: false, amp: 0.35 });
      /* nine days done, struck through */
      for (let i = 0; i < 9; i++) {
        const c = i % 7, r = Math.floor(i / 7);
        d.line(T([[gx(c) + 3.5, gy(r + 1) - 3.5], [gx(c + 1) - 3.5, gy(r) + 3.5]]), { pass: 'detail', amp: 0.2 });
      }
      /* test day, ringed twice */
      d.line(T(arc(gx(4) + 8, gy(3) + 8.7, 12.5, 11, -2.2, -2.2 + TAU * 1.12, 44)), { pass: 'h3', amp: 0.7 });
      d.line(T(arc(gx(4) + 8.4, gy(3) + 8.4, 11.2, 10.2, -1.6, -1.6 + TAU * 0.95, 40)), { pass: 'h3', amp: 0.6, bead: false });
      /* the shadow the page casts down and to the right */
      const sh = T([[162, 52], [168, 58], [168, 186], [44, 186], [40, 182], [162, 182]]);
      d.hatch([sh], 62, 2.4, 'h1');
      return d.done();
    },

    /* a stopwatch: crown and pusher, sixty ticks, a sub-dial, the hand scribbled solid */
    stopwatch() {
      const d = sheet(2207), cx = 100, cy = 114, R = 54, r = 46;
      d.line(circle(cx, cy, R, 64), { closed: true });
      d.line(circle(cx, cy, r, 56), { closed: true, pass: 'line', silhouette: false });
      d.line(rrect(93.5, 49, 13, 12, 2));
      d.line(rrect(85, 38, 30, 12, 4.5), { closed: true });
      d.line(turn(rrect(cx + R - 6, cy - 5, 13, 10, 2), -48, cx, cy), { closed: true });
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU - Math.PI / 2, big = i % 5 === 0, r0 = big ? r - 9 : r - 5;
        d.line([[cx + Math.cos(a) * r0, cy + Math.sin(a) * r0], [cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)]],
          { pass: 'detail', bead: big, amp: 0.1, silhouette: false });
      }
      d.line(circle(cx, cy + 18, 8, 28), { closed: true, pass: 'detail', bead: false, silhouette: false });
      d.line([[cx, cy + 18], [cx + 4.5, cy + 13]], { pass: 'detail', amp: 0.1, silhouette: false });
      /* glare on the crystal: paper left bare, with two quick strokes to say so */
      d.line(arc(cx, cy, r - 13, r - 13, Math.PI * 1.08, Math.PI * 1.32, 10), { pass: 'detail', bead: false, silhouette: false });
      d.line(arc(cx, cy, r - 17, r - 17, Math.PI * 1.12, Math.PI * 1.22, 6), { pass: 'detail', bead: false, silhouette: false });
      /* the case's shaded side, then the dial's inner shadow, then the ground */
      const band = [...arc(cx, cy, R - 0.8, R - 0.8, -0.2, Math.PI + 0.25, 40), ...arc(cx, cy, r + 0.8, r + 0.8, Math.PI + 0.25, -0.2, 36)];
      d.hatch([band], 52, 2.5, 'h1');
      d.hatch([[...arc(cx, cy, R - 0.8, R - 0.8, 0.35, 2.6, 30), ...arc(cx, cy, r + 0.8, r + 0.8, 2.6, 0.35, 26)]], -28, 2.8, 'h2');
      d.hatch([circle(cx, cy, r - 0.8, 48), circle(cx - 6, cy - 7, r - 2, 48)], 52, 3.4, 'h1');
      d.hatch([circle(cx + 8, cy + R + 4, 44, 40).map(([x, y]) => [x, cy + R + 4 + (y - cy - R - 4) * 0.14])], 8, 2.1, 'h1');
      d.hatch([rrect(86, 39, 28, 10, 4)], 50, 2.2, 'h2');
      /* the hand and the boss: the only solid ink */
      const ha = -Math.PI / 2 + TAU * (10 / 60), hx = Math.cos(ha), hy = Math.sin(ha), px = -hy, py = hx;
      const tip = [cx + hx * (r - 4), cy + hy * (r - 4)], tail = [cx - hx * 13, cy - hy * 13], mid = r - 14;
      d.line([tail, tip], { pass: 'fill', amp: 0.1, silhouette: false });
      for (const o of [1, -1]) {
        d.line([[tail[0] + px * o * 1.2, tail[1] + py * o * 1.2], [cx + hx * mid + px * o * 0.9, cy + hy * mid + py * o * 0.9]], { pass: 'fill', amp: 0.1, bead: false, silhouette: false });
      }
      d.fill([circle(cx, cy, 3.6, 16)]);
      return d.done();
    },

    /* a handheld microphone: the ball grille as a crossed mesh, a collar, a tapering handle with its switch */
    microphone() {
      const d = sheet(3119), T = (p) => turn(p.map(([x, y]) => [100 + (x - 100) * 1.14, 104 + (y - 104) * 1.14]), 32, 100, 104);
      const ball = circle(100, 60, 30, 56);
      d.line(T(ball), { closed: true });
      const collar = [[78, 88], [122, 88], [119, 101], [81, 101]];
      d.line(T(collar), { closed: true });
      const handle = [[83, 101], [117, 101], [111, 164], ...arc(100, 164, 11, 8, 0, Math.PI, 10), [89, 164]];
      d.line(T(handle), { closed: true });
      d.line(T(rrect(95.5, 118, 9, 15, 3)), { closed: true, pass: 'detail', bead: false, silhouette: false });
      d.line(T([[100, 172], [99, 180], [94, 186]]), { pass: 'detail', amp: 0.4 });
      /* the mesh is itself two hatch layers, the right of the ball a third, darker */
      d.hatch([T(circle(100, 60, 29, 48))], 45 + 32, 4.3, 'detail');
      d.hatch([T(circle(100, 60, 29, 48))], -45 + 32, 4.3, 'detail');
      d.hatch([T(circle(100, 60, 29, 48)), T(circle(92, 54, 26, 48))], 10 + 32, 2.3, 'h2');
      d.hatch([T([[110, 102], [117, 102], [111, 163], [104, 166]])], 70 + 32, 2.3, 'h1');
      d.hatch([T([[113, 104], [116.5, 104], [111, 160], [108, 162]])], -15 + 32, 2.4, 'h2');
      d.hatch([T([[110, 89], [121, 89], [118.5, 100], [110, 100]])], 60 + 32, 2.1, 'h1');
      d.fill([T(rrect(96.5, 119, 7, 13, 2.5))], 32 + 90);
      return d.done();
    },

    /* a spiral notebook: ruled, a margin, a few lines written, one wrong answer crossed out, a ribbon */
    notebook() {
      const d = sheet(4423), T = (p) => turn(p, 6, 104, 104);
      d.line(T(rrect(54, 34, 104, 140, 4)), { closed: true });
      d.line(T([[58, 177], [160, 177], [160, 38]]), { pass: 'detail', amp: 0.35 });
      d.line(T([[62, 180], [163, 180], [163, 42]]), { pass: 'detail', amp: 0.35, bead: false });
      for (let i = 0; i < 9; i++) {
        const y = 44 + i * 15;
        d.line(T(arc(54, y, 7.5, 4.6, Math.PI * 0.35, Math.PI * 1.75, 16)), { pass: 'line', bead: false });
        d.line(T(circle(61.5, y + 1.5, 1.8, 10)), { closed: true, pass: 'detail', bead: false, silhouette: false });
      }
      d.line(T([[78, 38], [78, 172]]), { pass: 'detail', bead: false, amp: 0.3 });
      for (let i = 0; i < 10; i++) d.line(T([[68, 54 + i * 11.5], [152, 54 + i * 11.5]]), { pass: 'detail', bead: false, amp: 0.3 });
      /* handwriting: words of joined loops sitting on the lines */
      const rng = d.rng;
      const write = (x0, x1, y) => {
        let x = x0;
        while (x < x1 - 6) {
          const w = Math.min(x1 - x, 9 + rng() * 15), n = Math.max(2, Math.round(w / 3.4)), pts = [];
          for (let j = 0; j <= n * 6; j++) {
            const t = (j / 6) * TAU / 1.0, k = j / (n * 6);
            const tall = Math.sin(j * 0.37 + x) > 0.82 ? 2.1 : 1;
            pts.push([x + k * w - Math.sin(t) * 1.2, y - 1 - (1 - Math.cos(t)) * 1.7 * tall]);
          }
          d.line(T(pts), { pass: 'h1', bead: false, amp: 0.15, silhouette: false });
          x += w + 3 + rng() * 2;
        }
      };
      write(82, 146, 54 + 11.5); write(82, 132, 54 + 23); write(82, 150, 54 + 34.5); write(82, 120, 54 + 46);
      write(82, 140, 54 + 69); write(82, 128, 54 + 80.5);
      /* marks in the margin: two ticks, and a cross by the wrong answer, which is struck through */
      const tick = (y) => d.line(T([[66, y - 4], [69, y], [75, y - 9]]), { pass: 'h2', amp: 0.2 });
      tick(54 + 23); tick(54 + 80.5);
      d.line(T([[66, 54 + 46 - 8], [74, 54 + 46]]), { pass: 'h2', amp: 0.2 });
      d.line(T([[74, 54 + 46 - 8], [66, 54 + 46]]), { pass: 'h2', amp: 0.2 });
      d.line(T([[80, 54 + 46 - 3.2], [123, 54 + 46 - 4.2]]), { pass: 'h2', amp: 0.3 });
      /* the page's shadow and a ribbon hanging from the bottom */
      d.hatch([T([[158, 40], [164, 46], [164, 184], [62, 184], [58, 178], [158, 178]])], 58, 2.4, 'h1');
      const ribbon = [[128, 174], [136, 174], [136, 196], [132, 191], [128, 196]];
      d.line(T(ribbon), { closed: true, pass: 'line' });
      d.hatch([T(ribbon)], 20, 1.9, 'h2');
      return d.done();
    },
  };

  /* ---------- the stage: one canvas over the list, bleeding below it so halves can fall ---------- */
  /* the side bleed shrinks to whatever room the page has, so the canvas never runs past the screen */
  const BLEED_X = 24, BLEED_TOP = 32, BLEED_BOTTOM = 220;
  let bl = 0, br = 0;
  canvas.className = 'steps-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  wrap.append(canvas);
  wrap.classList.add('is-live');
  hint.hidden = false;
  allBtn.hidden = false;

  const objs = items.map((li, i) => {
    const art = DRAW[li.dataset.obj] ? DRAW[li.dataset.obj]() : null;
    const btn = li.querySelector('[data-step-cut]');
    btn.hidden = false;
    return { li, i, art, btn, state: 'wait', drawn: 0, t0: 0, cx: 0, cy: 0, S: 0, bake: null, bk: 0, phase: i * 1.7 };
  }).filter((o) => o.art);

  let dpr = 1, W = 0, H = 0;
  const pieces = [], flecks = [], trail = [];
  let raf = 0, last = 0, hover = false, seen = false;

  function layout() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    const wr = wrap.getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    bl = Math.max(0, Math.min(BLEED_X, Math.floor(wr.left) - 2));
    br = Math.max(0, Math.min(BLEED_X, Math.floor(vw - wr.right) - 2));
    W = wr.width + bl + br; H = wr.height + BLEED_TOP + BLEED_BOTTOM;
    canvas.style.left = `${-bl}px`; canvas.style.top = `${-BLEED_TOP}px`;
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    for (const o of objs) {
      const r = o.li.querySelector('.step-art').getBoundingClientRect();
      o.cx = r.left - wr.left + bl + r.width / 2;
      o.cy = r.top - wr.top + BLEED_TOP + r.height / 2;
      const S = Math.min(r.width, r.height) * 0.96;
      /* a cut drawing keeps its sheet until its halves have fallen */
      if (Math.abs(S - o.S) > 0.5) { o.S = S; if (o.state !== 'cut') o.bake = null; }
    }
    draw(performance.now());
  }

  /* each drawing is inked onto its own sheet as it is made, then set on the page every frame */
  function ensureBake(o) {
    if (o.bake) return;
    const px = Math.max(1, Math.ceil(o.S * dpr));
    o.bake = document.createElement('canvas');
    o.bake.width = o.bake.height = px;
    o.bk = px / 200;
    const g = o.bake.getContext('2d');
    g.strokeStyle = g.fillStyle = INK; g.lineCap = 'round'; g.lineJoin = 'round';
    o.inked = 0;
    ink(o, o.drawn);
  }
  function ink(o, upTo) {
    const g = o.bake.getContext('2d'), k = o.bk, from = o.inked;
    if (upTo <= from) return;
    for (const m of o.art.marks) {
      if (m.t1 <= from || m.t0 >= upTo) continue;
      const f0 = Math.max(0, (from - m.t0) / (m.t1 - m.t0)), f1 = Math.min(1, (upTo - m.t0) / (m.t1 - m.t0));
      const a = f0 * m.len, b = f1 * m.len;
      g.beginPath();
      let started = false, end = null;
      for (let i = 1; i < m.p.length; i++) {
        const s0 = m.cum[i - 1], s1 = m.cum[i];
        if (s1 < a) continue;
        if (s0 > b) break;
        const span = s1 - s0 || 1, t0 = Math.max(0, (a - s0) / span), t1 = Math.min(1, (b - s0) / span);
        const [x0, y0] = m.p[i - 1], [x1, y1] = m.p[i];
        if (!started) { g.moveTo((x0 + (x1 - x0) * t0) * k, (y0 + (y1 - y0) * t0) * k); started = true; }
        end = [x0 + (x1 - x0) * t1, y0 + (y1 - y0) * t1];
        g.lineTo(end[0] * k, end[1] * k);
      }
      g.lineWidth = m.w * k;
      g.stroke();
      if (m.bead && f1 >= 1 && end) { g.beginPath(); g.arc(end[0] * k, end[1] * k, m.w * 0.8 * k, 0, TAU); g.fill(); }
    }
    o.inked = upTo;
  }

  const DRAW_MS = 1700;
  function startDrawing(o, delay) {
    o.state = 'drawing'; o.drawn = 0; o.inked = 0; o.bake = null; o.t0 = performance.now() + delay;
  }
  function finishAll() { objs.forEach((o) => { if (o.state !== 'cut') { o.state = 'idle'; o.drawn = o.art.total; } }); }

  /* ---------- cutting ---------- */
  function outlineSpan(o, ax, ay, dx, dy) {
    /* where the cut line crosses the drawing's outline, in the drawing's own units */
    let tMin = Infinity, tMax = -Infinity;
    const s = o.art.sil;
    for (let i = 0; i < s.length; i++) {
      const [px, py] = s[i], [qx, qy] = s[(i + 1) % s.length];
      const ex = qx - px, ey = qy - py, den = dx * ey - dy * ex;
      if (Math.abs(den) < 1e-6) continue;
      const t = ((px - ax) * ey - (py - ay) * ex) / den, u = ((px - ax) * dy - (py - ay) * dx) / den;
      if (u >= 0 && u <= 1) { tMin = Math.min(tMin, t); tMax = Math.max(tMax, t); }
    }
    return tMax > tMin ? [tMin, tMax] : null;
  }

  function cut(o, wx0, wy0, wx1, wy1, speed = 0.6) {
    if (o.state === 'cut') return;
    if (o.state === 'wait' || o.drawn < o.art.total) { o.drawn = o.art.total; }
    ensureBake(o); ink(o, o.art.total);
    const sc = o.S / 200;
    /* the swipe in the drawing's units, centred on the box */
    let ax = (wx0 - o.cx) / sc + 100, ay = (wy0 - o.cy) / sc + 100;
    let dx = wx1 - wx0, dy = wy1 - wy0;
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    let span = outlineSpan(o, ax, ay, dx, dy);
    if (!span) { ax = 100; ay = 100; span = outlineSpan(o, ax, ay, dx, dy) || [-80, 80]; }
    o.state = 'cut';
    o.li.classList.add('is-open');
    /* the pen stays: a small copy of the drawing sits beside its number once the halves have gone */
    if (!o.mark) {
      o.mark = document.createElement('img');
      o.mark.className = 'step-mark'; o.mark.alt = ''; o.mark.width = o.mark.height = 44;
      o.mark.src = o.bake.toDataURL();
      o.li.querySelector('.step-n').append(o.mark);
    }
    const nx = -dy, ny = dx, fling = Math.min(1.6, 0.6 + speed);
    for (const side of [1, -1]) {
      pieces.push({
        o, side, ax, ay, dx, dy, span,
        x: o.cx, y: o.cy, rot: 0, age: 0,
        vx: reduced ? nx * side * 30 : nx * side * (90 + Math.random() * 50) * fling + dx * 70 * fling,
        vy: reduced ? ny * side * 30 : ny * side * (90 + Math.random() * 50) * fling + dy * 40 * fling - 160,
        vr: reduced ? 0 : side * (1.2 + Math.random() * 1.6) * (dx >= 0 ? 1 : -1),
      });
    }
    if (!reduced) {
      const mx = ax + dx * (span[0] + span[1]) / 2, my = ay + dy * (span[0] + span[1]) / 2;
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * TAU, v = 80 + Math.random() * 160;
        flecks.push({ x: o.cx + (mx - 100) * sc, y: o.cy + (my - 100) * sc, vx: Math.cos(a) * v + dx * 60, vy: Math.sin(a) * v - 60, a, len: 2 + Math.random() * 4, age: 0 });
      }
    }
    progress();
    kick();
  }

  /* a tap, a click or Enter: one clean diagonal stroke through the middle, shown as a slash */
  function tapCut(o, n = 0) {
    if (o.state === 'cut') return;
    const ang = (-28 + ((o.i * 37 + n * 13) % 30)) * (Math.PI / 180);
    const r = o.S * 0.62, x0 = o.cx - Math.cos(ang) * r, y0 = o.cy - Math.sin(ang) * r, x1 = o.cx + Math.cos(ang) * r, y1 = o.cy + Math.sin(ang) * r;
    if (!reduced) {
      const now = performance.now();
      for (let i = 0; i <= 10; i++) trail.push({ x: x0 + ((x1 - x0) * i) / 10, y: y0 + ((y1 - y0) * i) / 10, t: now - (10 - i) * 9 });
    }
    cut(o, x0, y0, x1, y1, 0.7);
  }

  function progress() {
    const open = objs.filter((o) => o.state === 'cut').length;
    /* with every step open the drawings' room closes up; it comes back when they are drawn again */
    wrap.classList.toggle('is-done', open === objs.length);
    if (open === objs.length) {
      hint.textContent = 'All four are open. Step 1 takes a minute: set your test date below.';
      allBtn.textContent = 'Draw them again';
    } else {
      hint.textContent = 'Swipe across a drawing to cut it open, or tap it.';
      allBtn.textContent = open ? 'Show the rest' : 'Show all four';
    }
  }

  /* ---------- the swipe ---------- */
  let drag = null;
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  list.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const [x, y] = at(e);
    drag = { id: e.pointerId, x, y, t: performance.now() };
    trail.push({ x, y, t: drag.t });
  });
  addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const [x, y] = at(e), t = performance.now();
    const dx = x - drag.x, dy = y - drag.y, seg = Math.hypot(dx, dy);
    if (seg < 1) return;
    const speed = seg / Math.max(1, t - drag.t);
    trail.push({ x, y, t });
    if (speed > 0.15) {
      for (const o of objs) {
        if (o.state === 'cut') continue;
        /* does this stretch of the swipe pass through the drawing? */
        const R = o.S * 0.42, fx = o.cx - drag.x, fy = o.cy - drag.y;
        const u = Math.max(0, Math.min(1, (fx * dx + fy * dy) / (seg * seg)));
        const px = drag.x + dx * u - o.cx, py = drag.y + dy * u - o.cy;
        if (px * px + py * py < R * R) cut(o, drag.x, drag.y, x, y, speed);
      }
    }
    drag.x = x; drag.y = y; drag.t = t;
    kick();
  }, { passive: true });
  const end = (e) => { if (drag && e.pointerId === drag.id) drag = null; };
  addEventListener('pointerup', end);
  addEventListener('pointercancel', end);
  list.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { hover = true; kick(); } });
  list.addEventListener('pointerleave', () => { hover = false; });

  objs.forEach((o) => o.btn.addEventListener('click', () => tapCut(o)));
  allBtn.addEventListener('click', () => {
    if (objs.every((o) => o.state === 'cut')) {
      objs.forEach((o) => { o.li.classList.remove('is-open'); if (o.mark) { o.mark.remove(); o.mark = null; } });
      objs.forEach((o, i) => startDrawing(o, reduced ? 0 : i * 260));
      if (reduced) finishAll();
      progress();
      kick();
      return;
    }
    objs.filter((o) => o.state !== 'cut').forEach((o, i) => setTimeout(() => tapCut(o, i), reduced ? 0 : i * 170));
  });

  /* ---------- every frame ---------- */
  function bob(o, t) {
    if (reduced || !hover || o.state !== 'idle') return [0, 0];
    return [Math.sin(t / 480 + o.phase) * 2.2, Math.sin(t / 620 + o.phase) * 0.014];
  }
  function draw(now) {
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0);
    last = now;
    let busy = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    for (const o of objs) {
      if (o.state === 'wait' || o.state === 'cut') continue;
      if (o.state === 'drawing') {
        const p = (now - o.t0) / DRAW_MS;
        if (p < 0) { busy = true; continue; }
        o.drawn = Math.min(o.art.total, o.art.total * p);
        if (o.drawn >= o.art.total) o.state = 'idle'; else busy = true;
      }
      ensureBake(o); ink(o, o.drawn);
      const [by, br] = bob(o, now);
      if (hover && !reduced) busy = true;
      ctx.save();
      ctx.translate(o.cx, o.cy + by); ctx.rotate(br);
      ctx.drawImage(o.bake, -o.S / 2, -o.S / 2, o.S, o.S);
      ctx.restore();
    }

    /* the halves: each keeps its side of the cut, with the cut edge inked */
    for (let i = pieces.length - 1; i >= 0; i--) {
      const q = pieces[i];
      q.age += dt;
      if (!reduced) { q.vy += 1500 * dt; q.rot += q.vr * dt; }
      q.x += q.vx * dt; q.y += q.vy * dt;
      const alpha = reduced ? Math.max(0, 1 - q.age / 0.3) : Math.max(0, 1 - Math.max(0, q.age - 0.35) / 0.6);
      if (alpha <= 0 || q.y - q.o.S > H) { pieces.splice(i, 1); continue; }
      busy = true;
      const sc = q.o.S / 200, { ax, ay, dx, dy, span } = q;
      const nx = -dy * q.side, ny = dx * q.side, far = 400;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.scale(sc, sc); ctx.translate(-100, -100);
      ctx.beginPath();
      ctx.moveTo(ax - dx * far, ay - dy * far); ctx.lineTo(ax + dx * far, ay + dy * far);
      ctx.lineTo(ax + dx * far + nx * far, ay + dy * far + ny * far); ctx.lineTo(ax - dx * far + nx * far, ay - dy * far + ny * far);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(q.o.bake, 0, 0, 200, 200);
      ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(ax + dx * span[0] + nx * 0.6, ay + dy * span[0] + ny * 0.6);
      ctx.lineTo(ax + dx * span[1] + nx * 0.6, ay + dy * span[1] + ny * 0.6);
      ctx.stroke();
      ctx.restore();
    }

    /* flecks of paper thrown off by the cut */
    ctx.strokeStyle = INK; ctx.lineCap = 'round';
    for (let i = flecks.length - 1; i >= 0; i--) {
      const f = flecks[i];
      f.age += dt; f.vy += 900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += 6 * dt;
      if (f.age > 0.7) { flecks.splice(i, 1); continue; }
      busy = true;
      ctx.globalAlpha = 1 - f.age / 0.7; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x + Math.cos(f.a) * f.len, f.y + Math.sin(f.a) * f.len); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    /* the stroke of the swipe: the last tenth of a second, thick where it is newest */
    while (trail.length && now - trail[0].t > 140) trail.shift();
    if (trail.length > 1) {
      busy = true;
      for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i], k = 1 - (now - b.t) / 140;
        ctx.lineWidth = 0.6 + k * 2.6; ctx.globalAlpha = Math.max(0, k);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
    return busy;
  }

  function frame(now) {
    raf = 0;
    if (draw(now)) raf = requestAnimationFrame(frame);
    else last = 0;
  }
  function kick() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }

  new ResizeObserver(() => layout()).observe(wrap);
  /* the drawings are made when the list comes into view, one after another */
  new IntersectionObserver(([e]) => {
    if (!e.isIntersecting || seen) return;
    seen = true;
    if (reduced) { finishAll(); draw(performance.now()); return; }
    objs.forEach((o, i) => startDrawing(o, i * 300));
    kick();
  }, { rootMargin: '0px 0px -20% 0px' }).observe(list);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
  /* dark mode changes the pen: every drawing, and the small copy beside an opened step, is inked again in the new colour */
  document.addEventListener('testriq:mode', () => {
    INK = readInk();
    objs.forEach((o) => {
      o.bake = null;
      if (o.mark && o.S) { ensureBake(o); ink(o, o.art.total); o.mark.src = o.bake.toDataURL(); }
    });
    draw(performance.now()); kick();
  });
  progress();
  layout();
})();
