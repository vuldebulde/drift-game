// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { buildSettings } from '../../src/ui/settings-panel.js';
import { createSettingsMenu } from '../../src/ui/pause-menu.js';

const settings = { assist: 'high', gearbox: 'auto', quality: 'auto', carDetail: 'auto', time: 'sunset', wet: false, sound: true };
let root, changes;
const groups = () => [...root.querySelectorAll('[data-group]')].map(r => r.dataset.group);
const button = (group, label) => [...root.querySelectorAll(`[data-group="${group}"] button`)].find(b => b.textContent === label);
const press = key => document.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true }));
const flush = () => new Promise(r => setTimeout(r, 0));

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
  root = document.getElementById('root');
  changes = [];
});

describe('buildSettings', () => {
  it('settings panel: same rows and hints as before, and no Paint row without paints', () => {
    buildSettings(root, { ...settings }, c => changes.push(c));
    expect(groups()).toEqual(['assist', 'gearbox', 'quality', 'carDetail', 'time', 'wet', 'sound']);
    expect(root.querySelector('[data-hint="carDetail"]').textContent).toBe('Picks Light on slower computers and High on faster ones.');
    root.innerHTML = '';
    buildSettings(root, { ...settings, paint: 'Blue' }, c => changes.push(c), { paints: ['Red', 'Blue'] });
    expect(groups()).toEqual(['assist', 'gearbox', 'quality', 'carDetail', 'time', 'wet', 'paint', 'sound']);
    expect(button('paint', 'Blue').getAttribute('aria-pressed')).toBe('true');
  });

  it('settings panel: setValue marks a choice without calling back', () => {
    const panel = buildSettings(root, { ...settings, carDetail: 'light' }, c => changes.push(c));
    panel.setValue('carDetail', 'high');
    expect(button('carDetail', 'High').getAttribute('aria-pressed')).toBe('true');
    expect(button('carDetail', 'Light').getAttribute('aria-pressed')).toBe('false');
    expect(root.querySelector('[data-hint="carDetail"]').textContent).toMatch(/^Sharpest cars up close\./);
    expect(changes).toEqual([]);
    button('carDetail', 'High').click();            // allerede valgt: intet nyt
    button('carDetail', 'Light').click();           // kan vælges igen efter et fejlet skift
    expect(changes).toEqual([{ carDetail: 'light' }]);
  });

  it('setPaints with no paints removes the Paint row, and with paints brings it back', () => {
    const panel = buildSettings(root, { ...settings }, c => changes.push(c), { paints: ['Red'] });
    panel.setPaints([], null);
    expect(groups()).not.toContain('paint');
    panel.setPaints(['Grey', 'Black'], null);       // ingen gemt lak: bilens egen farve (den første)
    expect(groups()).toContain('paint');
    expect(button('paint', 'Grey').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('createSettingsMenu', () => {
  function open(onAdminCode = async text => text === 'open sesame') {
    const closed = [];
    const menu = createSettingsMenu(root, { ...settings }, c => changes.push(c), {
      credits: ['Car: test credit'], onAdminCode, onClose: () => closed.push(true),
    });
    menu.open();
    return { menu, closed };
  }

  it('is a Settings panel with Close, every row but Paint, the keys and the credits', () => {
    const { menu } = open();
    expect(menu.isOpen).toBe(true);
    expect(root.querySelector('h1').textContent).toBe('Settings');
    expect([...root.querySelectorAll('button')].some(b => b.textContent === 'Close')).toBe(true);
    expect(groups()).not.toContain('paint');
    expect(root.textContent).toContain('Handbrake');
    expect(root.textContent).toContain('Car: test credit');
    button('assist', 'Off').click();
    button('assist', 'Medium+').click();
    expect(changes).toEqual([{ assist: 'off' }, { assist: 'mediumPlus' }]);
  });

  it('settings menu: a right code says Admin is on, a wrong code says it is not right', async () => {
    const tried = [];
    open(async text => { tried.push(text); return text === 'open sesame'; });
    const field = root.querySelector('input[name="admin-code"]');
    const result = () => root.querySelector('[data-admin-result]').textContent;
    expect(root.querySelector('label[for="admin-code"]').textContent).toBe('Admin code');
    field.value = 'wrong';
    [...root.querySelectorAll('button')].find(b => b.textContent === 'Unlock').click();
    await flush();
    expect(result()).toBe('That code is not right.');
    field.value = 'open sesame';
    field.form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));   // Enter i feltet
    await flush();
    expect(result()).toBe('Admin is on. Find it in the main menu.');
    expect(field.value).toBe('');
    expect(tried).toEqual(['wrong', 'open sesame']);
  });

  it('settings menu: Escape closes it', () => {
    const { menu, closed } = open();
    press('Escape');
    expect(menu.isOpen).toBe(false);
    expect(closed).toEqual([true]);
    press('Escape');                                // lukket: intet sker
    expect(closed).toEqual([true]);
  });
});
