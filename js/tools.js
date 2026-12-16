/* The tools: the IELTS band calculator and its die (home page), the SAT score on number wheels (SAT page)
   and the word cards (features page).
   IELTS averages the four section bands and rounds to the nearest half band: an average ending in .25 goes up
   to the next half band, one ending in .75 up to the next whole band. These are practice sums, not official results. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const NAMES = { l: 'Listening', r: 'Reading', w: 'Writing', s: 'Speaking' };
  const fmt = (b) => b.toFixed(1);
  const overall = (bands) => {
    const avg = bands.reduce((a, b) => a + b, 0) / bands.length;
    const f = Math.floor(avg), r = avg - f;
    return r < 0.25 ? f : r < 0.75 ? f + 0.5 : f + 1;
  };

  /* ---------- the IELTS band calculator ----------
     Listening and Reading come in as correct answers out of 40 and become bands through the tables the app uses
     (Academic Reading); Writing and Speaking come in as bands. */
  const L_TABLE = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 2]];
  const R_TABLE = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 2]];
  const tableOf = (k) => (k === 'l' ? L_TABLE : R_TABLE);
  const rawBand = (k, raw) => tableOf(k).find(([m]) => raw >= m)[1];
  /* the fewest correct answers that reach a band */
  const rawFor = (k, band) => { const row = [...tableOf(k)].reverse().find(([, b]) => b >= band); return row ? row[0] : null; };
  const form = document.querySelector('[data-calc]');
  if (form) {
    const modes = document.querySelector('[data-calc-modes]');
    const need = form.querySelector('[data-calc-need]');
    const gap = form.querySelector('[data-calc-gap]');
    const goal = form.querySelector('[data-calc-goal]');
    const say = form.querySelector('[data-calc-say]');
    const sum = form.querySelector('[data-calc-sum]');
    const tip = form.querySelector('[data-calc-tip]');
    const go = form.querySelector('[data-calc-go]');
    const face = form.querySelector('[data-die-face]');
    const sub = form.querySelector('[data-die-sub]');
    const die = form.querySelector('[data-die]');
    const hop = form.querySelector('[data-die-hop]');
    const others = [...form.querySelectorAll('.die .f:not(.f1) b')];
    const inputs = [...form.querySelectorAll('[data-calc-in]')];
    const KEYS = ['l', 'r', 'w', 's'];
    const field = (k) => form.querySelector(`[data-calc-in="${k}"]`);
    const isRaw = (k) => field(k).dataset.kind === 'raw';
    let mode = 'overall', rx = 0, ry = 0, timer = 0, shown = '';
    modes.hidden = false;
    form.addEventListener('submit', (e) => e.preventDefault());

    /* a typed value, kept inside its range and on its step; null while the field is empty or half typed */
    const read = (input) => {
      const v = parseFloat(String(input.value).replace(',', '.'));
      if (Number.isNaN(v)) return null;
      const lo = +input.min, hi = +input.max, st = +input.step;
      return Math.min(hi, Math.max(lo, Math.round(v / st) * st));
    };
    const tidy = (input) => {
      const v = read(input);
      if (v === null) return;
      input.value = input.dataset.kind === 'raw' ? String(v) : fmt(v);
    };
    const bandOf = (k) => {
      const v = read(field(k));
      if (v === null) return null;
      return isRaw(k) ? rawBand(k, v) : v;
    };
    const label = (k) => {
      const out = form.querySelector(`[data-calc-out="${k}"]`), b = bandOf(k);
      out.textContent = b === null ? 'Band ?' : `Band ${fmt(b)}`;
    };
    const practise = (k) => { go.textContent = `Practise ${NAMES[k]} in the app`; };

    function roll(text, small) {
      if (text === shown) return;
      shown = text;
      face.textContent = text;
      sub.textContent = small;
      if (reduced) return;
      rx += 720 * (Math.random() < 0.5 ? 1 : -1);
      ry += 360 * (Math.random() < 0.5 ? 1 : -1);
      die.style.setProperty('--rx', `${rx}deg`);
      die.style.setProperty('--ry', `${ry}deg`);
      const pool = ['4.5', '5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'].filter((b) => b !== text);
      others.forEach((o) => { o.textContent = pool[(Math.random() * pool.length) | 0]; });
      hop.classList.remove('is-rolling');
      void hop.offsetWidth;
      hop.classList.add('is-rolling');
    }

    /* how a band in one paper reads: for Listening and Reading, with the correct answers it takes */
    const reach = (k, band) => (isRaw(k) ? `${fmt(band)} in ${NAMES[k]}, about ${rawFor(k, band)} of 40 correct,` : `${fmt(band)} in ${NAMES[k]}`);

    function work(rollNow) {
      let text, small;
      KEYS.forEach(label);
      if (mode === 'overall') {
        const b = Object.fromEntries(KEYS.map((k) => [k, bandOf(k)]));
        if (KEYS.some((k) => b[k] === null)) return;
        const bands = KEYS.map((k) => b[k]);
        const avg = bands.reduce((x, y) => x + y, 0) / 4;
        const band = overall(bands);
        text = fmt(band); small = 'overall';
        say.textContent = `Overall band ${fmt(band)}`;
        sum.textContent = `Average ${avg.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}, rounded to the nearest half band.`;
        /* the next step: the smallest rise, lowest paper first, that lifts the overall */
        const order = [...KEYS].sort((x, y) => b[x] - b[y]);
        let next = null;
        for (const st of [0.5, 1, 1.5]) {
          for (const k of order) {
            if (b[k] + st > 9) continue;
            const nb = KEYS.map((x) => (x === k ? b[x] + st : b[x]));
            if (overall(nb) > band) { next = { k, to: b[k] + st, ov: overall(nb) }; break; }
          }
          if (next) break;
        }
        if (next) {
          tip.textContent = `Next step: ${reach(next.k, next.to)} lifts your overall to ${fmt(next.ov)}.`;
          practise(next.k);
        } else {
          tip.textContent = 'That is the top band. Keep it there with a full mock test.';
          go.textContent = 'Get the app';
        }
      } else {
        const k = gap.value, target = parseFloat(goal.value);
        const known = KEYS.filter((x) => x !== k).map(bandOf);
        if (known.some((x) => x === null)) return;
        const lowest = isRaw(k) ? 2 : 1;
        let needed = null;
        for (let band = lowest; band <= 9; band += 0.5) if (overall([...known, band]) >= target) { needed = band; break; }
        const name = NAMES[k];
        practise(k);
        if (needed === null) {
          text = '9+'; small = 'not enough';
          say.textContent = `Even a 9 in ${name} won't reach ${fmt(target)}`;
          sum.textContent = `With these three bands the best overall is ${fmt(overall([...known, 9]))}.`;
          const order = KEYS.filter((x) => x !== k).sort((x, y) => bandOf(x) - bandOf(y));
          tip.textContent = `Raise ${NAMES[order[0]]} first: it is your lowest band.`;
          practise(order[0]);
        } else if (needed === lowest) {
          text = 'Any'; small = 'band';
          say.textContent = `Any score in ${name} reaches ${fmt(target)}`;
          sum.textContent = 'Your other three bands already carry you there.';
          tip.textContent = `Still, aim high: ${reach(k, Math.min(9, target))} keeps you safe.`;
        } else {
          text = fmt(needed); small = 'needed';
          say.textContent = `You need ${fmt(needed)} in ${name}`;
          sum.textContent = `${fmt(needed)} gives an overall ${fmt(overall([...known, needed]))}; ${fmt(needed - 0.5)} would give ${fmt(overall([...known, needed - 0.5]))}.`;
          tip.textContent = isRaw(k)
            ? `That is about ${rawFor(k, needed)} of 40 correct. Aim for it in every practice test.`
            : `Practise until your ${name} band reaches ${fmt(needed)} every time.`;
        }
      }
      clearTimeout(timer);
      if (rollNow) roll(text, small);
      else timer = setTimeout(() => roll(text, small), 260);
    }

    function setMode(m) {
      mode = m;
      modes.querySelectorAll('[data-calc-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.calcMode === m)));
      need.hidden = m !== 'need';
      form.querySelectorAll('.crow').forEach((r) => { r.hidden = m === 'need' && r.dataset.skill === gap.value; });
      work(true);
    }

    inputs.forEach((i) => {
      i.addEventListener('input', () => work(false));
      i.addEventListener('change', () => { tidy(i); work(false); });
    });
    form.querySelectorAll('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
      const i = btn.parentElement.querySelector('input');
      const v = read(i) ?? (+i.min);
      i.value = v + (+btn.dataset.step) * (+i.step);
      tidy(i);
      work(false);
    }));
    modes.querySelectorAll('[data-calc-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.calcMode)));
    gap.addEventListener('change', () => setMode('need'));
    goal.addEventListener('change', () => work(true));
    shown = face.textContent;
    work(true);
    /* the die rolls in the first time the calculator comes into view */
    if (!reduced) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setTimeout(() => { const t = face.textContent; shown = ''; roll(t, sub.textContent); }, 500);
      }, { rootMargin: '0px 0px -25% 0px' });
      io.observe(form);
    }
  }

  /* ---------- the SAT score: two sections, 200 to 800 each in steps of 10, added up to a total out of 1600 ---------- */
  const sat = document.querySelector('[data-sat]');
  if (sat) {
    const modes = document.querySelector('[data-sat-modes]');
    const gap = sat.querySelector('[data-sat-gap]');
    const goal = sat.querySelector('[data-sat-goal]');
    const goalBox = sat.querySelector('[data-sat-goalbox]');
    const say = sat.querySelector('[data-sat-say]');
    const sum = sat.querySelector('[data-sat-sum]');
    const wheels = [...sat.querySelectorAll('[data-drum]')];
    const SEC = { rw: 'Reading and Writing', m: 'Math' };
    const val = (k) => parseInt(sat.querySelector(`[data-sat-in="${k}"]`).value, 10);
    /* each wheel keeps a running count of tenths of a turn, so it always rolls the way the number moved */
    const turns = wheels.map((w) => parseInt(w.style.getPropertyValue('--d'), 10) || 0);
    let mode = 'total', shownN = val('rw') + val('m'), timer = 0;
    modes.hidden = false;
    sat.addEventListener('submit', (e) => e.preventDefault());

    const digits = (n) => String(n).padStart(4, ' ').split('').map((c) => (c === ' ' ? 0 : +c));
    function spin(n, extra) {
      const up = n >= shownN;
      const to = digits(n);
      wheels.forEach((w, i) => {
        const from = ((turns[i] % 10) + 10) % 10;
        let step = up ? (to[i] - from + 10) % 10 : -((from - to[i] + 10) % 10);
        if (extra && !reduced) step += up ? 10 : -10;
        turns[i] += step;
        w.style.setProperty('--d', turns[i]);
        w.style.transitionDelay = reduced ? '0ms' : `${(wheels.length - 1 - i) * 90}ms`;
      });
      shownN = n;
    }

    const paint = (input) => {
      const lo = +input.min, hi = +input.max;
      input.style.setProperty('--fill', `${((+input.value - lo) / (hi - lo)) * 100}%`);
      const out = sat.querySelector(`[data-sat-out="${input.dataset.satIn || 'goal'}"]`);
      if (out) out.textContent = input.value;
    };

    function work(now, extra) {
      let n;
      if (mode === 'total') {
        const rw = val('rw'), m = val('m');
        n = rw + m;
        say.textContent = `Total ${n}`;
        sum.textContent = `${rw} plus ${m}, out of 1600.`;
      } else {
        const k = gap.value, other = k === 'm' ? 'rw' : 'm';
        const have = val(other), want = +goal.value, need = want - have;
        if (need > 800) {
          n = 800;
          say.textContent = `Even an 800 in ${SEC[k]} won't reach ${want}`;
          sum.textContent = `With ${have} in ${SEC[other]}, the best total is ${have + 800}.`;
        } else if (need <= 200) {
          n = 200;
          say.textContent = `Any score in ${SEC[k]} reaches ${want}`;
          sum.textContent = `${have} in ${SEC[other]} plus the lowest score, 200, already makes ${have + 200}.`;
        } else {
          n = need;
          say.textContent = `You need ${need} in ${SEC[k]}`;
          sum.textContent = `${have} in ${SEC[other]} plus ${need} makes ${want}.`;
        }
      }
      clearTimeout(timer);
      if (now) spin(n, extra);
      else timer = setTimeout(() => spin(n, false), 200);
    }

    function setMode(m) {
      mode = m;
      modes.querySelectorAll('[data-sat-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.satMode === m)));
      sat.querySelector('[data-sat-need]').hidden = m !== 'need';
      goalBox.hidden = m !== 'need';
      sat.querySelectorAll('.slide[data-sec]').forEach((s) => { s.hidden = m === 'need' && s.dataset.sec === gap.value; });
      work(true, true);
    }

    [...sat.querySelectorAll('[data-sat-in]'), goal].forEach((i) => {
      paint(i);
      i.addEventListener('input', () => { paint(i); work(false); });
    });
    modes.querySelectorAll('[data-sat-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.satMode)));
    gap.addEventListener('change', () => setMode('need'));
    /* the wheels roll in from zero the first time the tool comes into view */
    if (!reduced) {
      const target = shownN;
      wheels.forEach((w, i) => { turns[i] = 0; w.style.transition = 'none'; w.style.setProperty('--d', 0); });
      void sat.offsetWidth;
      wheels.forEach((w) => { w.style.transition = ''; });
      shownN = 0;
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        setTimeout(() => spin(target, true), 350);
      }, { rootMargin: '0px 0px -25% 0px' });
      io.observe(sat);
    }
  }

  /* ---------- word cards: tap to turn ---------- */
  document.querySelectorAll('.flip').forEach((card) => {
    card.addEventListener('click', () => card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') !== 'true')));
  });
})();
