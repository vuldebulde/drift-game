import { describe, it, expect } from 'vitest';
import { createFixedStepper } from '../../src/physics/fixed-step.js';

describe('createFixedStepper', () => {
  it('runs two 120 Hz steps in a 60 Hz frame and returns alpha in [0, 1)', () => {
    const stepper = createFixedStepper({ hz: 120, maxSteps: 8 });
    let calls = 0;
    const alpha = stepper.advance(1 / 60, () => calls++);
    expect(calls).toBe(2);
    expect(alpha).toBeGreaterThanOrEqual(0);
    expect(alpha).toBeLessThan(1);
  });

  it('keeps the remainder between frames', () => {
    const stepper = createFixedStepper({ hz: 120, maxSteps: 8 });
    let calls = 0;
    for (let i = 0; i < 144; i++) stepper.advance(1 / 144, () => calls++);   // 1 s at 144 fps
    expect(calls).toBeGreaterThanOrEqual(119);
    expect(calls).toBeLessThanOrEqual(120);
  });

  it('caps a huge frame (tab was hidden) at maxSteps and drops the rest', () => {
    const stepper = createFixedStepper({ hz: 120, maxSteps: 8 });
    let calls = 0;
    const alpha = stepper.advance(5, () => calls++);
    expect(calls).toBe(8);
    expect(alpha).toBe(0);
    calls = 0;
    stepper.advance(1 / 60, () => calls++);
    expect(calls).toBe(2);                     // the 5 s did not pile up
  });

  it('ignores negative or NaN frame times', () => {
    const stepper = createFixedStepper({ hz: 120, maxSteps: 8 });
    let calls = 0;
    expect(stepper.advance(-1, () => calls++)).toBe(0);
    expect(stepper.advance(NaN, () => calls++)).toBe(0);
    expect(calls).toBe(0);
  });
});
