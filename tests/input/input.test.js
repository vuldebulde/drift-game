import { describe, it, expect } from 'vitest';
import { createInput, smoothSteer, speedSteerFactor } from '../../src/input/input.js';

const DT = 1 / 60;

function send(target, type, code, extra = {}) {
  const e = new Event(type);
  Object.assign(e, { code, repeat: false, ...extra });
  target.dispatchEvent(e);
}
const down = (t, code, extra) => send(t, 'keydown', code, extra);
const up = (t, code) => send(t, 'keyup', code);

function setup(pads = () => []) {
  const target = new EventTarget();
  const doc = new EventTarget();
  doc.visibilityState = 'visible';
  const input = createInput(target, { gamepads: pads, doc, steerRate: 3, centerRate: 5 });
  return { target, doc, input };
}
const pollFor = (input, seconds) => {
  let c;
  for (let t = 0; t < seconds - 1e-9; t += DT) c = input.poll(DT);
  return c;
};

describe('keyboard', () => {
  it('W and ArrowUp give full throttle', () => {
    for (const code of ['KeyW', 'ArrowUp']) {
      const { target, input } = setup();
      down(target, code);
      expect(input.poll(DT).throttle).toBe(1);
      up(target, code);
      expect(input.poll(DT).throttle).toBe(0);
    }
  });

  it('S and ArrowDown brake', () => {
    const { target, input } = setup();
    down(target, 'ArrowDown');
    expect(input.poll(DT).brake).toBe(1);
  });

  it('A steers left (+), D steers right (−), both together cancel', () => {
    const { target, input } = setup();
    down(target, 'KeyA');
    expect(pollFor(input, 1).steer).toBe(1);
    down(target, 'KeyD');
    expect(pollFor(input, 1).steer).toBe(0);
    up(target, 'KeyA');
    expect(pollFor(input, 1).steer).toBe(-1);
  });

  it('Space is the handbrake', () => {
    const { target, input } = setup();
    down(target, 'Space');
    expect(input.poll(DT).handbrake).toBe(1);
  });

  it('Q/E shift only on the frame the key goes down', () => {
    const { target, input } = setup();
    down(target, 'KeyE');
    expect(input.poll(DT).shiftUp).toBe(true);
    expect(input.poll(DT).shiftUp).toBe(false);          // stadig holdt nede
    down(target, 'KeyE', { repeat: true });              // tastaturets auto-gentagelse
    expect(input.poll(DT).shiftUp).toBe(false);
    down(target, 'KeyQ');
    const c = input.poll(DT);
    expect(c.shiftDown).toBe(true);
    expect(c.shiftUp).toBe(false);
  });

  it('C, R and Escape are one-shot actions', () => {
    const { target, input } = setup();
    down(target, 'KeyC'); down(target, 'KeyR'); down(target, 'Escape');
    expect(input.poll(DT)).toMatchObject({ cameraToggle: true, reset: true, pause: true });
    expect(input.poll(DT)).toMatchObject({ cameraToggle: false, reset: false, pause: false });
  });

  it('releaseAll on blur: a held key stops counting when the window loses focus', () => {
    const { target, input } = setup();
    down(target, 'KeyW'); down(target, 'KeyA');
    pollFor(input, 0.5);
    send(target, 'blur');
    const c = input.poll(DT);
    expect(c.throttle).toBe(0);
    expect(pollFor(input, 1).steer).toBe(0);
  });

  it('releaseAll when the tab is hidden', () => {
    const { target, doc, input } = setup();
    down(target, 'KeyW');
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    expect(input.poll(DT).throttle).toBe(0);
  });

  it('onFirstInteraction fires once, on the first key or click', () => {
    const { target, input } = setup();
    let n = 0;
    input.onFirstInteraction(() => n++);
    down(target, 'KeyW');
    send(target, 'pointerdown');
    down(target, 'KeyA');
    expect(n).toBe(1);
  });
});

