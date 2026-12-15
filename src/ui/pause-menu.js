// Pausemenuen (Esc / P / ⚙ under kørsel) og Settings (⚙ i menuerne): samme panel med indstillingerne,
// tasterne og credits. Pausemenuen har desuden Garage og Main menu; Settings har feltet til admin-koden.
import { el, button } from './dom.js';
import { buildSettings } from './settings-panel.js';

const KEYS = [
  ['Throttle', 'W or ↑'], ['Brake and reverse', 'S or ↓'], ['Steer', 'A D or ← →'],
  ['Handbrake', 'Space'], ['Clutch', 'Shift'], ['Shift up / down', 'E / Q'],
  ['Camera', 'C'], ['Reset car', 'R'], ['Pause', 'Esc or P'],
];

/** Det fælles panel. `build(panel)` lægger det særlige (knapper eller admin-felt) ind efter overskriften. */
function createPanel(root, { hud, title, primary, settings, onChange, paints, credits, onClose, before, after }) {
  const menu = el('div', 'menu', root);
  menu.dataset.hud = hud;
  menu.hidden = true;
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', title);

  const panel = el('div', 'menu-panel', menu);
  const head = el('div', 'menu-head', panel);
  el('h1', 'menu-title', head, title);
  const main = button('menu-resume', head, primary);

  before?.(panel);
  const rows = buildSettings(panel, settings, onChange, { paints });
  after?.(panel);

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
      main.focus?.();
    },
    close() {
      if (menu.hidden) return;
      menu.hidden = true;
      onClose?.();
    },
    toggle() { if (api.isOpen) api.close(); else api.open(); },
    setPaints: rows.setPaints,
    setValue: rows.setValue,
  };
  main.addEventListener('click', () => api.close());
  return api;
}

export function createPauseMenu(root, settings, onChange, { paints = [], credits = [], onClose, onGarage, onMainMenu } = {}) {
  return createPanel(root, {
    hud: 'menu', title: 'Paused', primary: 'Resume', settings, onChange, paints, credits, onClose,
    before(panel) {
      const actions = el('div', 'menu-actions', panel);
      button('menu-action', actions, 'Garage', () => onGarage?.());
      button('menu-action', actions, 'Main menu', () => onMainMenu?.());
    },
  });
}

/**
 * Settings fra startmenuen og garagen. onAdminCode(text) → Promise<boolean> tjekker admin-koden.
 * Esc lukker panelet.
 */
export function createSettingsMenu(root, settings, onChange, { credits = [], onClose, onAdminCode } = {}) {
  const api = createPanel(root, {
    hud: 'settings', title: 'Settings', primary: 'Close', settings, onChange, credits, onClose,
    after(panel) {
      if (!onAdminCode) return;
      const form = el('form', 'menu-admin', panel);
      const label = el('label', 'menu-label', form, 'Admin code');
      label.htmlFor = 'admin-code';
      const row = el('div', 'menu-admin-row', form);
      const field = el('input', 'menu-field', row);
      Object.assign(field, { id: 'admin-code', name: 'admin-code', type: 'password', autocomplete: 'off', spellcheck: false });
      const unlock = el('button', 'menu-option', row, 'Unlock');
      unlock.type = 'submit';
      const result = el('p', 'menu-hint', form);
      result.dataset.adminResult = '';
      result.setAttribute('aria-live', 'polite');
      form.addEventListener('submit', async e => {
        e.preventDefault();
        unlock.disabled = true;
        const ok = await onAdminCode(field.value);
        unlock.disabled = false;
        result.textContent = ok ? 'Admin is on. Find it in the main menu.' : 'That code is not right.';
        if (ok) field.value = '';
      });
    },
  });
  root.ownerDocument.addEventListener('keydown', e => {
    if (e.key === 'Escape' && api.isOpen && root.isConnected) api.close();
  });
  return api;
}
