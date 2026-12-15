// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { createLoadingBar } from '../../src/ui/loading-bar.js';

let root;
beforeEach(() => {
  document.body.innerHTML = '';
  root = document.createElement('div');
  document.body.append(root);
});

describe('createLoadingBar', () => {
  it('loading bar: shows while something loads, shows percent, waves when the size is unknown, hides when all are done', () => {
    const bar = createLoadingBar(root);
    const box = root.querySelector('[data-hud="loading"]');
    expect(box.hidden).toBe(true);

    const car = bar.track('Loading Toyota Supra (A80)');
    expect(box.hidden).toBe(false);
    expect(box.textContent).toContain('Loading Toyota Supra (A80)');

    car.progress(42, 100);
    expect(box.querySelector('[data-percent]').textContent).toBe('42%');
    expect(box.querySelector('[data-fill]').style.width).toBe('42%');
    expect(box.hasAttribute('data-wave')).toBe(false);
    expect(box.getAttribute('aria-valuenow')).toBe('42');

    const sky = bar.track('Loading the sky');
    sky.progress(1000, 0);                             // ukendt størrelse
    expect(box.textContent).toContain('Loading Toyota Supra (A80)');   // den ældste vises først

    car.done();
    expect(box.hidden).toBe(false);                    // himlen hentes stadig
    expect(box.textContent).toContain('Loading the sky');
    expect(box.hasAttribute('data-wave')).toBe(true);
    expect(box.querySelector('[data-percent]').textContent).toBe('');
    expect(box.hasAttribute('aria-valuenow')).toBe(false);

    sky.done();
    expect(box.hidden).toBe(true);
    sky.done();                                        // to gange done er ufarligt
    expect(box.hidden).toBe(true);
  });

  it('loading bar: never shows more than 100 %', () => {
    const bar = createLoadingBar(root);
    bar.track('Loading the sky').progress(150, 100);
    expect(root.querySelector('[data-percent]').textContent).toBe('100%');
  });
});
