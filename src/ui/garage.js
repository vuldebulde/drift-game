// Garagen (layout A, udstillingsrum): bilen står stort i 3D til højre (main.js); til venstre mærke, navn,
// Rating/Potential, tal, knapper og lak; forneden alle biler som felter. Garagen kender kun sin model
// (garageModel) og melder tilbage med callbacks; main.js køber, sælger og henter biler.
import { el, button, money } from './dom.js';
import { rating, potential } from '../game/rating.js';
import { DEFAULT_PLATE, PLATE_MAX, plateOrDefault } from '../game/plate-text.js';
import { createTuningPanel } from './tuning-panel.js';

const SCALE = 999;                // Rating-skalaens top
const pct = v => `${(Math.max(0, v) / SCALE * 100).toFixed(1)}%`;

/**
 * Det, garagen viser, som ren data. paints: den viste bils fabriksfarver [{ name, color: '#rrggbb' }]
 * (tom for biler uden model). plate: spillerens nummerplade (én for alle bilerne).
 */
export function garageModel(garage, viewedId, paints = [], plate = DEFAULT_PLATE) {
  const car = garage.entry(viewedId);
  const owned = garage.owned(viewedId);
  // Ejede biler vises med deres tuning (del 3); butikkens biler med fabrikstallene.
  const ratingOf = id => (garage.owned(id) ? garage.currentRating(id) : rating(garage.entry(id)));
  const stats = owned ? garage.statsOf(viewedId) : car;
  return {
    money: garage.money,
    plate,
    viewed: {
      id: car.id, brand: car.brand, model: car.model, name: car.name,
      rating: ratingOf(viewedId), potential: potential(car),
      powerHp: stats.powerHp, weightKg: stats.weightKg, torqueNm: car.torqueNm,
      action: garage.action(viewedId),
      sell: garage.canSell(viewedId) ? garage.sellValue(viewedId) : null,
      paints: garage.action(viewedId).kind === 'soon' ? [] : paints,
      paint: garage.paintOf(viewedId) ?? paints[0]?.name ?? null,
      owned,
      tunable: garage.action(viewedId).kind === 'drive',
    },
    tiles: garage.sorted().map(c => ({
      id: c.id, name: c.model, brand: c.brand,
      label: garage.owned(c.id) ? 'Owned' : money(garage.price(c.id)),
      ratingFrac: ratingOf(c.id) / SCALE,
      owned: garage.owned(c.id),
      viewed: c.id === viewedId,
    })),
  };
}

const MAIN_TEXT = {
  drive: () => 'Drive',
  buy: a => `Buy ${money(a.price)}`,
  need: a => `Need ${money(a.missing)} more`,
  soon: () => 'Coming soon',
};

/**
 * callbacks: onBack, onView(id), onBuy(id), onSell(id), onDrive(id), onPaint(id, paint), onPlate(text), onTune(id),
 * og tuning: Tune-skærmens callbacks (se createTuningPanel).
 */
