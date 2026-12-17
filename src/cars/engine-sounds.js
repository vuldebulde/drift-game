// Motorlydene (del 2d): én rigtig optagelse pr. motortype, skåret i løkker ved faste omdrejninger med
// scripts/engine-sound (opskrifterne *.config.js dér siger, hvor i optagelsen hver løkke er taget).
// Mangler en type, bruger bilen den nærmeste (spec §5.7): R6 uden turbo bruger R6 turbo, og wankel bruger
// R4 turbo, indtil der findes en wankel-optagelse med en tilladt licens (CC0 eller CC BY).
import r4 from './sounds/r4-engine.json';
import r4Turbo from './sounds/r4-turbo-engine.json';
import r6Turbo from './sounds/supra-a80-engine.json';
import v8Supercharged from './sounds/v8-sc-engine.json';

const BASE = import.meta.env?.BASE_URL ?? '/';
const sound = (dir, manifest, credit) => ({ url: `${BASE}assets/sounds/${dir}/engine.wav`, credit, loops: manifest.loops });

export const ENGINE_SOUNDS = {
  // Hondas 1,6 l 16V i en Rover 216 GSi: frie gasspark til 7000 o/min.
  r4: sound('r4', r4, '"car engine revving up to 7000 rpm (Rover 216 GSi)" by Tomlija (CC BY 3.0)'),
  // En 2,0 l firecylinder (Scion FR-S) på rullebænk.
  r4Turbo: sound('r4-turbo', r4Turbo, '"DynoJet Scion FR-S" by dezoris (CC0)'),
  // Supraens 2JZ-GTE på rullebænk.
  r6Turbo: sound('supra-a80', r6Turbo, '"Import car revs on Chassis Dyno with Turbo" by editboy23 (CC0)'),
  // En Holden-V8 med kompressor på rullebænk (kun løkker med gas: faldene var for korte og støjende).
  v8Supercharged: sound('v8-sc', v8Supercharged, '"DR015dynoRunupLateModelGMHoldenV8Supercharged951hp" by Ears68 (CC0)'),
};
