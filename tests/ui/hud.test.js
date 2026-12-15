// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createHud } from '../../src/ui/hud.js';
import { createPauseMenu } from '../../src/ui/pause-menu.js';

const VIEW = {
  comboPoints: 0, multiplier: 1, multiplierProgress: 0, comboFrac: 1,
  totalPoints: 0, money: 0, speedKmh: 0, gear: 1, rpmFrac: 0.2, fps: 60, qualityName: 'High',
};

let root, t, hud;
const $ = name => root.querySelector(`[data-hud="${name}"]`);
const show = (patch, dt = 50) => { t += dt; hud.update({ ...VIEW, ...patch }); };

beforeEach(() => {
  document.body.innerHTML = '<div id="hud"></div>';
  root = document.getElementById('hud');
  t = 0;
  hud = createHud(root, { now: () => t });
});

describe('createHud: combo', () => {
  it('shows the combo points in English number format', () => {
    show({ comboPoints: 12480 });
    expect($('combo-points').textContent).toBe('12,480');
    expect($('combo').dataset.state).toBe('live');
  });

  it('hides the combo block when there is no combo', () => {
    show({ comboPoints: 0 });
    expect($('combo').dataset.state).toBe('hidden');
  });

  it('shows the multiplier and how far it is to the next one', () => {
    show({ comboPoints: 3000, multiplier: 3, multiplierProgress: 0.5 });
    expect($('mult').textContent).toBe('×3');
    expect($('mult-progress').style.transform).toBe('scaleX(0.5)');
  });

  it('drains the combo timer bar as the drift pauses', () => {
    show({ comboPoints: 3000, comboFrac: 0.25 });
    expect($('combo-timer').style.transform).toBe('scaleX(0.25)');
  });

  it('pops a sticker for each trick, newest first, at most four', () => {
    hud.push({ type: 'trick', name: 'Big Angle', points: 1312 });
    show({ comboPoints: 2000 });
    const sticker = $('tricks').firstElementChild;
    expect(sticker.textContent).toContain('Big Angle');
    expect(sticker.textContent).toContain('+1,312');
    for (let i = 0; i < 5; i++) hud.push({ type: 'trick', name: `Wall Tap`, points: 100 + i });
    expect($('tricks').children.length).toBe(4);
    expect($('tricks').firstElementChild.textContent).toContain('+104');
  });

  it('removes trick stickers after a couple of seconds', () => {
    hud.push({ type: 'trick', name: 'Drift Change', points: 500 });
    show({ comboPoints: 900 }, 50);
    show({ comboPoints: 900 }, 2500);
    expect($('tricks').children.length).toBe(0);
  });

  it('shows "Combo lost" in the combo spot for a moment when the combo is lost, then hides', () => {
    show({ comboPoints: 4000 });
    hud.push({ type: 'lost', points: 4000 });
    show({ comboPoints: 0 });
    expect($('combo').dataset.state).toBe('lost');
    expect($('combo-note').textContent).toBe('Combo lost');
    show({ comboPoints: 0 }, 2000);
    expect($('combo').dataset.state).toBe('hidden');
  });

  it('shows the banked points when a combo is banked', () => {
    hud.push({ type: 'bank', points: 7226 });
    show({ comboPoints: 0 });
    expect($('combo').dataset.state).toBe('banked');
    expect($('combo-points').textContent).toBe('+7,226');
    expect($('combo-note').textContent).toBe('Banked');
  });

  it('a new drift replaces the lost/banked message straight away', () => {
    hud.push({ type: 'lost', points: 100 });
    show({ comboPoints: 0 });
    show({ comboPoints: 50 });
    expect($('combo').dataset.state).toBe('live');
  });

  it('bumps the multiplier badge when it goes up', () => {
    show({ comboPoints: 2100, multiplier: 2 });
    hud.push({ type: 'multiplier', value: 2, points: 0 });
    show({ comboPoints: 2100, multiplier: 2 });
    expect($('mult').classList.contains('bump')).toBe(true);
  });
});

