import { describe, it, expect, beforeEach } from 'vitest';
import { createGarage } from '../../src/game/garage-state.js';
import { defaultSave } from '../../src/game/save.js';
import { CATALOG } from '../../src/cars/catalog.js';
import { shopPrice, sellPrice, rating } from '../../src/game/rating.js';
import { stockTune, stageCost, steerKitCost, driveCost } from '../../src/game/tuning.js';

const drivable = new Set(['ae86-trueno', 'supra-a80']);
const SUPRA = CATALOG.find(c => c.id === 'supra-a80');
const supraPrice = shopPrice(SUPRA);

let save, garage;
beforeEach(() => {
  save = defaultSave();
  garage = createGarage(save, { drivable });
});

describe('createGarage', () => {
  it('lists all 14 cars, AE86 first, then by price', () => {
    const list = garage.sorted();
    expect(list).toHaveLength(14);
    expect(list[0].id).toBe('ae86-trueno');
    const prices = list.map(c => garage.price(c.id));
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
    expect(garage.entry('supra-a80')).toBe(SUPRA);
    expect(garage.entry('ferrari-f40')).toBeNull();
  });

  it('says drive for an owned drivable car, buy when affordable, need with the missing amount, soon without a model', () => {
    expect(garage.action('ae86-trueno')).toEqual({ kind: 'drive', price: 0, missing: 0 });
    save.money = supraPrice;
    expect(garage.action('supra-a80')).toEqual({ kind: 'buy', price: supraPrice, missing: 0 });
    save.money = supraPrice - 2300;
    expect(garage.action('supra-a80')).toEqual({ kind: 'need', price: supraPrice, missing: 2300 });
    expect(garage.action('mx5-na').kind).toBe('soon');
    save.ownedCars.push('mx5-na');                      // fx låst op af admin
    expect(garage.action('mx5-na').kind).toBe('soon');
  });

  it('buys with exactly enough money: pays, owns and selects the car', () => {
    save.money = supraPrice;
    expect(garage.buy('supra-a80')).toBe(true);
    expect(save.money).toBe(0);
    expect(save.ownedCars).toEqual(['ae86-trueno', 'supra-a80']);
    expect(save.selectedCar).toBe('supra-a80');
    expect(garage.owned('supra-a80')).toBe(true);
    expect(garage.action('supra-a80').kind).toBe('drive');
  });

  it('refuses to buy without the money, twice, or a car without a model', () => {
    save.money = supraPrice - 1;
    const before = structuredClone(save);
    expect(garage.buy('supra-a80')).toBe(false);
    expect(save).toEqual(before);
    save.money = 10 * supraPrice;
    expect(garage.buy('supra-a80')).toBe(true);
    const after = structuredClone(save);
    expect(garage.buy('supra-a80')).toBe(false);
    expect(garage.buy('mx5-na')).toBe(false);
    expect(garage.buy('ferrari-f40')).toBe(false);
    expect(save).toEqual(after);
  });

  it('sells for 70 % at the current Rating and selects the AE86 when the selected car is sold', () => {
    save.money = supraPrice;
    garage.buy('supra-a80');
    const value = sellPrice(SUPRA, rating(SUPRA));
    expect(garage.sellValue('supra-a80')).toBe(value);
    expect(value).toBe(Math.round(0.7 * supraPrice / 100) * 100);
    expect(garage.canSell('supra-a80')).toBe(true);
    expect(garage.sell('supra-a80')).toBe(true);
    expect(save.money).toBe(value);
    expect(save.ownedCars).toEqual(['ae86-trueno']);
    expect(save.selectedCar).toBe('ae86-trueno');
    expect(garage.sell('supra-a80')).toBe(false);       // ejes ikke længere
  });

  it('never sells the AE86', () => {
    expect(garage.canSell('ae86-trueno')).toBe(false);
    expect(garage.sell('ae86-trueno')).toBe(false);
    expect(save.ownedCars).toEqual(['ae86-trueno']);
  });

  it('selects only owned cars that can be driven', () => {
    expect(garage.select('supra-a80')).toBe(false);
    save.ownedCars.push('supra-a80', 'mx5-na');
    expect(garage.select('mx5-na')).toBe(false);
    expect(garage.select('supra-a80')).toBe(true);
    expect(save.selectedCar).toBe('supra-a80');
    expect(garage.select('ae86-trueno')).toBe(true);
    expect(save.selectedCar).toBe('ae86-trueno');
  });

  it('remembers the paint per car', () => {
    expect(garage.paintOf('supra-a80')).toBeNull();
    garage.setPaint('supra-a80', 'Red');
    garage.setPaint('ae86-trueno', 'Black');
    expect(garage.paintOf('supra-a80')).toBe('Red');
    expect(save.cars).toEqual({ 'supra-a80': { paint: 'Red' }, 'ae86-trueno': { paint: 'Black' } });
  });
});

