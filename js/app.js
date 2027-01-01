(function () {
  const { el, dateText, jar, habitButton, refill } = UI;
  const $ = (id) => document.getElementById(id);

  let selected = Store.dayKey();
  let cursor = Store.parseDay(selected); // any date inside the month or year on show
  let view = 'month';
  let editing = false;
  let fresh = null;       // { day, id } ticked just now, so only that layer animates
  let waiting = false;    // an outside change arrived while a name was being typed or a row dragged
  let dragging = false;
  let restingOpen = false; // the "Not due today" list
  let newRepeat = null;    // repeat rule for the habit being added

  // ---- selected day ----
  function renderDay() {
    const today = Store.dayKey(), colors = Colors.map(UI.isDark());
    const listed = editing || selected === today ? Store.active()
      : Store.allHabits().filter((h) => !h.archived || Store.isDone(selected, h.id));
    const habits = listed.filter((h) => Store.isDone(selected, h.id) || Store.isDue(h, selected));
    const resting = listed.filter((h) => !habits.includes(h));
    const done = habits.filter((h) => Store.isDone(selected, h.id)).length;

    $('day-title').textContent = selected === today ? 'Today'
      : selected === Store.addDays(today, -1) ? 'Yesterday' : dateText(selected, { weekday: 'long' });
    const date = dateText(selected, { month: 'long', day: 'numeric', year: 'numeric' });
    $('day-sub').textContent = !listed.length ? date
      : !habits.length ? `${date} | Nothing due`
        : done === habits.length ? `${date} | All ${done === 1 ? '' : `${done} `}done!` : `${date} | ${done} of ${habits.length} done`;

    $('edit').hidden = !Store.active().length && !editing;
    $('edit').textContent = editing ? 'Done' : 'Edit';
    $('edit').setAttribute('aria-pressed', String(editing));

    if (!listed.length) {
      refill($('habits'), [el('p', { class: 'empty' },
        'What do you want to do every day? Add it below and it gets its own colour on the calendar.')]);
    } else if (editing) {
      refill($('habits'), listed.map((h, i) => editRow(h, i, listed.length, colors)));
    } else {
      const button = (h) => {
        const streak = Store.streak(h);
        return habitButton(h, selected, colors, {
          fresh: fresh?.day === selected ? fresh.id : null, onToggle: (id) => toggleOn(selected, id), note: streak < 2 ? null : h.repeat ? `${streak} in a row` : `${streak}-day streak`,
        });
      };
      refill($('habits'), [...habits.map(button), resting.length ? el('details', {
        class: 'resting', open: restingOpen, ontoggle: (e) => { restingOpen = e.target.open; },
      }, el('summary', { 'data-focus': 'resting' }, `Not due ${selected === today ? 'today' : 'this day'} (${resting.length})`),
      el('div', { class: 'habits' }, ...resting.map(button))) : null].filter(Boolean));
    }
  }

  function editRow(h, i, count, colors) {
    const ids = Store.active().map((x) => x.id);
    return el('div', { class: 'edit-row', 'data-id': h.id, vars: { '--c': colors[h.id].bg } },
      el('button', {
        type: 'button', class: 'grip', 'data-focus': `grip-${h.id}`, title: 'Drag to reorder',
        'aria-label': `Reorder ${h.name}, ${i + 1} of ${count}. Drag, or press the up and down arrow keys.`,
        onpointerdown: startDrag,
        onkeydown: (e) => {
          const to = i + ({ ArrowUp: -1, ArrowDown: 1 }[e.key] || 0);
          if (to === i || dragging) return;
          e.preventDefault();
          if (to >= 0 && to < count) Store.reorder(moved(ids, i, to));
        },
      }),
      el('span', { class: 'swatch', 'aria-hidden': 'true' }),
      el('div', { class: 'edit-main' }, el('input', {
        type: 'text', class: 'rename', maxlength: 60, value: h.name, 'aria-label': `Rename ${h.name}`, 'data-focus': `name-${h.id}`,
        // 'rename' skips rebuilding this list, so a click on the next control still lands.
        onchange: (e) => {
          const name = e.target.value.trim();
          if (name) Store.editHabit(h.id, { name }, 'rename'); else e.target.value = h.name;
        },
        onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
      }),
      el('button', { type: 'button', class: 'quiet repeat', 'data-focus': `repeat-${h.id}`, 'aria-label': `Change how often ${h.name} repeats: ${UI.repeatText(h.repeat)}`,
        onclick: () => editRepeat(Store.state.habits[h.id].name, Store.state.habits[h.id].repeat, (r) => Store.setRepeat(h.id, r)) }, UI.repeatText(h.repeat))),
      el('button', { type: 'button', class: 'quiet arrow', 'aria-label': `Remove ${h.name}`, title: 'Remove', onclick: () => remove(h.id) }, '×'));
  }

  const moved = (ids, from, to) => { const out = [...ids]; out.splice(to, 0, ...out.splice(from, 1)); return out; };

  // Drag with mouse, pen or finger. Rows only slide while dragging; the order is saved on release.
  function startDrag(e) {
    if (e.button !== 0 || dragging) return;
    e.preventDefault(); // also keeps the browser from selecting text
    const grip = e.currentTarget, row = grip.closest('.edit-row');
    document.activeElement?.blur(); // saves a name that is still being typed
    const rows = [...$('habits').querySelectorAll('.edit-row')], from = rows.indexOf(row);
    const ids = rows.map((r) => r.dataset.id), tops = rows.map((r) => r.offsetTop), startY = e.pageY;
    const pitch = tops.length > 1 ? tops[1] - tops[0] : 0;
    let to = from;
    dragging = true;
    grip.setPointerCapture(e.pointerId);
    row.classList.add('is-dragging');

    const move = (ev) => {
      if (ev.clientY < 50) scrollBy(0, -14); else if (ev.clientY > innerHeight - 50) scrollBy(0, 14);
      const dy = Math.max(tops[0] - tops[from], Math.min(tops.at(-1) - tops[from], ev.pageY - startY));
      to = pitch ? Math.round((tops[from] + dy - tops[0]) / pitch) : from;
      rows.forEach((r, i) => {
        const shift = i === from ? dy : i > from && i <= to ? -pitch : i < from && i >= to ? pitch : 0;
        r.style.transform = shift ? `translateY(${shift}px)` : '';
      });
    };
    const end = (ev) => {
      grip.removeEventListener('pointermove', move);
      for (const type of ['pointerup', 'pointercancel']) grip.removeEventListener(type, end);
      dragging = false;
      if (ev.type === 'pointerup' && to !== from) Store.reorder(moved(ids, from, to));
      else renderDay();
      waiting = false;
    };
    grip.addEventListener('pointermove', move);
    for (const type of ['pointerup', 'pointercancel']) grip.addEventListener(type, end);
  }

  function toggleOn(day, id) {
    fresh = Store.isDone(day, id) ? null : { day, id };
    Store.toggle(day, id);
    fresh = null;
  }

  function remove(id) {
    const { name } = Store.state.habits[id];
    Store.archiveHabit(id);
    if (!Store.active().length) { editing = false; render(); }
    $('add-name').focus({ preventScroll: true });
    toast(`Removed ${name}. Past days still show it, in a deeper shade.`, 'Undo', () => Store.restoreHabit(id));
  }

  function deleteForGood(h) {
    if (confirm(`Delete ${h.name} and all its history? This cannot be undone.`)) Store.deleteHabit(h.id);
  }

  // ---- repeat ----
  function editRepeat(name, current, onSave) {
    const now = new Date();
    const r = { type: 'day', days: [now.getDay()], day: now.getDate(), ...current };
    function options() {
      if (r.type === 'week') {
        return [el('div', { class: 'weekday-picks', role: 'group', 'aria-label': 'Days' }, ...Array.from({ length: 7 }, (_, d) => el('button', {
          type: 'button', 'aria-pressed': String(r.days.includes(d)), 'aria-label': UI.weekdayName(d, 'long'), 'data-focus': `pick-${d}`,
          onclick: () => {
            const days = r.days.includes(d) ? r.days.filter((x) => x !== d) : [...r.days, d];
            if (days.length) { r.days = days; draw(); } // at least one day stays on
          },
        }, UI.weekdayName(d))))];
      }
      if (r.type === 'month') {
        return [el('label', { class: 'pick' }, 'On day', el('select', { 'data-focus': 'month-day', onchange: (e) => { r.day = Number(e.target.value); draw(); } },
          ...Array.from({ length: 31 }, (_, i) => el('option', { value: String(i + 1), selected: r.day === i + 1 }, String(i + 1))))),
        r.day > 28 ? el('p', { class: 'note' }, 'Shorter months use their last day.') : null];
      }
      return [];
    }
    const draw = () => refill($('repeat-body'), [
      ...[['day', 'Every day'], ['week', 'Every week'], ['month', 'Every month']].flatMap(([type, text]) => [
        el('label', { class: 'choice' }, el('input', { type: 'radio', name: 'repeat', checked: r.type === type, 'data-focus': `type-${type}`, onchange: () => { r.type = type; draw(); } }), text),
        ...(r.type === type ? options().filter(Boolean) : [])])]);

    $('repeat-title').textContent = name ? `Repeat ${name}` : 'Repeat';
    draw();
    $('repeat-form').onsubmit = () => onSave(r.type === 'day' ? null : r);
    $('repeat').showModal();
  }
  const renderNewRepeat = () => {
    $('add-repeat').textContent = `Repeats: ${UI.repeatText(newRepeat)}`;
  };

  // ---- calendar ----
  const WEEKDAYS = UI.weekOf(Store.dayKey()).map((day) => dateText(day, { weekday: 'short' })); // Sunday first
  const weekdayRow = () => el('div', { class: 'weekdays', 'aria-hidden': 'true' }, ...WEEKDAYS.map((name) => el('span', {}, name)));
  const isFreshOn = (day) => (fresh?.day === day ? fresh.id : null);

  function dayCell(day, colors, list, small) {
    const today = Store.dayKey(), future = day > today;
    const j = jar(day, colors, list, isFreshOn(day));
    const names = j.done.map((h) => h.name).join(', ');
    return el('button', {
      type: 'button', 'data-focus': `day-${day}`, disabled: future,
      class: `cell${day === today ? ' is-today' : ''}${j.full ? ' is-full' : ''}`,
      'aria-pressed': String(day === selected), 'aria-current': day === today ? 'date' : null,
      'aria-label': `${dateText(day, { weekday: 'long', month: 'long', day: 'numeric' })}${future ? '' : `. ${names ? `Done: ${names}` : 'Nothing done'}`}`,
      title: names || null,
      onclick: () => {
        selected = day;
        if (small) { view = 'month'; cursor = Store.parseDay(day); }
        render();
      },
    }, small ? null : el('span', { class: 'num', 'aria-hidden': 'true' }, String(Store.parseDay(day).getDate())), j.node);
  }

  function monthGrid(year, month, colors, list, small) {
    const lead = new Date(year, month, 1).getDay();
    const count = new Date(year, month + 1, 0).getDate();
    return el('div', { class: small ? 'grid small' : 'grid' },
      ...Array.from({ length: lead }, () => el('span')),
      ...Array.from({ length: count }, (_, i) => dayCell(Store.dayKey(new Date(year, month, i + 1)), colors, list, small)));
  }

  function renderCalendar() {
    const colors = Colors.map(UI.isDark()), list = Store.allHabits();
    const year = cursor.getFullYear(), month = cursor.getMonth(), now = new Date();
    for (const v of ['week', 'month', 'year']) $(`view-${v}`).setAttribute('aria-pressed', String(view === v));
    $('prev').setAttribute('aria-label', `Previous ${view}`);
    $('next').setAttribute('aria-label', `Next ${view}`);
    if (view === 'week') {
      const days = UI.weekOf(Store.dayKey(cursor));
      $('cal-title').textContent = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
        .formatRange(Store.parseDay(days[0]), Store.parseDay(days[6]));
      $('next').disabled = days[6] >= Store.dayKey();
      refill($('cal'), [UI.legend(days[0], days[6], colors, { onDelete: deleteForGood }), weekdayRow(), el('div', { class: 'grid' }, ...days.map((day) => dayCell(day, colors, list)))].filter(Boolean));
    } else if (view === 'month') {
      $('cal-title').textContent = cursor.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      $('next').disabled = year * 12 + month >= now.getFullYear() * 12 + now.getMonth();
      refill($('cal'), [UI.legend(Store.dayKey(new Date(year, month, 1)), Store.dayKey(new Date(year, month + 1, 0)), colors, { onDelete: deleteForGood }), weekdayRow(), monthGrid(year, month, colors, list)].filter(Boolean));
    } else {
      $('cal-title').textContent = String(year);
      $('next').disabled = year >= now.getFullYear();
      refill($('cal'), [UI.legend(`${year}-01-01`, `${year}-12-31`, colors, { onDelete: deleteForGood }), el('div', { class: 'year' }, ...Array.from({ length: 12 }, (_, m) =>
        el('div', {}, el('h3', {}, new Date(year, m, 1).toLocaleDateString(undefined, { month: 'long' })),
          monthGrid(year, m, colors, list, true))))].filter(Boolean));
    }
  }

  function setView(next) {
    // Zooming in goes to the selected day when it is inside the period on show.
    const day = Store.parseDay(selected);
    if (day.getFullYear() === cursor.getFullYear() && (view === 'year' || day.getMonth() === cursor.getMonth())) cursor = day;
    view = next;
    renderCalendar();
  }

  function step(by) {
    const y = cursor.getFullYear(), m = cursor.getMonth();
    cursor = view === 'week' ? Store.parseDay(Store.addDays(Store.dayKey(cursor), by * 7))
      : view === 'month' ? new Date(y, m + by, 1) : new Date(y + by, m, 1);
    renderCalendar();
  }

  // ---- header ----
  function renderTop() {
    $('theme').setAttribute('aria-checked', String(UI.isDark()));
    const { kind } = Store.status;
    const label = { off: 'Saved on this device only', idle: 'Sync on', busy: 'Syncing…', ok: 'Synced', error: 'Sync problem. See Settings.' }[kind];
    $('sync-status').dataset.kind = kind;
    $('sync-status').title = label;
    $('sync-status').setAttribute('aria-label', label);
  }

  function render() { renderTop(); renderDay(); renderCalendar(); }

  // ---- toast ----
  let toastTimer;
  function toast(text, action, onAction) {
    const box = $('toast');
    const hide = () => { box.hidden = true; };
    // Show it inside the dialog while that is open, otherwise the dialog covers it.
    ($('settings').open ? $('settings') : document.body).append(box);
    box.replaceChildren(el('span', {}, text), ...(action
      ? [el('button', { type: 'button', class: 'quiet', onclick: () => { hide(); onAction(); } }, action)] : []));
    box.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hide, 7000);
  }

  // ---- settings ----
  let draft = null; // palette being edited: { id, name, text }

  function swatches(paletteId) {
    const n = Math.max(Store.active().length, 6);
    return el('span', { class: 'swatches', 'aria-hidden': 'true' }, ...Array.from({ length: n }, (_, i) =>
      el('span', { vars: { '--c': Colors.forSlot(i, n, Store.state, UI.isDark(), paletteId).bg } })));
  }

  function paletteOption(id, name) {
    const current = Store.state.palettes[Store.state.prefs.palette]?.colors ? Store.state.prefs.palette : 'spectrum';
    return el('div', { class: 'palette' },
      el('label', {},
        el('input', { type: 'radio', name: 'palette', checked: current === id, 'data-focus': `palette-${id}`, onchange: () => Store.setPrefs({ palette: id }) }),
        el('span', { class: 'palette-name' }, name), swatches(id)),
      id === 'spectrum' ? null : el('button', { type: 'button', class: 'quiet', 'aria-label': `Edit ${name}`, onclick: () => {
        draft = { id, name, text: Store.state.palettes[id].colors.join(' ') }; renderSettings(); $('palette-name').focus();
      } }, 'Edit'),
      id === 'spectrum' ? null : el('button', { type: 'button', class: 'quiet', 'aria-label': `Delete ${name}`, onclick: () => {
        const { colors } = Store.state.palettes[id];
        Store.deletePalette(id);
        toast(`Deleted ${name}.`, 'Undo', () => Store.savePalette(id, name, colors));
      } }, 'Delete'));
  }

  function paletteForm() {
    const preview = el('span', { class: 'swatches' });
    const error = el('p', { class: 'error', role: 'alert' });
    const show = () => preview.replaceChildren(...Colors.parse(draft.text).map((c) => el('span', { vars: { '--c': c } })));
    show();
    return el('form', { class: 'stack', onsubmit: (e) => {
      e.preventDefault();
      const colors = Colors.parse(draft.text);
      if (!colors.length) { error.textContent = 'No colours found. Use hex codes such as #f4b6c2.'; return; }
      const { id, name } = draft;
      draft = null;
      Store.savePalette(id, name.trim() || 'My palette', colors);
    } },
    el('label', { for: 'palette-name' }, 'Palette name'),
    el('input', { id: 'palette-name', type: 'text', maxlength: 40, value: draft.name, placeholder: 'My palette', oninput: (e) => { draft.name = e.target.value; } }),
    el('label', { for: 'palette-colors' }, 'Colours, as hex codes or a coolors.co link'),
    el('textarea', { id: 'palette-colors', rows: 3, spellcheck: 'false', value: draft.text, placeholder: '#f4b6c2 #b8e0d2 #cdb4db', oninput: (e) => { draft.text = e.target.value; error.textContent = ''; show(); } }),
    preview, error,
    el('div', { class: 'row' },
      el('button', { type: 'submit', class: 'solid' }, 'Save palette'),
      el('button', { type: 'button', class: 'quiet', onclick: () => { draft = null; renderSettings(); } }, 'Cancel')));
  }

  function colourSection() {
    const { state } = Store;
    const custom = Object.entries(state.palettes).filter(([, p]) => !p.deleted);
    return el('section', {}, el('h3', {}, 'Colours'),
      paletteOption('spectrum', 'Spectrum'),
      el('label', { class: 'hue' }, 'Starting colour',
        el('input', { type: 'range', min: 0, max: 359, value: String(Math.round(state.prefs.hue)), 'data-focus': 'hue', onchange: (e) => Store.setPrefs({ hue: Number(e.target.value) }) })),
      ...custom.map(([id, p]) => paletteOption(id, p.name)),
      draft ? paletteForm() : el('button', { type: 'button', class: 'outline', onclick: () => {
        draft = { id: null, name: '', text: '' }; renderSettings(); $('palette-name').focus();
      } }, 'Add a palette'));
  }

  function fontSection() {
    return el('section', {}, el('h3', {}, 'Font'),
      el('div', { class: 'fonts' }, ...UI.FONTS.map(([id, name]) => el('label', { 'data-font': id },
        el('input', { type: 'radio', name: 'font', checked: UI.font() === id, onchange: () => UI.setFont(id) }), name))));
  }

  function removedSection() {
    const list = Store.archived();
    if (!list.length) return null;
    const colors = Colors.map(UI.isDark());
    return el('section', {}, el('h3', {}, 'Removed habits'),
      el('p', {}, 'These still show on past days. Deleting one also deletes its history.'),
      el('ul', { class: 'removed-list' }, ...list.map((h) => el('li', { class: 'removed', vars: { '--c': colors[h.id].bg } }, el('span', {}, h.name),
        el('button', { type: 'button', class: 'quiet', 'aria-label': `Restore ${h.name}`, onclick: () => Store.restoreHabit(h.id) }, 'Restore'),
        el('button', { type: 'button', class: 'quiet', 'aria-label': `Delete ${h.name} forever`, onclick: () => deleteForGood(h) }, 'Delete')))));
  }

  function syncSection() {
    const { kind, message } = Store.status;
    if (kind !== 'off') {
      return el('section', {}, el('h3', {}, 'Sync'),
        el('p', { class: kind === 'error' ? 'error' : null }, kind === 'error' ? message : kind === 'busy' ? 'Syncing…' : 'Syncing through a gist on your GitHub account.'),
        el('div', { class: 'row' },
          el('button', { type: 'button', class: 'outline', 'data-focus': 'sync-now', onclick: () => Store.sync() }, 'Sync now'),
          el('button', { type: 'button', class: 'quiet', onclick: () => Store.disconnect() }, 'Disconnect this device')));
    }
    return el('section', {}, el('h3', {}, 'Sync'),
      el('p', {}, 'Your habits are saved in this browser only. To see them on your other devices, connect a GitHub token on each one.'),
      el('p', {}, el('a', { href: 'https://github.com/settings/tokens/new?scopes=gist&description=Resolution%20Tracker', target: '_blank', rel: 'noopener' }, 'Create a token'),
        ' with only the “gist” permission, then paste it here. It stays in this browser. Your data goes into a secret gist, which is unlisted, but anyone who has its link can read it.'),
      el('form', { class: 'row', onsubmit: (e) => {
        e.preventDefault();
        const token = $('token').value.trim();
        if (token) Store.connect(token);
      } },
      el('input', { id: 'token', type: 'password', autocomplete: 'off', placeholder: 'GitHub token', 'aria-label': 'GitHub token' }),
      el('button', { type: 'submit', class: 'solid' }, 'Connect')));
  }

  function backupSection() {
    const file = el('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
      try { Store.importText(await e.target.files[0].text()); toast('Backup added to your habits.'); }
      catch (err) { toast(err instanceof SyntaxError ? 'That file is not a Resolution Tracker backup.' : err.message); }
    } });
    return el('section', {}, el('h3', {}, 'Backup'),
      el('div', { class: 'row' }, file,
        el('button', { type: 'button', class: 'outline', onclick: () => {
          const url = URL.createObjectURL(new Blob([Store.exportText()], { type: 'application/json' }));
          el('a', { href: url, download: `resolution-tracker-${Store.dayKey()}.json` }).click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        } }, 'Download backup'),
        el('button', { type: 'button', class: 'outline', onclick: () => file.click() }, 'Load backup')));
  }

  function renderSettings() {
    if (!$('settings').open) return;
    const typed = $('token')?.value;
    refill($('settings-body'), [colourSection(), fontSection(), removedSection(), syncSection(), backupSection()].filter(Boolean));
    if (typed && $('token')) $('token').value = typed;
  }
  const openSettings = () => { $('settings').showModal(); renderSettings(); };

  // Rebuilding while someone types a palette would move their cursor.
  const typingInSettings = () => draft && document.activeElement?.closest?.('#settings form');

  // ---- pop-out widget ----
  async function popOut() {
    const size = { width: 320, height: Math.min(640, 210 + 54 * Math.max(1, Store.active().length)) };
    if (window.documentPictureInPicture) { // Chrome and Edge: stays on top of other windows
      try {
        const win = await documentPictureInPicture.requestWindow(size);
        const frame = win.document.createElement('iframe');
        frame.src = new URL('widget.html', location.href).href;
        frame.title = 'Habits for today';
        Object.assign(frame.style, { position: 'fixed', inset: 0, width: '100%', height: '100%', border: 0 });
        win.document.body.append(frame);
        return;
      } catch { /* use a normal window */ }
    }
    if (!window.open('widget.html', 'resolution-widget', `popup,width=${size.width},height=${size.height}`)) {
      toast('Your browser blocked the widget window. Allow pop-ups for this page and try again.');
    }
  }

  // ---- events ----
  $('add').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('add-name').value.trim();
    if (!name) return;
    $('add-name').value = '';
    Store.addHabit(name, newRepeat);
    newRepeat = null;
    renderNewRepeat();
    $('habits').lastElementChild?.scrollIntoView({ block: 'nearest' });
  });
  $('add-repeat').addEventListener('click', () => editRepeat($('add-name').value.trim(), newRepeat, (r) => {
    newRepeat = r;
    renderNewRepeat();
  }));
  $('repeat-cancel').addEventListener('click', () => $('repeat').close());
  $('edit').addEventListener('click', () => { editing = !editing; renderDay(); });
  $('theme').addEventListener('click', () => { UI.toggleTheme(); render(); });
  $('popout').addEventListener('click', popOut);
  $('prev').addEventListener('click', () => step(-1));
  $('next').addEventListener('click', () => step(1));
  $('today').addEventListener('click', () => { selected = Store.dayKey(); cursor = Store.parseDay(selected); render(); });
  for (const v of ['week', 'month', 'year']) $(`view-${v}`).addEventListener('click', () => setView(v));
  $('open-settings').addEventListener('click', openSettings);
  $('close-settings').addEventListener('click', () => $('settings').close());
  $('settings').addEventListener('close', () => { draft = null; document.body.append($('toast')); });
  $('settings').addEventListener('click', (e) => { if (e.target === $('settings')) $('settings').close(); });

  Store.onChange((reason) => {
    if (reason === 'save-failed') { toast('This browser could not save the change. Its storage may be full or blocked.'); return; }
    if (reason === 'status') {
      renderTop();
      if (Store.status.kind === 'error' && !$('settings').open) toast(`Sync problem. ${Store.status.message}`, 'Open settings', openSettings);
      if (!typingInSettings()) renderSettings();
      return;
    }
    if (reason === 'rename') { renderCalendar(); return; }
    renderCalendar();
    if (dragging || (reason === 'remote' && document.activeElement?.classList.contains('rename'))) waiting = true;
    else renderDay();
    if (!typingInSettings()) renderSettings();
  });
  $('habits').addEventListener('focusout', () => {
    if (waiting && !dragging) { waiting = false; setTimeout(() => { if (!dragging) renderDay(); }, 250); }
  });
  UI.onTheme(() => { render(); renderSettings(); });
  UI.onNewDay((now, before) => {
    if (selected === before) { selected = now; cursor = Store.parseDay(now); }
    render();
  });

  render();
  renderNewRepeat();
  Store.sync();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
