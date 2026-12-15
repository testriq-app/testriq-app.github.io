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

  /* every section head: its last word settles once, the first time it comes into view */
  if (!reduced) {
    const heads = [...document.querySelectorAll('main h2')];
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      const h = e.target, word = h.querySelector('.settle');
      if (!word || motion.paused) return;
      const to = word.textContent;
      const from = Array.from(to, () => GLYPHS[(Math.random() * 26) | 0]).join('');
      h.setAttribute('aria-label', h.textContent);
      scramble(word, from, to, 700, () => h.removeAttribute('aria-label'));
    }), { rootMargin: '0px 0px -15% 0px' });
    heads.forEach((h) => {
      const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
      let last = null;
      while (walker.nextNode()) if (walker.currentNode.nodeValue.trim()) last = walker.currentNode;
      if (!last) return;
      const m = last.nodeValue.match(/^(.*?)(\S+)(\s*)$/s);
      if (!m) return;
      const span = document.createElement('span');
      span.className = 'settle'; span.textContent = m[2];
      last.nodeValue = m[1];
      last.parentNode.insertBefore(span, last.nextSibling);
      if (m[3]) span.after(document.createTextNode(m[3]));
      io.observe(h);
    });
  }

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
    if (!reduced) sheet.querySelectorAll('.sheet-list b').forEach((b) => {
      const word = b.textContent;
      let busy = false;
      const run = () => { if (busy || motion.paused) return; busy = true; scramble(b, word, word, 420, () => { busy = false; }); };
      b.closest('a').addEventListener('pointerenter', run);
      b.closest('a').addEventListener('focus', run);
    });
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
