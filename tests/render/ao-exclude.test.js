import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { excludeFromAO } from '../../src/render/ao-exclude.js';

describe('excludeFromAO', () => {
  it('hides the given objects while GTAO draws its depth/normal picture, then shows them again', () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera();
    const pass = new GTAOPass(scene, camera, 4, 4);
    const smoke = new THREE.Mesh();
    const car = new THREE.Mesh();
    scene.add(smoke, car);

    excludeFromAO(pass, [smoke]);
    pass._overrideVisibility();
    expect(smoke.visible).toBe(false);
    expect(car.visible).toBe(true);
    pass._restoreVisibility();
    expect(smoke.visible).toBe(true);
  });

  it('leaves an object hidden that was already hidden', () => {
    const scene = new THREE.Scene();
    const pass = new GTAOPass(scene, new THREE.PerspectiveCamera(), 4, 4);
    const smoke = new THREE.Mesh();
    smoke.visible = false;
    scene.add(smoke);
    excludeFromAO(pass, [smoke]);
    pass._overrideVisibility();
    pass._restoreVisibility();
    expect(smoke.visible).toBe(false);
  });
});
