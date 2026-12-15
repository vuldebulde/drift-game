// Pausemenu (Esc / P): indstillinger der virker med det samme, en oversigt over tasterne og credits.
// Menuen kender kun indstillingerne; main.js gør dem til virkelighed via onChange({ navn: værdi }).

const GROUPS = [
  { key: 'assist', label: 'Drift assist', options: [['high', 'High'], ['medium', 'Medium'], ['low', 'Low'], ['off', 'Off']] },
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
  { key: 'paint', label: 'Paint', options: [] },           // fyldes med bilens lakvarianter
  { key: 'sound', label: 'Sound', options: [[true, 'On'], [false, 'Off']] },
];

const KEYS = [
  ['Throttle', 'W or ↑'], ['Brake and reverse', 'S or ↓'], ['Steer', 'A D or ← →'],
  ['Handbrake', 'Space'], ['Clutch', 'Shift'], ['Shift up / down', 'E / Q'],
  ['Camera', 'C'], ['Reset car', 'R'], ['Pause', 'Esc or P'],
];

function el(tag, className, parent, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
}

export function createPauseMenu(root, settings, onChange, { paints = [], credits = [], onClose } = {}) {
  const menu = el('div', 'menu', root);
  menu.dataset.hud = 'menu';
  menu.hidden = true;
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', 'Paused');

  const panel = el('div', 'menu-panel', menu);
  const head = el('div', 'menu-head', panel);
  el('h1', 'menu-title', head, 'Paused');
  const resume = el('button', 'menu-resume', head, 'Resume');
  resume.type = 'button';

  const list = el('div', 'menu-settings', panel);
  const current = { ...settings };
  if (current.paint == null && paints.length) current.paint = paints[0];   // bilens egen farve

  for (const group of GROUPS) {
    const options = group.key === 'paint' ? paints.map(p => [p, p]) : group.options;
    if (!options.length) continue;
    const row = el('div', 'menu-row', list);
    row.dataset.group = group.key;
    el('span', 'menu-label', row, group.label);
    const seg = el('div', 'menu-seg', row);
    const hint = group.hints ? el('p', 'menu-hint', row, group.hints[current[group.key]] ?? '') : null;
    if (hint) hint.dataset.hint = group.key;
    seg.setAttribute('role', 'group');
    seg.setAttribute('aria-label', group.label);
    const buttons = options.map(([value, label]) => {
      const b = el('button', 'menu-option', seg, label);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(current[group.key] === value));
      b.addEventListener('click', () => {
        if (current[group.key] === value) return;
        current[group.key] = value;
        for (const other of buttons) other.setAttribute('aria-pressed', String(other === b));
        if (hint) hint.textContent = group.hints[value] ?? '';
        onChange({ [group.key]: value });
      });
      return b;
    });
  }

  const keys = el('dl', 'menu-keys', panel);
  for (const [action, key] of KEYS) {
    const pair = el('div', 'menu-key', keys);
    el('dt', null, pair, action);
    el('dd', null, pair, key);
  }

  const foot = el('div', 'menu-credits', panel);
  for (const line of credits) el('p', null, foot, line);

  const api = {
    get isOpen() { return !menu.hidden; },
    open() {
      menu.hidden = false;
      resume.focus?.();
    },
    close() {
      if (menu.hidden) return;
      menu.hidden = true;
      onClose?.();
    },
    toggle() { if (api.isOpen) api.close(); else api.open(); },
  };
  resume.addEventListener('click', () => api.close());
  return api;
}
