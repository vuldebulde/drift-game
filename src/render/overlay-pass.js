// Ting, der skal tegnes OVEN PÅ ambient occlusion – i dag dækrøgen.
//
// AO er "skygge i hjørner" på faste flader. Den regnes ud fra scenens dybde og ganges på hele billedet
// bagefter. Lå røgen allerede i billedet, blev bilens AO-skygger ganget oven på røgen foran den: røgen
// blev grå og kantet (AO regnes i halv opløsning). Derfor tegnes røgen i sit eget lag, efter AO.
//
// Composerens buffere har ingen dybde – scene-passet (scene-pass.js) gemmer scenens dybde i sin egen
// buffer. Røgen læser den som tekstur (`sceneDepth`) og laver testen selv: blødt, så pufferne ikke får
// hårde kanter, hvor de skærer asfalten eller bilen. Røgen tegner aldrig i den buffer, den læser dybden fra.
import { Pass } from 'three/addons/postprocessing/Pass.js';

export const OVERLAY_LAYER = 1;

/**
 * Et pass til composeren efter AO: tegner lag `layer` oven på billedet. `sceneDepth` er en uniform
 * ({ value: DepthTexture }) med scenens dybde, som overlay-materialerne deler.
 */
export function createOverlayPasses(scene, camera, { layer = OVERLAY_LAYER, sceneDepth }) {
  const enableLayer = o => { if (o.isLight) o.layers.enable(layer); };

  const overlay = new Pass();
  overlay.needsSwap = false;
  overlay.render = (renderer, writeBuffer, readBuffer) => {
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
      renderer.setRenderTarget(overlay.renderToScreen ? null : readBuffer);
      renderer.render(scene, camera);
    } finally {
      camera.layers.mask = mask;
      scene.background = background;
      renderer.autoClear = autoClear;
      renderer.shadowMap.autoUpdate = shadows;
      scene.matrixWorldAutoUpdate = matrices;
    }
  };

  return { overlay, sceneDepth, layer };
}
