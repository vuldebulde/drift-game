import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { patchNoTile, applyNoTile } from '../../src/render/no-tile.js';

const standardFs = THREE.ShaderLib.standard.fragmentShader;

describe('patchNoTile', () => {
  const fs = patchNoTile(standardFs);

  it('samples colour, normal and roughness maps through the anti-tiling lookup', () => {
    expect(fs).toContain('textureNoTile( map, vMapUv )');
    expect(fs).toContain('textureNoTile( normalMap, vNormalMapUv )');
    expect(fs).toContain('textureNoTile( roughnessMap, vRoughnessMapUv )');
    expect(fs).not.toContain('texture2D( map, vMapUv )');
    expect(fs).not.toContain('texture2D( normalMap, vNormalMapUv )');   // begge grene (tangent- og objekt-rum)
    expect(fs).not.toContain('texture2D( roughnessMap, vRoughnessMapUv )');
  });

  it('defines the helper before main(), after the common chunk', () => {
    const helper = fs.indexOf('vec4 textureNoTile(');
    expect(helper).toBeGreaterThan(fs.indexOf('#include <common>'));
    expect(helper).toBeLessThan(fs.indexOf('void main'));
  });

  it('adds a large-scale brightness variation so the far road is not uniform', () => {
    expect(fs).toContain('noTileMacro(');
  });

  it('fades the normal map out with distance (its bumps made wave bands on the far road at low sun)', () => {
    expect(fs).toMatch(/mapN\.xy \*= normalScale;\s*mapN\.xy \*= noTileNormalFade\( vViewPosition \);/);
    expect(fs.indexOf('float noTileNormalFade(')).toBeLessThan(fs.indexOf('void main'));
  });

  it('fails loudly if three.js renames a chunk it relies on', () => {
    expect(() => patchNoTile(standardFs.replace('#include <map_fragment>', ''))).toThrow(/map_fragment/);
  });
});

describe('applyNoTile', () => {
  it('patches the material shader at compile time and gives it its own program cache key', () => {
    const m = new THREE.MeshStandardMaterial();
    applyNoTile(m);
    const shader = { fragmentShader: standardFs, vertexShader: '' };
    m.onBeforeCompile(shader);
    expect(shader.fragmentShader).toContain('textureNoTile(');
    expect(m.customProgramCacheKey()).not.toBe(new THREE.MeshStandardMaterial().customProgramCacheKey());
  });
});
