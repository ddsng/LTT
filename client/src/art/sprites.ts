import { LOOKS, type CharacterLook, type PlayerAnim } from "@ltt/shared";
import { isTouch } from "../platform.ts";

/**
 * Sprite lukisan tangan. Gambar asli ada di art-source/, hasil olahannya di client/public/art/ (`npm run art`).
 * Ukuran sel di sini harus sama dengan client/tools/build-art.mjs.
 */
export const ART_PX = 4, HERO_W = 74, HERO_H = 70, HERO_FOOT_Y = 64;
const COLS = 12;
export const HERO_FRAMES: Record<PlayerAnim, { n: number; ms: number; loop: boolean }> = {
  idle: { n: 4, ms: 260, loop: true }, walk: { n: 8, ms: 72, loop: true }, attack: { n: 5, ms: 58, loop: false },
  dodge: { n: 5, ms: 50, loop: false }, hurt: { n: 2, ms: 110, loop: false }, dead: { n: 4, ms: 110, loop: false },
};
/** Arah 0-7 (searah jarum jam dari kanan) ke baris gambar: kanan, kanan bawah, depan, kanan atas, belakang. Arah kiri dicerminkan. */
export const DIR_ROW = [0, 1, 2, 1, 0, 3, 4, 3], DIR_FLIP = [false, false, false, true, true, true, false, false];
const START = {} as Record<PlayerAnim, number>;
{ let n = 0; for (const a of Object.keys(HERO_FRAMES) as PlayerAnim[]) { START[a] = n; n += HERO_FRAMES[a].n * 5; } }
/** Kotak satu frame, dalam satuan dunia (belum dikali resolusi). */
export function heroFrame(anim: PlayerAnim, row: number, i: number) { const n = START[anim] + row * HERO_FRAMES[anim].n + i; return { x: (n % COLS) * HERO_W, y: Math.floor(n / COLS) * HERO_H }; }

const NAMES = ["ground", "hero", "hero-parts", "maren", "maren-portrait", "slime", "guardian", "face-calm", "face-angry", "face-hurt"] as const;
export type ArtName = (typeof NAMES)[number];
const images = {} as Record<ArtName, HTMLImageElement>;
export async function loadSprites(progress: (p: number) => void) {
  let done = 0;
  await Promise.all(NAMES.map(async (n) => { const im = new Image(); im.src = `${import.meta.env.BASE_URL}art/${n}.${n === "hero-parts" ? "png" : "webp"}`; await im.decode(); images[n] = im; progress(++done / NAMES.length); }));
}
export const artImage = (n: ArtName) => images[n];

/** Layar biasa tidak butuh resolusi penuh; diperkecil dengan halus di sini supaya sprite tidak berkedip saat bergerak. */
/** HP dan tablet memakai 3: zoom kameranya lebih kecil, dan Safari membatasi memori kanvas. */
export const SPRITE_RES = isTouch() ? 3 : (typeof window !== "undefined" ? window.devicePixelRatio : 1) > 1.25 ? ART_PX : ART_PX / 2;
function toCanvas(src: HTMLImageElement | HTMLCanvasElement, res = SPRITE_RES) {
  const k = res / ART_PX, c = document.createElement("canvas"); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, c.width, c.height); return c;
}
export const spriteCanvas = (n: ArtName) => toCanvas(images[n]);

type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
const blend = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB;
/** Warna asli gambar = pilihan ini, jadi pikselnya tidak disentuh. */
const PAINTED = { outfit: 0, hair: 1, skin: 0 };
const CAPE: RGB = [143, 112, 78];
let source: { px: Uint8ClampedArray; part: Uint8Array; mean: RGB[]; w: number; h: number } | null = null;
function heroSource() {
  if (source) return source;
  const read = (im: HTMLImageElement) => { const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(im, 0, 0); return g.getImageData(0, 0, im.width, im.height).data; };
  const px = read(images.hero), map = read(images["hero-parts"]), part = new Uint8Array(px.length / 4), sum = Array.from({ length: 5 }, () => [0, 0, 0, 0]);
  for (let i = 0; i < part.length; i++) { const p = (part[i] = Math.round(map[i * 4] / 60)); if (!p || px[i * 4 + 3] < 250) continue; const s = sum[p]; s[0] += px[i * 4]; s[1] += px[i * 4 + 1]; s[2] += px[i * 4 + 2]; s[3]++; }
  return (source = { px, part, mean: sum.map((s) => [s[0] / (s[3] || 1), s[1] / (s[3] || 1), s[2] / (s[3] || 1)] as RGB), w: images.hero.width, h: images.hero.height });
}
const cache = new Map<string, HTMLCanvasElement>();
export const lookKey = (l: Omit<CharacterLook, "hairStyle">) => `hero-${l.outfit}-${l.hair}-${l.skin}`;
/** Atlas petualang dengan warna pilihan pemain. Bagian yang diganti dikalikan rasio warnanya, jadi bayangan dan tekstur lukisan tetap ada. */
export function heroAtlas(l: Omit<CharacterLook, "hairStyle">): HTMLCanvasElement {
  const key = lookKey(l), hit = cache.get(key); if (hit) return hit;
  const { px, part, mean, w, h } = heroSource(), full = document.createElement("canvas"); full.width = w; full.height = h;
  const g = full.getContext("2d")!, out = new ImageData(new Uint8ClampedArray(px), w, h), d = out.data, cloth = rgb(LOOKS.outfit[l.outfit]);
  // Urutan sama dengan PART di build-art.mjs: baju, jubah, rambut, kulit.
  const target: (RGB | null)[] = [null, l.outfit === PAINTED.outfit ? null : cloth, l.outfit === PAINTED.outfit ? null : blend(cloth, CAPE, 0.3), l.hair === PAINTED.hair ? null : rgb(LOOKS.hair[l.hair]), l.skin === PAINTED.skin ? null : rgb(LOOKS.skin[l.skin])];
  const ratio = target.map((t, i) => t && (t.map((v, c) => v / mean[i][c]) as RGB));
  for (let i = 0, o = 0; i < part.length; i++, o += 4) { const r = ratio[part[i]]; if (!r) continue; d[o] *= r[0]; d[o + 1] *= r[1]; d[o + 2] *= r[2]; }
  g.putImageData(out, 0, 0);
  const small = toCanvas(full); full.width = full.height = 0; // Safari baru melepas memori kanvas kalau ukurannya dinolkan
  cache.set(key, small); if (cache.size > (isTouch() ? 3 : 6)) cache.delete(cache.keys().next().value!);
  return small;
}
