// Rating, Potential og priser: ren logik (ingen three.js), så den kan testes.
//
// Rating = K · (hk pr. ton)^0,575 · dækgreb, holdt mellem 100 og 999. Eksponenten under 1 gør, at
// en dobbelt så stærk bil ikke får dobbelt så højt tal. K er sat, så Supraen får 412 som i skitsen.
// Potential er samme regning på bilens tuning-loft (catalog.js).
//
// Prisen regnes i minutters almindelig drift: værdien v = 0,6·Rating + 0,4·Potential, så en bil med
// stort potentiale er dyrere end en med samme Rating. Billigste bil (MX-5, v = 391) koster 10 minutter
// efter startpengene, og eksponenten 2,72 giver den dyreste (Mustangen) ca. en time.

const K = 19.48;
const POWER_EXPONENT = 0.575;
const V_REF = 391;            // den billigste bils værdi (Mazda MX-5)
const REF_MINUTES = 10;
const PRICE_EXPONENT = 2.72;

/**
 * Point pr. dollar, når en combo bankes. Del 1 gav $1 for 10 point; brugeren valgte 2026-12-15 dobbelt så
 * mange penge og dobbelt så høje priser, så minutterne pr. bil er de samme, men tallene er større.
 */
export const POINTS_PER_DOLLAR = 5;

/**
 * Penge pr. minut almindelig drift med AE86'en, målt i tests/game/economy.test.js: et simuleret minut på
 * High (fire drifts á 11 s) giver 20.772 point = $4.154, og en almindelig spiller tjener halvdelen ($2.077).
 * Justeres efter vennernes spil – alle priser følger med, fordi de er regnet i minutter.
 */
export const MONEY_PER_MINUTE = 2080;
/** Startpengene: et par minutters drift – ikke nok til en ny bil (del 3: de første tuning-dele). */
export const START_MONEY = roundHundred(2 * MONEY_PER_MINUTE);
/** Salgspris = denne andel af, hvad bilen koster i butikken med sin nuværende Rating. */
export const SELL_SHARE = 0.7;

export function roundHundred(x) {
  return Math.round(x / 100) * 100;
}

/** stats = { powerHp, weightKg, grip }. */
export function rating({ powerHp, weightKg, grip }) {
  const raw = K * (powerHp / (weightKg / 1000)) ** POWER_EXPONENT * grip;
  return Math.min(999, Math.max(100, Math.round(raw)));
}

/** Rating med fuld tuning. */
export function potential(car) {
  return rating(car.tuneCap);
}

/** Butiksprisen; currentRating er bilens Rating nu (tuning i del 3 hæver den). Startbilen er gratis. */
export function shopPrice(car, currentRating = rating(car)) {
  return car.starter ? 0 : shopValue(car, currentRating);
}

/** Hvad bilen er værd ved en given Rating – også startbilen (tuning-priserne regnes ud fra den). */
export function shopValue(car, currentRating = rating(car)) {
  const v = 0.6 * currentRating + 0.4 * potential(car);
  const minutes = REF_MINUTES * (v / V_REF) ** PRICE_EXPONENT;
  return roundHundred(START_MONEY + minutes * MONEY_PER_MINUTE);
}

/** Hvad man får for bilen: en del af butiksprisen ved dens nuværende Rating. */
export function sellPrice(car, currentRating) {
  return roundHundred(SELL_SHARE * shopPrice(car, currentRating));
}

/** Minutters drift, en ny spiller skal bruge for at have råd til `price` (efter startpengene). */
export function minutesToBuy(price) {
  return (price - START_MONEY) / MONEY_PER_MINUTE;
}
