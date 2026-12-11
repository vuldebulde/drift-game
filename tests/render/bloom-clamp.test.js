import { describe, it, expect } from 'vitest';
import { Vector2 } from 'three';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { clampBloomInput } from '../../src/render/bloom-clamp.js';

describe('clampBloomInput', () => {
  it('caps how bright one pixel can feed the glow in three.js r187 bloom', () => {
    const bloom = new UnrealBloomPass(new Vector2(64, 64), 0.3, 0.5, 1.5);
    clampBloomInput(bloom, 40);
    expect(bloom.materialHighPassFilter.fragmentShader).toContain('min( mix( outputColor, texel, alpha ), vec4( 40.0 ) )');
  });

  it('fails loudly if three.js changes the shader', () => {
    const fake = { materialHighPassFilter: { fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' } };
    expect(() => clampBloomInput(fake, 40)).toThrow(/bloom/i);
  });
});
