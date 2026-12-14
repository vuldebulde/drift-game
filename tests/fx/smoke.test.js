import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createSmoke } from '../../src/fx/smoke.js';

/** Fast "tilfældighed", så testene altid giver det samme. */
const fixedRandom = () => 0.5;

function setup(maxParticles = 600) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 1000);
  camera.position.set(0, 2.6, -8.4);
  camera.lookAt(0, 0.5, 0);
  const smoke = createSmoke(scene, { maxParticles, camera, random: fixedRandom });
  const mesh = scene.children.find(o => o.isInstancedMesh);
  return { scene, camera, smoke, mesh };
}

const scaleOf = (mesh, i) => {
  const m = new THREE.Matrix4();
  mesh.getMatrixAt(i, m);
  return new THREE.Vector3().setFromMatrixScale(m).x;
};

describe('createSmoke', () => {
  it('draws one billboard per emitted puff', () => {
    const { smoke, mesh } = setup();
    smoke.emit(0, 0.3, 0, 0, 0, 3);
    smoke.update(1 / 60);
    expect(mesh.count).toBe(3);
  });

  it('turns a fractional amount into a whole number of puffs', () => {
    const { smoke, mesh } = setup();
    smoke.emit(0, 0.3, 0, 0, 0, 0.4);   // 0.4 < tilfældigt tal 0.5 → ingen
    smoke.emit(0, 0.3, 0, 0, 0, 1.6);   // 1 + (0.6 > 0.5 → 1 mere)
    smoke.update(1 / 60);
    expect(mesh.count).toBe(2);
  });

  it('grows the puffs and lets them drift with their start speed', () => {
    const { smoke, mesh } = setup();
    smoke.emit(0, 0.3, 0, 4, 0, 1);
    smoke.update(0.1);
    const early = scaleOf(mesh, 0);
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    const x1 = new THREE.Vector3().setFromMatrixPosition(m).x;
    smoke.update(1.0);
    expect(scaleOf(mesh, 0)).toBeGreaterThan(early * 2);
    mesh.getMatrixAt(0, m);
    expect(new THREE.Vector3().setFromMatrixPosition(m).x).toBeGreaterThan(x1);
  });

  it('is gone 3 s after the last puff', () => {
    const { smoke, mesh } = setup();
    smoke.emit(0, 0.3, 0, 0, 0, 5);
    smoke.update(1);
    expect(mesh.count).toBe(5);
    smoke.update(2.1);
    expect(mesh.count).toBe(0);
  });

  it('never holds more than maxParticles – the oldest give way', () => {
    const { smoke, mesh } = setup(10);
    smoke.emit(0, 0.3, 0, 0, 0, 8);
    smoke.update(1);
    smoke.emit(50, 0.3, 0, 0, 0, 8);
    smoke.update(1 / 60);
    expect(mesh.count).toBe(10);
    // de 8 nye er der alle sammen
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    let fresh = 0;
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m);
      if (p.setFromMatrixPosition(m).x > 40) fresh++;
    }
    expect(fresh).toBe(8);
  });

  it('draws far puffs before near ones (correct see-through order)', () => {
    const { smoke, mesh, camera } = setup();
    smoke.emit(0, 0.3, -5, 0, 0, 1);    // tæt på kameraet
    smoke.emit(0, 0.3, 20, 0, 0, 1);    // langt væk
    smoke.update(1 / 60);
    const m = new THREE.Matrix4(), p = new THREE.Vector3();
    const dist = i => { mesh.getMatrixAt(i, m); return p.setFromMatrixPosition(m).distanceTo(camera.position); };
    expect(dist(0)).toBeGreaterThan(dist(1));
  });

  it('keeps the puff above the road as it grows', () => {
    const { smoke, mesh } = setup();
    smoke.emit(0, 0.1, 0, 0, 0, 1);
    smoke.update(2);
    const m = new THREE.Matrix4();
    mesh.getMatrixAt(0, m);
    const y = new THREE.Vector3().setFromMatrixPosition(m).y;
    expect(y).toBeGreaterThanOrEqual(0.4 * scaleOf(mesh, 0));
  });
  it('is drawn in the overlay layer after AO and does its own soft depth test there', () => {
    const scene = new THREE.Scene();
    const sceneDepth = { value: null };
    createSmoke(scene, { overlay: { layer: 1, sceneDepth } });
    const mesh = scene.children.find(o => o.isInstancedMesh);
    expect(mesh.layers.mask).toBe(1 << 1);
    expect(mesh.material.depthTest).toBe(false);
    expect(mesh.material.uniforms.tSceneDepth).toBe(sceneDepth);   // samme objekt: følger med hvert billede
    expect(mesh.material.defines).toHaveProperty('SOFT_PARTICLES');
  });

  it('uses the normal depth test when there is no overlay', () => {
    const { mesh } = setup();
    expect(mesh.layers.mask).toBe(1);
    expect(mesh.material.depthTest).toBe(true);
    expect(mesh.material.defines ?? {}).not.toHaveProperty('SOFT_PARTICLES');
  });
});
