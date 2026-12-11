// Begrænser hvor lyst ét punkt kan bidrage til gløden (en "firefly clamp").
// Solens glimt i blankt glas eller klarlak er tusindvis af gange lysere end resten af billedet,
// og uden loft bliver det til en stor hvid plet. Lampehoveder (≈34) ligger under loftet og gløder som før.

const LINE = 'gl_FragColor = mix( outputColor, texel, alpha );';

export function clampBloomInput(bloom, max) {
  const material = bloom.materialHighPassFilter;
  if (!material.fragmentShader.includes(LINE)) {
    throw new Error('Kan ikke begrænse bloom: three.js har ændret LuminosityHighPassShader');
  }
  material.fragmentShader = material.fragmentShader.replace(
    LINE, `gl_FragColor = min( mix( outputColor, texel, alpha ), vec4( ${max.toFixed(1)} ) );`,
  );
  material.needsUpdate = true;
}
