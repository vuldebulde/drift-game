// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { tuningModel, createTuningPanel } from '../../src/ui/tuning-panel.js';
import { createGarage } from '../../src/game/garage-state.js';
import { defaultSave } from '../../src/game/save.js';
import { CATALOG } from '../../src/cars/catalog.js';
import { potential } from '../../src/game/rating.js';
import { stockTune, tunedStats, stageCost, steerKitCost, driveCost } from '../../src/game/tuning.js';

const S13 = CATALOG.find(c => c.id === 's13');
const R34 = CATALOG.find(c => c.id === 'skyline-r34');
let save, garage;
beforeEach(() => {
  save = defaultSave();
  save.ownedCars.push('s13', 'skyline-r34');
  garage = createGarage(save, { drivable: new Set(['ae86-trueno', 's13', 'skyline-r34']) });
});
const row = (m, category) => m.rows.find(r => r.category === category);

describe('tuningModel', () => {
  it('a stock S13: the engine row offers Stage 1 with its name, numbers and price', () => {
    save.money = 1_000_000;
    const m = tuningModel(garage, 's13');
    expect(m).toMatchObject({ name: S13.name, money: 1_000_000, rating: garage.currentRating('s13'), potential: potential(S13) });
    expect(row(m, 'engine')).toMatchObject({
      label: 'Engine', level: 0, max: 4, current: 'Stock', nextName: 'Intake & boost controller',
      from: 205, to: tunedStats(S13, { ...stockTune(S13), engine: 1 }).powerHp, unit: 'hp',
      cost: stageCost(S13, stockTune(S13), 'engine'), canBuy: true, missing: 0,
    });
    expect(m.rows.map(r => r.category)).toEqual(['engine', 'weight', 'tires']);
    expect(row(m, 'weight').nextName).toBe('Stripped interior');
    expect(row(m, 'tires').nextName).toBe('Sport tires');
  });

  it('says how much is missing when the money is short', () => {
    save.money = 100;
    const r = row(tuningModel(garage, 's13'), 'engine');
    expect(r.canBuy).toBe(false);
    expect(r.missing).toBe(r.cost - 100);
  });

  it('a maxed category has no next stage and no price', () => {
    save.money = 10_000_000;
    for (let i = 0; i < 3; i++) garage.buyStage('s13', 'tires');
    expect(row(tuningModel(garage, 's13'), 'tires')).toMatchObject({
      level: 3, current: 'Competition tires', nextName: null, to: null, cost: null, canBuy: false,
    });
  });

  it('steering and drivetrain: kit price, then the slider; conversion only where the car has one', () => {
    save.money = 10_000_000;
    let m = tuningModel(garage, 's13');
    expect(m.steer).toEqual({ kit: false, deg: 50, min: 50, max: 65, kitCost: steerKitCost(S13), canBuy: true });
    expect(m.drive.options).toEqual(['rwd']);
    garage.buySteerKit('s13');
    garage.setSteerDeg('s13', 58);
    m = tuningModel(garage, 's13');
    expect(m.steer).toMatchObject({ kit: true, deg: 58 });
    expect(tuningModel(garage, 'skyline-r34').drive).toEqual({ current: 'awd', options: ['awd', 'rwd'], cost: driveCost(R34), canBuy: true });
  });
});

describe('createTuningPanel', () => {
  let root, calls, panel;
  const $ = s => root.querySelector(s);
  const byText = text => [...root.querySelectorAll('button')].find(b => b.textContent === text);
  beforeEach(() => {
    document.body.innerHTML = '<div id="root"></div>';
    root = document.getElementById('root');
    calls = [];
    panel = createTuningPanel(root, {
      onBuyStage: c => calls.push(['stage', c]), onBuySteerKit: () => calls.push(['kit']),
      onSteer: d => calls.push(['steer', d]), onConvert: d => calls.push(['convert', d]), onClose: () => calls.push(['close']),
    });
  });

  it('shows each category with a buy button that reports the category', () => {
    save.money = 10_000_000;
    panel.show(tuningModel(garage, 's13'));
    expect(panel.isOpen).toBe(true);
    const cost = stageCost(S13, stockTune(S13), 'engine');
    byText(`Buy $${cost.toLocaleString('en-US')}`).click();
    expect(calls).toEqual([['stage', 'engine']]);
    expect(root.textContent).toContain('Intake & boost controller');
    expect(root.textContent).toContain('205 → ');
  });

  it('greys out what cannot be bought and marks maxed categories', () => {
    save.money = 10_000_000;
    for (let i = 0; i < 3; i++) garage.buyStage('s13', 'tires');
    save.money = 0;
    panel.show(tuningModel(garage, 's13'));
    expect(byText('Maxed').disabled).toBe(true);
    const need = [...root.querySelectorAll('button')].filter(b => b.textContent.startsWith('Need $'));
    expect(need.length).toBeGreaterThanOrEqual(2);
    expect(need.every(b => b.disabled)).toBe(true);
  });

  it('the steering slider reports the angle once the kit is bought; convert and close report too', () => {
    save.money = 10_000_000;
    garage.buySteerKit('skyline-r34');
    panel.show(tuningModel(garage, 'skyline-r34'));
    const slider = $('input[type=range]');
    slider.value = '61';
    slider.dispatchEvent(new Event('change'));
    byText(`Convert to RWD $${driveCost(R34).toLocaleString('en-US')}`).click();
    byText('Done').click();
    expect(calls).toEqual([['steer', 61], ['convert', 'rwd'], ['close']]);
    panel.hide();
    expect(panel.isOpen).toBe(false);
  });
});
