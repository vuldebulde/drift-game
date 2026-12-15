import { describe, it, expect } from 'vitest';
import { CAR_CONCEPT } from '../../src/cars/car-concept.js';
import { DRIVABLE } from '../../src/cars/index.js';
import { SUPRA_A80 } from '../../src/cars/supra-a80.js';
import { CATALOG } from '../../src/cars/catalog.js';
import { existsSync } from 'node:fs';
import { readFileSync } from 'node:fs';
import { decodeWav } from '../../scripts/engine-sound/wav.js';

function numbersIn(value, path = 'physics', out = []) {
  if (typeof value === 'number') out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => numbersIn(v, `${path}[${i}]`, out));
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) numbersIn(v, `${path}.${k}`, out);
  return out;
}

/** Motorens moment ved `rpm` – lineært mellem kurvens punkter, som i drivetrain.js. */
function torqueAt(curve, rpm) {
  if (rpm <= curve[0][0]) return curve[0][1];
  for (let i = 1; i < curve.length; i++) {
    const [r0, t0] = curve[i - 1], [r1, t1] = curve[i];
    if (rpm <= r1) return t0 + (t1 - t0) * (rpm - r0) / (r1 - r0);
  }
  return curve.at(-1)[1];
}

describe.each([CAR_CONCEPT, ...Object.values(DRIVABLE)])('$name', car => {
  const p = car.physics;

  // Op til 58 %: den rigtige Shelby GT500 har ca. 57 % på forakslen (den tunge V8 med kompressor sidder foran).
  it('puts 45-58 % of the weight on the front axle at rest', () => {
    const frac = (p.wheelbase - p.frontAxleToCg) / p.wheelbase;
    expect(frac).toBeGreaterThanOrEqual(0.45);
    expect(frac).toBeLessThanOrEqual(0.58);
  });

  it('has only finite, positive numbers in its physics', () => {
    const nums = numbersIn(p);
    expect(nums.length).toBeGreaterThan(40);
    for (const [path, v] of nums) {
      expect(Number.isFinite(v), path).toBe(true);
      expect(v, path).toBeGreaterThan(0);
    }
  });

  it('has a torque curve sorted by rpm', () => {
    const rpms = p.engine.torqueCurve.map(([rpm]) => rpm);
    expect(rpms).toEqual([...rpms].sort((a, b) => a - b));
    expect(new Set(rpms).size).toBe(rpms.length);
  });

  it('credits the model and names four wheel groups', () => {
    expect(car.credit).toMatch(/\(CC BY/);
    expect(Object.keys(car.model.wheelNodes).sort()).toEqual(['fl', 'fr', 'rl', 'rr']);
  });
});

describe('CAR_CONCEPT', () => {
  it('names the four wheel groups of the model', () => {
    expect(CAR_CONCEPT.model.wheelNodes).toEqual({ fl: 'WheelFrontL', fr: 'WheelFrontR', rl: 'WheelRearL', rr: 'WheelRearR' });
    expect(CAR_CONCEPT.name).toBe('Concept Car');
  });
});

describe('SUPRA_A80', () => {
  const p = SUPRA_A80.physics;

  it('makes about 280 PS (206 kW) at the top of its torque curve, like the Japanese 2JZ-GTE', () => {
    let peak = 0;
    for (let rpm = p.engine.idleRpm; rpm <= p.engine.redlineRpm; rpm += 25) {
      peak = Math.max(peak, torqueAt(p.engine.torqueCurve, rpm) * rpm * 2 * Math.PI / 60);
    }
    expect(peak / 1000).toBeGreaterThan(200);
    expect(peak / 1000).toBeLessThan(212);
  });

  it('runs out of first gear at about 70 km/h', () => {
    const wheelRpm = p.engine.redlineRpm / (p.gearbox.ratios[0] * p.gearbox.finalDrive);
    const kmh = wheelRpm * 2 * Math.PI / 60 * p.wheelRadius * 3.6;
    expect(kmh).toBeGreaterThan(64);
    expect(kmh).toBeLessThan(74);
  });

  it('splits its merged wheels by material and paints the carpaint material', () => {
    expect(SUPRA_A80.model.wheelParts.tire).toBe('rubber.002');
    expect(SUPRA_A80.model.paint.material).toBe('carpaint');
    expect(SUPRA_A80.model.paint.colors.length).toBeGreaterThanOrEqual(5);
  });

  describe('recorded engine', () => {
    const sound = SUPRA_A80.engineSound;
    const on = sound.loops.filter(l => l.load === 'on'), off = sound.loops.filter(l => l.load === 'off');

    it('credits the recording, which is free to use (CC0)', () => {
      expect(sound.url).toMatch(/assets\/sounds\/supra-a80\/engine\.wav$/);
      expect(sound.credit).toMatch(/editboy23.*CC0/);
    });

    it('has loops with and without throttle, each a real stretch of the file', () => {
      expect(on.length).toBeGreaterThanOrEqual(4);
      expect(off.length).toBeGreaterThanOrEqual(3);
      for (const l of sound.loops) expect(l.end - l.start).toBeGreaterThan(0.15);
    });

    it('covers the rev range, so redline needs at most 15 % pitch-up and idle hits the half-speed floor', () => {
      const top = Math.max(...on.map(l => l.rpm)), low = Math.min(...on.map(l => l.rpm));
      expect(top * 1.15).toBeGreaterThanOrEqual(p.engine.redlineRpm);
      expect(low).toBeLessThanOrEqual(2 * p.engine.idleRpm * 1.5);
      expect(Math.max(...off.map(l => l.rpm)) * 1.15).toBeGreaterThanOrEqual(p.engine.redlineRpm);
    });

    it('ships a sound file that holds every loop', () => {
      const wav = decodeWav(readFileSync(new URL('../../public/assets/sounds/supra-a80/engine.wav', import.meta.url)));
      const seconds = wav.channels[0].length / wav.sampleRate;
      expect(Math.max(...sound.loops.map(l => l.end))).toBeLessThanOrEqual(seconds + 1e-6);
    });
  });
});

/** Motorens største effekt i PS ud fra momentkurven (kW = Nm · o/min / 9549). */
const peakPs = curve => Math.max(...curve.map(([rpm, nm]) => (nm * rpm) / 9549)) * 1.3596;

describe.each(Object.values(DRIVABLE))('drivable: $name', car => {
  const entry = CATALOG.find(c => c.id === car.id);

  it('stands in the car list with the same name, power (±5 %) and weight (±3 %)', () => {
    expect(entry).toBeDefined();
    expect(car.name).toBe(entry.name);
    expect(Math.abs(peakPs(car.physics.engine.torqueCurve) / entry.powerHp - 1)).toBeLessThan(0.05);
    expect(Math.abs(car.physics.mass / entry.weightKg - 1)).toBeLessThan(0.03);
  });

  it('says where its plate is in exactly one way', () => {
    const plate = car.model.plate ?? {};
    const ways = ['materials', 'nodes', 'mounts'].filter(k => plate[k] !== undefined);
    expect(ways).toHaveLength(1);
    expect(plate[ways[0]].length).toBeGreaterThan(0);
  });

  it('has four-wheel drive exactly when the car list says awd', () => {
    expect(Boolean(car.physics.awd)).toBe(entry.drive === 'awd');
  });

  it('has a High and a Light model file', () => {
    for (const detail of ['high', 'light']) {
      const file = car.model.files[detail].replace(/^\//, 'public/');
      expect(existsSync(file), file).toBe(true);
    }
  });
});