describe('createHud: dashboard', () => {
  it('shows gear R for reverse, N for neutral, else the number', () => {
    show({ gear: -1 });
    expect($('gear').textContent).toBe('R');
    show({ gear: 0 });
    expect($('gear').textContent).toBe('N');
    show({ gear: 4 });
    expect($('gear').textContent).toBe('4');
  });

  it('marks the rev bar red above 90 %', () => {
    show({ rpmFrac: 0.95 });
    expect($('dash').classList.contains('redline')).toBe(true);
    show({ rpmFrac: 0.5 });
    expect($('dash').classList.contains('redline')).toBe(false);
  });

  it('fills the rev arc in proportion to the revs, capped at full', () => {
    const filled = () => Number($('revs').getAttribute('stroke-dasharray').split(' ')[0]);
    show({ rpmFrac: 0.5 });
    expect(filled()).toBeCloseTo(Math.PI * 120 * 0.5, 0);
    show({ rpmFrac: 1.4 });
    expect(filled()).toBeCloseTo(Math.PI * 120, 0);
    show({ rpmFrac: 0 });
    expect(filled()).toBe(0);
  });

  it('shows speed, total points and money', () => {
    show({ speedKmh: 127.4, totalPoints: 48210, money: 4821 });
    expect($('speed').textContent).toBe('127');
    expect($('total').textContent).toBe('48,210');
    expect($('money').textContent).toBe('$4,821');
  });

  it('updates the DOM at most 30 times a second', () => {
    show({ speedKmh: 100 }, 50);
    show({ speedKmh: 120 }, 10);
    expect($('speed').textContent).toBe('100');
    show({ speedKmh: 120 }, 30);
    expect($('speed').textContent).toBe('120');
  });

  it('shows fps and quality quietly', () => {
    show({ fps: 59.6, qualityName: 'Normal' });
    expect($('fps').textContent).toBe('60 fps, Normal');
  });
});

describe('createHud: errors', () => {
  it('shows a problem the player must act on, readable by screen readers', () => {
    expect($('error')).toBe(null);
    hud.showError('The car could not be loaded. Reload the page to try again.');
    expect($('error').textContent).toBe('The car could not be loaded. Reload the page to try again.');
    expect($('error').getAttribute('role')).toBe('alert');
  });

  it('replaces the message instead of stacking boxes', () => {
    hud.showError('First');
    hud.showError('Second');
    expect(root.querySelectorAll('[data-hud="error"]').length).toBe(1);
    expect($('error').textContent).toBe('Second');
  });
});