export function createGarageView(root, callbacks) {
  const screen = el('div', 'garage', root);
  screen.hidden = true;
  const back = button('garage-back', screen, 'Back', () => callbacks.onBack?.());
  const cash = el('div', 'screen-money', screen);

  const info = el('section', 'garage-info', screen);
  const brand = el('p', 'garage-brand', info);
  const name = el('h1', 'garage-name', info);
  const meter = el('div', 'garage-meter', info);
  const track = el('div', 'meter-track', meter);
  const fill = el('i', 'meter-rating', track);
  fill.dataset.bar = 'rating';
  const room = el('i', 'meter-potential', track);
  room.dataset.bar = 'potential';
  const labels = el('div', 'meter-labels', meter);
  const ratingText = el('span', null, labels);
  const potentialText = el('span', null, labels);
  const stats = el('p', 'garage-stats', info);
  const actions = el('div', 'garage-actions', info);
  const main = button('garage-main', actions, '', () => pressMain());
  const sell = button('garage-sell', actions, '', () => ask('sell'));
  const tune = button('garage-sell garage-tune', actions, 'Tune', () => callbacks.onTune?.(model.viewed.id));
  const dots = el('div', 'garage-paints', info);
  dots.setAttribute('role', 'group');
  dots.setAttribute('aria-label', 'Paint');
  // Nummerpladen: et tekstfelt formet som en plade. Tasterne i feltet når ikke garagen eller bilstyringen
  // (Enter må ikke købe eller køre, piletasterne må ikke skifte bil, Escape fortryder i stedet for at gå tilbage).
  const plateRow = el('label', 'garage-plate', info);
  el('span', 'garage-plate-label', plateRow, 'Plate');
  const plateField = el('input', 'plate-input', plateRow);
  plateField.type = 'text';
  plateField.maxLength = PLATE_MAX;
  plateField.spellcheck = false;
  plateField.autocomplete = 'off';
  plateField.setAttribute('autocapitalize', 'characters');
  plateField.setAttribute('aria-label', 'License plate');

  const strip = el('div', 'garage-strip', screen);
  const tuning = createTuningPanel(screen, callbacks.tuning);
  strip.setAttribute('aria-label', 'Cars');

  const confirm = el('div', 'garage-confirm', screen);
  confirm.hidden = true;
  confirm.setAttribute('role', 'alertdialog');
  const confirmBox = el('div', 'confirm-box', confirm);
  const question = el('p', null, confirmBox);
  const confirmRow = el('div', 'confirm-row', confirmBox);
  const yes = button('garage-main', confirmRow, '', () => answer(true));
  yes.dataset.confirm = '';
  button('menu-action', confirmRow, 'Cancel', () => answer(false));

  let model = null;
  let pending = null;              // 'buy' | 'sell', mens spørgsmålet står fremme
  let savedPlate = DEFAULT_PLATE;  // pladen, som den står i gemningen

  /** Mens man skriver: store bogstaver og kun tilladte tegn, men et mellemrum til sidst må blive stående. */
  const typing = v => v.toUpperCase().replace(/[^A-Z0-9 -]/g, '').replace(/ {2,}/g, ' ').slice(0, PLATE_MAX);
  function commitPlate() {
    const text = plateOrDefault(plateField.value);
    plateField.value = text;
    if (text === savedPlate) return;
    savedPlate = text;
    callbacks.onPlate?.(text);
  }
  plateField.addEventListener('input', () => {
    const clean = typing(plateField.value);
    if (clean !== plateField.value) plateField.value = clean;
  });
  plateField.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      e.preventDefault();
      commitPlate();
      plateField.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      plateField.value = savedPlate;
      plateField.blur();
    }
  });
  plateField.addEventListener('blur', commitPlate);

  function stat(label, value) {
    const s = el('span', 'stat', stats);
    el('span', 'stat-label', s, label);
    s.append(' ');
    el('strong', null, s, value);
  }

  function render() {
    const v = model.viewed;
    cash.textContent = money(model.money);
    brand.textContent = v.brand;
    name.textContent = v.model;
    fill.style.width = pct(v.rating);
    room.style.left = pct(v.rating);
    room.style.width = pct(v.potential - v.rating);
    ratingText.textContent = `Rating ${v.rating}`;
    potentialText.textContent = `Potential ${v.potential}`;
    stats.replaceChildren();
    stat('Power', `${v.powerHp} hp`);
    stat('Weight', `${v.weightKg.toLocaleString('en-US')} kg`);
    stat('Torque', `${v.torqueNm} Nm`);

    main.textContent = MAIN_TEXT[v.action.kind](v.action);
    main.disabled = v.action.kind === 'need' || v.action.kind === 'soon';
    main.dataset.kind = v.action.kind;
    sell.hidden = v.sell === null;
    if (v.sell !== null) sell.textContent = `Sell ${money(v.sell)}`;
    tune.hidden = !v.tunable;

    savedPlate = model.plate ?? DEFAULT_PLATE;
    if (root.ownerDocument.activeElement !== plateField) plateField.value = savedPlate;

    dots.replaceChildren();
    for (const p of v.paints) {
      const d = button('paint-dot', dots, undefined, () => {
        if (p.name !== model.viewed.paint) callbacks.onPaint?.(v.id, p.name);
      });
      d.setAttribute('aria-label', p.name);
      d.title = p.name;
      d.setAttribute('aria-pressed', String(p.name === v.paint));
      d.style.setProperty('--paint', p.color);
    }

    strip.replaceChildren();
    for (const t of model.tiles) {
      const tile = button('tile', strip, undefined, () => callbacks.onView?.(t.id));
      tile.dataset.tile = t.id;
      if (t.owned) tile.dataset.owned = '';
      if (t.viewed) tile.setAttribute('aria-current', 'true');
      el('span', 'tile-brand', tile, t.brand);
      el('span', 'tile-name', tile, t.name);
      el('span', 'tile-price', tile, t.label);
      const bar = el('span', 'tile-bar', tile);
      el('i', null, bar).style.width = pct(t.ratingFrac * SCALE);
      if (t.viewed) tile.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });
    }
  }

  function pressMain() {
    const kind = model?.viewed.action.kind;
    if (kind === 'drive') callbacks.onDrive?.(model.viewed.id);
    else if (kind === 'buy') ask('buy');
  }

  function ask(kind) {
    const v = model.viewed;
    pending = kind;
    question.textContent = kind === 'buy'
      ? `Buy ${v.name} for ${money(v.action.price)}?`
      : `Sell ${v.name} for ${money(v.sell)}?`;
    yes.textContent = kind === 'buy' ? 'Buy' : 'Sell';
    confirm.hidden = false;
    yes.focus?.();
  }

  function answer(ok) {
    const kind = pending;
    pending = null;
    confirm.hidden = true;
    if (!ok) return;
    if (kind === 'buy') callbacks.onBuy?.(model.viewed.id);
    else if (kind === 'sell') callbacks.onSell?.(model.viewed.id);
  }

  function step(dir) {
    const i = model.tiles.findIndex(t => t.viewed);
    const next = model.tiles[i + dir];
    if (next) callbacks.onView?.(next.id);
  }

  root.ownerDocument.addEventListener('keydown', e => {
    if (screen.hidden || !screen.isConnected || !model || e.target === plateField) return;
    // A held Enter/Escape from the plate field keeps repeating after blur() — never let it drive, buy or leave.
    if (e.repeat && (e.key === 'Enter' || e.key === 'Escape')) return;
    if (pending) {
      if (e.key === 'Escape') answer(false);
      return;
    }
    if (tuning.isOpen) {
      if (e.key === 'Escape') callbacks.tuning?.onClose?.();
      return;
    }
    const active = root.ownerDocument.activeElement;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      step(e.key === 'ArrowRight' ? 1 : -1);
    } else if (e.key === 'Enter' && (!active || active === root.ownerDocument.body || active === main)) {
      e.preventDefault();          // ellers trykker browseren også på den fokuserede knap
      pressMain();
    } else if (e.key === 'Escape') {
      callbacks.onBack?.();
    }
  });

  return {
    get isOpen() { return !screen.hidden; },
    get confirming() { return pending !== null; },
    show(next) {
      screen.hidden = false;
      this.update(next);
    },
    update(next) {
      model = next;
      render();
    },
    hide() {
      screen.hidden = true;
      pending = null;
      confirm.hidden = true;
      this.hideTuning();
    },
    /** Tune-skærmen står i info-kolonnens plads; bilfelterne skjules, så man ikke skifter bil midt i en tuning. */
    showTuning(m) {
      info.hidden = strip.hidden = true;
      tuning.show(m);
    },
    updateTuning(m) { tuning.update(m); },
    hideTuning() {
      tuning.hide();
      info.hidden = strip.hidden = false;
    },
    get tuningOpen() { return tuning.isOpen; },
    back,
  };
}
