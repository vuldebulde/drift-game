// Gemte data i browseren (localStorage). Alt der læses, bliver tjekket felt for felt:
// ødelagte eller ukendte værdier erstattes af standarder, så spillet altid kan starte.

export const SAVE_KEY = 'driftgame.save.v1';

const CHOICES = {
  assist: ['high', 'medium', 'low', 'off'],
  gearbox: ['auto', 'manual'],
  quality: ['auto', 'ultra', 'high', 'normal', 'fast', 'low'],
  carDetail: ['auto', 'high', 'light'],   // bilens udgave (High eller Light); Auto følger grafikniveauet
  time: ['day', 'sunset', 'night', 'studio'],
};

export function defaultSave() {
  return {
    version: 1, money: 0, totalPoints: 0,
    settings: { assist: 'high', gearbox: 'auto', quality: 'auto', carDetail: 'auto', time: 'sunset', wet: false, sound: true, paint: null },
  };
}

const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = v => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : null);

function storageOrNull(storage) {
  if (storage !== undefined) return storage;
  try { return globalThis.localStorage ?? null; } catch { return null; }   // fx blokeret i privat tilstand
}

export function loadSave(storage) {
  const out = defaultSave();
  let raw = null;
  try { raw = JSON.parse(storageOrNull(storage)?.getItem(SAVE_KEY) ?? 'null'); } catch { raw = null; }
  if (!isObject(raw)) return out;

  out.money = count(raw.money) ?? out.money;
  out.totalPoints = count(raw.totalPoints) ?? out.totalPoints;
  const s = isObject(raw.settings) ? raw.settings : {};
  for (const [key, allowed] of Object.entries(CHOICES)) {
    if (allowed.includes(s[key])) out.settings[key] = s[key];
  }
  if (typeof s.wet === 'boolean') out.settings.wet = s.wet;
  if (typeof s.sound === 'boolean') out.settings.sound = s.sound;
  if (typeof s.paint === 'string') out.settings.paint = s.paint;
  return out;
}

/** Gemmer. Returnerer false (i stedet for at kaste), hvis browseren ikke vil gemme – fx når pladsen er fuld. */
export function saveGame(data, storage) {
  try {
    const target = storageOrNull(storage);
    if (!target) return false;
    target.setItem(SAVE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}
