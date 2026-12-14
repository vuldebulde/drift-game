// Renderer + efterbehandling (GTAO, bloom, tone mapping) og kvalitetsniveauer.
// Overført fra grafiktesten (spike-showroom/scene.js), hvor valgene blev målt.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { renderSettings } from './quality.js';
import { clampBloomInput } from './bloom-clamp.js';
import { createOverlayPasses } from './overlay-pass.js';

/** Wrapper en pass' setSize, så den kører i en brøkdel af opløsningen. */
function scaleSetSize(pass, getScale) {
  const original = pass.setSize.bind(pass);
  pass.setSize = (w, h) => original(Math.max(1, Math.round(w * getScale())), Math.max(1, Math.round(h * getScale())));
}

export function createRenderer(parent) {
  // ?dpr=2 i adressen lader os teste Retina-opløsning på en almindelig skærm
  const deviceDpr = Number(new URLSearchParams(location.search).get('dpr')) || window.devicePixelRatio;
  const w = () => window.innerWidth;
  const h = () => window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: false }); // MSAA sker i composerens render target
  renderer.setPixelRatio(Math.min(deviceDpr, 2));
  renderer.setSize(w(), h());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  parent.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, w() / h(), 0.1, 3000);

  // Dybden gemmes som tekstur (begge composer-buffere får sin egen), så røgen kan læse den efter AO.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(
    w() * renderer.getPixelRatio(), h() * renderer.getPixelRatio(),
    { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) },
  ));
  composer.addPass(new RenderPass(scene, camera));
  const overlay = createOverlayPasses(scene, camera);
  composer.addPass(overlay.tap);

  // Ambient occlusion: gør hulrum mørkere (hjulkasser, kabine, under bilen).
  // HDRI-lyset har ingen skygger i sig selv – det er det, AO kompenserer for.
  let aoScale = 0.5;
  const gtao = new GTAOPass(scene, camera, w(), h());
  gtao.blendIntensity = 1.0;
  gtao.updateGtaoMaterial({ radius: 1.6, distanceExponent: 2, thickness: 2, scale: 1.6, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 5, rings: 2, samples: 8 });
  scaleSetSize(gtao, () => aoScale);
  composer.addPass(gtao);
  composer.addPass(overlay.overlay);   // røgen – oven på AO, før glød og tone mapping

  // Glød er sløret alligevel, så den kan beregnes i lavere opløsning uden synlig forskel
  let bloomScale = 0.5;
  const bloom = new UnrealBloomPass(new THREE.Vector2(w(), h()), 0.3, 0.5, 1.5);
  scaleSetSize(bloom, () => bloomScale);
  clampBloomInput(bloom, 40);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function applyQuality(levelKey) {
    const q = renderSettings(levelKey, deviceDpr);
    renderer.setPixelRatio(q.pixelRatio);
    composer.setPixelRatio(q.pixelRatio);
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) { rt.samples = q.samples; rt.dispose(); }
    bloomScale = q.bloomScale;
    aoScale = q.aoScale;
    gtao.enabled = q.ao;     // AO tegner scenen en ekstra gang – slås fra på "Fast"
    composer.setSize(w(), h());
  }

  window.addEventListener('resize', () => {
    camera.aspect = w() / h();
    camera.updateProjectionMatrix();
    renderer.setSize(w(), h());
    composer.setSize(w(), h());
  });

  return {
    renderer, composer, gtao, bloom, scene, camera, applyQuality,
    overlay: { layer: overlay.layer, sceneDepth: overlay.sceneDepth },
    render: () => composer.render(),
  };
}
