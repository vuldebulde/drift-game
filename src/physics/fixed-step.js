// Fast tidsskridt: fysikken kører altid med samme dt (fx 120 Hz), uanset skærmens billedrate.
// advance() returnerer alpha ∈ [0,1): hvor langt vi er mellem to fysik-trin (til glat tegning).

const EPS = 1e-9;

export function createFixedStepper({ hz = 120, maxSteps = 8 } = {}) {
  const dt = 1 / hz;
  let acc = 0;
  return {
    dt,
    advance(frameDt, stepFn) {
      if (frameDt > 0) acc += frameDt;          // negativ eller NaN ignoreres
      let n = 0;
      while (acc >= dt - EPS && n < maxSteps) {
        stepFn(dt);
        acc -= dt;
        n++;
      }
      // Et kæmpe hak (fanen var skjult): smid resten væk i stedet for at indhente det.
      if (acc >= dt - EPS) acc = 0;
      if (acc < 0) acc = 0;
      return Math.min(acc / dt, 1 - EPS);
    },
  };
}