describe('tuning in the garage (del 3)', () => {
  const AE86 = CATALOG.find(c => c.id === 'ae86-trueno');
  const R34 = CATALOG.find(c => c.id === 'skyline-r34');
  const rich = () => { save.money = 10_000_000; };

  it('a car starts stock: its tune, stats and Rating are the factory ones', () => {
    expect(garage.tuneOf('ae86-trueno')).toEqual(stockTune(AE86));
    expect(garage.statsOf('ae86-trueno')).toEqual({ powerHp: 130, weightKg: 940, grip: 0.95 });
    expect(garage.currentRating('ae86-trueno')).toBe(rating(AE86));
  });

  it('buyStage takes the stage price, raises the level and the Rating', () => {
    rich();
    const cost = stageCost(AE86, stockTune(AE86), 'engine');
    expect(garage.buyStage('ae86-trueno', 'engine')).toBe(true);
    expect(save.money).toBe(10_000_000 - cost);
    expect(garage.tuneOf('ae86-trueno').engine).toBe(1);
    expect(garage.currentRating('ae86-trueno')).toBeGreaterThan(rating(AE86));
  });

  it('refuses a stage without the money, at max level, or on a car you do not own', () => {
    save.money = stageCost(AE86, stockTune(AE86), 'tires') - 1;
    expect(garage.buyStage('ae86-trueno', 'tires')).toBe(false);
    expect(save.money).toBe(stageCost(AE86, stockTune(AE86), 'tires') - 1);
    expect(garage.tuneOf('ae86-trueno')).toEqual(stockTune(AE86));
    rich();
    for (let i = 0; i < 3; i++) expect(garage.buyStage('ae86-trueno', 'tires')).toBe(true);
    const money = save.money;
    expect(garage.buyStage('ae86-trueno', 'tires')).toBe(false);
    expect(save.money).toBe(money);
    expect(garage.buyStage('supra-a80', 'engine')).toBe(false);
    expect(garage.buyStage('ae86-trueno', 'turbo')).toBe(false);
  });

  it('steering: buy the kit once, then set 50–68° for free', () => {
    rich();
    expect(garage.setSteerDeg('ae86-trueno', 60)).toBe(false);
    expect(garage.buySteerKit('ae86-trueno')).toBe(true);
    expect(save.money).toBe(10_000_000 - steerKitCost(AE86));
    expect(garage.buySteerKit('ae86-trueno')).toBe(false);
    expect(garage.setSteerDeg('ae86-trueno', 80)).toBe(true);
    expect(garage.tuneOf('ae86-trueno').steerDeg).toBe(68);
    expect(save.money).toBe(10_000_000 - steerKitCost(AE86));
  });

  it('drivetrain: R34 converts to RWD and back, each switch costs; the AE86 cannot convert', () => {
    rich();
    save.ownedCars.push('skyline-r34');
    expect(garage.convertDrive('skyline-r34', 'rwd')).toBe(true);
    expect(garage.tuneOf('skyline-r34').drive).toBe('rwd');
    expect(garage.convertDrive('skyline-r34', 'rwd')).toBe(false);
    expect(garage.convertDrive('skyline-r34', 'awd')).toBe(true);
    expect(save.money).toBe(10_000_000 - 2 * driveCost(R34));
    expect(garage.convertDrive('ae86-trueno', 'awd')).toBe(false);
  });

  it('a tuned car sells for more, and selling forgets the tune but keeps nothing else odd', () => {
    rich();
    expect(garage.buy('supra-a80')).toBe(true);
    const stockValue = garage.sellValue('supra-a80');
    garage.setPaint('supra-a80', 'Red');
    garage.buyStage('supra-a80', 'engine');
    expect(garage.sellValue('supra-a80')).toBeGreaterThan(stockValue);
    expect(garage.sell('supra-a80')).toBe(true);
    expect(save.cars['supra-a80']).toEqual({ paint: 'Red' });
    expect(garage.buy('supra-a80')).toBe(true);
    expect(garage.tuneOf('supra-a80')).toEqual(stockTune(SUPRA));
  });
});
