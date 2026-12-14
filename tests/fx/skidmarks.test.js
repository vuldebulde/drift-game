import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createSkidmarks, skidIntensity } from '../../src/fx/skidmarks.js';

const DEG = Math.PI / 180;
const wheel = (slipAngleDeg, slipRatio, load = 3000) => ({ slipAngle: slipAngleDeg * DEG, slipRatio, load });

/**
 * Læser de bånd-stykker, der faktisk tegnes: midten af start- og slutkanten for hver plads,
 * hvis pladsen har synlig gummi (intensitet > 0). 4 hjørner pr. stykke: start-v, start-h, slut-v, slut-h.
 */
function drawnSegments(scene) {
  const mesh = scene.children.find(o => o.isMesh);
  const pos = mesh.geometry.getAttribute('position');
  const skid = mesh.geometry.getAttribute('skid');
  const out = [];
  for (let v = 0; v < pos.count; v += 4) {
    if (skid.getX(v) <= 0 && skid.getX(v + 2) <= 0) continue;
    out.push({
      x0: (pos.getX(v) + pos.getX(v + 1)) / 2, z0: (pos.getZ(v) + pos.getZ(v + 1)) / 2,
      x1: (pos.getX(v + 2) + pos.getX(v + 3)) / 2, z1: (pos.getZ(v + 2) + pos.getZ(v + 3)) / 2,
    });
  }
  return out.sort((a, b) => a.x0 - b.x0);
}

describe('skidIntensity', () => {
  it('is 0 in normal driving', () => {
    expect(skidIntensity(wheel(2, 0.02))).toBe(0);
    expect(skidIntensity(wheel(-2, -0.02))).toBe(0);
  });

  it('is above 0.5 in a proper slide, either way', () => {
    expect(skidIntensity(wheel(25, 0))).toBeGreaterThan(0.5);
    expect(skidIntensity(wheel(-25, 0))).toBeGreaterThan(0.5);
  });

  it('counts wheelspin too, and never goes past 1', () => {
    expect(skidIntensity(wheel(0, 3))).toBeGreaterThan(0.5);
    expect(skidIntensity(wheel(60, 5))).toBeLessThanOrEqual(1);
  });

  it('is 0 for a wheel in the air', () => {
    expect(skidIntensity(wheel(25, 1, 0))).toBe(0);
  });
});

describe('createSkidmarks', () => {
  it('lays a 0.22 m band a centimetre above the road', () => {
    const scene = new THREE.Scene();
    const marks = createSkidmarks(scene, { maxSegments: 16 });
    marks.add(0, 0, 0, 1);
    marks.add(0, 1, 0, 1);
    const mesh = scene.children[0];
    const pos = mesh.geometry.getAttribute('position');
    const live = [0, 1, 2, 3].map(i => new THREE.Vector3().fromBufferAttribute(pos, i));
    expect(live[0].distanceTo(live[1])).toBeCloseTo(0.22, 5);
    for (const p of live) expect(p.y).toBeCloseTo(0.01, 5);
    expect(mesh.material.polygonOffset).toBe(true);
  });

  it('reuses the oldest segments when full', () => {
    const scene = new THREE.Scene();
    const marks = createSkidmarks(scene, { maxSegments: 4 });
    for (let x = 0; x <= 9; x++) marks.add(0, x, 0, 1);   // 9 stykker i en buffer med plads til 4
    const segs = drawnSegments(scene);
    expect(segs.length).toBeLessThanOrEqual(4);
    expect(marks.count).toBeLessThanOrEqual(4);
    expect(segs.map(s => Math.round(s.x0))).toEqual([5, 6, 7, 8]);   // de nyeste er tilbage
  });

  it('starts a new band after a gap instead of bridging it', () => {
    const scene = new THREE.Scene();
    const marks = createSkidmarks(scene, { maxSegments: 16 });
    marks.add(0, 0, 0, 1);
    marks.add(0, 1, 0, 1);
    marks.add(0, 2, 0, 0);      // hjulet griber igen i ét trin
    marks.add(0, 3, 0, 1);
    marks.add(0, 4, 0, 1);
    const segs = drawnSegments(scene);
    expect(segs.map(s => [Math.round(s.x0), Math.round(s.x1)])).toEqual([[0, 1], [3, 4]]);
  });

  it('starts a new band when the car jumps (reset)', () => {
    const scene = new THREE.Scene();
    const marks = createSkidmarks(scene, { maxSegments: 16 });
    marks.add(0, 0, 0, 1);
    marks.add(0, 1, 0, 1);
    marks.add(0, 40, 0, 1);     // bilen sat tilbage til start
    marks.add(0, 41, 0, 1);
    const segs = drawnSegments(scene);
    expect(segs.map(s => [Math.round(s.x0), Math.round(s.x1)])).toEqual([[0, 1], [40, 41]]);
  });

  it('keeps each wheel on its own band', () => {
    const scene = new THREE.Scene();
    const marks = createSkidmarks(scene, { maxSegments: 16 });
    marks.add(2, 0, 0.9, 1);
    marks.add(3, 0, -0.9, 1);
    marks.add(2, 1, 0.9, 1);
    marks.add(3, 1, -0.9, 1);
    const segs = drawnSegments(scene);
    expect(segs).toHaveLength(2);
    for (const s of segs) expect(s.z0).toBeCloseTo(s.z1, 5);   // ingen stykker på tværs mellem hjulene
  });

  it('fades out over 60 s', () => {
    const scene = new THREE.Scene();
    const marks = createSkidmarks(scene, { maxSegments: 16 });
    marks.add(0, 0, 0, 1);
    marks.add(0, 1, 0, 1);
    marks.update(59);
    expect(marks.count).toBe(1);
    marks.update(2);
    expect(marks.count).toBe(0);
  });
});
