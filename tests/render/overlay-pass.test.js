import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { createOverlayPasses, OVERLAY_LAYER } from '../../src/render/overlay-pass.js';

/** En falsk renderer, der husker hvert tegnekald og tilstanden lige da. */
function fakeRenderer() {
  const calls = [];
  let target = null;
  return {
    calls,
    autoClear: true,
    shadowMap: { autoUpdate: true },
    setRenderTarget(t) { target = t; },
    render(scene, camera) {
      calls.push({
        target, scene, cameraMask: camera.layers.mask,
        autoClear: this.autoClear, shadowAuto: this.shadowMap.autoUpdate,
        background: scene.background ?? null,
        matrixAuto: scene.matrixWorldAutoUpdate,
      });
    },
  };
}

const target = () => {
  const rt = new THREE.WebGLRenderTarget(4, 4);
  rt.depthTexture = new THREE.DepthTexture(4, 4);
  return rt;
};

function setup() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x88aacc);
  const camera = new THREE.PerspectiveCamera();
  const passes = createOverlayPasses(scene, camera);
  return { scene, camera, passes, renderer: fakeRenderer(), A: target(), B: target() };
}

describe('createOverlayPasses', () => {
  it('exposes the scene depth of the buffer the scene was just drawn into', () => {
    const { passes, renderer, A, B } = setup();
    passes.tap.render(renderer, B, A);
    expect(passes.sceneDepth.value).toBe(A.depthTexture);
    passes.tap.render(renderer, A, B);
    expect(passes.sceneDepth.value).toBe(B.depthTexture);
  });

  it('draws only the overlay layer, then gives the camera its layers back', () => {
    const { camera, passes, renderer, A, B } = setup();
    passes.tap.render(renderer, B, A);
    passes.overlay.render(renderer, A, B);           // AO har flyttet billedet til B
    const draw = renderer.calls.at(-1);
    expect(draw.cameraMask).toBe(1 << OVERLAY_LAYER);
    expect(camera.layers.mask).toBe(1);
  });

  it('draws on top of the finished picture: no clearing, no sky, no new shadow maps', () => {
    const { scene, passes, renderer, A, B } = setup();
    const sky = scene.background;
    passes.tap.render(renderer, B, A);
    passes.overlay.render(renderer, A, B);
    const draw = renderer.calls.at(-1);
    expect(draw).toMatchObject({ autoClear: false, shadowAuto: false, background: null, matrixAuto: false });
    expect(renderer.autoClear).toBe(true);
    expect(renderer.shadowMap.autoUpdate).toBe(true);
    expect(scene.background).toBe(sky);
    expect(scene.matrixWorldAutoUpdate).toBe(true);
  });

  it('lets the scene lights shine on overlay objects, also lights inside groups', () => {
    const { scene, passes, renderer, A, B } = setup();
    const sun = new THREE.DirectionalLight();
    const lamp = new THREE.SpotLight();
    const lamps = new THREE.Group();
    lamps.add(lamp);
    scene.add(sun, lamps);
    passes.tap.render(renderer, B, A);
    passes.overlay.render(renderer, A, B);
    expect(sun.layers.isEnabled(OVERLAY_LAYER)).toBe(true);
    expect(lamp.layers.isEnabled(OVERLAY_LAYER)).toBe(true);
    expect(sun.layers.isEnabled(0)).toBe(true);      // stadig med i den almindelige scene
  });

  it('draws straight into the picture when an earlier pass already moved it off the depth buffer', () => {
    const { scene, passes, renderer, A, B } = setup();
    passes.tap.render(renderer, B, A);               // scenen tegnet i A (dybden er A's)
    passes.overlay.render(renderer, A, B);           // AO har lagt billedet i B
    expect(renderer.calls).toHaveLength(1);
    expect(renderer.calls[0]).toMatchObject({ target: B, scene });
    expect(passes.overlay.needsSwap).toBe(false);
  });

  it('copies the picture to the other buffer first when it still sits on the depth buffer (AO off)', () => {
    const { scene, passes, renderer, A, B } = setup();
    passes.tap.render(renderer, B, A);
    passes.overlay.render(renderer, B, A);           // ingen pass imellem: billedet er stadig i A
    expect(renderer.calls).toHaveLength(2);
    expect(renderer.calls[0].target).toBe(B);        // kopien
    expect(renderer.calls[0].scene).not.toBe(scene);
    expect(renderer.calls[1]).toMatchObject({ target: B, scene });
    expect(passes.overlay.needsSwap).toBe(true);
  });
});
