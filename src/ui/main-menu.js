// Startmenuen: titlen DRIFT, punkterne og den valgte bil. Bilen står i 3D bagved (main.js).
// Mus: klik. Tastatur: ↑/↓ flytter, Enter vælger. Freestyle er fremhævet, så Enter straks starter kørslen.
import { el, button, money } from './dom.js';

const ITEMS = [
  { id: 'freestyle', label: 'Freestyle' },
  { id: 'garage', label: 'Garage' },
  { id: 'campaign', label: 'Campaign', soon: true },
  { id: 'settings', label: 'Settings' },
  { id: 'admin', label: 'Admin' },
];

/** callbacks: onFreestyle, onGarage, onSettings, onAdmin. */
export function createMainMenu(root, callbacks) {
  const screen = el('div', 'main-menu', root);
  screen.hidden = true;
  const cash = el('div', 'screen-money', screen);
  const column = el('div', 'main-column', screen);
  el('h1', 'main-title', column, 'DRIFT');
  const nav = el('nav', 'main-items', column);
  nav.setAttribute('aria-label', 'Main menu');
  const car = el('p', 'main-car', column);

  const handlers = {
    freestyle: 'onFreestyle', garage: 'onGarage', settings: 'onSettings', admin: 'onAdmin',
  };
  const items = ITEMS.map(item => {
    const b = button('main-item', nav, item.label, () => activate(item.id));
    b.dataset.item = item.id;
    if (item.soon) {
      b.disabled = true;
      el('span', 'soon', b, 'Coming soon');
    }
    b.addEventListener('pointerenter', () => { if (!b.disabled) highlight(b); });
    return b;
  });
  const byId = id => items.find(b => b.dataset.item === id);
  const usable = () => items.filter(b => !b.disabled && !b.hidden);
  let currentItem = null;

  function highlight(b) {
    currentItem?.removeAttribute('data-current');
    currentItem = b;
    b.dataset.current = '';
    b.focus?.({ preventScroll: true });
  }

  function activate(id) {
    if (screen.hidden) return;
    callbacks[handlers[id]]?.();
  }

  root.ownerDocument.addEventListener('keydown', e => {
    if (screen.hidden || !screen.isConnected) return;   // skjult eller fjernet fra siden
    const list = usable();
    const i = list.indexOf(currentItem);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      highlight(list[(i + step + list.length) % list.length]);
    } else if (e.key === 'Enter') {
      e.preventDefault();          // ellers klikker browseren også den fokuserede knap: to gange Freestyle
      activate((currentItem ?? byId('freestyle')).dataset.item);
    }
  });

  return {
    get isOpen() { return !screen.hidden; },
    /** state = { money, carName, admin } */
    show({ money: dollars, carName, admin }) {
      cash.textContent = money(dollars);
      car.textContent = carName;
      byId('admin').hidden = !admin;
      screen.hidden = false;
      highlight(byId('freestyle'));
    },
    hide() { screen.hidden = true; },
  };
}
