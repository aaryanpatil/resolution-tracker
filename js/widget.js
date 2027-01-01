(function () {
  const { el, dateText, jar, habitButton, refill } = UI;
  const $ = (id) => document.getElementById(id);
  let today = Store.dayKey();

  function render(fresh) {
    const colors = Colors.map(UI.isDark());
    const habits = Store.active();
    const done = habits.filter((h) => Store.isDone(today, h.id)).length;
    $('title').textContent = dateText(today, { weekday: 'long', month: 'short', day: 'numeric' });
    $('count').textContent = habits.length ? (done === habits.length ? 'All done' : `${done} of ${habits.length}`) : '';
    const all = Store.allHabits();
    $('week').replaceChildren(...UI.weekOf(today).map((day) => {
      const j = jar(day, colors, all, day === today ? fresh : null);
      return el('div', { class: `week-day${day === today ? ' is-today' : ''}${day > today ? ' is-future' : ''}`, role: 'img',
        'aria-label': `${dateText(day, { weekday: 'long' })}${day > today ? '' : `: ${j.done.length} of ${j.due.length} done`}` },
      j.node, el('span', { 'aria-hidden': 'true' }, dateText(day, { weekday: 'narrow' })));
    }));
    refill($('habits'), habits.length
      ? habits.map((h) => habitButton(h, today, colors, {
        fresh, onToggle: (id) => {
          const was = Store.isDone(today, id);
          toggled = was ? null : id;
          Store.toggle(today, id);
          toggled = null;
        },
      }))
      : [el('p', { class: 'empty' }, 'No habits yet. Add some in the full tracker.')]);
  }
  let toggled = null;

  Store.onChange((reason) => { if (reason !== 'status') render(toggled); });
  UI.onTheme(() => render());
  UI.onNewDay((now) => { today = now; render(); });
  render();
  Store.sync();
})();
