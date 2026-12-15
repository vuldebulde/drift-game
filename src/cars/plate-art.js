// Spillerens nummerplade som tekstur: teksten tegnes på et <canvas> (spec §5.11).
//
// Der er ét materiale pr. pladeform (aspectKey), og det deles af alle bilerne, så skriften aldrig bliver
// strakt. Materialerne er mærket `userData.shared`, så disposeModel ikke frigiver dem, når en bil skiftes ud.
// setPlateText tegner alle pladerne igen: bilerne i garagen og på banen skifter i samme øjeblik.
import * as THREE from 'three';
import { aspectKey } from './plate-uv.js';
import { DEFAULT_PLATE } from '../game/plate-text.js';

const HEIGHT = 128, MAX_WIDTH = 1024;
const PAPER = '#f4f4f0', INK = '#111111', RIM = '#1a1a1a';
const FONT = 'Archivo';

const plates = new Map();   // aspectKey → { canvas, texture, material }
let text = DEFAULT_PLATE;
let fontAsked = false;

/** Canvassets størrelse i pixels for en pladeform. */
export function plateCanvasSize(key) {
  return { width: Math.min(MAX_WIDTH, Math.round(HEIGHT * key)), height: HEIGHT };
}

function draw({ canvas, texture }) {
  texture.needsUpdate = true;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;                                   // fx i tests uden canvas
  const { width: w, height: h } = canvas;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, w, h);
  const rim = Math.round(h * 0.04);
  ctx.strokeStyle = RIM;
  ctx.lineWidth = rim;
  ctx.strokeRect(rim * 1.5, rim * 1.5, w - rim * 3, h - rim * 3);
  // Så stor skrift som muligt: højst 72 % af højden, og mindre, hvis teksten ellers rammer kanten.
  let px = Math.round(h * 0.72);
  ctx.font = `700 ${px}px ${FONT}, sans-serif`;
  const room = w - rim * 8;
  const wide = ctx.measureText(text).width;
  if (wide > room) {
    px = Math.floor(px * room / wide);
    ctx.font = `700 ${px}px ${FONT}, sans-serif`;
  }
  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, w / 2, h / 2 + px * 0.04);
}

function redrawAll() {
  for (const plate of plates.values()) draw(plate);
}

/** Tegn igen, når skrifttypen er hentet (ellers står pladen i en reserveskrift). */
function askForFont() {
  if (fontAsked) return;
  fontAsked = true;
  globalThis.document?.fonts?.load?.(`700 100px ${FONT}`).then(redrawAll, () => {});
}

/** Det delte plademateriale til en plade med denne form (bredde/højde). */
export function plateMaterial(aspect) {
  const key = aspectKey(aspect);
  let plate = plates.get(key);
  if (!plate) {
    const canvas = document.createElement('canvas');
    Object.assign(canvas, plateCanvasSize(key));
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.userData.shared = true;
    const material = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.45, metalness: 0 });
    material.name = 'GamePlate';
    material.userData.shared = true;
    plate = { canvas, texture, material };
    plates.set(key, plate);
    draw(plate);
    askForFont();
  }
  return plate.material;
}

/** Skifter teksten på alle plader (allerede efter reglerne i plate-text.js). */
export function setPlateText(next) {
  text = next;
  redrawAll();
}
