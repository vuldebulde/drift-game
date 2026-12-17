// Tune-skærmen (del 3): står i garagen, hvor info-kolonnen ellers står, så bilen stadig ses i 3D til højre.
// Motor, vægt og dæk som rækker med trin-felter, næste trins navn, hvad det giver, og prisen; derunder
// styrekittet (en skyder, når det er købt), trækket og Rating/Potential-bjælken. Panelet kender kun sin
// model (tuningModel) og melder tilbage med callbacks; main.js køber og gemmer.
import { el, button, money } from './dom.js';
import { potential } from '../game/rating.js';
import {
  MAX_LEVEL, STEER_MIN, STEER_MAX, WEIGHT_STAGES, TIRE_STAGES, tunedStats, stageCost, steerKitCost, driveCost,
} from '../game/tuning.js';

const SCALE = 999;
const pct = v => `${(Math.max(0, v) / SCALE * 100).toFixed(1)}%`;

const ROWS = [
  { category: 'engine', label: 'Engine', stat: 'powerHp', unit: 'hp', names: car => car.engineStages },
  { category: 'weight', label: 'Weight', stat: 'weightKg', unit: 'kg', names: () => WEIGHT_STAGES },
  { category: 'tires', label: 'Tires', stat: 'grip', unit: 'grip', names: () => TIRE_STAGES },
];

/** Det, Tune-skærmen viser for bilen id, som ren data. */
export function tuningModel(garage, id) {
  const car = garage.entry(id);
  const tune = garage.tuneOf(id);
  const cash = garage.money;
  const stats = tunedStats(car, tune);
  const rows = ROWS.map(({ category, label, stat, unit, names }) => {
    const level = tune[category];
    const max = MAX_LEVEL[category];
    const cost = stageCost(car, tune, category);
    const list = names(car);
    return {
      category, label, level, max, unit,
      current: level === 0 ? 'Stock' : list[level - 1],
      nextName: level < max ? list[level] : null,
      from: stats[stat],
      to: level < max ? tunedStats(car, { ...tune, [category]: level + 1 })[stat] : null,
      cost,
      canBuy: cost !== null && cash >= cost,
      missing: cost !== null ? Math.max(0, cost - cash) : 0,
    };
  });
  const kitCost = steerKitCost(car);
  const cost = driveCost(car);
  return {
    id, name: car.name, money: cash, rating: garage.currentRating(id), potential: potential(car),
    rows,
    steer: { kit: tune.steerKit, deg: tune.steerDeg, min: STEER_MIN, max: STEER_MAX, kitCost, canBuy: !tune.steerKit && cash >= kitCost },
    drive: { current: tune.drive, options: car.driveOptions, cost, canBuy: car.driveOptions.length > 1 && cash >= cost },
  };
}

const show = (value, unit) => (unit === 'grip' ? `${value.toFixed(2)} grip`
  : unit === 'kg' ? `${value.toLocaleString('en-US')} kg` : `${value} ${unit}`);

function buyText(cost, canBuy, missing) {
  if (cost === null) return 'Maxed';
  return canBuy ? `Buy ${money(cost)}` : `Need ${money(missing)} more`;
}

/** callbacks: onBuyStage(category), onBuySteerKit(), onSteer(deg), onConvert(drive), onClose(). */
export function createTuningPanel(parent, callbacks = {}) {
  const panel = el('section', 'tuning', parent);
  panel.hidden = true;
  const head = el('header', 'tuning-head', panel);
  el('p', 'tuning-title', head, 'Tune');
  const name = el('h1', 'tuning-name', head);
  const list = el('div', 'tuning-rows', panel);

  const meter = el('div', 'garage-meter', panel);
  const track = el('div', 'meter-track', meter);
  const fill = el('i', 'meter-rating', track);
  const room = el('i', 'meter-potential', track);
  const labels = el('div', 'meter-labels', meter);
  const ratingText = el('span', null, labels);
  const potentialText = el('span', null, labels);
  button('garage-main tuning-done', panel, 'Done', () => callbacks.onClose?.());

  function rowShell(label, current) {
    const row = el('div', 'tune-row', list);
    const top = el('div', 'tune-top', row);
    el('span', 'tune-cat', top, label);
    const pips = el('span', 'tune-pips', top);
    el('span', 'tune-current', top, current);
    const bottom = el('div', 'tune-bottom', row);
    return { row, pips, bottom };
  }

  function buyButton(parentEl, text, enabled, onClick) {
    const b = button('tune-buy', parentEl, text, onClick);
    b.disabled = !enabled;
    return b;
  }

  function render(m) {
    name.textContent = m.name;
    list.replaceChildren();
    for (const r of m.rows) {
      const { row, pips, bottom } = rowShell(r.label, r.category === 'engine' && r.level > 0
        ? `Stage ${r.level}: ${r.current}` : r.current);
      row.dataset.category = r.category;
      for (let i = 0; i < r.max; i++) el('i', i < r.level ? 'on' : null, pips);
      const info = el('span', 'tune-next', bottom);
      if (r.nextName) {
        el('span', 'tune-next-name', info, r.nextName);
        el('span', 'tune-delta', info, `${show(r.from, r.unit).replace(/ (hp|kg|grip)$/, '')} → ${show(r.to, r.unit)}`);
      } else {
        el('span', 'tune-delta', info, show(r.from, r.unit));
      }
      buyButton(bottom, buyText(r.cost, r.canBuy, r.missing), r.canBuy, () => callbacks.onBuyStage?.(r.category));
    }

    const s = m.steer;
    const steer = rowShell(s.kit ? 'Steering lock' : 'Steering kit', s.kit ? `${s.deg}°` : 'Stock');
    if (s.kit) {
      const slider = el('input', 'tune-slider', steer.bottom);
      Object.assign(slider, { type: 'range', min: String(s.min), max: String(s.max), step: '1', value: String(s.deg) });
      slider.setAttribute('aria-label', 'Steering lock in degrees');
      const out = steer.row.querySelector('.tune-current');
      slider.addEventListener('input', () => { out.textContent = `${slider.value}°`; });
      slider.addEventListener('change', () => callbacks.onSteer?.(Number(slider.value)));
    } else {
      el('span', 'tune-next', steer.bottom, `More lock: ${s.min}° → up to ${s.max}°`);
      buyButton(steer.bottom, s.canBuy ? `Buy ${money(s.kitCost)}` : `Need ${money(s.kitCost - m.money)} more`,
        s.canBuy, () => callbacks.onBuySteerKit?.());
    }

    const d = m.drive;
    const drive = rowShell('Drivetrain', d.current.toUpperCase());
    const others = d.options.filter(o => o !== d.current);
    if (others.length === 0) el('span', 'tune-next', drive.bottom, 'No conversion for this car');
    for (const o of others) {
      buyButton(drive.bottom, `Convert to ${o.toUpperCase()} ${money(d.cost)}`, d.canBuy, () => callbacks.onConvert?.(o));
    }

    fill.style.width = pct(m.rating);
    room.style.left = pct(m.rating);
    room.style.width = pct(m.potential - m.rating);
    ratingText.textContent = `Rating ${m.rating}`;
    potentialText.textContent = `Potential ${m.potential}`;
  }

  return {
    get isOpen() { return !panel.hidden; },
    show(m) {
      panel.hidden = false;
      render(m);
    },
    update(m) { render(m); },
    hide() { panel.hidden = true; },
  };
}