describe('createHud: visibility and notices', () => {
  it('hud can be hidden and shown', () => {
    hud.setVisible(false);
    expect(root.querySelector('.hud').hidden).toBe(true);
    hud.setVisible(true);
    expect(root.querySelector('.hud').hidden).toBe(false);
  });

  it('a notice shows at the top, is replaced by a newer one and disappears after 6 s', () => {
    vi.useFakeTimers();
    try {
      const notices = () => root.querySelectorAll('[data-hud="notice"]');
      hud.showNotice('First');
      hud.showNotice('Second');
      expect(notices()).toHaveLength(1);
      expect(notices()[0].textContent).toBe('Second');
      expect(notices()[0].hidden).toBe(false);
      expect(notices()[0].getAttribute('role')).toBe('status');
      vi.advanceTimersByTime(5900);
      expect(notices()[0].hidden).toBe(false);
      vi.advanceTimersByTime(200);
      expect(notices()[0].hidden).toBe(true);
      hud.setVisible(false);                        // også i garagen, hvor HUD'en er skjult
      hud.showNotice('In the garage');
      expect(notices()[0].hidden).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('createPauseMenu', () => {
  const settings = { assist: 'high', gearbox: 'auto', quality: 'auto', carDetail: 'auto', time: 'sunset', wet: false, sound: true, paint: null };
  let changes, menu;
  beforeEach(() => {
    changes = [];
    menu = createPauseMenu(root, { ...settings }, c => changes.push(c), { paints: ['Red', 'Blue'], credits: ['Car: test credit'] });
  });
  const button = (group, label) => [...root.querySelectorAll(`[data-group="${group}"] button`)].find(b => b.textContent === label);

  it('is closed until opened', () => {
    expect(menu.isOpen).toBe(false);
    expect(root.querySelector('[data-hud="menu"]').hidden).toBe(true);
    menu.open();
    expect(menu.isOpen).toBe(true);
    expect(root.querySelector('[data-hud="menu"]').hidden).toBe(false);
    menu.close();
    expect(menu.isOpen).toBe(false);
  });

  it('reports the new drift assist when "Low" is chosen', () => {
    menu.open();
    button('assist', 'Low').click();
    expect(changes).toEqual([{ assist: 'low' }]);
    expect(button('assist', 'Low').getAttribute('aria-pressed')).toBe('true');
    expect(button('assist', 'High').getAttribute('aria-pressed')).toBe('false');
  });

  it('offers Ultra between Auto and High, and Low after Fast', () => {
    menu.open();
    const labels = [...root.querySelectorAll('[data-group="quality"] button')].map(b => b.textContent);
    expect(labels).toEqual(['Auto', 'Ultra', 'High', 'Normal', 'Fast', 'Low']);
    button('quality', 'Low').click();
    expect(changes).toEqual([{ quality: 'low' }]);
  });

  it('explains the chosen graphics level under the buttons', () => {
    const hint = () => root.querySelector('[data-hint="quality"]').textContent;
    expect(hint()).toBe('Picks a level for this computer and steps down if the game stutters.');
    button('quality', 'Low').click();
    expect(hint()).toBe('For Chromebooks. Smoothest, but softer picture, no glow or soft shadows.');
  });

  it('shows the saved level’s explanation straight away', () => {
    root.innerHTML = '';
    createPauseMenu(root, { ...settings, quality: 'low' }, () => {}, { paints: ['Red'] });
    expect(root.querySelector('[data-hint="quality"]').textContent).toMatch(/^For Chromebooks\./);
  });

  it('has a Car detail row after Graphics with Auto, High and Light, each explained', () => {
    const rows = [...root.querySelectorAll('[data-group]')].map(r => r.dataset.group);
    expect(rows.indexOf('carDetail')).toBe(rows.indexOf('quality') + 1);
    expect(root.querySelector('[data-group="carDetail"] .menu-label').textContent).toBe('Car detail');
    const labels = [...root.querySelectorAll('[data-group="carDetail"] button')].map(b => b.textContent);
    expect(labels).toEqual(['Auto', 'High', 'Light']);
    const hint = () => root.querySelector('[data-hint="carDetail"]').textContent;
    expect(hint()).toBe('Picks Light on slower computers and High on faster ones.');
    button('carDetail', 'High').click();
    expect(hint()).toBe('Sharpest cars up close. Bigger downloads and harder on weak laptops.');
    button('carDetail', 'Light').click();
    expect(hint()).toBe('Loads fast and runs smooth on Chromebooks. A little less detail up close.');
    expect(changes).toEqual([{ carDetail: 'high' }, { carDetail: 'light' }]);
  });

  it('covers gearbox, quality, time, asphalt, paint and sound', () => {
    menu.open();
    button('gearbox', 'Manual').click();
    button('quality', 'Fast').click();
    button('time', 'Night').click();
    button('wet', 'Wet').click();
    button('paint', 'Blue').click();
    button('sound', 'Off').click();
    expect(changes).toEqual([
      { gearbox: 'manual' }, { quality: 'fast' }, { time: 'night' }, { wet: true }, { paint: 'Blue' }, { sound: false },
    ]);
  });

  it('marks the saved settings as chosen when it opens', () => {
    expect(button('time', 'Sunset').getAttribute('aria-pressed')).toBe('true');
    expect(button('wet', 'Dry').getAttribute('aria-pressed')).toBe('true');
  });

  it('with no saved paint, marks the first paint (the car’s own colour)', () => {
    expect(button('paint', 'Red').getAttribute('aria-pressed')).toBe('true');
  });

  it('lists the keys and the credits', () => {
    const text = root.querySelector('[data-hud="menu"]').textContent;
    expect(text).toContain('Handbrake');
    expect(text).toContain('Car: test credit');
  });

  it('pause menu: Garage and Main menu buttons call back', () => {
    root.innerHTML = '';
    const calls = [];
    const m = createPauseMenu(root, { ...settings }, () => {}, {
      paints: ['Red'], onGarage: () => calls.push('garage'), onMainMenu: () => calls.push('menu'),
    });
    m.open();
    const byText = text => [...root.querySelectorAll('button')].find(b => b.textContent === text);
    byText('Garage').click();
    byText('Main menu').click();
    expect(calls).toEqual(['garage', 'menu']);
  });

  it('pause menu: setPaints swaps the paint buttons for the new car and marks its paint', () => {
    menu.setPaints(['White', 'Black'], 'Black');
    const labels = [...root.querySelectorAll('[data-group="paint"] button')].map(b => b.textContent);
    expect(labels).toEqual(['White', 'Black']);
    expect(button('paint', 'Black').getAttribute('aria-pressed')).toBe('true');
    button('paint', 'White').click();
    expect(changes).toEqual([{ paint: 'White' }]);
  });

  it('toggle opens and closes', () => {
    menu.toggle();
    expect(menu.isOpen).toBe(true);
    menu.toggle();
    expect(menu.isOpen).toBe(false);
  });
});
