// Lille hjælper til at bygge menuernes DOM: el('button', 'klasse', forælder, 'tekst').

export function el(tag, className, parent, text) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  parent?.append(e);
  return e;
}

/** Et knap-element (type="button", så det aldrig sender en formular ved et uheld). */
export function button(className, parent, text, onClick) {
  const b = el('button', className, parent, text);
  b.type = 'button';
  if (onClick) b.addEventListener('click', onClick);
  return b;
}

export const money = n => `$${Math.round(n).toLocaleString('en-US')}`;
