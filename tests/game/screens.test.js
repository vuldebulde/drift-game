import { describe, it, expect } from 'vitest';
import { createScreens } from '../../src/game/screens.js';

function setup() {
  const log = [];
  const screen = name => ({
    enter: from => log.push(`enter ${name} from ${from}`),
    leave: to => log.push(`leave ${name} to ${to}`),
  });
  const screens = createScreens({ menu: screen('menu'), garage: screen('garage'), freestyle: screen('freestyle') });
  return { screens, log };
}

describe('createScreens', () => {
  it('screens: leaves the old screen before entering the new one, and ignores going to the same screen', () => {
    const { screens, log } = setup();
    expect(screens.current).toBeNull();
    screens.go('menu');
    expect(log).toEqual(['enter menu from null']);
    screens.go('garage');
    expect(log).toEqual(['enter menu from null', 'leave menu to garage', 'enter garage from menu']);
    expect(screens.current).toBe('garage');
    screens.go('garage');
    expect(log).toHaveLength(3);
  });

  it('screens: throws on an unknown screen', () => {
    const { screens, log } = setup();
    screens.go('menu');
    expect(() => screens.go('campaign')).toThrow(/campaign/);
    expect(screens.current).toBe('menu');
    expect(log).toEqual(['enter menu from null']);
  });

  it('screens: a screen whose enter() moves on to another screen ends there', () => {
    const log = [];
    const screens = createScreens({
      menu: { enter: () => log.push('enter menu'), leave: () => log.push('leave menu') },
      freestyle: { enter: () => { log.push('enter freestyle'); screens.go('menu'); }, leave: () => log.push('leave freestyle') },
    });
    screens.go('freestyle');                    // fx: bilen findes ikke, så Freestyle går tilbage til menuen
    expect(screens.current).toBe('menu');
    expect(log).toEqual(['enter freestyle', 'leave freestyle', 'enter menu']);
  });
});
