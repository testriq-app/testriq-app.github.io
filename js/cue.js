/* IELTS page: a Part 2 cue card with its two clocks, one minute to prepare and two to speak.
   With the box ticked, the two speaking minutes are recorded in this browser so the visitor can listen back;
   nothing is uploaded, and the microphone is let go the moment the clock stops. */
(() => {
  const box = document.querySelector('[data-cue]');
  if (!box) return;
  const $ = (k) => box.querySelector(`[data-cue-${k}]`);
  let cards;
  try { cards = JSON.parse(box.dataset.cards); } catch { return; }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const face = $('face'), clock = $('clock'), timeEl = $('time'), phaseEl = $('phase'), bar = $('bar');
  const start = $('start'), next = $('next'), msg = $('msg'), done = $('done'), audio = $('audio');
  const recRow = document.querySelector('[data-cue-rec-row]'), recBox = document.querySelector('[data-cue-rec]');
  const canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
  $('controls').hidden = false;
  if (canRec && recRow) recRow.hidden = false;

  $('r').textContent = cards[0][3];
  const PREP = 60, TALK = 120;
  let idx = 0, timer = 0, phase = 'idle', end = 0, total = 1;
  let stream = null, rec = null, keep = false, url = '', ac = null;

  const fmt = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  const setPhase = (p) => { phase = p; box.dataset.phase = p; };

  function show(i) {
    const [q, b, e, r] = cards[i];
    $('q').textContent = q;
    $('b').replaceChildren(...b.map((t) => Object.assign(document.createElement('li'), { textContent: t })));
    $('e').textContent = e;
    $('r').textContent = r;
    if (!reduced) { face.classList.remove('is-dealt'); void face.offsetWidth; face.classList.add('is-dealt'); }
  }

  /* a soft chime on each change of clock: one note to prepare, two to speak, a falling pair at the end */
  function chime(notes) {
    if (!ac) return;
    const t0 = ac.currentTime + 0.02;
    notes.forEach((f, i) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.18);
      g.gain.exponentialRampToValueAtTime(0.12, t0 + i * 0.18 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.18 + 0.5);
      o.connect(g).connect(ac.destination);
      o.start(t0 + i * 0.18); o.stop(t0 + i * 0.18 + 0.55);
    });
  }

  /* the bar shrinks with the time left: one smooth run, or a step each second with reduced motion */
  function barTo(frac, ms) {
    bar.style.transition = 'none';
    bar.style.transform = `scaleX(${frac})`;
    if (ms && !reduced) {
      void bar.offsetWidth;
      bar.style.transition = `transform ${ms}ms linear`;
      bar.style.transform = 'scaleX(0)';
    }
  }

  function tick() {
    const left = end - performance.now();
    timeEl.textContent = fmt(left);
    if (reduced) bar.style.transform = `scaleX(${Math.max(0, left / total)})`;
    if (left > 0) return;
    if (phase === 'prep') talk(); else finish();
  }

  function run(p, secs, note) {
    setPhase(p);
    total = secs * 1000;
    end = performance.now() + total;
    phaseEl.textContent = p === 'prep' ? 'Preparation' : 'Speak now';
    msg.textContent = (p === 'prep' ? 'One minute to prepare. Make notes if you like.' : 'Start talking, and keep going until the clock runs out.') + (note ? ` ${note}` : '');
    barTo(1, total);
    clearInterval(timer);
    timer = setInterval(tick, 200);
    tick();
  }

  function talk() {
    if (stream) {
      try {
        rec = new MediaRecorder(stream);
        const chunks = [];
        keep = false;
        rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
        rec.onstop = () => {
          if (!keep || !chunks.length) return;
          url = URL.createObjectURL(new Blob(chunks, { type: chunks[0].type || 'audio/webm' }));
          audio.src = url;
          audio.hidden = false;
        };
        rec.start();
      } catch { rec = null; }
    }
    chime([660, 880]);
    run('talk', TALK, rec ? 'Recording.' : '');
  }

  function letGo(save) {
    keep = save;
    if (rec && rec.state !== 'inactive') rec.stop();
    rec = null;
    if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; }
  }

  function finish() {
    clearInterval(timer);
    setPhase('done');
    timeEl.textContent = '0:00';
    phaseEl.textContent = 'Done';
    barTo(0);
    chime([880, 660]);
    letGo(true);
    done.hidden = false;
    start.textContent = 'Try this card again';
    msg.textContent = 'Two minutes, done. That is a full Part 2 answer.';
  }

  function reset(text) {
    clearInterval(timer);
    setPhase('idle');
    letGo(false);
    clock.hidden = true;
    start.textContent = 'Start the minute';
    msg.textContent = text || '';
  }

  start.addEventListener('click', async () => {
    if (phase === 'prep' || phase === 'talk') return reset('Stopped. Start again whenever you are ready.');
    try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch { ac = null; }
    done.hidden = true;
    audio.hidden = true;
    if (url) { audio.removeAttribute('src'); URL.revokeObjectURL(url); url = ''; }
    let note = '';
    if (canRec && recBox && recBox.checked) {
      start.disabled = true;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch { stream = null; note = 'The microphone is blocked, so this go is not recorded.'; }
      start.disabled = false;
    }
    clock.hidden = false;
    start.textContent = 'Stop';
    chime([660]);
    run('prep', PREP, note);
  });

  next.addEventListener('click', () => {
    reset();
    done.hidden = true;
    audio.hidden = true;
    if (url) { audio.removeAttribute('src'); URL.revokeObjectURL(url); url = ''; }
    idx = (idx + 1) % cards.length;
    show(idx);
  });

  addEventListener('pagehide', () => letGo(false));
})();
