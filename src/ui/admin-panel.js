// Admin panel (kun når admin-koden er tastet): sæt penge, lås alle biler op og slå admin fra igen.
// Panelet melder kun tilbage; main.js ændrer gemningen (adminMoney og unlockAll i src/game/admin.js).
import { el, button, money } from './dom.js';
import { adminMoney, MAX_ADMIN_MONEY } from '../game/admin.js';

const QUICK = [10_000, 100_000, 1_000_000];

/** callbacks: onSetMoney(n), onUnlockAll(), onLeave(), onClose(). */
export function createAdminPanel(root, callbacks) {
  const menu = el('div', 'menu', root);
  menu.dataset.hud = 'admin';
  menu.hidden = true;
  menu.setAttribute('role', 'dialog');
  menu.setAttribute('aria-label', 'Admin');

  const panel = el('div', 'menu-panel', menu);
  const head = el('div', 'menu-head', panel);
  el('h1', 'menu-title', head, 'Admin');
  const close = button('menu-resume', head, 'Close', () => api.close());

  const now = el('p', 'admin-money', panel);
  el('span', 'stat-label', now, 'Money');
  now.append(' ');
  const shown = el('strong', null, now);

  const form = el('form', 'menu-admin', panel);
  const label = el('label', 'menu-label', form, 'Money');
  label.htmlFor = 'admin-money';
  const row = el('div', 'menu-admin-row', form);
  const field = el('input', 'menu-field', row);
  Object.assign(field, { id: 'admin-money', name: 'admin-money', inputMode: 'numeric', autocomplete: 'off' });
  const set = el('button', 'menu-option', row, 'Set');
  set.type = 'submit';
  const moneyResult = el('p', 'menu-hint', form);
  moneyResult.dataset.adminMoneyResult = '';
  moneyResult.setAttribute('aria-live', 'polite');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const n = adminMoney(field.value);
    if (n === null) {
      moneyResult.textContent = 'Type a number, like 50000.';
      return;
    }
    moneyResult.textContent = '';
    field.value = '';
    callbacks.onSetMoney?.(n);
  });

  const quick = el('div', 'menu-actions', panel);
  for (const amount of QUICK) {
    button('menu-action', quick, `+${money(amount)}`, () => {
      callbacks.onSetMoney?.(Math.min(MAX_ADMIN_MONEY, current + amount));
    });
  }

  const more = el('div', 'menu-actions', panel);
  const result = el('p', 'menu-hint', panel);
  result.dataset.adminResult = '';
  result.setAttribute('aria-live', 'polite');
  button('menu-action', more, 'Unlock all cars', () => {
    callbacks.onUnlockAll?.();
    result.textContent = 'All cars are yours.';
  });
  button('menu-action', more, 'Leave admin', () => callbacks.onLeave?.());

  let current = 0;

  root.ownerDocument.addEventListener('keydown', e => {
    if (e.key === 'Escape' && api.isOpen && menu.isConnected) api.close();
  });

  const api = {
    get isOpen() { return !menu.hidden; },
    /** Viser panelet (eller opdaterer pengene, hvis det allerede er åbent). */
    show({ money: dollars }) {
      current = dollars;
      shown.textContent = money(dollars);
      if (menu.hidden) {
        menu.hidden = false;
        result.textContent = '';
        close.focus?.();
      }
    },
    hide() { menu.hidden = true; },
    close() {
      if (menu.hidden) return;
      menu.hidden = true;
      callbacks.onClose?.();
    },
  };
  return api;
}
