// Første pass i composeren: tegner scenen med kantudjævning (MSAA) i sin egen buffer og kopierer farven videre.
//
// Kun scenen har brug for MSAA – det er dens geometri, der får takkede kanter. AO, røg og glød bagefter er
// bløde, og hver af dem ville betale for MSAA igen, hvis composerens egne buffere var multisamplede (målt midt i
// et drift med røg ved 2880×1640: 4× MSAA i alle buffere 23,2 ms mod 14,6 uden). Dybden gemmes som tekstur
// (`sceneDepth`), så røgen kan lave sin bløde dybdetest mod den – i en buffer, røgen aldrig selv tegner i.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

/** Pass med `target` (den multisamplede buffer), `sceneDepth` ({ value: DepthTexture }) og setSamples(n). */
export function createScenePass(scene, camera, { samples = 4 } = {}) {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples,
    depthTexture: new THREE.DepthTexture(1, 1),
  });
  const copyMaterial = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.clone(CopyShader.uniforms),
    vertexShader: CopyShader.vertexShader,
    fragmentShader: CopyShader.fragmentShader,
    blending: THREE.NoBlending, depthTest: false, depthWrite: false,
  });
  copyMaterial.uniforms.tDiffuse.value = target.texture;
  const copyQuad = new FullScreenQuad(copyMaterial);

  const pass = new Pass();
  pass.needsSwap = true;
  pass.target = target;
  pass.sceneDepth = { value: target.depthTexture };

  pass.setSize = (width, height) => target.setSize(width, height);

  pass.setSamples = n => {
    if (target.samples === n) return;
    target.samples = n;
    target.dispose();                        // three bygger bufferen igen med det nye antal ved næste tegning
  };

  pass.render = (renderer, writeBuffer) => {
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);          // renderer.autoClear rydder farve og dybde først
    renderer.setRenderTarget(pass.renderToScreen ? null : writeBuffer);
    copyQuad.render(renderer);
  };

  pass.dispose = () => {
    target.dispose();
    copyMaterial.dispose();
    copyQuad.dispose();
  };

  return pass;
}
