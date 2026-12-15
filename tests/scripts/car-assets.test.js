// Tjekker bil-scriptets færdige filer: budgetterne for High og Light, og at hjul og lak har overlevet.
import { describe, it, expect, beforeAll } from 'vitest';
import { NodeIO, ImageUtils } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { DRIVABLE } from '../../src/cars/index.js';

const LIMITS = { high: { triangles: 150000, texture: 2048 }, light: { triangles: 50000, texture: 1024 } };
const CARS = [
  { id: 'ae86-trueno', nodes: ['FL_Wheel', 'FR_Wheel', 'RL_Wheel', 'RR_Wheel', 'FL_Caliper', 'RR_Caliper'], paint: 'Primary', plate: 'LicensePlate' },
  { id: 'chaser-jzx100', nodes: [], paint: 'Meshesdoor1Mtl' },
  { id: 'rx7-fd', nodes: [], paint: 'Material.007' },
  { id: 'skyline-r34', nodes: [], paint: 'Material.001' },
  { id: 'supra-a80', nodes: [], paint: 'carpaint', plate: 'numberplate' },
  { id: 'mx5-na', nodes: [], paint: 'Material.002' },
  { id: '180sx', nodes: [], paint: 'body_paint', plate: 'number_tex' },
  { id: 'm3-e30', nodes: [], paint: 'BMW_E30_M3_PAINT' },
  { id: 'rx7-fc', nodes: ['text RedSuns', 'list'], paint: 'body', plate: 'numberplate' },
  { id: 'sc300', nodes: [], paint: 'Material.002' },
  { id: 'm3-e36', nodes: ['Object_18'], paint: 'CarPaint' },
  { id: 's13', nodes: [], paint: 'CarPaint', plate: 'Plate' },
  { id: 's14', nodes: ['Object_40', 'Object_43'], paint: 'Material.003', plate: 'Material.020' },
  { id: 'mustang-gt500', nodes: [], paint: 'carpaint' },
];

let io;
beforeAll(async () => {
  io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule() });
});

async function stats(id, variant) {
  const doc = await io.read(`public/assets/cars/${id}/${id}-${variant}.glb`);
  const root = doc.getRoot();
  // Trekanterne, som de tegnes: et mesh, der bruges af flere noder (fx fire ens hjul), tælles hver gang.
  let triangles = 0;
  for (const node of root.listNodes()) {
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      triangles += (prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION').getCount()) / 3;
    }
  }
  const sizes = root.listTextures().map(t => ImageUtils.getSize(t.getImage(), t.getMimeType()) ?? [0, 0]);
  return {
    triangles,
    largest: Math.max(0, ...sizes.flat()),
    nodes: new Set(root.listNodes().map(n => n.getName())),
    materials: new Set(root.listMaterials().map(m => m.getName())),
  };
}

describe.each(CARS)('$id', car => {
  for (const variant of ['high', 'light']) {
    it(`${variant}: at most ${LIMITS[variant].triangles} triangles and ${LIMITS[variant].texture} px textures`, async () => {
      const s = await stats(car.id, variant);
      expect(s.triangles).toBeLessThanOrEqual(LIMITS[variant].triangles);
      expect(s.largest).toBeLessThanOrEqual(LIMITS[variant].texture);
    });

    it(`${variant}: keeps its wheel nodes, paint material and plate material`, async () => {
      const s = await stats(car.id, variant);
      for (const name of car.nodes) expect(s.nodes.has(name), name).toBe(true);
      expect(s.materials.has(car.paint), car.paint).toBe(true);
      if (car.plate) expect(s.materials.has(car.plate), car.plate).toBe(true);
    });

    it(`${variant}: has every material the car file names (paint, wheels, plate, glass, tweaks)`, async () => {
      const def = DRIVABLE[car.id];
      if (!def) return;
      const m = def.model;
      const named = [
        m.paint?.material, m.wheelParts?.tire, m.wheelParts?.spin, m.wheelParts?.steer,
        m.plate?.materials, m.glassMaterials, Object.keys(m.materialTweaks ?? {}),
      ].flat(2).filter(Boolean);
      const s = await stats(car.id, variant);
      for (const name of named) expect(s.materials.has(name), name).toBe(true);
    });
  }
});
