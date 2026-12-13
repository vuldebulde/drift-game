// Anti-tiling til asfalten: uden det gentager teksturen sig hver 2,5 m, og øjet ser et gitter af
// firkanter/bånd ud over banen. Teknikken er Inigo Quilez' "texture repetition" (teknik 3):
// et blødt støjfelt vælger en tilfældig forskydning af teksturen pr. område, og to forskudte opslag
// blandes, hvor områderne mødes. Samme forskydning bruges til farve, normal-map og ruhed, så de passer
// sammen. Oveni lægges en svag, stor lys/mørk-variation (over ~30 m), så fjern asfalt ikke er ens,
// og normal-mappet tones ned med afstanden (ellers bølgebånd i lav sol).
import * as THREE from 'three';

const HELPERS = /* glsl */ `
// ---- anti-tiling (no-tile.js) ----
float ntHash( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
float ntNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p );
	f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( ntHash( i ), ntHash( i + vec2( 1.0, 0.0 ) ), f.x ),
	            mix( ntHash( i + vec2( 0.0, 1.0 ) ), ntHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
vec4 textureNoTile( sampler2D tex, vec2 uv ) {
	float l = ntNoise( uv * 0.45 ) * 8.0;              // ét område ≈ 2 fliser
	float ia = floor( l ), f = fract( l );
	vec2 offA = sin( vec2( 3.0, 7.0 ) * ia );
	vec2 offB = sin( vec2( 3.0, 7.0 ) * ( ia + 1.0 ) );
	vec2 dx = dFdx( uv ), dy = dFdy( uv );            // samme mip-niveau som uden forskydning
	return mix( textureGrad( tex, uv + offA, dx, dy ), textureGrad( tex, uv + offB, dx, dy ),
	            smoothstep( 0.2, 0.8, f ) );
}
float noTileMacro( vec2 uv ) {
	return ntNoise( uv * 0.08 ) * 0.6 + ntNoise( uv * 0.23 + 17.0 ) * 0.4;
}
// Normal-mappets buler giver lyse/mørke bølgebånd, når vejen ses skråt på afstand i lav sol.
// Fuld styrke tæt på (2 m), 20 % fra 16 m – derude er detaljerne alligevel under en pixel.
float noTileNormalFade( vec3 viewPosition ) {
	return mix( 1.0, 0.2, smoothstep( 2.0, 16.0, length( viewPosition ) ) );
}
`;

// [include, opslag der skal erstattes, ekstra linje efter chunken]
const CHUNKS = [
  ['map_fragment', 'texture2D( map, vMapUv )',
    '#ifdef USE_MAP\n\tdiffuseColor.rgb *= mix( 0.8, 1.12, noTileMacro( vMapUv ) );\n#endif'],
  ['normal_fragment_maps', 'texture2D( normalMap, vNormalMapUv )', ''],   // + afstands-fade, se nedenfor
  ['roughnessmap_fragment', 'texture2D( roughnessMap, vRoughnessMapUv )',
    '#ifdef USE_ROUGHNESSMAP\n\troughnessFactor *= mix( 0.85, 1.1, noTileMacro( vRoughnessMapUv ) );\n#endif'],
];

/** Skriver en MeshStandardMaterial-fragment-shader om, så teksturopslagene ikke gentager sig synligt. */
export function patchNoTile(fragmentShader) {
  let fs = fragmentShader;
  const need = (text, what) => {
    if (!fs.includes(text)) throw new Error(`no-tile: three.js-shaderen mangler ${what} – er three.js opdateret?`);
  };
  need('#include <common>', '#include <common>');
  fs = fs.replace('#include <common>', `#include <common>\n${HELPERS}`);
  for (const [name, lookup, extra] of CHUNKS) {
    const include = `#include <${name}>`;
    need(include, name);
    const chunk = THREE.ShaderChunk[name];
    if (!chunk?.includes(lookup)) throw new Error(`no-tile: ${name} indeholder ikke "${lookup}" – er three.js opdateret?`);
    let body = chunk.replaceAll(lookup, lookup.replace('texture2D', 'textureNoTile'));
    if (name === 'normal_fragment_maps') {
      const scaled = 'mapN.xy *= normalScale;';
      if (!body.includes(scaled)) throw new Error(`no-tile: ${name} indeholder ikke "${scaled}" – er three.js opdateret?`);
      body = body.replace(scaled, `${scaled}\n\tmapN.xy *= noTileNormalFade( vViewPosition );`);
    }
    fs = fs.replace(include, `${body}\n${extra}`);
  }
  return fs;
}

/** Slår anti-tiling til på et materiale (patcher shaderen, når three.js kompilerer den). */
export function applyNoTile(material) {
  material.onBeforeCompile = shader => { shader.fragmentShader = patchNoTile(shader.fragmentShader); };
  material.customProgramCacheKey = () => 'no-tile-v1';
  return material;
}
