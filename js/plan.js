/* Testriq site: the exam countdown and study plan (a website-only tool).
   Everything is worked out in this browser and kept here (localStorage "testriq-plan"). */
(() => {
  const KEY = 'testriq-plan';
  const form = document.querySelector('[data-plan]');
  if (!form) return;

  const EXAMS = {
    ielts: {
      name: 'IELTS Academic', short: 'IELTS', aim: (t) => `band ${t} overall`,
      targets: ['5.0', '5.5', '6.0', '6.5', '7.0', '7.5', '8.0', '8.5', '9.0'], def: '7.0',
      level: 'Sit one full IELTS mock in the app: Listening, Reading, Writing and Speaking back to back. Note your weakest paper.',
      skills: [
        ['Listening', 'Listening parts, then the transcript of every question you missed.'],
        ['Reading', 'Reading passages against the clock.'],
        ['Writing', 'Task 1 and Task 2, then your band for each criterion.'],
        ['Speaking', 'Parts 1 to 3 with Sajid Shahriar, then play back your recording.'],
      ],
      mix: 'A timed part of every paper each week, and the questions waiting in your Review notebook.',
      mock: 'A full IELTS mock each week. Practise again the papers below your target.',
      last: 'Short practice only: one Listening part, one Reading passage and a Speaking warm-up the day before. Sleep well, and check your ID and start time.',
    },
    sat: {
      name: 'Digital SAT', short: 'SAT', aim: (t) => `${t} out of 1600`,
      targets: Array.from({ length: 13 }, (_, i) => String(1000 + i * 50)), def: '1300',
      level: 'One Math test and one Reading and Writing test in the app, timed. Note the questions that took longest.',
      skills: [
        ['Math', 'Math tests: algebra, then geometry. Redo every miss without the timer.'],
        ['Reading and Writing', 'Transitions and central ideas, with the explanation for every miss.'],
      ],
      mix: 'Both sections each week at real exam pace, and the questions waiting in your Review notebook.',
      mock: 'Both sections in one timed sitting each week. Compare with your target score.',
      last: 'One short timed set of each section early in the week, then rest. Check your device and your test centre.',
    },
    pte: {
      name: 'PTE Academic', short: 'PTE', aim: (t) => `${t} out of 90`,
      targets: Array.from({ length: 11 }, (_, i) => String(40 + i * 5)), def: '65',
      level: 'One test from each skill in the app: Speaking, Writing, Reading and Listening. Note your lowest score.',
      skills: [
        ['Speaking', 'Read aloud, repeat sentence and retell lecture. Speak as soon as the microphone turns blue.'],
        ['Writing', 'Summarize written text in one sentence, then an essay in 20 minutes.'],
        ['Reading', 'Reading tasks against the clock.'],
        ['Listening', 'Listening tasks. Each recording plays once, as in the exam.'],
      ],
      mix: 'Every skill each week, and the questions waiting in your Review notebook.',
      mock: 'One test of every skill in a single sitting each week.',
      last: 'Light practice: a few read-aloud and repeat-sentence tasks, then rest.',
    },
  };
  const TITLES = { level: 'Find your level', skill: 'Build your skills', mix: 'Practise under time', mock: 'Full mock tests', last: 'Final week' }; // the app's road map names (1.0.3.5)

  const msg = form.querySelector('[data-plan-msg]');
  const date = form.querySelector('[name="date"]');
  const target = form.querySelector('[name="target"]');
  const hours = form.querySelector('[name="hours"]');
  const out = document.querySelector('[data-plan-result]');
  const empty = document.querySelector('[data-plan-empty]');
  const exam = () => (form.querySelector('[name="exam"]:checked') || {}).value || 'ielts';

  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

  function fillTargets(key, keepValue) {
    const e = EXAMS[key];
    const wanted = keepValue && e.targets.includes(keepValue) ? keepValue : e.def;
    target.replaceChildren(...e.targets.map((t) => { const o = new Option(t, t); o.selected = t === wanted; return o; }));
  }
  form.querySelectorAll('[name="exam"]').forEach((r) => r.addEventListener('change', () => fillTargets(exam())));

  /* the weeks, named as in the app's road map: find your level, build your skills, practise under time, full mock tests, then a calm final week */
  function phases(weeks) {
    if (weeks <= 1) return [['last', 1]];
    if (weeks === 2) return [['level', 1], ['last', 1]];
    if (weeks === 3) return [['level', 1], ['mock', 1], ['last', 1]];
    const rest = weeks - 2;
    const build = Math.max(1, Math.round(rest * 0.45));
    const mock = Math.max(1, Math.round(rest * 0.25));
    const mix = Math.max(0, rest - build - mock);
    return [['level', 1], ['skill', build], ['mix', mix], ['mock', mock], ['last', 1]].filter((p) => p[1] > 0);
  }

  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };

  function make(plan, focus) {
    const e = EXAMS[plan.exam];
    const day = new Date(plan.date + 'T00:00');
    const days = Math.round((day - today()) / 864e5);
    if (!plan.date || Number.isNaN(day.getTime())) { msg.textContent = 'Pick your test date.'; date.setAttribute('aria-invalid', 'true'); date.focus(); return false; }
    if (days < 1) { msg.textContent = 'Pick a date after today.'; date.setAttribute('aria-invalid', 'true'); date.focus(); return false; }
    if (days > 730) { msg.textContent = 'Pick a date within the next two years.'; date.setAttribute('aria-invalid', 'true'); date.focus(); return false; }
    date.removeAttribute('aria-invalid');
    msg.textContent = '';

    const weeks = Math.ceil(days / 7);
    const sessions = Math.max(2, Math.round((Number(plan.hours) * 60) / 45));
    const when = day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    const figure = out.querySelector('[data-plan-days]');
    figure.replaceChildren(String(days), el('small', null, days === 1 ? 'day' : 'days'));
    out.querySelector('[data-plan-sum]').textContent =
      `${e.name} on ${when}. Aim: ${e.aim(plan.target)}. ${plan.hours} hours a week is about ${sessions} sessions of 45 minutes.`;

    const list = out.querySelector('[data-plan-weeks]');
    list.replaceChildren();
    let first = 1;
    for (const [kind, span] of phases(weeks)) {
      const last = first + span - 1;
      const li = el('li');
      li.append(el('span', 'wk', span === 1 ? `Week ${first}` : `Weeks ${first} to ${last}`), el('b', null, TITLES[kind]));
      if (kind === 'skill') {
        li.append(el('p', null, e.skills.length > 1 && span > 1 ? 'One skill a week, in turn, starting with your weakest.' : 'Your weakest skill first.'));
        const ul = el('ul', 'skills');
        for (const [skill, what] of e.skills) { const s = el('li'); s.append(el('strong', null, skill), document.createTextNode(` ${what}`)); ul.append(s); }
        li.append(ul);
      } else {
        li.append(el('p', null, e[kind]));
      }
      list.append(li);
      first = last + 1;
    }
    empty.hidden = true;
    out.hidden = false;
    try { localStorage.setItem(KEY, JSON.stringify(plan)); } catch { /* private mode */ }
    if (focus) out.querySelector('[data-plan-days]').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return true;
  }

  const read = () => ({ exam: exam(), date: date.value, target: target.value, hours: hours.value });
  form.addEventListener('submit', (e) => { e.preventDefault(); make(read(), true); });

  /* test day in the visitor's own calendar, with a reminder the day before */
  document.querySelector('[data-plan-ics]')?.addEventListener('click', () => {
    const plan = read();
    const e = EXAMS[plan.exam];
    if (!plan.date) return;
    const d = new Date(plan.date + 'T00:00');
    const next = new Date(d); next.setDate(d.getDate() + 1);
    const ymd = (x) => iso(x).replace(/-/g, '');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Testriq//Study plan//EN', 'CALSCALE:GREGORIAN',
      'BEGIN:VEVENT', `UID:${plan.exam}-${ymd(d)}@testriq-app.github.io`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(d)}`, `DTEND;VALUE=DATE:${ymd(next)}`,
      `SUMMARY:${e.name} test day`, 'DESCRIPTION:Your plan: https://testriq-app.github.io/plan.html',
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${e.name} tomorrow`, 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR', '',
    ].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = `${e.short}-test-day.ics`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  /* arrive with ?exam=…&date=… (the home page's countdown), or with a plan made before */
  const q = new URLSearchParams(location.search);
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { saved = null; }
  const start = q.get('date') ? { exam: q.get('exam'), date: q.get('date') } : saved;
  if (start) {
    const key = EXAMS[start.exam] ? start.exam : 'ielts';
    form.querySelector(`[name="exam"][value="${key}"]`).checked = true;
    fillTargets(key, start.target);
    if (start.hours) hours.value = String(start.hours);
    date.value = start.date || '';
    if (date.value) make(read(), !!q.get('date'));
  }
})();
