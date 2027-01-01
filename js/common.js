// Pieces shared by the main page and the widget.
(function () {
  const THEME_KEY = 'resolution-tracker:theme';
  const media = matchMedia('(prefers-color-scheme: dark)');

  const storedTheme = () => localStorage.getItem(THEME_KEY);
  const isDark = () => (storedTheme() ? storedTheme() === 'dark' : media.matches);
  function applyTheme() {
    document.documentElement.dataset.theme = isDark() ? 'dark' : 'light';
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = isDark() ? '#181818' : '#f5f5f5';
  }
  applyTheme();

  // Fonts live in fonts/ and are declared in styles.css. To add one, add it in both places.
  const FONT_KEY = 'resolution-tracker:font';
  const FONTS = [
    ['instrument-sans', 'Instrument Sans'], ['hanken-grotesk', 'Hanken Grotesk'],
    ['figtree', 'Figtree'], ['nunito', 'Nunito'],
    ['lexend', 'Lexend'], ['atkinson', 'Atkinson Hyperlegible'],
    ['bricolage', 'Bricolage Grotesque'], ['fraunces', 'Fraunces'],
    ['newsreader', 'Newsreader'], ['system', 'Device font'],
  ];
  const font = () => {
    const saved = localStorage.getItem(FONT_KEY);
    return FONTS.some(([id]) => id === saved) ? saved : FONTS[0][0];
  };
  const applyFont = () => { document.documentElement.dataset.font = font(); };
  const setFont = (id) => { localStorage.setItem(FONT_KEY, id); applyFont(); };
  addEventListener('storage', (e) => { if (e.key === FONT_KEY) applyFont(); });
  applyFont();

  // el('button', { class: 'x', onclick }, 'text', child). Text is never parsed as HTML.
  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k === 'vars') for (const [name, val] of Object.entries(v)) node.style.setProperty(name, val);
      else if (k === 'value') node.value = v;
      else node.setAttribute(k, v === true ? '' : v);
    }
    node.append(...children.filter((c) => c !== null && c !== undefined));
    return node;
  }

  const dateText = (day, options) => Store.parseDay(day).toLocaleDateString(undefined, options);

  // The seven days, Sunday to Saturday, of the week that contains `day`.
  const weekOf = (day) => {
    const sunday = Store.addDays(day, -Store.parseDay(day).getDay());
    return Array.from({ length: 7 }, (_, i) => Store.addDays(sunday, i));
  };

  // A day as a small jar: one layer per completed habit, full when all are done.
  function jar(day, colors, list, fresh) {
    const due = Store.habitsOn(day, list);
    const done = due.filter((h) => Store.isDone(day, h.id));
    const node = el('span', { class: 'jar', 'aria-hidden': 'true' });
    for (const h of done) {
      node.append(el('span', {
        class: `layer${fresh === h.id ? ' fresh' : ''}`,
        vars: { '--c': colors[h.id].bg, '--h': `${100 / due.length}%` },
      }));
    }
    return { node, done, due, full: due.length > 0 && done.length === due.length };
  }

  // Key to the colours: current habits, plus removed ones that show between two days.
  function legend(from, to, colors, { removedOnly = false, onDelete } = {}) {
    const ticked = Store.doneBetween(from, to);
    const list = [...(removedOnly ? [] : Store.active()), ...Store.archived().filter((h) => ticked.has(h.id))];
    if (!list.length) return null;
    return el('ul', { class: 'legend', 'aria-label': 'Colour key' }, ...list.map((h) => el('li', { vars: { '--c': colors[h.id].bg } },
      el('span', { class: 'swatch', 'aria-hidden': 'true' }), h.archived ? `${h.name} (removed)` : h.name,
      h.archived && onDelete ? el('button', { type: 'button', class: 'quiet', 'aria-label': `Delete ${h.name} and its history`, title: 'Delete for good', onclick: () => onDelete(h) }, '×') : null)));
  }

  const weekdayName = (d, weekday = 'short') => new Date(2023, 0, 1 + d).toLocaleDateString(undefined, { weekday }); // 1 Jan 2023 was a Sunday
  const ordinal = (n) => `${n}${n > 10 && n < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`;
  function repeatText(r) {
    if (!r) return 'Every day';
    if (r.type === 'month') return `Every month on the ${ordinal(r.day)}`;
    const key = r.days.join('');
    return key === '12345' ? 'Weekdays' : key === '06' ? 'Weekends'
      : r.days.length === 1 ? `Every ${weekdayName(r.days[0], 'long')}` : r.days.map((d) => weekdayName(d)).join(', ');
  }

  function habitButton(h, day, colors, { fresh, onToggle, note }) {
    const done = Store.isDone(day, h.id);
    return el('button', {
      type: 'button', class: `habit${fresh === h.id ? ' fresh' : ''}`, 'aria-pressed': String(done),
      'data-focus': `habit-${h.id}`, vars: { '--c': colors[h.id].bg, '--ink-on': colors[h.id].ink },
      onclick: () => onToggle(h.id),
    },
    el('span', { class: 'tick', 'aria-hidden': 'true' }),
    el('span', { class: 'habit-name' }, h.name, h.repeat ? el('span', { class: 'habit-repeat' }, repeatText(h.repeat)) : null),
    note ? el('span', { class: 'habit-note' }, note) : null);
  }

  // Rebuild a container and keep keyboard focus on the same control.
  function refill(node, children) {
    const key = node.contains(document.activeElement) && document.activeElement.dataset.focus;
    node.replaceChildren(...children);
    if (key) node.querySelector(`[data-focus="${key}"]`)?.focus({ preventScroll: true });
  }

  // Calls back when the calendar day changes while the page is open.
  function onNewDay(fn) {
    let today = Store.dayKey();
    const check = () => {
      const now = Store.dayKey();
      if (now !== today) { const before = today; today = now; fn(now, before); }
    };
    setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
  }

  function onTheme(fn) {
    const run = () => { applyTheme(); fn(); };
    media.addEventListener('change', run);
    addEventListener('storage', (e) => { if (e.key === THEME_KEY) run(); });
  }
  const toggleTheme = () => { localStorage.setItem(THEME_KEY, isDark() ? 'light' : 'dark'); applyTheme(); };

  window.UI = { el, isDark, toggleTheme, onTheme, FONTS, font, setFont, dateText, weekOf, legend, weekdayName, repeatText, jar, habitButton, refill, onNewDay };
})();
