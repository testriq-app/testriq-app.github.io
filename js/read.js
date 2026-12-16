/* Read aloud against the clock (PTE page). The sentences are the five Read Aloud items in the app's PTE speaking
   tests, with the app's own rule: read within 40 seconds. Where the browser can turn speech into words (Chrome, Edge,
   Safari), each word lights up as it is heard and the card counts the words read; elsewhere it is a clock.
   Nothing is sent to Testriq: the browser's own speech service does the listening. */
(() => {
  const card = document.querySelector('[data-ra]');
  if (!card) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const SECONDS = 40;
  const $ = (k) => card.querySelector(`[data-ra-${k}]`);
  const textEl = $('text'), out = $('out'), phase = $('phase'), time = $('time'), bar = $('bar');
  const go = $('go'), next = $('next');
  const note = document.querySelector('[data-ra-note]');
  const sentences = card.dataset.sentences.split('|');
  let idx = 0, state = 'ready', rec = null, ends = 0, tick = 0, heard = [], finalText = '', words = [];

  $('row').hidden = false;
  if (!SR) note.textContent = 'This browser can’t turn speech into words, so here it is a clock. In Chrome, Edge or Safari each word lights up as you read; the app checks every word too.';

  const norm = (w) => w.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9-]/g, '');
  const fmt = (s) => `0:${String(Math.max(0, Math.ceil(s))).padStart(2, '0')}`;
  const secs = (s) => { const n = Math.max(1, Math.round(s)); return `${n} second${n === 1 ? '' : 's'}`; };

  function show(i) {
    idx = (i + sentences.length) % sentences.length;
    textEl.textContent = '';
    words = sentences[idx].split(' ').map((w) => {
      const s = document.createElement('span');
      s.className = 'w'; s.textContent = w;
      textEl.append(s, ' ');
      return { el: s, key: norm(w), hit: false };
    });
    out.textContent = '';
    setState('ready');
  }

  function setState(s) {
    state = s;
    card.dataset.phase = s;
    phase.textContent = { ready: 'Ready', reading: 'Reading', done: 'Done' }[s];
    go.textContent = { ready: 'Start reading', reading: 'I’ve finished', done: 'Read it again' }[s];
    next.disabled = s === 'reading';
    if (s !== 'reading') { time.textContent = fmt(SECONDS); bar.style.transform = 'scaleX(1)'; }
  }

  /* line up what was heard with the sentence, in order, allowing a skipped word or two */
  function match(list) {
    words.forEach((w) => { w.hit = false; });
    let j = 0;
    for (const h of list) {
      for (let k = j; k < Math.min(words.length, j + 4); k++) {
        if (words[k].key === h || (h.length > 3 && words[k].key.startsWith(h)) || (words[k].key.length > 3 && h.startsWith(words[k].key))) {
          words[k].hit = true; j = k + 1; break;
        }
      }
    }
    words.forEach((w) => w.el.classList.toggle('is-hit', w.hit));
  }

  function listen() {
    if (!SR) return;
    rec = new SR();
    rec.lang = /^en/.test(navigator.language) ? navigator.language : 'en-GB';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interim = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) finalText += ' ' + e.results[i][0].transcript;
        else interim += ' ' + e.results[i][0].transcript;
      }
      heard = (finalText + ' ' + interim).split(/\s+/).map(norm).filter(Boolean);
      match(heard);
      if (words.length && words.every((w) => w.hit)) finish();
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        out.textContent = 'The microphone is blocked, so the words can’t be checked. The clock still runs.';
        rec = null;
      } else if (e.error === 'network') {
        out.textContent = 'The speech service is out of reach right now. The clock still runs.';
        rec = null;
      }
    };
    /* browsers stop listening after a pause: start again while the clock is running */
    rec.onend = () => { if (state === 'reading' && rec) { try { rec.start(); } catch (_) { /* already running */ } } };
    try { rec.start(); } catch (_) { rec = null; }
  }

  function start() {
    words.forEach((w) => { w.hit = false; w.el.classList.remove('is-hit', 'is-missed'); });
    heard = []; finalText = ''; out.textContent = '';
    setState('reading');
    ends = performance.now() + SECONDS * 1000;
    listen();
    const step = () => {
      const left = (ends - performance.now()) / 1000;
      time.textContent = fmt(left);
      bar.style.transform = `scaleX(${Math.max(0, left / SECONDS)})`;
      if (left <= 0) { finish(); return; }
      tick = reduced ? setTimeout(step, 250) : requestAnimationFrame(step);
    };
    step();
  }

  function finish() {
    if (state !== 'reading') return;
    cancelAnimationFrame(tick); clearTimeout(tick);
    const used = Math.min(SECONDS, SECONDS - (ends - performance.now()) / 1000);
    const r = rec; rec = null;
    if (r) { try { r.stop(); } catch (_) { /* stopped */ } }
    setState('done');
    time.textContent = fmt(Math.max(0, SECONDS - used));
    if (!SR || !heard.length) {
      out.textContent = SR ? `${secs(used)}. No words came through; check the microphone and try again.` : `Done in ${secs(used)}.`;
      return;
    }
    words.forEach((w) => w.el.classList.toggle('is-missed', !w.hit));
    const n = words.filter((w) => w.hit).length;
    out.textContent = n === words.length
      ? `Every word, ${n} of ${n}, in ${secs(used)}.`
      : `${n} of ${words.length} words came through, in ${secs(used)}. The underlined ones didn’t.`;
  }

  go.addEventListener('click', () => { if (state === 'reading') finish(); else start(); });
  next.addEventListener('click', () => show(idx + 1));
  show(0);
})();
