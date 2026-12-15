import { describe, it, expect } from 'vitest';
import { createModelSlot } from '../../src/cars/model-slot.js';
import { createCarStage } from '../../src/cars/car-stage.js';

/** En rigtig model-plads med hentninger, testen selv afslutter: finish('ae86|light'). */
function setup() {
  const loads = new Map();
  const slot = createModelSlot({
    load: key => new Promise((ok, fail) => loads.set(key, { ok, fail })),
    dispose: () => {},
  });
  const settings = { detail: 'high' };             // det, Car detail (og Auto) vælger lige nu
  const defs = { ae86: { id: 'ae86', name: 'AE86' }, supra: { id: 'supra', name: 'Supra' } };
  const placed = [];
  const stage = createCarStage({
    slot,
    carById: id => defs[id] ?? null,
    detailFor: () => settings.detail,
    track: () => ({ progress() {}, done() {} }),
    place: (model, def) => placed.push(def.id),
  });
  const finish = key => loads.get(key).ok({ key });
  return { slot, stage, loads, settings, finish, placed };
}

async function showAe86High(t) {
  const first = t.stage.show('ae86');
  t.finish('ae86|high');
  await first;
}

describe('createCarStage', () => {
  it('a Car detail change that is still loading is kept when the same car is asked for again', async () => {
    const t = setup();
    await showAe86High(t);
    t.settings.detail = 'light';
    t.stage.reload('light');                       // Settings → Car detail → Light …
    const again = t.stage.show('ae86');            // … og Enter, før Light er hentet
    t.finish('ae86|light');
    expect(await again).toEqual({ key: 'ae86|light' });
    expect(t.slot.current.key).toBe('ae86|light');
  });

  it('a Car detail change reloads the car being asked for, not the one still on the floor', async () => {
    const t = setup();
    await showAe86High(t);
    t.stage.show('supra');                         // klikket i garagen, hentes stadig
    const reload = t.stage.reload('light');
    expect([...t.loads.keys()]).toContain('supra|light');
    t.finish('supra|light');
    await reload;
    expect(t.slot.current.key).toBe('supra|light');
    expect(t.placed.at(-1)).toBe('supra');
  });

  it('a car on the floor keeps its detail when Auto would now pick the other one', async () => {
    const t = setup();
    await showAe86High(t);
    t.settings.detail = 'light';                   // Auto har skruet ned
    expect(await t.stage.show('ae86')).toEqual({ key: 'ae86|high' });
    expect(t.loads.has('ae86|light')).toBe(false);
  });
});
