// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { createGarageView, garageModel } from '../../src/ui/garage.js';
import { tuningModel } from '../../src/ui/tuning-panel.js';
import { createGarage } from '../../src/game/garage-state.js';
import { defaultSave } from '../../src/game/save.js';
import { CATALOG } from '../../src/cars/catalog.js';
import { rating, potential, shopPrice, sellPrice } from '../../src/game/rating.js';

const drivable = new Set(['ae86-trueno', 'supra-a80']);
const SUPRA = CATALOG.find(c => c.id === 'supra-a80');
const PAINTS = {
  'ae86-trueno': [{ name: 'White', color: '#e8e8e2' }, { name: 'Black', color: '#0b0b0d' }],
  'supra-a80': [{ name: 'Super Red', color: '#c0141c' }],
};
const $ = s => root.querySelector(s);
const press = key => document.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true }));
const usd = n => `$${n.toLocaleString('en-US')}`;

let root, save, garage, view, calls;
const render = id => view.show(garageModel(garage, id, PAINTS[id] ?? []));
const byText = text => [...root.querySelectorAll('button')].find(b => b.textContent === text);

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  root = document.getElementById('root');
  save = defaultSave();
  garage = createGarage(save, { drivable });
  calls = [];
  view = createGarageView(root, {
    onBack: () => calls.push(['back']), onView: id => calls.push(['view', id]),
    onBuy: id => calls.push(['buy', id]), onSell: id => calls.push(['sell', id]),
    onDrive: id => calls.push(['drive', id]), onPaint: (id, p) => calls.push(['paint', id, p]),
    onPlate: text => calls.push(['plate', text]),
    onTune: id => calls.push(['tune', id]),
    tuning: { onClose: () => calls.push(['tune-close']) },
  });
});

describe('garageModel', () => {
  it('gives the viewed car’s numbers and a tile per car, Owned or priced', () => {
    const m = garageModel(garage, 'supra-a80', PAINTS['supra-a80']);
    expect(m.money).toBe(save.money);
    expect(m.viewed).toMatchObject({
      id: 'supra-a80', brand: 'Toyota', model: 'Supra (A80)', rating: rating(SUPRA), potential: potential(SUPRA),
      powerHp: SUPRA.powerHp, weightKg: SUPRA.weightKg, torqueNm: SUPRA.torqueNm, sell: null, paint: 'Super Red',
    });
    expect(m.viewed.action.kind).toBe('need');
    expect(m.tiles.map(t => t.id)).toEqual(garage.sorted().map(c => c.id));
    expect(m.tiles[0]).toMatchObject({ id: 'ae86-trueno', label: 'Owned', owned: true, viewed: false });
    expect(m.tiles.find(t => t.id === 'supra-a80')).toMatchObject({ label: usd(shopPrice(SUPRA)), viewed: true });
    expect(m.tiles.find(t => t.id === 'supra-a80').ratingFrac).toBeCloseTo(rating(SUPRA) / 999, 6);
  });
});

