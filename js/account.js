/* Testriq site: log in and sign up with the same account as the app.
   The app's server (worker.js in the app's repository, the account.* actions) keeps the account;
   this page only holds the signed-in session in this browser. */
(() => {
  const API = 'https://testriq.adibbhuiyan019.workers.dev';
  const KEY = 'testriq-site-account';
  const PLAN = 'testriq-plan';
  const root = document.querySelector('[data-account]');
  if (!root) return;

  const msg = root.querySelector('[data-auth-msg]');
  const views = [...root.querySelectorAll('[data-auth]')];
  const tabs = root.querySelector('[data-auth-tabs]');
  const EMPTY = { email: 'Enter your email address.', password: 'Enter your password.', name: 'Enter your name.', code: 'Enter the 6-digit code from the email.' };

  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
  const keep = (a) => {
    try { if (a) localStorage.setItem(KEY, JSON.stringify(a)); else localStorage.removeItem(KEY); } catch { /* private mode: this visit only */ }
    document.dispatchEvent(new CustomEvent('testriq-account', { detail: a }));
  };
  const say = (text, bad) => { msg.textContent = text || ''; msg.classList.toggle('is-bad', !!bad); };

  function show(name, focus) {
    views.forEach((v) => { v.hidden = v.dataset.auth !== name; });
    tabs.hidden = name === 'me';
    tabs.querySelectorAll('[data-auth-tab]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.authTab === name)));
    say('');
    if (focus) firstInput()?.focus();
  }
  root.querySelectorAll('[data-auth-tab]').forEach((b) => b.addEventListener('click', () => show(b.dataset.authTab, true)));
  function firstInput() { return [...root.querySelectorAll('[data-auth] input')].find((i) => !i.closest('[hidden]')); }
  // the header's Log in link lands here: put the cursor in the first box
  document.querySelectorAll('a[href$="#account"]').forEach((a) => a.addEventListener('click', () => {
    if (!load()) setTimeout(() => firstInput()?.focus(), 0);
  }));

  async function call(action, body) {
    let r;
    try {
      r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...body }), credentials: 'omit' });
    } catch {
      throw new Error("We couldn't reach Testriq. Check your connection and try again.");
    }
    let d = {};
    try { d = await r.json(); } catch { /* not JSON */ }
    if (!r.ok) throw Object.assign(new Error(d.error || 'Something went wrong. Please try again.'), { code: d.code, status: r.status });
    return d;
  }

  const valid = (form) => {
    for (const i of form.querySelectorAll('input')) {
      if (i.closest('[hidden]')) continue;
      const v = i.value.trim();
      let bad = '';
      if (!v) bad = EMPTY[i.name] || 'Fill in this field.';
      else if (i.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) bad = 'Enter a valid email address.';
      else if (i.type === 'password' && i.value.length < 6) bad = 'Passwords have at least 6 characters.';
      else if (i.name === 'code' && v.replace(/\D/g, '').length !== 6) bad = EMPTY.code;
      if (bad) { i.setAttribute('aria-invalid', 'true'); say(bad, true); i.focus(); return false; }
      i.removeAttribute('aria-invalid');
    }
    return true;
  };
  const busy = (form, on) => {
    const b = form.querySelector('[type="submit"]');
    b.disabled = on;
    b.setAttribute('aria-busy', String(on));
  };
  const val = (form, name) => (form.querySelector(`[name="${name}"]`) || {}).value || '';

  /* ---------- signed in: the person's progress from the app ---------- */
  const bandOf = (r) => {
    const a = r && (r.assessment || r.summary || {});
    const n = Number(a.overall ?? a.band ?? r.band);
    return Number.isFinite(n) && n > 0 && n <= 9 ? n : null;
  };
  function stat(dl, term, value) {
    const div = document.createElement('div');
    const dt = document.createElement('dt');
    const dd = document.createElement('dd');
    dt.textContent = term;
    dd.textContent = value;
    div.append(dt, dd);
    dl.append(div);
  }
  function render(d) {
    const a = load() || {};
    const name = String(d.name || a.name || '').trim();
    root.querySelector('[data-me-name]').textContent = name ? `Logged in as ${name.split(/\s+/)[0]}` : 'You\u2019re logged in';
    let data = null;
    try { data = d.data ? (typeof d.data === 'string' ? JSON.parse(d.data) : d.data) : null; } catch { data = null; }
    const results = Array.isArray(data && data.results) ? data.results : [];
    const dl = root.querySelector('[data-me-stats]');
    dl.replaceChildren();
    const note = root.querySelector('[data-me-note]');
    if (results.length) {
      stat(dl, 'Tests done', String(results.length));
      for (const ex of ['IELTS', 'SAT', 'PTE']) {
        const n = results.filter((r) => new RegExp(ex, 'i').test(String(r.exam || ''))).length;
        if (n) stat(dl, ex, `${n} ${n === 1 ? 'test' : 'tests'}`);
      }
      const banded = results.find((r) => /ielts/i.test(String(r.exam || '')) && bandOf(r) !== null);
      if (banded) stat(dl, 'Latest IELTS band', bandOf(banded).toFixed(1));
      const last = new Date(results[0].date || '');
      if (!Number.isNaN(last.getTime())) stat(dl, 'Last practice', last.toLocaleDateString(undefined, { day: 'numeric', month: 'long' }));
      note.textContent = 'Your progress comes from the app. Keep practising there and it shows up here.';
    } else {
      note.textContent = d.created
        ? 'Your account is ready. Get the app and log in with this email and password.'
        : 'No practice saved to this account yet. Log in to the app with it and your tests appear here.';
    }
    const planLink = root.querySelector('[data-me-plan]');
    try {
      const p = JSON.parse(localStorage.getItem(PLAN) || 'null');
      const days = p && Math.round((new Date(p.date + 'T00:00') - new Date(new Date().toDateString())) / 864e5);
      planLink.textContent = days > 0 ? `${days} ${days === 1 ? 'day' : 'days'} to ${String(p.exam).toUpperCase()}: your plan` : 'Make a study plan';
    } catch { planLink.textContent = 'Make a study plan'; }
    show('me');
  }

  const signIn = (d, extra) => {
    keep({ token: d.token, name: d.name || '', email: d.email || '' });
    render({ ...d, ...extra });
  };

  root.querySelector('[data-auth="login"]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!valid(form)) return;
    busy(form, true); say('Logging you in…');
    try { signIn(await call('account.login', { email: val(form, 'email').trim(), password: val(form, 'password') })); form.reset(); }
    catch (err) { say(err.code === 'NOT_FOUND' ? 'No account uses this email yet. Sign up instead.' : err.message, true); }
    finally { busy(form, false); }
  });

  root.querySelector('[data-auth="signup"]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!valid(form)) return;
    busy(form, true); say('Creating your account…');
    try { signIn(await call('account.signup', { name: val(form, 'name').trim(), email: val(form, 'email').trim(), password: val(form, 'password') }), { created: true }); form.reset(); }
    catch (err) { say(err.message, true); }
    finally { busy(form, false); }
  });

  const reset = root.querySelector('[data-auth="reset"]');
  const step = reset.querySelector('[data-reset-step]');
  const resetBtn = reset.querySelector('[data-reset-submit]');
  reset.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!valid(reset)) return;
    busy(reset, true);
    const email = val(reset, 'email').trim();
    try {
      if (step.hidden) {
        say('Sending a code…');
        await call('account.resetRequest', { email });
        step.hidden = false;
        resetBtn.textContent = 'Save new password';
        say(`We sent a 6-digit code to ${email}. It works for 15 minutes.`);
        reset.querySelector('[name="code"]').focus();
      } else {
        say('Saving your new password…');
        signIn(await call('account.resetConfirm', { email, code: val(reset, 'code').replace(/\D/g, ''), password: val(reset, 'password') }));
        reset.reset(); step.hidden = true; resetBtn.textContent = 'Send me a code';
      }
    } catch (err) { say(err.message, true); }
    finally { busy(reset, false); }
  });

  root.querySelector('[data-auth-logout]').addEventListener('click', async () => {
    const a = load();
    keep(null);
    show('login');
    say('You are logged out on this browser.');
    if (a && a.token) call('account.logout', { token: a.token }).catch(() => {});
  });

  /* ---------- on arrival: still signed in? ---------- */
  const a = load();
  if (a && a.token) {
    render({ name: a.name });
    call('account.pull', { token: a.token })
      .then((d) => { keep({ ...a, name: d.name || a.name }); render(d); })
      .catch((err) => {
        if (err.code === 'SESSION_EXPIRED') { keep(null); show('login'); say('Please log in again.', true); }
      });
  }
})();
