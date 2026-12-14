// Renderer + efterbehandling (GTAO, bloom, tone mapping, FXAA) og kvalitetsniveauer.
// Overført fra grafiktesten (spike-showroom/scene.js), hvor valgene blev målt.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { renderSettings } from './quality.js';
import { clampBloomInput } from './bloom-clamp.js';
import { createOverlayPasses } from './overlay-pass.js';
import { createScenePass } from './scene-pass.js';

/** Wrapper en pass' setSize, så den kører i en brøkdel af opløsningen. */
function scaleSetSize(pass, getScale) {
  const original = pass.setSize.bind(pass);
  pass.setSize = (w, h) => original(Math.max(1, Math.round(w * getScale())), Math.max(1, Math.round(h * getScale())));
}

export function createRenderer(parent) {
  // ?dpr=2 i adressen lader os teste Retina-opløsning på en almindelig skærm. Læses hver gang, så
  // et vindue, der flyttes til en anden skærm, får den skærms opløsning.
  const deviceDpr = () => Number(new URLSearchParams(location.search).get('dpr')) || window.devicePixelRatio;
  const w = () => window.innerWidth;
  const h = () => window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: false }); // MSAA sker i scene-passets egen buffer
  renderer.setPixelRatio(Math.min(deviceDpr(), 2));
  renderer.setSize(w(), h());
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  parent.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, w() / h(), 0.1, 3000);

  // Composerens egne buffere er almindelige HDR-billeder uden MSAA og dybde: kun scene-passet
  // kantudjævner, og det gemmer også dybden, som røgen læser efter AO.
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(
    w() * renderer.getPixelRatio(), h() * renderer.getPixelRatio(),
    { type: THREE.HalfFloatType },
  ));
  const scenePass = createScenePass(scene, camera);
  composer.addPass(scenePass);
  const overlay = createOverlayPasses(scene, camera, { sceneDepth: scenePass.sceneDepth });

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

  // Kantudjævning på det færdige billede (Fast og Low). Efter OutputPass, fordi FXAA skal se farverne,
  // som de vises (tone mapping og sRGB). Composeren lader selv det sidste aktive trin tegne på skærmen,
  // så OutputPass gør det igen, når FXAA er slået fra.
  const fxaa = new ShaderPass(FXAAShader);
  fxaa.enabled = false;
  composer.addPass(fxaa);

  let level = 'high';
  /** Sætter et kvalitetsniveau og giver indstillingerne tilbage (skyggekortet er miljøets). */
  function applyQuality(levelKey) {
    level = levelKey;
    const q = renderSettings(levelKey, deviceDpr(), { width: w(), height: h() });
    renderer.setPixelRatio(q.pixelRatio);
    composer.setPixelRatio(q.pixelRatio);
    scenePass.setSamples(q.samples);
    bloomScale = q.bloomScale;
    aoScale = q.aoScale;
    gtao.enabled = q.ao;     // AO tegner scenen en ekstra gang – slås fra på "Fast"
    fxaa.enabled = q.fxaa;
    fxaa.material.uniforms.resolution.value.set(1 / (w() * q.pixelRatio), 1 / (h() * q.pixelRatio));   // én pixel i billedet
    composer.setSize(w(), h());
    return q;
  }

  window.addEventListener('resize', () => {
    camera.aspect = w() / h();
    camera.updateProjectionMatrix();
    renderer.setSize(w(), h());
    applyQuality(level);     // Ultras pixelloft afhænger af vinduets størrelse
  });

  return {
    renderer, composer, gtao, bloom, fxaa, scene, camera, applyQuality,
    overlay: { layer: overlay.layer, sceneDepth: overlay.sceneDepth },
    render: () => composer.render(),
  };
}
