// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { createAdminPanel } from '../../src/ui/admin-panel.js';

let root, calls, panel;
const byText = text => [...root.querySelectorAll('button')].find(b => b.textContent === text);
const press = key => document.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true }));
const field = () => root.querySelector('input[name="admin-money"]');
const setMoney = text => { field().value = text; byText('Set').click(); };

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  root = document.getElementById('root');
  calls = [];
  panel = createAdminPanel(root, {
    onSetMoney: n => calls.push(['money', n]), onUnlockAll: () => calls.push(['unlock']),
    onLeave: () => calls.push(['leave']), onClose: () => calls.push(['close']),
  });
  panel.show({ money: 4200 });
});

describe('createAdminPanel', () => {
  it('is an Admin panel that shows the money', () => {
    expect(panel.isOpen).toBe(true);
    expect(root.querySelector('h1').textContent).toBe('Admin');
    expect(root.textContent).toContain('$4,200');
    expect(root.querySelector('label[for="admin-money"]').textContent).toBe('Money');
  });

  it('sets the typed money, clamped, and refuses text that is not a number', () => {
    setMoney('50,000');
    setMoney('99999999');
    expect(calls).toEqual([['money', 50000], ['money', 10_000_000]]);
    setMoney('abc');
    expect(calls).toHaveLength(2);
    expect(root.querySelector('[data-admin-money-result]').textContent).toBe('Type a number, like 50000.');
  });

  it('quick buttons add to the money shown, capped at the maximum', () => {
    byText('+$10,000').click();
    panel.show({ money: 9_950_000 });
    byText('+$100,000').click();
    byText('+$1,000,000').click();
    expect(calls).toEqual([['money', 14200], ['money', 10_000_000], ['money', 10_000_000]]);
  });

  it('unlock all and leave admin call back', () => {
    byText('Unlock all cars').click();
    expect(root.querySelector('[data-admin-result]').textContent).toBe('All cars are yours.');
    byText('Leave admin').click();
    expect(calls).toEqual([['unlock'], ['leave']]);
  });

  it('Escape closes the panel, and so does Close', () => {
    press('Escape');
    expect(panel.isOpen).toBe(false);
    expect(calls).toEqual([['close']]);
    panel.show({ money: 1 });
    byText('Close').click();
    expect(panel.isOpen).toBe(false);
    expect(calls).toEqual([['close'], ['close']]);
  });
});
