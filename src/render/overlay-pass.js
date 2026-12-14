// Ting, der skal tegnes OVEN PÅ ambient occlusion – i dag dækrøgen.
//
// AO er "skygge i hjørner" på faste flader. Den regnes ud fra scenens dybde og ganges på hele billedet
// bagefter. Lå røgen allerede i billedet, blev bilens AO-skygger ganget oven på røgen foran den: røgen
// blev grå og kantet (AO regnes i halv opløsning). Derfor tegnes røgen i sit eget lag, efter AO.
//
// Røgen har så ingen dybdebuffer at teste mod, for AO lægger billedet over i composerens anden buffer.
// I stedet læser røgen scenens dybde som tekstur (`sceneDepth`) og laver testen selv – blødt, så
// pufferne ikke får hårde kanter, hvor de skærer asfalten eller bilen.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

export const OVERLAY_LAYER = 1;

/**
 * To passes til composeren: `tap` lige efter scenen er tegnet (husker hvor dybden er), og `overlay`
 * efter AO (tegner lag `layer`). `sceneDepth` er en uniform ({ value: DepthTexture }), som overlay-
 * materialerne deler. Composerens render targets skal have en DepthTexture.
 */
export function createOverlayPasses(scene, camera, { layer = OVERLAY_LAYER } = {}) {
  const sceneDepth = { value: null };
  let depthTarget = null;

  const tap = new Pass();
  tap.needsSwap = false;
  tap.render = (renderer, writeBuffer, readBuffer) => {
    depthTarget = readBuffer;
    sceneDepth.value = readBuffer.depthTexture;
  };

  const copyMaterial = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
    vertexShader: CopyShader.vertexShader,
    fragmentShader: CopyShader.fragmentShader,
    blending: THREE.NoBlending, depthTest: false, depthWrite: false,
  });
  const copyQuad = new FullScreenQuad(copyMaterial);
  const enableLayer = o => { if (o.isLight) o.layers.enable(layer); };

  const overlay = new Pass();
  overlay.render = (renderer, writeBuffer, readBuffer) => {
    // Røgen læser dybden fra depthTarget – den må ikke samtidig tegne i den (en "feedback loop").
    // Når intet pass har flyttet billedet siden scenen (AO slået fra), kopieres det først over.
    let target = readBuffer;
    overlay.needsSwap = readBuffer === depthTarget;
    if (overlay.needsSwap) {
      copyMaterial.uniforms.tDiffuse.value = readBuffer.texture;
      renderer.setRenderTarget(overlay.renderToScreen ? null : writeBuffer);
      copyQuad.render(renderer);
      target = writeBuffer;
    }

    // three tæller kun lys med, der er i et lag, kameraet ser – lysene skal også være i røgens lag.
    scene.traverseVisible(enableLayer);

    const mask = camera.layers.mask, background = scene.background, autoClear = renderer.autoClear;
    const shadows = renderer.shadowMap.autoUpdate, matrices = scene.matrixWorldAutoUpdate;
    camera.layers.set(layer);
    scene.background = null;                 // himlen er allerede tegnet
    renderer.autoClear = false;              // tegn oven på billedet
    renderer.shadowMap.autoUpdate = false;   // skyggekortene er lavet i dette billede
    scene.matrixWorldAutoUpdate = false;     // – og alle placeringer er regnet ud
    try {
      renderer.setRenderTarget(overlay.renderToScreen ? null : target);
      renderer.render(scene, camera);
    } finally {
      camera.layers.mask = mask;
      scene.background = background;
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = shadows;
      scene.matrixWorldAutoUpdate = matrices;
    }
  };

  return { tap, overlay, sceneDepth, layer };
}
