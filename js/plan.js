// This week's menu and grocery list, shared by kitchen.html and recipe.html.
// Saved to /api/plan (Cloudflare KV) so every phone sees the same plan; if that isn't set up,
// it is kept in this browser only. A new week starts empty, or from data/mealplan.json when
// Claude has written a plan for that week.
//
// State: { week: "YYYY-MM-DD" (Monday),
//          days: { Mon: [{r: slug} | {t: "Pizza out"}], ... },
//          extra: [slug],                   recipes added to the grocery list without a day
//          items: [{t: "Milk", a: "Dairy"}], other grocery items
//          checked: [key] }                 ticked grocery lines
window.KitchenPlan = (function(){
  const DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const LOCAL = 'kitchen:plan', CODE = 'kitchen:code';
  const pad = n => String(n).padStart(2, '0');
  const thisMonday = () => {
    const d = new Date(); d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  };
  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  const empty = week => ({ week, days: Object.fromEntries(DAYS.map(d => [d, []])), extra: [], items: [], checked: [] });
  function clean(s, week) {
    const p = empty(week);
    if (!s || s.week !== week) return null;
    DAYS.forEach(d => { p.days[d] = Array.isArray(s.days && s.days[d]) ? s.days[d].filter(e => e && (e.r || e.t)) : []; });
    p.extra = Array.isArray(s.extra) ? s.extra.filter(Boolean) : [];
    p.items = Array.isArray(s.items) ? s.items.filter(i => i && i.t) : [];
    p.checked = Array.isArray(s.checked) ? s.checked : [];
    return p;
  }

  let state = null, mode = 'local', listeners = [], saving = null, needCode = false, lastError = '';
  const emit = () => listeners.forEach(f => f(state));

  async function seed(week) {
    const p = empty(week);
    try {
      const m = await fetch('data/mealplan.json').then(r => r.json());
      if (m.week === week) {
        (m.days || []).forEach(d => { if (p.days[d.day]) p.days[d.day].push(d.recipe ? { r: d.recipe } : { t: d.meal }); });
        (m.groceries || []).forEach(a => (a.items || []).forEach(t => p.items.push({ t, a: a.aisle })));
      }
    } catch {}
    return p;
  }

  async function load() {
    const week = thisMonday();
    let remote;
    try {
      const r = await fetch('/api/plan', { cache: 'no-store' });
      if (r.ok) { mode = 'shared'; remote = await r.json(); }
      else mode = 'local';
    } catch { mode = 'local'; }
    state = clean(mode === 'shared' ? remote : read(LOCAL), week) || await seed(week);
    write(LOCAL, state);
    emit();
    return state;
  }

  async function save() {
    write(LOCAL, state);
    emit();
    if (mode !== 'shared') return;
    const body = JSON.stringify(state);
    saving = (async () => {
      try {
        const r = await fetch('/api/plan', { method: 'PUT', headers: { 'content-type': 'application/json', 'x-kitchen-code': read(CODE) || '' }, body });
        needCode = r.status === 401;
        let why = '';
        let info = {};
        if (r.status === 501) { try { info = await r.json(); why = info.error; } catch {} }
        lastError = r.ok || needCode ? ''
          : why === 'no-code-set' ? (info.empty ? 'Not saved: KITCHEN_CODE is in Cloudflare but its value is empty.'
            : 'Not saved: the site can\'t see KITCHEN_CODE in Cloudflare. It sees: ' + (info.sees || 'nothing') + '.')
          : 'Couldn\'t save just now.';
      } catch { lastError = 'Couldn\'t save just now.'; }
      saving = null;
      emit();
    })();
    return saving;
  }

  // Pick up the other person's changes when coming back to the page.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && mode === 'shared' && !saving && !needCode) load();
  });

  const change = fn => { if (!state) return; fn(state); return save(); };
  return {
    DAYS, load, on: f => listeners.push(f), get: () => state,
    status: () => ({ mode, needCode, error: lastError, saving: !!saving, hasCode: !!read(CODE) }),
    askCode: () => { needCode = true; emit(); },
    setCode: c => { write(CODE, String(c).trim().toLowerCase()); needCode = false; return save(); },
    planned: slug => DAYS.filter(d => state.days[d].some(e => e.r === slug)),
    toggleDay: (slug, day) => change(s => {
      const list = s.days[day], i = list.findIndex(e => e.r === slug);
      i >= 0 ? list.splice(i, 1) : list.push({ r: slug });
    }),
    addMeal: (day, entry) => change(s => { s.days[day].push(entry); }),
    removeMeal: (day, i) => change(s => { s.days[day].splice(i, 1); }),
    toggleExtra: slug => change(s => {
      const i = s.extra.indexOf(slug); i >= 0 ? s.extra.splice(i, 1) : s.extra.push(slug);
      if (i >= 0) s.checked = s.checked.filter(k => !k.startsWith(slug + ':'));
    }),
    addItem: t => change(s => { s.items.push({ t }); }),
    removeItem: i => change(s => { const it = s.items.splice(i, 1)[0]; s.checked = s.checked.filter(k => k !== 'item:' + it.t); }),
    toggleCheck: key => change(s => { const i = s.checked.indexOf(key); i >= 0 ? s.checked.splice(i, 1) : s.checked.push(key); }),
    uncheckAll: () => change(s => { s.checked = []; })
  };
})();
