// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { createMainMenu } from '../../src/ui/main-menu.js';
import { createGearButton } from '../../src/ui/gear-button.js';

let root, calls, menu;
const press = key => document.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true }));
const item = label => [...root.querySelectorAll('[data-item]')].find(b => b.dataset.item === label);
const current = () => root.querySelector('[data-current]')?.dataset.item;
const STATE = { money: 4200, carName: 'Toyota AE86 Sprinter Trueno', admin: false };

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  root = document.getElementById('root');
  calls = [];
  menu = createMainMenu(root, {
    onFreestyle: () => calls.push('freestyle'), onGarage: () => calls.push('garage'),
    onSettings: () => calls.push('settings'), onAdmin: () => calls.push('admin'),
  });
});

describe('createMainMenu', () => {
  it('is hidden until shown, then highlights Freestyle', () => {
    expect(menu.isOpen).toBe(false);
    menu.show(STATE);
    expect(menu.isOpen).toBe(true);
    expect(root.querySelector('h1').textContent).toBe('DRIFT');
    expect(current()).toBe('freestyle');
  });

  it('main menu: Enter with nothing focused starts Freestyle once', () => {
    menu.show(STATE);
    document.activeElement?.blur?.();
    press('Enter');
    expect(calls).toEqual(['freestyle']);
  });

  it('main menu: arrows skip the disabled Campaign, and Enter on Garage opens the garage once', () => {
    menu.show(STATE);
    press('ArrowDown');
    expect(current()).toBe('garage');
    press('ArrowDown');
    expect(current()).toBe('settings');
    press('ArrowUp');
    expect(current()).toBe('garage');
    press('Enter');
    expect(calls).toEqual(['garage']);
  });

  it('Campaign says Coming soon and cannot be pressed', () => {
    menu.show(STATE);
    expect(item('campaign').disabled).toBe(true);
    expect(item('campaign').textContent).toContain('Coming soon');
    item('campaign').click();
    expect(calls).toEqual([]);
  });

  it('main menu: shows Admin only for admins, the money and the car name', () => {
    menu.show(STATE);
    expect(item('admin').hidden).toBe(true);
    expect(root.textContent).toContain('$4,200');
    expect(root.textContent).toContain('Toyota AE86 Sprinter Trueno');
    menu.show({ ...STATE, admin: true, money: 1234567 });
    expect(item('admin').hidden).toBe(false);
    expect(root.textContent).toContain('$1,234,567');
    press('ArrowUp');                               // fra Freestyle rundt til den sidste: Admin
    expect(current()).toBe('admin');
  });

  it('clicking an item calls back, and a hidden menu ignores keys', () => {
    menu.show(STATE);
    item('settings').click();
    expect(calls).toEqual(['settings']);
    menu.hide();
    press('Enter');
    expect(calls).toEqual(['settings']);
    expect(menu.isOpen).toBe(false);
  });
});

describe('createGearButton', () => {
  it('gear button opens settings and can be hidden', () => {
    let clicks = 0;
    const gear = createGearButton(root, () => clicks++);
    const b = root.querySelector('button[aria-label="Settings"]');
    b.click();
    expect(clicks).toBe(1);
    gear.setVisible(false);
    expect(b.hidden).toBe(true);
    gear.setVisible(true);
    expect(b.hidden).toBe(false);
  });
});
