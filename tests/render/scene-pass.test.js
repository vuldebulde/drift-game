import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { createScenePass } from '../../src/render/scene-pass.js';

/** En falsk renderer, der husker hvert tegnekald og hvor det blev tegnet. */
function fakeRenderer() {
  const calls = [];
  let target = null;
  return {
    calls,
    setRenderTarget(t) { target = t; },
    render(scene, camera) { calls.push({ target, scene, camera }); },
  };
}

function setup(opts) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const pass = createScenePass(scene, camera, opts);
  const writeBuffer = new THREE.WebGLRenderTarget(4, 4), readBuffer = new THREE.WebGLRenderTarget(4, 4);
  return { scene, camera, pass, renderer: fakeRenderer(), writeBuffer, readBuffer };
}

describe('createScenePass', () => {
  it('draws the scene into its own multisampled buffer, then copies only the colour on', () => {
    const { scene, camera, pass, renderer, writeBuffer, readBuffer } = setup();
    pass.render(renderer, writeBuffer, readBuffer);
    expect(renderer.calls).toHaveLength(2);
    expect(renderer.calls[0]).toMatchObject({ target: pass.target, scene, camera });
    expect(renderer.calls[1].target).toBe(writeBuffer);
    expect(renderer.calls[1].scene).not.toBe(scene);           // kopien er en skærmfyldende flade
    expect(pass.needsSwap).toBe(true);
  });

  it('smooths edges with 4x MSAA unless told otherwise, in an HDR (half float) buffer', () => {
    expect(setup().pass.target.samples).toBe(4);
    expect(setup({ samples: 2 }).pass.target.samples).toBe(2);
    expect(setup().pass.target.texture.type).toBe(THREE.HalfFloatType);
  });

  it('keeps the depth of the scene drawing for the smoke to read', () => {
    const { pass } = setup();
    expect(pass.sceneDepth.value).toBeInstanceOf(THREE.DepthTexture);
    expect(pass.sceneDepth.value).toBe(pass.target.depthTexture);
  });

  it('follows the size of the picture', () => {
    const { pass } = setup();
    pass.setSize(300, 200);
    expect([pass.target.width, pass.target.height]).toEqual([300, 200]);
  });

  it('changes the MSAA level, rebuilding the buffer only when it actually changes', () => {
    const { pass } = setup();
    const dispose = vi.spyOn(pass.target, 'dispose');
    pass.setSamples(2);
    expect(pass.target.samples).toBe(2);
    expect(dispose).toHaveBeenCalledTimes(1);
    pass.setSamples(2);
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('copies straight to the screen when it is the last pass', () => {
    const { pass, renderer, writeBuffer, readBuffer } = setup();
    pass.renderToScreen = true;
    pass.render(renderer, writeBuffer, readBuffer);
    expect(renderer.calls[1].target).toBe(null);
  });
});