describe('createGarageView', () => {
  it('shows brand, name, Rating and Potential bar and Power, Weight and Torque of the viewed car', () => {
    render('supra-a80');
    expect(view.isOpen).toBe(true);
    const text = root.textContent;
    expect($('.garage-brand').textContent).toBe('Toyota');
    expect($('.garage-name').textContent).toBe('Supra (A80)');
    expect(text).toContain(`Rating ${rating(SUPRA)}`);
    expect(text).toContain(`Potential ${potential(SUPRA)}`);
    expect(text).toContain(`Power ${SUPRA.powerHp} hp`);
    expect(text).toContain(`Weight ${SUPRA.weightKg.toLocaleString('en-US')} kg`);
    expect(text).toContain(`Torque ${SUPRA.torqueNm} Nm`);
    expect($('[data-bar="rating"]').style.width).toBe(`${(rating(SUPRA) / 999 * 100).toFixed(1)}%`);
    expect($('[data-bar="potential"]').style.width).toBe(`${((potential(SUPRA) - rating(SUPRA)) / 999 * 100).toFixed(1)}%`);
    expect(text).toContain(usd(save.money));
  });

  it('lists all cars as tiles with Owned or the price and a small rating bar, sorted like the garage', () => {
    render('ae86-trueno');
    const tiles = [...root.querySelectorAll('[data-tile]')];
    expect(tiles.map(t => t.dataset.tile)).toEqual(garage.sorted().map(c => c.id));
    expect(tiles[0].textContent).toContain('Owned');
    expect(tiles[0].getAttribute('aria-current')).toBe('true');
    const supra = tiles.find(t => t.dataset.tile === 'supra-a80');
    expect(supra.textContent).toContain(usd(shopPrice(SUPRA)));
    expect(supra.querySelector('.tile-bar i').style.width).toBe(`${(rating(SUPRA) / 999 * 100).toFixed(1)}%`);
    supra.click();
    expect(calls).toEqual([['view', 'supra-a80']]);
  });

  it('says Drive, Buy $X, Need $X more or Coming soon, and only Drive and Buy can be pressed', () => {
    const main = () => $('.garage-main');
    render('ae86-trueno');
    expect(main().textContent).toBe('Drive');
    main().click();
    expect(calls).toEqual([['drive', 'ae86-trueno']]);
    save.money = shopPrice(SUPRA) - 2300;
    render('supra-a80');
    expect(main().textContent).toBe('Need $2,300 more');
    expect(main().disabled).toBe(true);
    save.money = shopPrice(SUPRA);
    render('supra-a80');
    expect(main().textContent).toBe(`Buy ${usd(shopPrice(SUPRA))}`);
    expect(main().disabled).toBe(false);
    render('mx5-na');
    expect(main().textContent).toBe('Coming soon');
    expect(main().disabled).toBe(true);
    expect(root.querySelectorAll('.paint-dot')).toHaveLength(0);
  });

  it('asks once before buying and only buys after Buy is pressed in the question', () => {
    save.money = shopPrice(SUPRA);
    render('supra-a80');
    $('.garage-main').click();
    expect(view.confirming).toBe(true);
    expect($('.garage-confirm p').textContent).toBe(`Buy Toyota Supra (A80) for ${usd(shopPrice(SUPRA))}?`);
    expect(calls).toEqual([]);
    byText('Cancel').click();
    expect(view.confirming).toBe(false);
    expect(calls).toEqual([]);
    $('.garage-main').click();
    $('.garage-confirm [data-confirm]').click();
    expect(calls).toEqual([['buy', 'supra-a80']]);
    expect(view.confirming).toBe(false);
  });

  it('asks once before selling and has no Sell for the AE86', () => {
    render('ae86-trueno');
    expect($('.garage-sell').hidden).toBe(true);
    save.money = shopPrice(SUPRA);
    garage.buy('supra-a80');
    render('supra-a80');
    const value = sellPrice(SUPRA, rating(SUPRA));
    expect($('.garage-sell').hidden).toBe(false);
    expect($('.garage-sell').textContent).toBe(`Sell ${usd(value)}`);
    $('.garage-sell').click();
    expect($('.garage-confirm p').textContent).toBe(`Sell Toyota Supra (A80) for ${usd(value)}?`);
    expect($('.garage-confirm [data-confirm]').textContent).toBe('Sell');
    $('.garage-confirm [data-confirm]').click();
    expect(calls).toEqual([['sell', 'supra-a80']]);
  });

  it('paint dots show the car’s factory colours and report the chosen one', () => {
    render('ae86-trueno');
    const dots = [...root.querySelectorAll('.paint-dot')];
    expect(dots.map(d => d.getAttribute('aria-label'))).toEqual(['White', 'Black']);
    expect(dots[0].getAttribute('aria-pressed')).toBe('true');
    expect(dots[1].style.getPropertyValue('--paint')).toBe('#0b0b0d');
    dots[1].click();
    expect(calls).toEqual([['paint', 'ae86-trueno', 'Black']]);
    garage.setPaint('ae86-trueno', 'Black');
    render('ae86-trueno');
    expect(root.querySelector('.paint-dot[aria-pressed="true"]').getAttribute('aria-label')).toBe('Black');
  });

  it('Left and Right view the previous and next car, Enter presses the main button, Escape goes back', () => {
    const order = garage.sorted().map(c => c.id);
    render(order[1]);
    press('ArrowRight');
    press('ArrowLeft');
    render('ae86-trueno');
    press('ArrowLeft');                             // først i rækken: intet før
    press('Enter');
    press('Escape');
    expect(calls).toEqual([['view', order[2]], ['view', order[0]], ['drive', 'ae86-trueno'], ['back']]);
  });

  it('Escape in a question closes the question, not the garage', () => {
    save.money = shopPrice(SUPRA);
    render('supra-a80');
    $('.garage-main').click();
    press('Escape');
    expect(view.confirming).toBe(false);
    expect(view.isOpen).toBe(true);
    expect(calls).toEqual([]);
    view.hide();
    press('Escape');
    expect(calls).toEqual([]);
  });
});

