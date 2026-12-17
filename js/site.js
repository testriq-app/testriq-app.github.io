/* Testriq site: the motion settings, light and dark, the reveals, the menu, the account link, the forms and the ballpoint ring.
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

  /* ---------- light and dark: the phone's setting decides until the visitor picks; the pick is kept in this browser.
     The inline script in the head applies a kept pick before the first paint, so the page never flashes the other mode. ---------- */
  {
    const root = document.documentElement;
    const switches = document.querySelectorAll('[data-mode-toggle]');
    const system = matchMedia('(prefers-color-scheme: dark)');
    const isDark = () => (root.dataset.mode ? root.dataset.mode === 'dark' : system.matches);
    /* the browser bar takes the page colour; the token is read through a canvas so any colour syntax resolves */
    const paperHex = () => {
      try {
        const c = document.createElement('canvas'); c.width = c.height = 1;
        const g = c.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#010203'; g.fillStyle = getComputedStyle(root).getPropertyValue('--color-paper').trim();
        if (g.fillStyle === '#010203') return null;
        g.fillRect(0, 0, 1, 1);
        return '#' + [...g.getImageData(0, 0, 1, 1).data.slice(0, 3)].map((v) => v.toString(16).padStart(2, '0')).join('');
      } catch { return null; }
    };
    /* app screens carry a dark capture for the system setting; a choice made with the switch wins */
    const darkShots = document.querySelectorAll('source[data-dark]');
    const sync = (announce) => {
      const dark = isDark();
      switches.forEach((b) => b.setAttribute('aria-pressed', String(dark)));
      const media = root.dataset.mode ? (root.dataset.mode === 'dark' ? 'all' : 'not all') : '(prefers-color-scheme: dark)';
      darkShots.forEach((s) => { if (s.media !== media) s.media = media; });
      if (root.dataset.mode) {
        const hex = paperHex();
        if (hex) document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', hex));
      }
      if (announce) document.dispatchEvent(new CustomEvent('testriq:mode', { detail: { dark } }));
    };
    switches.forEach((b) => b.addEventListener('click', () => {
      const next = isDark() ? 'light' : 'dark';
      root.dataset.mode = next;
      try { localStorage.setItem('testriq-mode', next); } catch {}
      sync(true);
    }));
    system.addEventListener('change', () => { if (!root.dataset.mode) sync(true); });
    sync(false);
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

  /* ---------- the pen: one figure a page ringed in blue ballpoint, inked when it comes into view ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  document.querySelectorAll('[data-biro]').forEach((el, n) => {
    const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
    svg.setAttribute('class', 'biro-ink'); svg.setAttribute('aria-hidden', 'true');
    svg.append(path); el.append(svg);
    /* a ring by hand: starts low on the left, goes round once and a little more, and never quite meets itself */
    let seed = 7 + n * 131;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const p1 = rnd() * 6.28, tilt = (rnd() - 0.5) * 0.12, start = 2.6 + rnd() * 0.5;
    function ring() {
      const w = el.offsetWidth, h = el.offsetHeight, padX = Math.max(12, h * 0.36), padY = Math.max(6, h * 0.18);
      const W = w + padX * 2, H = h + padY * 2;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      svg.style.width = `${W}px`; svg.style.height = `${H}px`;
      svg.style.left = `${-padX}px`; svg.style.top = `${-padY}px`;
      const cx = W / 2, cy = H / 2, pts = [];
      for (let i = 0; i <= 56; i++) {
        const t = i / 48, a = start + t * Math.PI * 2;
        const k = 1 + 0.035 * Math.sin(a * 2 + p1) - t * 0.05;
        const x = Math.cos(a) * (W / 2 - 2) * k, y = Math.sin(a) * (H / 2 - 2) * k;
        pts.push([cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)]);
      }
      path.setAttribute('d', 'M' + pts.map((q) => q.map((v) => v.toFixed(1)).join(' ')).join(' L'));
      return path.getTotalLength();
    }
    let len = ring();
    new ResizeObserver(() => { len = ring(); if (el.classList.contains('is-inked')) path.style.strokeDasharray = 'none'; }).observe(el);
    if (reduced) { el.classList.add('is-inked'); return; }
    path.style.strokeDasharray = `${len} ${len}`; path.style.strokeDashoffset = `${len}`;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      requestAnimationFrame(() => { el.classList.add('is-inked'); path.style.strokeDashoffset = '0'; });
      setTimeout(() => { path.style.strokeDasharray = 'none'; }, 1400);
    }, { rootMargin: '0px 0px -30% 0px' });
    io.observe(el);
  });
})();
