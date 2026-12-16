/* The tools: the IELTS band calculator (home page), the SAT score calculator (SAT page)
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
     (Academic Reading); Writing and Speaking come in as bands. Two questions: what is my overall band, and what do I
     still need in the paper I haven't taken. */
  const L_TABLE = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 2]];
  const R_TABLE = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [0, 2]];
  const tableOf = (k) => (k === 'l' ? L_TABLE : R_TABLE);
  const rawBand = (k, raw) => tableOf(k).find(([m]) => raw >= m)[1];
  /* the fewest correct answers that reach a band */
  const rawFor = (k, band) => { const row = [...tableOf(k)].reverse().find(([, b]) => b >= band); return row ? row[0] : null; };
  const num = (x) => x.toFixed(3).replace(/0+$/, '').replace(/\.$/, '');
  const form = document.querySelector('[data-calc]');
  if (form) {
    const modes = form.querySelector('[data-calc-modes]');
    const need = form.querySelector('[data-calc-need]');
    const gap = form.querySelector('[data-calc-gap]');
    const goal = form.querySelector('[data-calc-goal]');
    const big = form.querySelector('[data-calc-big]');
    const kTitle = form.querySelector('[data-calc-k]');
    const say = form.querySelector('[data-calc-say]');
    const sum = form.querySelector('[data-calc-sum]');
    const tip = form.querySelector('[data-calc-tip]');
    const go = form.querySelector('[data-calc-go]');
    const inputs = [...form.querySelectorAll('[data-calc-in]')];
    const groups = [...form.querySelectorAll('[data-calc-group]')];
    const KEYS = ['l', 'r', 'w', 's'];
    const field = (k) => form.querySelector(`[data-calc-in="${k}"]`);
    const isRaw = (k) => field(k).dataset.kind === 'raw';
    let mode = 'overall', timer = 0;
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
      const out = form.querySelector(`[data-calc-out="${k}"]`);
      if (!out) return;
      const b = bandOf(k);
      out.textContent = b === null ? '' : `Band ${fmt(b)}`;
    };
    const practise = (k) => { go.textContent = `Practise ${NAMES[k]} in the app`; };
    /* how a band in one paper reads: for Listening and Reading, with the correct answers it takes */
    const extra = (k, band) => (isRaw(k) ? `, about ${rawFor(k, band)} right out of 40` : '');

    /* the big figure changes with a short fade, never a jump */
    function show(text, title, spoken) {
      kTitle.textContent = title;
      clearTimeout(timer);
      timer = setTimeout(() => { say.textContent = spoken; }, 400);
      if (big.textContent === text) return;
      if (reduced) { big.textContent = text; return; }
      big.classList.add('is-changing');
      setTimeout(() => { big.textContent = text; big.classList.remove('is-changing'); }, 140);
    }

    function work() {
      KEYS.forEach(label);
      if (mode === 'overall') {
        const b = Object.fromEntries(KEYS.map((k) => [k, bandOf(k)]));
        if (KEYS.some((k) => b[k] === null)) return;
        const bands = KEYS.map((k) => b[k]);
        const avg = bands.reduce((x, y) => x + y, 0) / 4;
        const band = overall(bands);
        show(fmt(band), 'Your overall band', `Your overall band is ${fmt(band)}`);
        sum.textContent = avg === band
          ? `Your four bands average ${num(avg)}, so your overall band is ${fmt(band)}.`
          : `Your four bands average ${num(avg)}, which IELTS rounds to ${fmt(band)}.`;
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
          tip.textContent = `To reach ${fmt(next.ov)} overall, the smallest change is ${NAMES[next.k]} from ${fmt(b[next.k])} to ${fmt(next.to)}${extra(next.k, next.to)}.`;
          practise(next.k);
        } else {
          tip.textContent = 'That is the top band. A full mock test now and then keeps it there.';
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
          show('–', `The band you need in ${name}`, `Even 9 in ${name} won't reach ${fmt(target)}`);
          sum.textContent = `Even 9 in ${name} won't reach ${fmt(target)}. With your other three bands, the best overall is ${fmt(overall([...known, 9]))}.`;
          const order = KEYS.filter((x) => x !== k).sort((x, y) => bandOf(x) - bandOf(y));
          tip.textContent = `Raise ${NAMES[order[0]]} first. It is your lowest band.`;
          practise(order[0]);
        } else if (needed === lowest) {
          show(fmt(lowest), `The band you need in ${name}`, `Any score in ${name} reaches ${fmt(target)}`);
          sum.textContent = `Your other three bands already reach ${fmt(target)} overall, whatever you score in ${name}.`;
          tip.textContent = `Still aim high: ${fmt(Math.min(9, target))} in ${name}${extra(k, Math.min(9, target))} keeps you safe.`;
        } else {
          show(fmt(needed), `The band you need in ${name}`, `You need ${fmt(needed)} in ${name}`);
          sum.textContent = `With ${fmt(needed)} in ${name} your overall band is ${fmt(overall([...known, needed]))}. With ${fmt(needed - 0.5)} it would be ${fmt(overall([...known, needed - 0.5]))}.`;
          tip.textContent = isRaw(k)
            ? `That is about ${rawFor(k, needed)} right out of 40. Aim for it in every practice test.`
            : `Practise until you get ${fmt(needed)} in ${name} every time.`;
        }
      }
    }

    function setMode(m) {
      mode = m;
      modes.querySelectorAll('[data-calc-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.calcMode === m)));
      need.hidden = m !== 'need';
      form.querySelectorAll('.crow').forEach((r) => { r.hidden = m === 'need' && r.dataset.skill === gap.value; });
      /* each group is titled by the papers it still shows */
      groups.forEach((g) => {
        const names = [...g.querySelectorAll('.crow:not([hidden]) label')].map((l) => l.textContent);
        g.querySelector('[data-calc-gname]').textContent = names.join(' and ');
      });
      work();
    }

    inputs.forEach((i) => {
      i.addEventListener('input', work);
      i.addEventListener('change', () => { tidy(i); work(); });
    });
    form.querySelectorAll('[data-step]').forEach((btn) => btn.addEventListener('click', () => {
      const i = btn.parentElement.querySelector('input');
      const v = read(i) ?? (+i.min);
      i.value = v + (+btn.dataset.step) * (+i.step);
      tidy(i);
      work();
    }));
    modes.querySelectorAll('[data-calc-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.calcMode)));
    gap.addEventListener('change', () => setMode('need'));
    goal.addEventListener('change', work);
    work();
  }

  /* ---------- the SAT score: two sections, 200 to 800 each in steps of 10, added up to a total out of 1600 ---------- */
  const sat = document.querySelector('[data-sat]');
  if (sat) {
    const modes = sat.querySelector('[data-sat-modes]');
    const gap = sat.querySelector('[data-sat-gap]');
    const goal = sat.querySelector('[data-sat-goal]');
    const goalBox = sat.querySelector('[data-sat-goalbox]');
    const gname = sat.querySelector('[data-sat-gname]');
    const ask = sat.querySelector('[data-sat-ask]');
    const kTitle = sat.querySelector('[data-sat-k]');
    const big = sat.querySelector('[data-sat-big]');
    const say = sat.querySelector('[data-sat-say]');
    const sum = sat.querySelector('[data-sat-sum]');
    const SEC = { rw: 'Reading and Writing', m: 'Math' };
    const val = (k) => parseInt(sat.querySelector(`[data-sat-in="${k}"]`).value, 10);
    let mode = 'total', timer = 0;
    modes.hidden = false;
    sat.addEventListener('submit', (e) => e.preventDefault());

    /* the big number fades out and back in when it changes; the spoken line waits for the slider to settle */
    function show(text, title, spoken) {
      kTitle.textContent = title;
      clearTimeout(timer);
      timer = setTimeout(() => { say.textContent = spoken; }, 400);
      if (big.textContent === text) return;
      if (reduced) { big.textContent = text; return; }
      big.classList.add('is-changing');
      setTimeout(() => { big.textContent = text; big.classList.remove('is-changing'); }, 140);
    }

    const paint = (input) => {
      const lo = +input.min, hi = +input.max;
      input.style.setProperty('--fill', `${((+input.value - lo) / (hi - lo)) * 100}%`);
      const out = sat.querySelector(`[data-sat-out="${input.dataset.satIn || 'goal'}"]`);
      if (out) out.textContent = input.value;
    };

    function work() {
      if (mode === 'total') {
        const rw = val('rw'), m = val('m'), n = rw + m;
        show(String(n), 'Your total score', `Your total score is ${n}`);
        sum.textContent = `${rw} in Reading and Writing plus ${m} in Math makes ${n} out of 1600.`;
        return;
      }
      const k = gap.value, other = k === 'm' ? 'rw' : 'm';
      const have = val(other), want = +goal.value, need = want - have;
      const title = `The score you need in ${SEC[k]}`;
      if (need > 800) {
        show('\u2013', title, `Even 800 in ${SEC[k]} won't reach ${want}`);
        sum.textContent = `Even 800 in ${SEC[k]} makes ${have + 800}, short of ${want}. Raise ${SEC[other]} first.`;
      } else if (need <= 200) {
        show('200', title, `Any score in ${SEC[k]} reaches ${want}`);
        sum.textContent = `${have} in ${SEC[other]} plus the lowest score, 200, already makes ${have + 200}.`;
      } else {
        show(String(need), title, `You need ${need} in ${SEC[k]}`);
        sum.textContent = `${have} in ${SEC[other]} plus ${need} in ${SEC[k]} makes ${want}.`;
      }
    }

    function setMode(m) {
      mode = m;
      modes.querySelectorAll('[data-sat-mode]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.satMode === m)));
      sat.querySelector('[data-sat-need]').hidden = m !== 'need';
      goalBox.hidden = m !== 'need';
      sat.querySelectorAll('.slide[data-sec]').forEach((s) => { s.hidden = m === 'need' && s.dataset.sec === gap.value; });
      const other = gap.value === 'm' ? 'rw' : 'm';
      gname.textContent = m === 'need' ? `Your ${SEC[other]} score and the total you want` : 'Your section scores';
      ask.textContent = m === 'need' ? 'Move both sliders.' : 'Each section is from 200 to 800, in steps of 10.';
      work();
    }

    [...sat.querySelectorAll('[data-sat-in]'), goal].forEach((i) => {
      paint(i);
      i.addEventListener('input', () => { paint(i); work(); });
    });
    modes.querySelectorAll('[data-sat-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.satMode)));
    gap.addEventListener('change', () => setMode('need'));
  }

  /* ---------- word cards: tap to turn ---------- */
  document.querySelectorAll('.flip').forEach((card) => {
    card.addEventListener('click', () => card.setAttribute('aria-pressed', String(card.getAttribute('aria-pressed') !== 'true')));
  });
})();
