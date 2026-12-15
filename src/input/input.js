// Tastatur og controller → ét sæt styresignaler pr. billede.
//
// controls = { throttle, brake, steer (−1..1, + = venstre), handbrake, clutch,
//              shiftUp, shiftDown, cameraToggle, reset, pause }
// De sidste fem er "kant-udløste": sande i præcis ét poll, når tasten/knappen trykkes ned.

const KEYS = {
  throttle: ['KeyW', 'ArrowUp'],
  brake: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  handbrake: ['Space'],
  clutch: ['ShiftLeft', 'ShiftRight'],
};
const EDGE_KEYS = {
  KeyE: 'shiftUp', KeyQ: 'shiftDown', KeyC: 'cameraToggle', KeyR: 'reset', Escape: 'pause', KeyP: 'pause',
};
// Standard-layout (Xbox/PlayStation via browserens "standard" mapping).
const PAD = { handbrake: 0, clutch: 2, cameraToggle: 3, shiftDown: 4, shiftUp: 5, brake: 6, throttle: 7, reset: 8, pause: 9 };
const PAD_EDGES = ['shiftUp', 'shiftDown', 'cameraToggle', 'reset', 'pause'];
const GAME_KEYS = new Set([...Object.values(KEYS).flat(), ...Object.keys(EDGE_KEYS)]);
const DEAD_ZONE = 0.12;

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

/** Flytter rattet mod målet med `rate` pr. sekund – hurtigere (`centerRate`) når det går mod midten. */
export function smoothSteer(current, target, dt, rate, centerRate) {
  const towardCenter = Math.abs(target) < Math.abs(current) || target * current < 0;
  const step = (towardCenter ? centerRate : rate) * dt;
  const diff = target - current;
  return Math.abs(diff) <= step ? target : current + Math.sign(diff) * step;
}

/**
 * Hvor meget af rattet spilleren får ved en given fart (m/s). Ved høj fart giver fuldt
 * rat ellers langt mere styring end dækkene kan bære, og bilen spinner på et tastetryk.
 */
export function speedSteerFactor(speed) {
  return 1 / (1 + Math.max(0, speed) / 10);
}

const deadZone = v => (Math.abs(v) < DEAD_ZONE ? 0 : Math.sign(v) * (Math.abs(v) - DEAD_ZONE) / (1 - DEAD_ZONE));

export function createInput(target = window, {
  gamepads = globalThis.navigator?.getGamepads?.bind(globalThis.navigator),
  doc = target.document ?? globalThis.document,
  steerRate = 3,
  centerRate = 5,
} = {}) {
  const held = new Set();
  const edges = new Set();
  const padPrev = {};
  const firstCallbacks = [];
  let interacted = false;
  let steer = 0;
  let active = true;               // false i menuerne: tasterne tilhører så menuen, ikke bilen

  function interaction() {
    if (interacted) return;
    interacted = true;
    for (const cb of firstCallbacks.splice(0)) cb();
  }

  function releaseAll() {
    held.clear();
    edges.clear();
    steer = 0;
  }

  target.addEventListener('keydown', e => {
    interaction();                 // også i menuerne: et tastetryk må gerne starte lyden
    if (!active) return;
    if (GAME_KEYS.has(e.code)) e.preventDefault?.();
    if (!e.repeat && EDGE_KEYS[e.code]) edges.add(EDGE_KEYS[e.code]);
    held.add(e.code);
  });
  target.addEventListener('keyup', e => held.delete(e.code));
  target.addEventListener('pointerdown', interaction);
  target.addEventListener('blur', releaseAll);
  doc?.addEventListener?.('visibilitychange', () => {
    if (doc.visibilityState === 'hidden') releaseAll();
  });

  const anyHeld = codes => codes.some(c => held.has(c));
  const out = {
    throttle: 0, brake: 0, steer: 0, handbrake: 0, clutch: 0,
    shiftUp: false, shiftDown: false, cameraToggle: false, reset: false, pause: false,
  };

  function readPad() {
    const list = gamepads?.() ?? [];
    for (const p of list) if (p && p.connected) return p;
    return null;
  }

  return {
    releaseAll,
    /** Slår styringen til (kørsel) eller fra (menuer). Et skift slipper alle taster, så intet hænger. */
    setActive(value) {
      if (!!value === active) return;
      active = !!value;
      releaseAll();
    },
    /** Rattets hastighed for en ny bil (bilens steering.keyboardRate og centerRate). */
    setSteerRates(rate, center) {
      steerRate = rate;
      centerRate = center;
    },
    onFirstInteraction(cb) {
      if (interacted) cb();
      else firstCallbacks.push(cb);
    },

    poll(dt) {
      const keySteer = (anyHeld(KEYS.left) ? 1 : 0) - (anyHeld(KEYS.right) ? 1 : 0);
      steer = smoothSteer(steer, keySteer, dt, steerRate, centerRate);

      out.throttle = anyHeld(KEYS.throttle) ? 1 : 0;
      out.brake = anyHeld(KEYS.brake) ? 1 : 0;
      out.handbrake = anyHeld(KEYS.handbrake) ? 1 : 0;
      out.clutch = anyHeld(KEYS.clutch) ? 1 : 0;
      out.steer = steer;
      for (const name of PAD_EDGES) out[name] = edges.has(name);
      edges.clear();

      const pad = readPad();
      if (pad) {
        const btn = i => pad.buttons[i]?.value ?? 0;
        const stick = deadZone(pad.axes[0] ?? 0);
        if (stick !== 0) out.steer = clamp(-stick, -1, 1);     // stik til venstre = negativ akse
        out.throttle = Math.max(out.throttle, btn(PAD.throttle));
        out.brake = Math.max(out.brake, btn(PAD.brake));
        out.handbrake = Math.max(out.handbrake, btn(PAD.handbrake));
        out.clutch = Math.max(out.clutch, btn(PAD.clutch));
        for (const name of PAD_EDGES) {
          const pressed = btn(PAD[name]) > 0.5;
          if (pressed && !padPrev[name]) out[name] = true;
          padPrev[name] = pressed;
        }
      }
      return out;
    },
  };
}
