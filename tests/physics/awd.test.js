import { describe, it, expect } from 'vitest';
import { awdFrontShare } from '../../src/physics/awd.js';

// ATTESA-agtig fordeling: baghjulene først, og op til maxFront frem, når baghjulene drejer hurtigere end forhjulene.
const awd = { maxFront: 0.5, fullAtSlip: 0.1 };

describe('awdFrontShare', () => {
  it('sends nothing forward without awd (rear drive)', () => {
    expect(awdFrontShare(undefined, 30, 10)).toBe(0);
  });

  it('sends nothing forward while front and rear turn alike', () => {
    expect(awdFrontShare(awd, 20, 20)).toBe(0);
  });

  it('sends half of maxFront at half of fullAtSlip, and maxFront beyond it', () => {
    expect(awdFrontShare(awd, 21, 20)).toBeCloseTo(0.25, 9);
    expect(awdFrontShare(awd, 23, 20)).toBe(0.5);
  });

  it('sends nothing forward when the front turns faster (braking, lift-off)', () => {
    expect(awdFrontShare(awd, 18, 20)).toBe(0);
  });

  it('handles a standing start without dividing by zero', () => {
    expect(awdFrontShare(awd, 20, 0)).toBe(0.5);
    expect(awdFrontShare(awd, 0, 0)).toBe(0);
  });

  it('splits the same in reverse as forwards', () => {
    expect(awdFrontShare(awd, -22, -20)).toBe(0.5);
    expect(awdFrontShare(awd, -21, -20)).toBeCloseTo(0.25, 9);
  });

  it('lets go of the front wheels as the sideways G grows (openAtLateralG), so the car can still drift', () => {
    const attesa = { ...awd, openAtLateralG: 0.3 };
    expect(awdFrontShare(attesa, 23, 20, 0)).toBe(0.5);                 // ligeud: fuld deling
    expect(awdFrontShare(attesa, 23, 20, 0.15)).toBeCloseTo(0.25, 9);   // halvvejs
    expect(awdFrontShare(attesa, 23, 20, 0.3)).toBe(0);                 // på tværs: kun baghjulene
    expect(awdFrontShare(attesa, 23, 20, -0.6)).toBe(0);                // fortegnet tæller ikke
  });

  it('ignores the sideways G for a car without openAtLateralG', () => {
    expect(awdFrontShare(awd, 23, 20, 0.6)).toBe(0.5);
  });
});
