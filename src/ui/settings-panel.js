// Indstillingerne som rækker af knapper, delt af pausemenuen og Settings. Panelet kender kun
// indstillingerne; main.js gør dem til virkelighed via onChange({ navn: værdi }).
import { el, button } from './dom.js';

export const GROUPS = [
  { key: 'assist', label: 'Drift assist', options: [['high', 'High'], ['mediumPlus', 'Medium+'], ['medium', 'Medium'], ['low', 'Low'], ['off', 'Off']] },
  { key: 'gearbox', label: 'Gearbox', options: [['auto', 'Auto'], ['manual', 'Manual']] },
  { key: 'quality', label: 'Graphics', options: [['auto', 'Auto'], ['ultra', 'Ultra'], ['high', 'High'], ['normal', 'Normal'], ['fast', 'Fast'], ['low', 'Low']],
    // Fordele og ulemper ved det valgte niveau, vist under knapperne.
    hints: {
      auto: 'Picks a level for this computer and steps down if the game stutters.',
      ultra: 'Sharpest picture, for strong PCs. Draws extra pixels, so it is heavy on laptops.',
      high: 'Full effects and smooth edges. Runs well on most newer laptops.',
      normal: 'Like High with lighter edge smoothing. A bit faster.',
      fast: 'No soft shadows, lower resolution and smaller skies. For older laptops.',
      low: 'For Chromebooks. Smoothest, but softer picture, no glow or soft shadows.',
    } },
  { key: 'carDetail', label: 'Car detail', options: [['auto', 'Auto'], ['high', 'High'], ['light', 'Light']],
    hints: {
      auto: 'Picks Light on slower computers and High on faster ones.',
      high: 'Sharpest cars up close. Bigger downloads and harder on weak laptops.',
      light: 'Loads fast and runs smooth on Chromebooks. A little less detail up close.',
    } },
  { key: 'time', label: 'Time of day', options: [['day', 'Day'], ['sunset', 'Sunset'], ['night', 'Night'], ['studio', 'Studio']] },
  { key: 'wet', label: 'Asphalt', options: [[false, 'Dry'], [true, 'Wet']] },
  { key: 'paint', label: 'Paint', options: [] },           // bilens lakvarianter (setPaints)
  { key: 'sound', label: 'Sound', options: [[true, 'On'], [false, 'Off']] },
];

/**
 * Bygger rækkerne i `parent`. paints: den kørende bils lakvarianter; uden dem er der ingen Paint-række.
 * Returnerer { setPaints(list, current), setValue(key, value) }.
 */
export function buildSettings(parent, settings, onChange, { paints = [] } = {}) {
  const list = el('div', 'menu-settings', parent);
  const current = { ...settings };
  const rows = new Map();          // key → { row, buttons, hint, group }

  function mark(key) {
    const r = rows.get(key);
    if (!r) return;
    for (const { value, b } of r.buttons) b.setAttribute('aria-pressed', String(value === current[key]));
    if (r.hint) r.hint.textContent = r.group.hints[current[key]] ?? '';
  }

  function makeRow(group, options) {
    const row = el('div', 'menu-row');
    row.dataset.group = group.key;
    el('span', 'menu-label', row, group.label);
    const seg = el('div', 'menu-seg', row);
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', group.label);
    const hint = group.hints ? el('p', 'menu-hint', row) : null;
    if (hint) hint.dataset.hint = group.key;
    const buttons = options.map(([value, label]) => ({
      value,
      b: button('menu-option', seg, label, () => {
        if (current[group.key] === value) return;
        current[group.key] = value;
        mark(group.key);
        onChange({ [group.key]: value });
      }),
    }));
    rows.set(group.key, { row, buttons, hint, group });
    mark(group.key);
    return row;
  }

  const paintGroup = GROUPS.find(g => g.key === 'paint');
  function setPaints(names, paint) {
    rows.get('paint')?.row.remove();
    rows.delete('paint');
    current.paint = paint ?? names[0] ?? null;         // ingen gemt lak: bilens egen farve (den første)
    if (!names.length) return;
    list.insertBefore(makeRow(paintGroup, names.map(p => [p, p])), rows.get('sound')?.row ?? null);
  }

  for (const group of GROUPS) {
    if (group.key === 'paint') continue;
    list.append(makeRow(group, group.options));
  }
  setPaints(paints, settings.paint);

  return {
    setPaints,
    /** Markerer et valg uden at melde det tilbage – fx når et Car detail-skift fejlede og sættes tilbage. */
    setValue(key, value) {
      current[key] = value;
      mark(key);
    },
  };
}