describe('smoothSteer', () => {
  it('reaches the target without overshooting', () => {
    expect(smoothSteer(0.95, 1, 0.1, 3, 5)).toBe(1);
    expect(smoothSteer(-0.95, -1, 0.1, 3, 5)).toBe(-1);
  });

  it('uses centerRate on the way back to 0', () => {
    expect(smoothSteer(1, 0, 0.1, 3, 5)).toBeCloseTo(0.5, 12);
    expect(smoothSteer(0.5, 1, 0.1, 3, 5)).toBeCloseTo(0.8, 12);
  });

  it('1 s at rate 3.0 from 0 towards 1 gives 1', () => {
    let s = 0;
    for (let i = 0; i < 60; i++) s = smoothSteer(s, 1, DT, 3, 5);
    expect(s).toBe(1);
  });
});

describe('speedSteerFactor', () => {
  it('gives full lock at rest and less steering the faster the car goes', () => {
    expect(speedSteerFactor(0)).toBe(1);
    let prev = 1;
    for (let kmh = 10; kmh <= 200; kmh += 10) {
      const f = speedSteerFactor(kmh / 3.6);
      expect(f).toBeLessThan(prev);
      prev = f;
    }
    const at100 = speedSteerFactor(100 / 3.6);
    expect(at100).toBeGreaterThan(0.2);
    expect(at100).toBeLessThan(0.35);
  });
});

describe('gamepad', () => {
  const pad = (o = {}) => {
    const buttons = Array.from({ length: 16 }, () => ({ pressed: false, value: 0 }));
    for (const [i, v] of Object.entries(o.buttons ?? {})) buttons[i] = { pressed: v > 0.5, value: v };
    return { connected: o.connected ?? true, axes: o.axes ?? [0, 0, 0, 0], buttons };
  };

  it('ignores stick movement inside the 0.12 dead zone', () => {
    const { input } = setup(() => [pad({ axes: [0.1, 0, 0, 0] })]);
    expect(input.poll(DT).steer).toBe(0);
  });

  it('stick left steers left (+) at once, RT is throttle, LT brake, button 0 handbrake', () => {
    const { input } = setup(() => [null, pad({ axes: [-1, 0, 0, 0], buttons: { 7: 0.7, 6: 0.4, 0: 1 } })]);
    expect(input.poll(DT)).toMatchObject({ steer: 1, throttle: 0.7, brake: 0.4, handbrake: 1 });
  });

  it('a disconnected controller gives no input', () => {
    const { input } = setup(() => [pad({ connected: false, axes: [-1, 0, 0, 0], buttons: { 7: 1, 0: 1 } })]);
    expect(input.poll(DT)).toMatchObject({ steer: 0, throttle: 0, brake: 0, handbrake: 0 });
  });

  it('bumpers shift once per press', () => {
    let rb = 1;
    const { input } = setup(() => [pad({ buttons: { 5: rb } })]);
    expect(input.poll(DT).shiftUp).toBe(true);
    expect(input.poll(DT).shiftUp).toBe(false);
    rb = 0; input.poll(DT); rb = 1;
    expect(input.poll(DT).shiftUp).toBe(true);
  });
});

describe('active and steering rates (menus and car changes)', () => {
  it('ignores keys while inactive: no held keys, no preventDefault, no pause edge on activation', () => {
    const { target, input } = setup();
    input.setActive(false);
    let prevented = 0;
    down(target, 'KeyW', { preventDefault: () => prevented++ });
    down(target, 'Escape', { preventDefault: () => prevented++ });
    down(target, 'Space', { preventDefault: () => prevented++ });
    expect(input.poll(DT).throttle).toBe(0);
    expect(prevented).toBe(0);
    input.setActive(true);
    const c = input.poll(DT);
    expect(c.pause).toBe(false);
    expect(c.throttle).toBe(0);
    expect(c.handbrake).toBe(0);
    down(target, 'KeyW');
    expect(input.poll(DT).throttle).toBe(1);
  });

  it('lets go of every key when it is switched off, so nothing hangs when driving starts again', () => {
    const { target, input } = setup();
    down(target, 'KeyW');
    down(target, 'KeyA');
    pollFor(input, 0.2);
    input.setActive(false);
    input.setActive(true);
    const c = input.poll(DT);
    expect(c.throttle).toBe(0);
    expect(c.steer).toBe(0);
  });

  it('uses new steering rates after setSteerRates', () => {
    const { target, input } = setup();
    input.setSteerRates(6, 10);
    down(target, 'KeyA');
    expect(pollFor(input, 0.1)).toMatchObject({ steer: expect.closeTo(0.6, 2) });
  });
});
