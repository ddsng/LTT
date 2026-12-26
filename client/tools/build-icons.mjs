/** Ikon app dari art karakter di repo: npm run icons */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const CLIENT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const hero = await loadImage(`${CLIENT}/public/art/hero.webp`);
const CELL_W = 296, CELL_H = 280, COLS = hero.width / CELL_W, FRONT = Number(process.env.FRAME ?? 8); // bingkai diam menghadap depan

/** PNG tanpa kanal alpha: App Store menolak ikon yang punya transparansi. */
function opaque(c) {
  const { width: w, height: h } = c, px = c.getContext("2d").getImageData(0, 0, w, h).data, raw = Buffer.alloc(h * (w * 3 + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let i = 0; i < 3; i++) raw[y * (w * 3 + 1) + 1 + x * 3 + i] = px[(y * w + x) * 4 + i];
  const chunk = (type, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(type, 4); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, data.length + 8)), data.length + 8); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

/** `scale` lebih kecil untuk ikon maskable Android, yang tepinya dipotong bulat. */
function icon(size, scale = 1) {
  const c = createCanvas(size, size), g = c.getContext("2d"); g.scale(size / 1024, size / 1024); g.imageSmoothingQuality = "high";
  const sky = g.createLinearGradient(0, 0, 0, 1024); sky.addColorStop(0, "#f6cf86"); sky.addColorStop(1, "#fbeccb"); g.fillStyle = sky; g.fillRect(0, 0, 1024, 1024);
  g.fillStyle = "rgba(255, 246, 214, .75)"; g.beginPath(); g.arc(512, 470, 350, 0, 7); g.fill();
  g.fillStyle = "#a9bd86"; g.beginPath(); g.ellipse(230, 1060, 620, 300, 0, 0, 7); g.fill();
  g.fillStyle = "#86a26a"; g.beginPath(); g.ellipse(800, 1080, 640, 270, 0, 0, 7); g.fill();
  const w = 1090 * scale, h = (w * CELL_H) / CELL_W, foot = 64 / 70;
  g.drawImage(hero, (FRONT % COLS) * CELL_W, Math.floor(FRONT / COLS) * CELL_H, CELL_W, CELL_H, 512 - w / 2, 940 - 40 * (1 - scale) - h * foot, w, h);
  return opaque(c);
}

mkdirSync(`${CLIENT}/public/icons`, { recursive: true });
for (const s of [180, 192, 512]) writeFileSync(`${CLIENT}/public/icons/icon-${s}.png`, icon(s));
writeFileSync(`${CLIENT}/public/icons/maskable-512.png`, icon(512, 0.8));

// App iPhone: ikon dan gambar pembuka, langsung ke proyek Xcode.
const IOS = `${CLIENT}/ios/App/App/Assets.xcassets`;
if (existsSync(IOS)) {
  writeFileSync(`${IOS}/AppIcon.appiconset/AppIcon-512@2x.png`, icon(1024));
  const c = createCanvas(2732, 2732), g = c.getContext("2d"), w = 520, h = (w * CELL_H) / CELL_W; g.imageSmoothingQuality = "high";
  g.fillStyle = "#f7eedb"; g.fillRect(0, 0, 2732, 2732);
  g.drawImage(hero, (FRONT % COLS) * CELL_W, Math.floor(FRONT / COLS) * CELL_H, CELL_W, CELL_H, 1366 - w / 2, 1366 - h / 2, w, h);
  for (const n of ["", "-1", "-2"]) writeFileSync(`${IOS}/Splash.imageset/splash-2732x2732${n}.png`, c.toBuffer("image/png"));
}
