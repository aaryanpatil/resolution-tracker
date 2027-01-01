// Habit colours.
//
// "Spectrum" spaces the habits evenly around the OKLCH hue wheel. OKLCH keeps
// perceived lightness equal, so every hue looks equally soft.
// Custom palettes use your hex colours in order.
(function () {
  const DARK_INK = '#222222', LIGHT_INK = '#ffffff';

  function spectrum(i, n, hue, dark) {
    const h = (hue + (360 * i) / n) % 360;
    // With many habits neighbouring hues get close, so alternate the lightness.
    const step = n > 8 ? (i % 2 ? -0.045 : 0.03) : 0;
    const l = (dark ? 0.79 : 0.83) + step;
    return { bg: `oklch(${l.toFixed(3)} 0.08 ${h.toFixed(1)})`, ink: DARK_INK };
  }

  const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };

  function custom(i, colors) {
    let rgb = toRgb(colors[i % colors.length]);
    const round = Math.floor(i / colors.length);
    if (round) { // more habits than colours: reuse them in lighter, then deeper, tints
      const target = round % 2 ? 255 : 0, amount = Math.min(0.7, 0.4 + 0.1 * (round - 1));
      rgb = rgb.map((v) => Math.round(v + (target - v) * amount));
    }
    return { bg: `rgb(${rgb.join(' ')})`, ink: luminance(rgb) > 0.2 ? DARK_INK : LIGHT_INK };
  }

  function forSlot(i, n, state, dark, paletteId = state.prefs.palette) {
    const p = state.palettes[paletteId];
    return p && !p.deleted ? custom(i, p.colors) : spectrum(i, n, state.prefs.hue, dark);
  }

  function forRemoved(j, n, state, dark) {
    const p = state.palettes[state.prefs.palette];
    if (p && !p.deleted) return custom(n + j, p.colors); // the next colours along
    const h = (state.prefs.hue + 180 / Math.max(n, 1) + 137.5 * j) % 360; // between the current hues, spread out
    return { bg: `oklch(${dark ? 0.6 : 0.66} 0.075 ${h.toFixed(1)})`, ink: DARK_INK };
  }

  // Map of habit id -> { bg, ink } for every habit, archived ones included.
  function map(dark) {
    const out = {}, list = Store.active();
    list.forEach((h, i) => { out[h.id] = forSlot(i, list.length, Store.state, dark); });
    // Removed habits get their own deeper shades, so they never look like a current one.
    Store.archived().sort((a, b) => (a.archived + a.id < b.archived + b.id ? -1 : 1))
      .forEach((h, j) => { out[h.id] = forRemoved(j, list.length, Store.state, dark); });
    return out;
  }

  // Finds hex colours in any text: lists, CSS, or a coolors.co link.
  function parse(text) {
    const found = text.match(/#[0-9a-f]{3}(?![0-9a-z])|(?<![0-9a-z])#?[0-9a-f]{6}(?![0-9a-z])/gi) || [];
    const full = found.map((c) => {
      c = c.replace('#', '').toLowerCase();
      return '#' + (c.length === 3 ? [...c].map((x) => x + x).join('') : c);
    });
    return [...new Set(full)].slice(0, 40);
  }

  window.Colors = { forSlot, map, parse };
})();