describe('the plate field', () => {
  const field = () => $('.plate-input');
  const type = text => {
    const f = field();
    f.focus();
    f.value = text;
    f.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const key = k => field().dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true }));
  const showPlate = (plate, id = 'ae86-trueno') => view.show(garageModel(garage, id, PAINTS[id] ?? [], plate));

  it('gives the plate to the garage model, DRIFT unless told otherwise', () => {
    expect(garageModel(garage, 'ae86-trueno').plate).toBe('DRIFT');
    expect(garageModel(garage, 'ae86-trueno', [], 'VULD3').plate).toBe('VULD3');
  });

  it('shows the plate under the paint dots as a text field labelled License plate', () => {
    showPlate('VULD3');
    const label = $('.garage-plate');
    expect($('.garage-paints').nextElementSibling).toBe(label);
    expect(label.textContent).toContain('Plate');
    expect(field().getAttribute('aria-label')).toBe('License plate');
    expect(field().maxLength).toBe(8);
    expect(field().value).toBe('VULD3');
  });

  it('cleans the text while typing', () => {
    showPlate('DRIFT');
    type('ab-12 ø');
    expect(field().value).toBe('AB-12 ');
  });

  it('Enter saves the plate once and neither buys nor drives', () => {
    showPlate('DRIFT');
    type('ab-12');
    key('Enter');
    field().dispatchEvent(new Event('blur'));
    expect(calls).toEqual([['plate', 'AB-12']]);
    expect(field().value).toBe('AB-12');
  });

  it('Escape puts the old plate back and stays in the garage', () => {
    showPlate('VULD3');
    type('xyz');
    key('Escape');
    expect(field().value).toBe('VULD3');
    expect(calls).toEqual([]);
    expect(view.isOpen).toBe(true);
  });

  const held = k => document.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, repeat: true, bubbles: true, cancelable: true }));

  it('a held Enter after saving the plate does not drive the owned car', () => {
    showPlate('DRIFT');
    type('ab-12');
    key('Enter');
    held('Enter');
    held('Enter');
    expect(calls).toEqual([['plate', 'AB-12']]);
  });

  it('a held Enter after saving the plate neither opens nor confirms a purchase', () => {
    save.money = 10_000_000;
    showPlate('DRIFT', 'supra-a80');
    type('ab-12');
    key('Enter');
    held('Enter');
    held('Enter');
    expect(calls).toEqual([['plate', 'AB-12']]);
    expect(byText('Buy')).toBeUndefined();
  });

  it('a held Escape after undoing the plate stays in the garage', () => {
    showPlate('VULD3');
    type('xyz');
    key('Escape');
    held('Escape');
    expect(calls).toEqual([]);
  });

  it('arrow keys move the text cursor, not the car', () => {
    showPlate('DRIFT');
    type('abc');
    key('ArrowRight');
    key('ArrowLeft');
    expect(calls).toEqual([]);
  });

  it('typing keys never reach the page (driving keys stay quiet)', () => {
    showPlate('DRIFT');
    const heard = [];
    const listen = e => heard.push(e.key);
    window.addEventListener('keydown', listen);
    type('w');
    key('w');
    key('Enter');
    window.removeEventListener('keydown', listen);
    expect(heard).toEqual([]);
  });

  it('saves DRIFT when the field is emptied', () => {
    showPlate('VULD3');
    type('');
    key('Enter');
    expect(calls).toEqual([['plate', 'DRIFT']]);
    expect(field().value).toBe('DRIFT');
  });

  it('saves on blur only when the text changed', () => {
    showPlate('VULD3');
    field().focus();
    field().dispatchEvent(new Event('blur'));
    expect(calls).toEqual([]);
    type('s13');
    field().dispatchEvent(new Event('blur'));
    expect(calls).toEqual([['plate', 'S13']]);
  });

  it('keeps what is being typed when the garage updates meanwhile', () => {
    showPlate('VULD3');
    type('NEW');
    view.update(garageModel(garage, 'ae86-trueno', PAINTS['ae86-trueno'], 'VULD3'));
    expect(field().value).toBe('NEW');
  });
});

describe('tuning in the garage view (del 3)', () => {
  it('an owned, tuned car shows its tuned Rating and power in the garage and on its tile', () => {
    save.money = 10_000_000;
    garage.buyStage('ae86-trueno', 'engine');
    const m = garageModel(garage, 'ae86-trueno');
    expect(m.viewed.rating).toBe(garage.currentRating('ae86-trueno'));
    expect(m.viewed.rating).toBeGreaterThan(rating(CATALOG[0]));
    expect(m.viewed.powerHp).toBe(garage.statsOf('ae86-trueno').powerHp);
    expect(m.tiles.find(t => t.id === 'ae86-trueno').ratingFrac).toBeCloseTo(m.viewed.rating / 999, 6);
    expect(m.viewed.tunable).toBe(true);
    expect(garageModel(garage, 'supra-a80').viewed.tunable).toBe(false);
  });

  it('the Tune button is there only for a car you can drive, and reports it', () => {
    render('supra-a80');
    expect(byText('Tune').hidden).toBe(true);
    render('ae86-trueno');
    expect(byText('Tune').hidden).toBe(false);
    byText('Tune').click();
    expect(calls).toEqual([['tune', 'ae86-trueno']]);
  });

  it('while the tune screen is open, Escape closes it instead of leaving the garage, and the arrows do nothing', () => {
    render('ae86-trueno');
    view.showTuning(tuningModel(garage, 'ae86-trueno'));
    expect($('.garage-info').hidden).toBe(true);
    press('ArrowRight');
    press('Escape');
    expect(calls).toEqual([['tune-close']]);
    view.hideTuning();
    expect($('.garage-info').hidden).toBe(false);
    press('Escape');
    expect(calls).toEqual([['tune-close'], ['back']]);
  });
});
