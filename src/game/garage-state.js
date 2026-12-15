// Garagen som ren logik: eje, købe, sælge, vælge og lakere biler i gemningen (save.js, version 2).
// `drivable` er id'erne på biler med model og fysik; de andre står i garagen som "Coming soon".

import { CATALOG } from '../cars/catalog.js';
import { shopPrice, sellPrice, rating } from './rating.js';
import { STARTER_CAR } from './save.js';

/**
 * save: gemningen (ændres direkte). Returnerer garagens handlinger; ingen af dem gemmer selv –
 * det gør main.js efter en handling, der lykkedes.
 */
export function createGarage(save, { drivable, catalog = CATALOG }) {
  const byId = new Map(catalog.map(c => [c.id, c]));
  const entry = id => byId.get(id) ?? null;
  const owned = id => save.ownedCars.includes(id);
  const price = id => (entry(id) ? shopPrice(entry(id)) : 0);
  // Del 3 giver bilerne en nuværende Rating efter tuning; indtil da er den bilens egen.
  const sellValue = id => (entry(id) ? sellPrice(entry(id), rating(entry(id))) : 0);
  const canSell = id => id !== STARTER_CAR && owned(id);

  function action(id) {
    const p = price(id);
    if (!drivable.has(id)) return { kind: 'soon', price: p, missing: 0 };
    if (owned(id)) return { kind: 'drive', price: p, missing: 0 };
    if (save.money >= p) return { kind: 'buy', price: p, missing: 0 };
    return { kind: 'need', price: p, missing: p - save.money };
  }

  return {
    get money() { return save.money; },
    entry,
    owned,
    price,
    sellValue,
    canSell,
    action,

    /** Alle biler, billigste først (AE86'en er gratis); lige priser efter navn. */
    sorted() {
      return [...catalog].sort((a, b) => price(a.id) - price(b.id) || a.name.localeCompare(b.name));
    },

    buy(id) {
      if (action(id).kind !== 'buy') return false;
      save.money -= price(id);
      save.ownedCars.push(id);
      save.selectedCar = id;
      return true;
    },

    /** Salg til 70 % ved bilens nuværende Rating. Sælges den valgte bil, vælges AE86'en. */
    sell(id) {
      if (!canSell(id)) return false;
      save.money += sellValue(id);
      save.ownedCars = save.ownedCars.filter(c => c !== id);
      if (save.selectedCar === id) save.selectedCar = STARTER_CAR;
      return true;
    },

    select(id) {
      if (!owned(id) || !drivable.has(id)) return false;
      save.selectedCar = id;
      return true;
    },

    paintOf(id) {
      return save.cars[id]?.paint ?? null;
    },

    setPaint(id, paint) {
      save.cars[id] = { ...save.cars[id], paint };
    },
  };
}
