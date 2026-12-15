// Tandhjulet øverst til højre på alle skærme: åbner Settings (i menuerne) eller pausemenuen (under kørsel).
import { button } from './dom.js';

// Tænderne er en stiplet ring: otte streger rundt om en hel ring med et hul i midten.
const ICON = `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
  <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="3.5" stroke-dasharray="3.34 3.34"/>
  <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="3.5"/>
</svg>`;

export function createGearButton(root, onClick) {
  const b = button('gear-button', root, undefined, onClick);
  b.setAttribute('aria-label', 'Settings');
  b.title = 'Settings';
  b.innerHTML = ICON;
  return {
    setVisible(visible) { b.hidden = !visible; },
  };
}
