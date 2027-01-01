// Data model, local storage, merging and optional GitHub Gist sync.
//
// Everything that can change carries a timestamp `t`, and merging keeps the
// newer side item by item. Two devices can be edited offline and still combine.
//
//   habits:   { id: { name, order, created, archived, repeat, deleted, t } }
//             repeat is null for every day, or one of
//             { type: 'week', days: [1, 3] }          0 is Sunday
//             { type: 'month', day: 15 }
//   log:      { "2027-01-01|id": t }   positive = done, negative = un-ticked
//   palettes: { id: { name, colors: ["#aabbcc"], deleted, t } }
//   prefs:    { palette, hue, t }
(function () {
  const KEY = 'resolution-tracker:data';
  const SYNC_KEY = 'resolution-tracker:sync';
  const FILE = 'resolution-tracker.json';
  const ID = /^[a-z0-9]{4,24}$/;
  const DAY = /^\d{4}-\d{2}-\d{2}$/;
  const HEX = /^#[0-9a-f]{6}$/;

  const listeners = new Set();
  const emit = (reason) => listeners.forEach((fn) => fn(reason));

  const empty = () => ({
    v: 1, habits: {}, log: {}, palettes: {},
    prefs: { palette: 'spectrum', hue: 15, t: 0 },
  });
  const num = (x, fallback = 0) => (Number.isFinite(x) ? x : fallback);
  const isObject = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

  function cleanRepeat(r) {
    const whole = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;
    if (!isObject(r)) return null;
    if (r.type === 'week' && Array.isArray(r.days)) {
      const days = [...new Set(r.days.filter((d) => whole(d, 0, 6)))].sort();
      return days.length && days.length < 7 ? { type: 'week', days } : null;
    }
    if (r.type === 'month' && whole(r.day, 1, 31)) return { type: 'month', day: r.day };
    return null;
  }

  // Accept only the shape we expect. Data can come from a file or from a gist.
  function normalise(raw) {
    if (!isObject(raw) || !isObject(raw.habits)) throw new Error('This is not a Resolution Tracker file.');
    if (num(raw.v, 1) > 1) throw new Error('This data was saved by a newer version of the app. Reload to update.');
    const out = empty();
    for (const [id, h] of Object.entries(raw.habits)) {
      if (!ID.test(id) || !isObject(h)) continue;
      if (h.deleted) { out.habits[id] = { deleted: true, t: num(h.t) }; continue; }
      out.habits[id] = {
        name: String(h.name || 'Untitled').slice(0, 60),
        order: num(h.order),
        created: DAY.test(h.created) ? h.created : '2000-01-01',
        archived: DAY.test(h.archived) ? h.archived : null,
        repeat: cleanRepeat(h.repeat), t: num(h.t),
      };
    }
    for (const [key, t] of Object.entries(isObject(raw.log) ? raw.log : {})) {
      const [day, id] = key.split('|');
      if (DAY.test(day) && Number.isFinite(t) && t !== 0 && out.habits[id] && !out.habits[id].deleted) {
        out.log[`${day}|${id}`] = t;
      }
    }
    for (const [id, p] of Object.entries(isObject(raw.palettes) ? raw.palettes : {})) {
      if (!ID.test(id) || !isObject(p)) continue;
      if (p.deleted) { out.palettes[id] = { deleted: true, t: num(p.t) }; continue; }
      const colors = (Array.isArray(p.colors) ? p.colors : []).filter((c) => HEX.test(c));
      if (colors.length) out.palettes[id] = { name: String(p.name || 'Palette').slice(0, 40), colors, t: num(p.t) };
    }
    if (isObject(raw.prefs)) {
      out.prefs = {
        palette: String(raw.prefs.palette || 'spectrum'),
        hue: ((num(raw.prefs.hue, 15) % 360) + 360) % 360,
        t: num(raw.prefs.t),
      };
    }
    return out;
  }

  // JSON with sorted keys, so equal data always gives equal text.
  const stable = (x) => JSON.stringify(x, (_, v) =>
    isObject(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);

  function newer(a, b) {
    if (!a) return b;
    if (!b) return a;
    if (a.t !== b.t) return a.t > b.t ? a : b;
    return stable(a) >= stable(b) ? a : b;
  }

  function merge(a, b) {
    const out = empty();
    for (const part of ['habits', 'palettes']) {
      for (const id of new Set([...Object.keys(a[part]), ...Object.keys(b[part])])) {
        out[part][id] = newer(a[part][id], b[part][id]);
      }
    }
    for (const key of new Set([...Object.keys(a.log), ...Object.keys(b.log)])) {
      const x = a.log[key] || 0, y = b.log[key] || 0;
      out.log[key] = Math.abs(x) === Math.abs(y) ? Math.max(x, y) : Math.abs(x) > Math.abs(y) ? x : y;
    }
    out.prefs = newer(a.prefs, b.prefs);
    return normalise(out); // also drops ticks that belong to deleted habits
  }

  function load() {
    const text = localStorage.getItem(KEY);
    if (!text) return empty();
    try {
      return normalise(JSON.parse(text));
    } catch (err) {
      localStorage.setItem(`${KEY}:unreadable`, text); // keep it, never overwrite silently
      return empty();
    }
  }

  let state = load();

  function save(next) {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
      state = next;
      return true;
    } catch (err) {
      emit('save-failed');
      return false;
    }
  }

  // Re-read before each change so that another tab or the widget is never overwritten.
  function update(change, reason = 'local') {
    const next = load();
    change(next);
    if (!save(next)) return;
    emit(reason);
    scheduleSync();
  }

  const stamp = (prev = 0) => Math.max(Date.now(), Math.abs(prev) + 1);
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => (b % 36).toString(36)).join('');

  // ---- dates (always local time) ----
  const pad = (n) => String(n).padStart(2, '0');
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDay = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (key, n) => { const d = parseDay(key); d.setDate(d.getDate() + n); return dayKey(d); };

  // ---- reading ----
  const isDone = (day, id) => (state.log[`${day}|${id}`] || 0) > 0;
  const allHabits = () => Object.entries(state.habits)
    .filter(([, h]) => !h.deleted).map(([id, h]) => ({ id, ...h }))
    .sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  const active = () => allHabits().filter((h) => !h.archived);
  const archived = () => allHabits().filter((h) => h.archived);

  // Does the habit's repeat rule fall on this day? Short months use their last day.
  function isDue(h, day) {
    const r = h.repeat;
    if (!r) return true;
    const [y, m, d] = day.split('-').map(Number);
    if (r.type === 'week') return r.days.includes(new Date(y, m - 1, d).getDay());
    return d === Math.min(r.day, new Date(y, m, 0).getDate());
  }

  // Habits that counted on a day: those that existed and were due, plus anything ticked.
  const habitsOn = (day, list = allHabits()) => list.filter((h) =>
    isDone(day, h.id) || (h.created <= day && (!h.archived || h.archived > day) && isDue(h, day)));

  // Ids of every habit ticked at least once between two days, both included.
  const doneBetween = (from, to) => new Set(Object.entries(state.log)
    .filter(([key, t]) => t > 0 && key.slice(0, 10) >= from && key.slice(0, 10) <= to).map(([key]) => key.slice(11)));

  // Due days ticked in a row. Days the habit was not due neither add to it nor break it.
  function streak(h) {
    const ticks = Object.keys(state.log).filter((key) => key.endsWith(`|${h.id}`) && state.log[key] > 0);
    if (!ticks.length) return 0;
    const first = ticks.reduce((a, b) => (a < b ? a : b)).slice(0, 10), today = dayKey();
    let n = 0;
    for (let day = today; day >= first; day = addDays(day, -1)) {
      if (!isDue(h, day)) continue;
      if (isDone(day, h.id)) n++;
      else if (day !== today) break; // today is still open
    }
    return n;
  }

  // ---- changing ----
  const toggle = (day, id) => update((s) => {
    const key = `${day}|${id}`, prev = s.log[key] || 0;
    s.log[key] = prev > 0 ? -stamp(prev) : stamp(prev);
  });
  const addHabit = (name, repeat = null) => update((s) => {
    const last = Math.max(-1, ...Object.values(s.habits).map((h) => h.order ?? -1));
    s.habits[newId()] = { name: name.slice(0, 60), order: last + 1, created: dayKey(), archived: null, repeat: cleanRepeat(repeat), t: stamp() };
  });
  const editHabit = (id, patch, reason) => update((s) => {
    const h = s.habits[id];
    if (h && !h.deleted) Object.assign(h, patch, { t: stamp(h.t) });
  }, reason);
  const archiveHabit = (id) => editHabit(id, { archived: dayKey() });
  const restoreHabit = (id) => editHabit(id, { archived: null });
  const setRepeat = (id, repeat) => editHabit(id, { repeat: cleanRepeat(repeat) });
  const deleteHabit = (id) => update((s) => {
    s.habits[id] = { deleted: true, t: stamp(s.habits[id]?.t) };
    for (const key of Object.keys(s.log)) if (key.endsWith(`|${id}`)) delete s.log[key];
  });
  // `ids` lists the active habits in their new order.
  const reorder = (ids) => update((s) => ids.forEach((id, order) => {
    const h = s.habits[id];
    if (h && !h.deleted && h.order !== order) Object.assign(h, { order, t: stamp(h.t) });
  }));
  const setPrefs = (patch) => update((s) => Object.assign(s.prefs, patch, { t: stamp(s.prefs.t) }));
  const savePalette = (id, name, colors) => update((s) => {
    const key = id || newId();
    s.palettes[key] = { name: name.slice(0, 40), colors, t: stamp(s.palettes[key]?.t) };
    Object.assign(s.prefs, { palette: key, t: stamp(s.prefs.t) });
  });
  const deletePalette = (id) => update((s) => {
    s.palettes[id] = { deleted: true, t: stamp(s.palettes[id]?.t) };
    if (s.prefs.palette === id) Object.assign(s.prefs, { palette: 'spectrum', t: stamp(s.prefs.t) });
  });
  const importText = (text) => {
    const incoming = normalise(JSON.parse(text));
    update((s) => Object.assign(s, merge(s, incoming)));
  };

  // ---- GitHub Gist sync (optional) ----
  const config = () => { try { return JSON.parse(localStorage.getItem(SYNC_KEY)); } catch { return null; } };
  const setConfig = (c) => (c ? localStorage.setItem(SYNC_KEY, JSON.stringify(c)) : localStorage.removeItem(SYNC_KEY));
  let status = { kind: config()?.token ? 'idle' : 'off', message: '' };
  const setStatus = (kind, message = '') => {
    if (status.kind === kind && status.message === message) return;
    status = { kind, message };
    emit('status');
  };

  async function api(token, path, method = 'GET', body) {
    let res;
    try {
      res = await fetch(`https://api.github.com${path}`, {
        method, cache: 'no-store',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
        body: body && JSON.stringify(body),
      });
    } catch { throw new Error('Could not reach GitHub. Changes are safe here and will sync later.'); }
    if (res.ok) return res.json();
    const err = new Error(
      res.status === 401 ? 'GitHub rejected the token. It may have expired.'
        : res.status === 403 || res.status === 429 ? 'GitHub refused the request. Check that the token can write gists, or wait for its rate limit to reset.'
          : res.status === 404 ? 'The sync gist was not found, or the token cannot write gists.'
            : `GitHub returned an error (${res.status}).`);
    err.status = res.status;
    throw err;
  }

  async function findGist(token) {
    for (let page = 1; page <= 10; page++) {
      const list = await api(token, `/gists?per_page=100&page=${page}`);
      const hit = list.find((g) => g.files && g.files[FILE]);
      if (hit) return hit.id;
      if (list.length < 100) break;
    }
    return null;
  }

  const filesBody = (s) => ({ files: { [FILE]: { content: JSON.stringify(s) } } });

  async function syncOnce() {
    const cfg = config();
    if (!cfg?.token) return;
    const { token } = cfg;
    const current = () => config()?.token === token; // false after disconnecting midway
    let gist = cfg.gist || await findGist(token);
    if (!gist) {
      const made = await api(token, '/gists', 'POST',
        { description: 'Resolution Tracker data', public: false, ...filesBody(load()) });
      if (current()) setConfig({ token, gist: made.id });
      return;
    }
    let remoteFile;
    try {
      remoteFile = (await api(token, `/gists/${gist}`)).files[FILE];
    } catch (err) {
      if (err.status === 404 && cfg.gist && current()) setConfig({ token }); // look again next time
      throw err;
    }
    if (!current()) return;
    if (!cfg.gist) setConfig({ token, gist });
    let remote = empty();
    if (remoteFile) {
      const text = remoteFile.truncated
        ? await (await fetch(remoteFile.raw_url, { cache: 'no-store' })).text() : remoteFile.content;
      remote = normalise(JSON.parse(text)); // throws rather than overwriting unreadable data
    }
    if (!current()) return;
    const local = load(), merged = merge(local, remote);
    if (stable(merged) !== stable(local)) { save(merged); emit('remote'); }
    if (stable(merged) !== stable(remote)) await api(token, `/gists/${gist}`, 'PATCH', filesBody(merged));
  }

  const POLL = 15000, POLL_AFTER_ERROR = 120000;
  let running = false, again = false, timer, lastTry = 0;
  // `quiet` is for background checks: no "Syncing…" flicker in the header.
  async function sync({ quiet = false } = {}) {
    if (!config()?.token) { if (status.kind !== 'off') setStatus('off'); return; }
    if (running) { again = true; return; }
    running = true;
    lastTry = Date.now();
    if (!quiet) setStatus('busy');
    try {
      do { again = false; await syncOnce(); } while (again);
      setStatus(config()?.token ? 'ok' : 'off');
    } catch (err) {
      setStatus(config()?.token ? 'error' : 'off', err instanceof SyntaxError ? 'The data in the sync gist is not readable, so nothing was overwritten.' : err.message);
    } finally { running = false; }
  }
  function scheduleSync() {
    clearTimeout(timer);
    if (config()?.token) timer = setTimeout(sync, 1200);
  }
  function connect(token) { setConfig({ token }); return sync(); }
  function disconnect() { clearTimeout(timer); setConfig(null); setStatus('off'); }

  addEventListener('storage', (e) => {
    if (e.key === KEY) { state = load(); emit('remote'); }
    if (e.key === SYNC_KEY) setStatus(config()?.token ? 'idle' : 'off');
  });
  addEventListener('online', () => sync());
  // Pick up changes from other devices while this page is on screen.
  setInterval(() => {
    if (document.visibilityState !== 'visible' || running) return;
    if (status.kind === 'error' && Date.now() - lastTry < POLL_AFTER_ERROR) return;
    sync({ quiet: true });
  }, POLL);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') sync();
    else if (timer) { clearTimeout(timer); timer = 0; sync(); } // do not leave a change waiting
  });

  window.Store = {
    get state() { return state; }, get status() { return status; },
    onChange: (fn) => listeners.add(fn),
    dayKey, parseDay, addDays, isDone, active, archived, allHabits, habitsOn, isDue, doneBetween, streak, setRepeat,
    toggle, addHabit, editHabit, archiveHabit, restoreHabit, deleteHabit, reorder,
    setPrefs, savePalette, deletePalette, importText,
    exportText: () => JSON.stringify(load(), null, 2),
    sync, connect, disconnect,
    _test: { normalise, merge, stable, empty },
  };
})();
