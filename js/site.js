/* Testriq site: the motion settings, the scrambling words, the menu, the account link and the forms.
   Everything here is an extra: with scripting off, every word is already on the page. */
(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- motion follows the device setting ---------- */
  const listeners = [];
  const motion = window.testriqMotion = {
    paused: reduced,
    reduced,
    on(fn) { listeners.push(fn); },
    set(p) { this.paused = p; listeners.forEach((fn) => fn(p)); },
  };

  /* ---------- scrambling words ---------- */
  const GLYPHS = 'abcdefghijklmnopqrstuvwxyz?*#&%';
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function scramble(el, from, to, dur, done) {
    const len = Math.max(from.length, to.length);
    const settle = Array.from({ length: len }, (_, i) => (i / len) * dur * 0.6 + Math.random() * dur * 0.4);
    const t0 = performance.now();
    let swap = 0, pick = [];
    const step = (now) => {
      const e = now - t0;
      if (now - swap > 60) { pick = Array.from({ length: len }, () => GLYPHS[(Math.random() * GLYPHS.length) | 0]); swap = now; }
      let html = '';
      for (let i = 0; i < len; i++) {
        if (e >= settle[i]) html += esc(to[i] || '');
        else if (e < settle[i] * 0.2 && from[i]) html += esc(from[i]);
        else if (i < Math.max(to.length, from.length * (1 - e / dur))) html += `<i class="g">${pick[i]}</i>`;
      }
      el.innerHTML = html;
      if (e < dur) requestAnimationFrame(step);
      else { el.textContent = to; if (done) done(); }
    };
    requestAnimationFrame(step);
  }
  window.testriqScramble = scramble;

  /* the hero's last word: cycles through its words while on screen and not paused */
  document.querySelectorAll('[data-cycle]').forEach((el) => {
    const words = el.dataset.cycle.split('|');
    let i = Math.max(0, words.indexOf(el.textContent.trim())), seen = false, timer = 0, busy = false;
    const hold = 2600;
    const tick = () => {
      timer = 0;
      if (!seen || motion.paused || document.hidden) return;
      busy = true;
      const from = words[i]; i = (i + 1) % words.length;
      scramble(el, from, words[i], 900, () => { busy = false; schedule(); });
    };
    const schedule = () => { if (!timer && !busy && seen && !motion.paused) timer = setTimeout(tick, hold); };
    const stop = () => { clearTimeout(timer); timer = 0; };
    if (reduced) return;
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? schedule() : stop(); }).observe(el);
    motion.on((p) => (p ? stop() : schedule()));
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : schedule()));
  });

  /* a single last word in a type hero settles once on load */
  if (!reduced && !motion.paused) document.querySelectorAll('[data-settle-once]').forEach((el) => {
    const to = el.textContent;
    scramble(el, Array.from(to, () => GLYPHS[(Math.random() * 26) | 0]).join(''), to, 1100);
  });

  /* the exam counts in the library rows count up once, the first time they come into view */
  if (!reduced) {
    const nums = [...document.querySelectorAll('.rows .n')].map((el) => {
      const t = el.firstChild;
      const to = t && t.nodeType === 3 ? parseInt(t.nodeValue, 10) : NaN;
      return Number.isFinite(to) ? { el, t, to } : null;
    }).filter(Boolean);
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const n = nums.find((x) => x.el === e.target);
      if (!n || motion.paused) return;
      const t0 = performance.now(), dur = 1100;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / dur), eased = 1 - Math.pow(1 - k, 4);
        n.t.nodeValue = String(Math.round(n.to * eased));
        if (k < 1) requestAnimationFrame(step);
      };
      n.t.nodeValue = '0';
      requestAnimationFrame(step);
    }), { rootMargin: '0px 0px -10% 0px' });
    nums.forEach((n) => io.observe(n.el));
  }

  /* ---------- reveals: blocks rise a little as they come into view, neighbours a beat apart ---------- */
  const REVEAL = '.sec h2, .sec .intro, .ra-card, .rows li, .criteria > div, .facts > div, .run li, .platforms li, .stairs li, .duo > div, .qa li, .tasks li, .shot, .art, .cue-card, .acc-panel, .count-form, .weeks > li, .calc-panel, .flips li, .try, .spaced, .scale, .ledger, .direct li, .mail form';
  if (!reduced) {
    const els = [...document.querySelectorAll(REVEAL)];
    els.forEach((el) => {
      const sibs = [...el.parentElement.children].filter((c) => c.matches(REVEAL));
      el.style.setProperty('--rv-d', `${Math.min(sibs.indexOf(el), 4) * 80}ms`);
      el.classList.add('rv');
    });
    /* Sturdy on phones: everything the reader has scrolled to or past is shown, even after a fast fling
       that skips a block; and once a block has risen in, its reveal styles are taken off entirely, with a
       timer as a backstop, so a frozen transition can never leave it faint. */
    const pending = new Set(els);
    const settle = (el) => { el.classList.remove('rv', 'is-in'); el.style.removeProperty('--rv-d'); };
    const show = (el) => {
      if (!pending.delete(el)) return;
      io.unobserve(el);
      el.classList.add('is-in');
      let timer = 0;
      const end = (e) => {
        if (e && (e.target !== el || e.propertyName !== 'translate')) return;
        el.removeEventListener('transitionend', end); clearTimeout(timer); settle(el);
      };
      el.addEventListener('transitionend', end);
      timer = setTimeout(end, (parseFloat(el.style.getPropertyValue('--rv-d')) || 0) + 1500);
    };
    const sweep = () => {
      const line = innerHeight * 0.92;
      pending.forEach((el) => { if (el.getBoundingClientRect().top < line) show(el); });
    };
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) sweep(); },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach((el) => io.observe(el));
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking || !pending.size) return;
      ticking = true;
      requestAnimationFrame(() => { ticking = false; sweep(); });
    }, { passive: true });
    addEventListener('pageshow', sweep);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sweep(); });
  }

  /* ---------- a marked phrase: the marker sweeps across it ---------- */
  const sweep = (m, delay = 0) => setTimeout(() => { m.classList.add('is-swept'); m.classList.remove('is-pending'); }, delay);

  /* ---------- the sample exchange plays out: you, you again, then Sajid; the words he heard are marked ---------- */
  document.querySelectorAll('[data-talk]').forEach((talk) => {
    if (reduced) return;
    const ms = [...talk.querySelectorAll('mark')];
    ms.forEach((m) => m.classList.add('is-pending'));
    talk.classList.add('is-staged');
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      talk.classList.add('is-playing');
      /* each phrase is marked once its bubble has landed */
      const at = [650, 1550, 3500, 3900];
      ms.forEach((m, i) => sweep(m, at[i] ?? 3900));
    }, { rootMargin: '0px 0px -20% 0px' });
    io.observe(talk);
  });


  /* ---------- the download band: a Windows visitor sees Windows first ---------- */
  if (/Windows NT/.test(navigator.userAgent)) document.querySelectorAll('[data-platforms]').forEach((ul) => {
    const win = ul.querySelector('[data-os="windows"]');
    if (win) ul.prepend(win);
  });

  /* ---------- the menu ---------- */
  const sheet = document.getElementById('site-menu');
  if (sheet && typeof sheet.showModal === 'function') {
    document.querySelectorAll('[data-menu-open]').forEach((a) => a.addEventListener('click', (e) => {
      e.preventDefault();
      sheet.showModal();
      a.setAttribute('aria-expanded', 'true');
    }));
    sheet.addEventListener('close', () => document.querySelectorAll('[data-menu-open]').forEach((a) => a.setAttribute('aria-expanded', 'false')));
    sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });
    sheet.querySelectorAll('[data-menu-close]').forEach((b) => b.addEventListener('click', () => sheet.close()));
    /* any link closes the menu on its way, so a jump to a part of this page lands with the menu gone */
    sheet.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => sheet.close()));
  }

  /* ---------- try one question (SAT) ---------- */
  document.querySelectorAll('form[data-try]').forEach((form) => {
    const out = form.querySelector('[data-try-out]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const picked = form.querySelector('input[type="radio"]:checked');
      form.querySelectorAll('.opt').forEach((o) => o.classList.remove('is-right', 'is-wrong'));
      if (!picked) { out.textContent = 'Choose one of the four answers first.'; form.querySelector('input[type="radio"]').focus(); return; }
      const right = picked.value === form.dataset.answer;
      picked.closest('.opt').classList.add(right ? 'is-right' : 'is-wrong');
      form.querySelector(`input[value="${form.dataset.answer}"]`).closest('.opt').classList.add('is-right');
      out.textContent = (right ? 'Right. ' : 'Not this time. ') + form.dataset.explain;
    });
  });

  /* ---------- the header's Log in link names a signed-in visitor's account (js/account.js signs in) ---------- */
  const accountLabel = (a) => document.querySelectorAll('[data-account-link]').forEach((l) => { l.textContent = a && a.token ? 'Account' : 'Log in'; });
  try { accountLabel(JSON.parse(localStorage.getItem('testriq-site-account') || 'null')); } catch { /* private mode */ }
  document.addEventListener('testriq-account', (e) => accountLabel(e.detail));

  /* ---------- test dates start tomorrow ---------- */
  const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  const ymd = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`;
  document.querySelectorAll('input[type="date"]').forEach((i) => { i.min = ymd; });

  /* ---------- write to us: hands the message to the visitor's email app ---------- */
  document.querySelectorAll('form[data-mailto]').forEach((form) => {
    const out = form.querySelector('[data-mail-out]');
    const msg = form.querySelector('textarea');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const ok = msg.value.trim().length > 0;
      msg.toggleAttribute('aria-invalid', !ok);
      if (!ok) { msg.setAttribute('aria-describedby', out.id); out.textContent = 'Write a line or two first, so we know how to help.'; msg.focus(); return; }
      const topic = form.querySelector('select').value;
      const name = form.querySelector('input[name="name"]').value.trim();
      const body = msg.value.trim() + (name ? `\n\n${name}` : '');
      location.href = `mailto:${form.dataset.mailto}?subject=${encodeURIComponent('Testriq: ' + topic)}&body=${encodeURIComponent(body)}`;
      out.textContent = 'Your email app should open with this message. Nothing is sent until you press send there.';
    });
  });
})();
