// HUD: combo-"klistermærket" øverst i midten (point, multiplier, fremskridt mod næste multiplier,
// combo-timer), tricks der klistres på nedenunder, total og penge nederst til venstre, fart, gear og
// omdrejninger nederst til højre. Spillets tekst er på engelsk; tal i en-US-format.
// DOM'en skrives højst 30 gange i sekundet og kun, når en værdi faktisk ændrer sig.

const FRAME_MS = 1000 / 30;
const TRICK_MS = 2200;                       // så længe et trick-mærke bliver hængende
const FLASH_MS = { lost: 1400, banked: 1700 };
const MAX_TRICKS = 4;
const REDLINE = 0.9;

const fmt = n => Math.round(n).toLocaleString('en-US');
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const scale = v => `scaleX(${Math.round(clamp01(v) * 1000) / 1000})`;

function el(tag, className, hud, parent) {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (hud) e.dataset.hud = hud;
  parent?.append(e);
  return e;
}

/** Genstarter en CSS-animation ved at fjerne klassen, tvinge en reflow og sætte den igen. */
function replay(e, className) {
  e.classList.remove(className);
  void e.offsetWidth;
  e.classList.add(className);
}

export function createHud(root, { now = () => performance.now() } = {}) {
  const hud = el('div', 'hud', null, root);

  // ---- combo (øverst i midten) ----
  const combo = el('div', 'combo', 'combo', hud);
  combo.dataset.state = 'hidden';
  const sticker = el('div', 'combo-sticker', null, combo);
  const points = el('span', 'combo-points', 'combo-points', sticker);
  const mult = el('div', 'combo-mult', 'mult', combo);
  const meter = el('div', 'combo-meter', null, combo);
  const progress = el('i', 'combo-progress', 'mult-progress', meter);
  const timer = el('i', 'combo-timer', 'combo-timer', combo);
  const note = el('div', 'combo-note', 'combo-note', combo);
  const tricks = el('div', 'tricks', 'tricks', hud);

  // ---- total og penge (nederst til venstre) ----
  const bank = el('div', 'bank', null, hud);
  const totalRow = el('div', 'bank-row', null, bank);
  el('span', 'bank-label', null, totalRow).textContent = 'Points';
  const total = el('span', 'bank-total', 'total', totalRow);
  const money = el('div', 'bank-money', 'money', bank);

  // ---- fart, gear, omdrejninger (nederst til højre) ----
  const dash = el('div', 'dash', 'dash', hud);
  const speedRow = el('div', 'dash-speed', null, dash);
  const speed = el('span', 'dash-kmh', 'speed', speedRow);
  el('span', 'dash-unit', null, speedRow).textContent = 'km/h';
  const gearBox = el('div', 'dash-gearbox', null, dash);
  const gear = el('span', 'dash-gear', 'gear', gearBox);
  const revs = el('div', 'dash-revs', null, gearBox);
  const revFill = el('i', 'dash-revs-fill', null, revs);

  const fps = el('div', 'fps', 'fps', hud);

  const shown = new Map();
  /** Skriver kun, når værdien er ny. */
  const put = (key, value, write) => {
    if (shown.get(key) === value) return;
    shown.set(key, value);
    write(value);
  };
  const text = (key, e, value) => put(key, value, v => { e.textContent = v; });

  let lastWrite = -Infinity;
  let flash = null;          // { state: 'lost' | 'banked', points, until }
  let bumpPending = false;
  const stickers = [];       // { el, born } – nyeste først
  let trickCount = 0;

  return {
    /** Kaldes hvert billede med spillets tilstand (se main.js for felterne). */
    update(view) {
      const t = now();
      if (t - lastWrite < FRAME_MS) return;
      lastWrite = t;

      let state = 'hidden';
      if (view.comboPoints > 0) { state = 'live'; flash = null; }
      else if (flash && t < flash.until) state = flash.state;
      else flash = null;
      put('state', state, v => { combo.dataset.state = v; });

      if (state === 'live') text('points', points, fmt(view.comboPoints));
      else if (state === 'banked') text('points', points, `+${fmt(flash.points)}`);
      else if (state === 'lost') text('points', points, fmt(flash.points));
      text('note', note, state === 'lost' ? 'Combo lost' : state === 'banked' ? 'Banked' : '');

      text('mult', mult, `×${view.multiplier}`);
      put('progress', scale(view.multiplierProgress), v => { progress.style.transform = v; });
      put('timer', scale(view.comboFrac), v => { timer.style.transform = v; });
      if (bumpPending) { replay(mult, 'bump'); bumpPending = false; }

      while (stickers.length && t - stickers[stickers.length - 1].born > TRICK_MS) stickers.pop().el.remove();

      text('total', total, fmt(view.totalPoints));
      text('money', money, `$${fmt(view.money)}`);
      text('speed', speed, fmt(view.speedKmh));
      text('gear', gear, view.gear === -1 ? 'R' : view.gear === 0 ? 'N' : String(view.gear));
      put('revs', scale(view.rpmFrac), v => { revFill.style.transform = v; });
      put('redline', view.rpmFrac > REDLINE, v => dash.classList.toggle('redline', v));
      text('fps', fps, `${Math.round(view.fps)} fps, ${view.qualityName}`);
    },

    /** Hændelser fra scoreren: trick, bank, lost, multiplier. */
    push(ev) {
      const t = now();
      if (ev.type === 'trick') {
        const s = el('div', 'trick');
        s.style.setProperty('--r', `${trickCount++ % 2 ? 2 : -2}deg`);   // skiftevis skæve, som klistret på
        el('span', 'trick-name', null, s).textContent = ev.name;
        el('span', 'trick-points', null, s).textContent = `+${fmt(ev.points)}`;
        tricks.prepend(s);
        stickers.unshift({ el: s, born: t });
        while (stickers.length > MAX_TRICKS) stickers.pop().el.remove();
      } else if (ev.type === 'bank' || ev.type === 'lost') {
        const state = ev.type === 'bank' ? 'banked' : 'lost';
        flash = { state, points: ev.points, until: t + FLASH_MS[state] };
        shown.delete('state');              // spil animationen igen, også hvis tilstanden er den samme
        replay(combo, 'flash');
      } else if (ev.type === 'multiplier') {
        bumpPending = true;
      }
    },
  };
}
