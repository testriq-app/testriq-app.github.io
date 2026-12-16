/* The things to play with: the IELTS band calculator and its die (home page), the SAT score on number wheels (SAT page)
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

  /* ---------- the band calculator ---------- */
  const form = document.querySelector('[data-calc]');
  if (form) {
    const modes = document.querySelector('[data-calc-modes]');
    const need = form.querySelector('[data-calc-need]');
    const gap = form.querySelector('[data-calc-gap]');
    const goal = form.querySelector('[data-calc-goal]');
    const say = form.querySelector('[data-calc-say]');
    const sum = form.querySelector('[data-calc-sum]');
    const face = form.querySelector('[data-die-face]');
    const sub = form.querySelector('[data-die-sub]');
    const die = form.querySelector('[data-die]');
    const hop = form.querySelector('[data-die-hop]');
    const others = [...form.querySelectorAll('.die .f:not(.f1) b')];
    const inputs = [...form.querySelectorAll('[data-calc-in]')];
    const val = (k) => parseFloat(form.querySelector(`[data-calc-in="${k}"]`).value);
    let mode = 'overall', rx = 0, ry = 0, timer = 0, shown = '';
    modes.hidden = false;
    form.addEventListener('submit', (e) => e.preventDefault());

    const paint = (input) => {
      input.style.setProperty('--fill', `${((parseFloat(input.value) - 1) / 8) * 100}%`);
      form.querySelector(`[data-calc-out="${input.dataset.calcIn}"]`).textContent = fmt(parseFloat(input.value));
    };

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

    function work(rollNow) {
      let text, small;
      if (mode === 'overall') {
        const bands = ['l', 'r', 'w', 's'].map(val);
        const avg = bands.reduce((a, b) => a + b, 0) / 4;
        const band = overall(bands);
        text = fmt(band); small = 'band';
        say.textContent = `Overall band ${fmt(band)}`;
        sum.textContent = `Average ${avg.toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}, rounded to the nearest half band.`;
      } else {
        const k = gap.value, target = parseFloat(goal.value);
        const known = ['l', 'r', 'w', 's'].filter((x) => x !== k).map(val);
        let needed = null;
        for (let b = 1; b <= 9; b += 0.5) if (overall([...known, b]) >= target) { needed = b; break; }
        const name = NAMES[k];
        if (needed === null) {
          text = '9+'; small = 'not enough';
          say.textContent = `Even a 9 in ${name} won't reach ${fmt(target)}`;
          sum.textContent = `With these three bands the best overall is ${fmt(overall([...known, 9]))}. Raise another section first.`;
        } else if (needed === 1) {
          text = 'Any'; small = 'band';
          say.textContent = `Any band in ${name} reaches ${fmt(target)}`;
          sum.textContent = 'Your other three bands already carry you there.';
        } else {
          text = fmt(needed); small = 'needed';
          say.textContent = `You need ${fmt(needed)} in ${name}`;
          sum.textContent = `${fmt(needed)} in ${name} gives an overall ${fmt(overall([...known, needed]))}. Anything lower gives ${fmt(overall([...known, needed - 0.5]))}.`;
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
      form.querySelectorAll('.slide').forEach((s) => { s.hidden = m === 'need' && s.dataset.skill === gap.value; });
      work(true);
    }

    inputs.forEach((i) => {
      paint(i);
      i.addEventListener('input', () => { paint(i); work(false); });
    });
    modes.querySelectorAll('[data-calc-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.calcMode)));
    gap.addEventListener('change', () => setMode('need'));
    goal.addEventListener('change', () => work(true));
    shown = face.textContent;
    /* the die rolls in the first time the calculator comes into view */
    if (!reduced) {
      const io = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const t = face.textContent; shown = ''; setTimeout(() => roll(t, sub.textContent), 500);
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
