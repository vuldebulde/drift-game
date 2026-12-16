// HUD ("Heat"): combo-tal med multiplier-mærke og en dækvarme-bjælke mod næste multiplier øverst
// i midten, tricks som små chips nedenunder, penge og point nederst til venstre, og en halvcirkel-
// omdrejningsmåler med fart og gear nederst i midten. Spillets tekst er på engelsk; tal i en-US-format.
// DOM'en skrives højst 30 gange i sekundet og kun, når en værdi faktisk ændrer sig.

const FRAME_MS = 1000 / 30;
const TRICK_MS = 2200;                       // så længe en trick-chip bliver hængende
const FLASH_MS = { lost: 1400, banked: 1700 };
const MAX_TRICKS = 4;
const NOTICE_MS = 6000;
const REDLINE = 0.9;
const SVG = 'http://www.w3.org/2000/svg';
const ARC = 'M 20 140 A 120 120 0 0 1 260 140';  // halvcirkel, radius 120
const ARC_LEN = Math.PI * 120;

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

function svg(tag, attrs, parent) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.append(e);
  return e;
}

/** Genstarter en CSS-animation ved at fjerne klassen, tvinge en reflow og sætte den igen. */
function replay(e, className) {
  e.classList.remove(className);
  void e.offsetWidth;
  e.classList.add(className);
}

/** Omdrejningsbuen: en mørk bue bagved og en farvet bue, der fyldes med omdrejningerne. */
function buildArc(parent) {
  const s = svg('svg', { class: 'speedo-arc', width: 280, height: 150, viewBox: '0 0 280 150', 'aria-hidden': 'true' }, parent);
  const grad = svg('linearGradient', { id: 'hud-heat', x1: 0, x2: 1 }, svg('defs', {}, s));
  for (const [offset, color] of [[0, '#ff5a1f'], [0.7, '#ffb21f'], [1, '#ffe27a']]) {
    svg('stop', { offset, 'stop-color': color }, grad);
  }
  svg('path', { class: 'speedo-track', d: ARC }, s);
  return svg('path', { class: 'speedo-fill', 'data-hud': 'revs', d: ARC, stroke: 'url(#hud-heat)', 'stroke-dasharray': `0 ${ARC_LEN + 20}` }, s);
}

export function createHud(root, { now = () => performance.now() } = {}) {
  const hud = el('div', 'hud', null, root);

  // ---- combo og trick-chips (én kolonne øverst i midten) ----
  const top = el('div', 'hud-top', null, hud);
  const combo = el('div', 'combo', 'combo', top);
  combo.dataset.state = 'hidden';
  const row = el('div', 'combo-row', null, combo);
  const points = el('span', 'combo-points', 'combo-points', row);
  const mult = el('span', 'combo-mult', 'mult', row);
  const bar = el('div', 'combo-bar', null, combo);
  const progress = el('i', 'combo-progress', 'mult-progress', bar);
  const timer = el('i', 'combo-timer', 'combo-timer', combo);
  const note = el('div', 'combo-note', 'combo-note', combo);
  const tricks = el('div', 'tricks', 'tricks', top);

  // ---- penge og point (nederst til venstre) ----
  const wallet = el('div', 'wallet', null, hud);
  const money = el('div', 'wallet-money', 'money', wallet);
  const totalRow = el('div', 'wallet-total', null, wallet);
  const total = el('span', null, 'total', totalRow);
  el('span', null, null, totalRow).textContent = ' points';

  // ---- omdrejninger, fart og gear (nederst i midten) ----
  const dash = el('div', 'speedo', 'dash', hud);
  const arcFill = buildArc(dash);
  const gear = el('span', 'speedo-gear', 'gear', dash);
  const read = el('div', 'speedo-read', null, dash);
  const speed = el('strong', 'speedo-kmh', 'speed', read);
  el('small', null, null, read).textContent = 'km/h';

  const fps = el('div', 'fps', 'fps', hud);

  const shown = new Map();
  /** Skriver kun, når værdien er ny. */
  const put = (key, value, write) => {
    if (shown.get(key) === value) return;
    shown.set(key, value);
    write(value);
  };
  const text = (key, e, value) => put(key, value, v => { e.textContent = v; });

  let error = null;           // fejlboksen laves først, når der er en fejl at vise
  let notice = null;          // beskeden øverst (uden for .hud, så den også ses i menuerne)
  let noticeTimer = null;
  let lastWrite = -Infinity;
  let flash = null;          // { state: 'lost' | 'banked', points, until }
  let bumpPending = false;
  const chips = [];          // { el, born } – nyeste først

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

      while (chips.length && t - chips[chips.length - 1].born > TRICK_MS) chips.pop().el.remove();

      text('total', total, fmt(view.totalPoints));
      text('money', money, `$${fmt(view.money)}`);
      text('speed', speed, fmt(view.speedKmh));
      text('gear', gear, view.gear === -1 ? 'R' : view.gear === 0 ? 'N' : String(view.gear));
      const revs = Math.round(clamp01(view.rpmFrac) * ARC_LEN * 10) / 10;
      put('revs', revs, v => arcFill.setAttribute('stroke-dasharray', `${v} ${ARC_LEN + 20}`));
      put('redline', view.rpmFrac > REDLINE, v => dash.classList.toggle('redline', v));
      text('fps', fps, `${Math.round(view.fps)} fps, ${view.qualityName}`);
    },

    /** HUD'en vises kun under kørsel. */
    setVisible(visible) { hud.hidden = !visible; },

    /**
     * En besked øverst, der forsvinder efter 6 s – til fejl, man kan leve med (fx en bil, der ikke kunne
     * hentes på skolens wifi). En ny besked erstatter den gamle. Ses også, når HUD'en er skjult.
     */
    showNotice(message, ms = NOTICE_MS) {
      if (!notice) {
        notice = el('div', 'notice', 'notice', root);
        notice.setAttribute('role', 'status');
      }
      notice.textContent = message;
      notice.hidden = false;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { notice.hidden = true; }, ms);
    },

    /** Viser et problem, spilleren selv skal gøre noget ved (fx genindlæse siden). Erstatter en tidligere besked. */
    showError(message) {
      if (!error) {
        error = el('div', 'hud-error', 'error', hud);
        error.setAttribute('role', 'alert');
      }
      error.textContent = message;
    },

    /** Hændelser fra scoreren: trick, bank, lost, multiplier. */
    push(ev) {
      const t = now();
      if (ev.type === 'trick') {
        const c = el('div', 'trick');
        el('span', 'trick-name', null, c).textContent = ev.name;
        el('span', 'trick-points', null, c).textContent = `+${fmt(ev.points)}`;
        tricks.prepend(c);
        chips.unshift({ el: c, born: t });
        while (chips.length > MAX_TRICKS) chips.pop().el.remove();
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
