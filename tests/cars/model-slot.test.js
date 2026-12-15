import { describe, it, expect, beforeEach } from 'vitest';
import { createModelSlot } from '../../src/cars/model-slot.js';

/** Indlæsninger, testen selv afslutter: pending[i].ok(model) eller .fail(err). */
function setup() {
  const pending = [];
  const disposed = [];
  const slot = createModelSlot({
    load: (key, onProgress) => new Promise((ok, fail) => pending.push({ key, ok, fail, onProgress })),
    dispose: model => disposed.push(model),
  });
  return { slot, pending, disposed };
}
const flush = () => new Promise(r => setTimeout(r, 0));

let t;
beforeEach(() => { t = setup(); });

describe('createModelSlot', () => {
  it('model slot: only the newest show() lands; older results are disposed and resolve null', async () => {
    const { slot, pending, disposed } = t;
    const a = slot.show('a');
    const b = slot.show('b');
    pending[1].ok('model-b');
    pending[0].ok('model-a');
    expect(await b).toBe('model-b');
    expect(await a).toBeNull();
    expect(disposed).toEqual(['model-a']);
    expect(slot.current).toEqual({ key: 'b', model: 'model-b' });
  });

  it('frees the old model once the new one is shown', async () => {
    const { slot, pending, disposed } = t;
    const a = slot.show('a');
    pending[0].ok('model-a');
    await a;
    const b = slot.show('b');
    await flush();
    expect(disposed).toEqual([]);                     // den gamle bliver, indtil den nye er klar
    pending[1].ok('model-b');
    await b;
    expect(disposed).toEqual(['model-a']);
  });

  it('model slot: a failed older load is ignored, a failed newest load rejects and keeps the old model', async () => {
    const { slot, pending } = t;
    const a = slot.show('a');
    pending[0].ok('model-a');
    await a;
    const b = slot.show('b');
    const c = slot.show('c');
    pending[1].fail(new Error('offline b'));
    pending[2].fail(new Error('offline c'));
    expect(await b).toBeNull();
    await expect(c).rejects.toThrow('offline c');
    expect(slot.current).toEqual({ key: 'a', model: 'model-a' });
  });

  it('model slot: showing the key that is already shown does not load again', async () => {
    const { slot, pending, disposed } = t;
    const a = slot.show('a');
    pending[0].ok('model-a');
    await a;
    const b = slot.show('b');                         // et klik videre …
    expect(await slot.show('a')).toBe('model-a');     // … og tilbage, før b er hentet
    expect(pending).toHaveLength(2);
    pending[1].ok('model-b');
    expect(await b).toBeNull();
    expect(disposed).toEqual(['model-b']);
    expect(slot.current.key).toBe('a');
  });

  it('cancel drops a load in progress', async () => {
    const { slot, pending, disposed } = t;
    const a = slot.show('a');
    slot.cancel();
    pending[0].ok('model-a');
    expect(await a).toBeNull();
    expect(disposed).toEqual(['model-a']);
    expect(slot.current).toBeNull();
  });

  it('a second show() of the key that is loading shares that load instead of fetching again', async () => {
    const { slot, pending, disposed } = t;
    const first = slot.show('a');                     // et klik på feltet …
    const drive = slot.show('a');                     // … og Drive, før bilen er hentet
    expect(pending).toHaveLength(1);
    pending[0].ok('model-a');
    expect(await first).toBe('model-a');
    expect(await drive).toBe('model-a');
    expect(disposed).toEqual([]);
  });

  it('clear() takes the shown model away and drops a load in progress (a car without a model)', async () => {
    const { slot, pending, disposed } = t;
    const a = slot.show('a');
    pending[0].ok('model-a');
    await a;
    const b = slot.show('b');
    slot.clear();
    expect(disposed).toEqual(['model-a']);
    expect(slot.current).toBeNull();
    pending[1].ok('model-b');
    expect(await b).toBeNull();
    expect(disposed).toEqual(['model-a', 'model-b']);
  });

  it('pending is the key of the newest load while it runs, and null once it lands or is replaced', async () => {
    const { slot, pending } = t;
    expect(slot.pending).toBeNull();
    const a = slot.show('a');
    expect(slot.pending).toBe('a');
    pending[0].ok('model-a');
    await a;
    expect(slot.pending).toBeNull();
    slot.show('b');
    expect(slot.pending).toBe('b');
    slot.show('a');                                   // tilbage til den viste: b droppes
    expect(slot.pending).toBeNull();
  });

  it('passes the progress callback on to the loader', () => {
    const { slot, pending } = t;
    const seen = [];
    slot.show('a', (loaded, total) => seen.push([loaded, total]));
    pending[0].onProgress(10, 40);
    expect(seen).toEqual([[10, 40]]);
  });
});
