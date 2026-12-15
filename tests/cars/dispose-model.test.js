import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { disposeModel } from '../../src/cars/dispose-model.js';

const spy = obj => { obj.dispose = vi.fn(obj.dispose.bind(obj)); return obj; };

describe('disposeModel', () => {
  it('frees every geometry, material and texture once, also when they are shared', () => {
    const map = spy(new THREE.Texture());
    const normal = spy(new THREE.Texture());
    const geo = spy(new THREE.BoxGeometry());
    const paint = spy(new THREE.MeshStandardMaterial({ map, normalMap: normal }));
    const glass = spy(new THREE.MeshPhysicalMaterial());
    const other = spy(new THREE.MeshStandardMaterial({ map }));   // samme tekstur igen

    const root = new THREE.Group();
    const body = new THREE.Mesh(geo, paint);
    const door = new THREE.Mesh(geo, paint);                     // samme geometri og materiale
    const window = new THREE.Mesh(spy(new THREE.PlaneGeometry()), [glass, other]);
    root.add(body);
    body.add(door, window);

    disposeModel(root);

    for (const d of [map, normal, geo, paint, glass, other, window.geometry]) expect(d.dispose).toHaveBeenCalledTimes(1);
  });

  it('leaves shared plate materials and their textures alone', () => {
    const map = spy(new THREE.Texture());
    map.userData.shared = true;
    const plate = spy(new THREE.MeshStandardMaterial({ map }));
    plate.userData.shared = true;
    const geo = spy(new THREE.PlaneGeometry());
    const root = new THREE.Group();
    root.add(new THREE.Mesh(geo, plate));
    disposeModel(root);
    expect(plate.dispose).not.toHaveBeenCalled();
    expect(map.dispose).not.toHaveBeenCalled();
    expect(geo.dispose).toHaveBeenCalledTimes(1);
  });

  it('takes the model out of the scene', () => {
    const scene = new THREE.Scene();
    const root = new THREE.Group();
    scene.add(root);
    disposeModel(root);
    expect(root.parent).toBeNull();
    expect(scene.children).toEqual([]);
  });
});
