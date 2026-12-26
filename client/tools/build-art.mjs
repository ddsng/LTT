/**
 * Mengubah gambar asli di art-source/ menjadi sprite siap pakai di client/public/art/.
 * Jalankan `npm run art` setiap kali gambar asli berubah.
 *
 * - Menyamakan tinggi karakter dan titik kaki di semua animasi.
 * - Membuat peta bagian (baju, jubah, rambut, kulit) supaya pemain bisa memilih warna.
 * - Menghapus bayangan tanah monster, karena bayangan dibuat oleh game.
 */
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { mkdirSync, writeFileSync } from "node:fs";

const SRC = new URL("../../art-source/", import.meta.url).pathname.replace(/%20/g, " "), OUT = new URL("../public/art/", import.meta.url).pathname.replace(/%20/g, " ");
mkdirSync(OUT, { recursive: true });
const PX = 4, CW = 74 * PX, CH = 70 * PX, FOOT = 64 * PX, TALL = 56 * PX; // px per satuan dunia; ukuran sel harus sama dengan client/src/art/sprites.ts
const SHEETS = [["idle", 4, 0], ["walk", 8, 0], ["attack", 5, 4], ["dodge", 5, 4], ["hurt", 2, 1], ["dead", 4, 0]]; // [nama, frame, frame berdiri untuk mengukur tinggi]
const COLS = 12, ROWS = 12; // 140 frame; lebar tetap di bawah batas tekstur 4096 px
const PART = { cloth: 1, cape: 2, hair: 3, skin: 4 };

const read = async (f) => { const im = await loadImage(SRC + f), c = createCanvas(im.width, im.height), g = c.getContext("2d"); g.drawImage(im, 0, 0); return { c, g, w: im.width, h: im.height }; };
const save = async (name, c, type = "webp") => writeFileSync(OUT + name, await c.encode(type, type === "webp" ? 90 : undefined));
function bounds(d, w, h, min = 90) { let x0 = w, x1 = 0, y0 = h, y1 = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > min) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { x0, x1, y0, y1 }; }

/** Warna rata-rata 5x5 (hanya piksel terisi): tekstur dan garis tipis tidak mengacaukan klasifikasi. */
function smoothHsv(d, w, h, r = 2) {
  const out = new Float32Array(w * h * 5); // h, s, v, a, (r-g)/r
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let R = 0, G = 0, B = 0, n = 0; const o = (y * w + x) * 5; if (d[(y * w + x) * 4 + 3] < 60) continue;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const p = (Y * w + X) * 4; if (d[p + 3] < 200) continue; const v = Math.max(d[p], d[p + 1], d[p + 2]); const k = v < 62 ? 0.08 : 1; R += d[p] * k; G += d[p + 1] * k; B += d[p + 2] * k; n += k; }
    if (!n) continue; R /= n; G /= n; B /= n; const M = Math.max(R, G, B), m = Math.min(R, G, B), c = M - m || 1;
    out[o] = M === R ? 60 * (((G - B) / c + 6) % 6) : M === G ? 60 * ((B - R) / c + 2) : 60 * ((R - G) / c + 4); out[o + 1] = c / (M || 1); out[o + 2] = M; out[o + 3] = 1; out[o + 4] = (R - G) / (R || 1);
  }
  return out;
}
/** Kepala = lingkaran dengan rambut (cokelat jenuh) dan kulit terbanyak. */
function findHead(q, w, h, R) {
  const sum = new Float32Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 5, hair = q[o + 3] && q[o + 1] > 0.5 && q[o] > 21.5 && q[o] < 29 && q[o + 4] < 0.375, skin = q[o + 3] && q[o + 2] > 205 && q[o] < 33 && q[o + 1] > 0.27; sum[(y + 1) * (w + 1) + x + 1] = (hair || skin ? 1 : 0) + sum[y * (w + 1) + x + 1] + sum[(y + 1) * (w + 1) + x] - sum[y * (w + 1) + x]; }
  const box = (x, y, rx, ry) => { const X0 = Math.max(0, x - rx), X1 = Math.min(w, x + rx), Y0 = Math.max(0, y - ry), Y1 = Math.min(h, y + ry); return sum[Y1 * (w + 1) + X1] - sum[Y0 * (w + 1) + X1] - sum[Y1 * (w + 1) + X0] + sum[Y0 * (w + 1) + X0]; };
  let best = { s: -1, x: 0, y: 0 }; const a = Math.round(R * 0.92), b = Math.round(R * 0.6);
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const s = box(x, y, a, b) + box(x, y, b, a); if (s > best.s) best = { s, x, y }; }
  return best;
}
function classify(d, w, h, back, lunge) {
  const q = smoothHsv(d, w, h), R = 0.245 * h, head = findHead(q, w, h, R), m = new Uint8Array(w * h);
  // Arah badan dari kepala, supaya aturan posisi tetap berlaku saat berguling atau rebah.
  let bx = 0, by = 0, n = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 5; if (q[o + 3] && q[o + 1] > 0.25 && Math.hypot(x - head.x, y - head.y) > R * 1.1) { bx += x - head.x; by += y - head.y; n++; } }
  const len = Math.hypot(bx, by) || 1; bx /= len; by /= len; if (by > 0.75) { bx = 0; by = 1; } // berdiri: jubah yang berkibar tidak boleh memiringkan sumbu badan
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = i * 5; if (!q[o + 3] || Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) < 50) continue;
    const H = q[o], s = q[o + 1], v = q[o + 2], red = q[o + 4], X = x - head.x, Y = y - head.y, down = (X * bx + Y * by) / R, side = Math.abs(X * by - Y * bx) / R;
    const inHead = Math.hypot(X / 1.12, Y) < R * 1.12 && down < 0.84, legs = (lunge && down > 1.88) || (down > (back ? 2.3 : 2.12) && side < 0.85) || (down > 2.34 && side < 1.12) || (X > 0 && by > 0.8 && down > (back ? 2.3 : 2.05) && side < 1.7);
    if (H < 33 && s > 0.2 && s < 0.5 && v > 205 && red > 0.1 && (inHead || s > 0.27)) m[i] = PART.skin;
    else if (inHead && v > 158 && H < 33 && s < (v > 185 ? 0.46 : 0.4) && down > -0.25 && red > 0.17) m[i] = PART.skin;
    else if (inHead) { if (H < 34 && s > (down > 0.6 ? 0.47 : 0.36) && v < 215) m[i] = PART.hair; }
    else if (legs) continue;
    else if (red > 0.355 && H < 23.5 && s > 0.52) m[i] = PART.cloth;
    else if (H > 23 && H < 37 && s > 0.32 && s < 0.525 && v > 84 && red < 0.34 && (back || side > 0.62 || down < 1.02)) m[i] = PART.cape;
  }
  return { m, head, R };
}
/** Buang bercak kecil dan tutup lubang kecil dengan suara mayoritas tetangga. */
function clean(m, d, w, h, minArea) {
  for (let pass = 0; pass < 2; pass++) { const s = m.slice(); for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (d[i * 4 + 3] < 60) { m[i] = 0; continue; } const n = [0, 0, 0, 0, 0]; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) n[s[i + b * w + a]]++; const k = n.indexOf(Math.max(...n)); m[i] = k; } }
  const blade = (p) => { const o = p * 4, M = Math.max(d[o], d[o + 1], d[o + 2]), n = Math.min(d[o], d[o + 1], d[o + 2]); return d[o + 3] > 200 && M > 165 && (M - n) / M < 0.12; };
  const near = (comp) => { let k = 0; for (const p of comp) if (blade(p - 5) || blade(p + 5) || blade(p - 5 * w) || blade(p + 5 * w)) k++; return k; };
  const flood = (same, visit) => { const seen = new Uint8Array(w * h); for (let i = 0; i < m.length; i++) { if (seen[i] || !same(i, i)) continue; const st = [i], comp = []; seen[i] = 1; while (st.length) { const p = st.pop(); comp.push(p); for (const n of [p - 1, p + 1, p - w, p + w]) if (n >= 0 && n < m.length && !seen[n] && same(n, i)) { seen[n] = 1; st.push(n); } } visit(comp); } };
  flood((p, i) => m[p] > 0 && m[p] === m[i], (comp) => { const k = m[comp[0]]; if (comp.length < minArea[k] || (k === PART.cape && comp.length < 1000 && near(comp) > 12)) for (const p of comp) m[p] = 0; });
  // Lipatan gelap di tengah jubah atau rambut ikut diwarnai: lubang kecil yang dikelilingi satu bagian saja.
  flood((p) => m[p] === 0 && d[p * 4 + 3] > 60, (comp) => { if (comp.length > 260) return; const around = [0, 0, 0, 0, 0]; let open = 0; for (const p of comp) for (const n of [p - 1, p + 1, p - w, p + w]) { if (d[n * 4 + 3] <= 60) open++; else if (m[n]) around[m[n]]++; } for (const k of [PART.cape, PART.hair]) if (!open && around[k] > 0 && around[k] === around.reduce((a, b) => a + b)) for (const p of comp) m[p] = k; });
}

async function hero() {
  const atlas = createCanvas(CW * COLS, CH * ROWS), ag = atlas.getContext("2d"), parts = createCanvas(CW * COLS, CH * ROWS), pg = parts.getContext("2d"); ag.imageSmoothingQuality = "high";
  let n = 0; const place = [];
  for (const [name, count, ref] of SHEETS) {
    const im = await read(`${name}.webp`), w = im.w / count, h = im.h / 5;
    for (let r = 0; r < 5; r++) {
      const cells = Array.from({ length: count }, (_, i) => { const id = im.g.getImageData(i * w, r * h, w, h); return { id, ...classify(id.data, w, h, r > 2, (name === "attack" && (i === 1 || i === 2)) || (name === "dodge" && i === 0)), b: bounds(id.data, w, h) }; });
      const up = cells[ref], k = TALL / (up.b.y1 - up.b.y0); // semua animasi setinggi sama
      for (let i = 0; i < count; i++, n++) {
        const c = cells[i]; clean(c.m, c.id.data, w, h, [0, 60, 260, 40, 30]);
        // Idle dan jalan: kepala dikunci supaya tidak bergoyang. Aksi lain: pakai pergeseran asli.
        const steady = name === "idle" || name === "walk", ax = up.head.x + (steady ? c.head.x - up.head.x : 0), lying = name === "dead" && i > 0;
        const foot = c.b.y1 - (lying ? 0.03 * h : 0), dx = CW / 2 - ax * k, dy = FOOT - foot * k, X = (n % COLS) * CW, Y = Math.floor(n / COLS) * CH;
        const t = createCanvas(w, h), tg = t.getContext("2d"); tg.putImageData(c.id, 0, 0);
        ag.save(); ag.beginPath(); ag.rect(X, Y, CW, CH); ag.clip(); ag.drawImage(t, X + dx, Y + dy, w * k, h * k); ag.restore();
        const out = pg.createImageData(CW, CH); let over = 0; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const sx = Math.round((x + 0.5 - dx) / k - 0.5), sy = Math.round((y + 0.5 - dy) / k - 0.5), o = (y * CW + x) * 4; const v = sx >= 0 && sy >= 0 && sx < w && sy < h ? c.m[sy * w + sx] * 60 : 0; out.data[o] = out.data[o + 1] = out.data[o + 2] = v; out.data[o + 3] = 255; }
        pg.putImageData(out, X, Y);
        const L = c.b.x0 * k + dx, Rr = c.b.x1 * k + dx, T = c.b.y0 * k + dy; if (L < 0 || Rr > CW || T < 0) over = 1; place.push(`${name}-${r}-${i}${over ? ` KELUAR ${L.toFixed(0)}..${Rr.toFixed(0)} atas ${T.toFixed(0)}` : ""}`);
      }
    }
  }
  console.log("frame petualang:", n, place.filter((p) => p.includes("KELUAR")).join(" | ") || "semua di dalam kotak");
  await save("hero.webp", atlas); await save("hero-parts.png", parts, "png");
}

/** Menghapus bayangan dan rumput di tanah: semua yang bisa dicapai dari luar di bawah garis `from` tanpa melewati garis tepi badan. */
function dropGround({ g, c, w, h }, from, isInk, keepBelow) {
  const id = g.getImageData(0, 0, w, h), d = id.data, seen = new Uint8Array(w * h), st = [];
  for (let x = 0; x < w; x++) { st.push((h - 1) * w + x); } for (let y = from; y < h; y++) st.push(y * w, y * w + w - 1);
  while (st.length) { const p = st.pop(); if (p < from * w || p >= w * h || seen[p]) continue; const o = p * 4; if (d[o + 3] > 200 && isInk(d[o], d[o + 1], d[o + 2], p % w, Math.floor(p / w))) continue; seen[p] = 1; st.push(p - 1, p + 1, p - w, p + w); }
  for (let p = from * w; p < w * h; p++) if (seen[p] || Math.floor(p / w) > keepBelow) d[p * 4 + 3] = 0;
  // Sisa goresan yang tidak lagi menempel di badan ikut dibuang.
  const lab = new Int32Array(w * h), size = [0]; for (let i = 0; i < w * h; i++) { if (lab[i] || d[i * 4 + 3] < 40) continue; const id2 = size.length, q = [i]; let n = 0; lab[i] = id2; while (q.length) { const p = q.pop(); n++; for (const m of [p - 1, p + 1, p - w, p + w]) if (m >= 0 && m < w * h && !lab[m] && d[m * 4 + 3] >= 40) { lab[m] = id2; q.push(m); } } size.push(n); }
  const main = size.indexOf(Math.max(...size)); for (let p = from * w; p < w * h; p++) if (lab[p] !== main) d[p * 4 + 3] = 0;
  g.putImageData(id, 0, 0); return c;
}
/** Memotong gambar ke kanvas baru: titik `foot` di sumber jatuh di tengah bawah, `k` px keluaran per px sumber. */
async function sprite(name, src, k, footX, footY, w, h, below) { const c = createCanvas(w, h), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, w / 2 - footX * k, h - below - footY * k, src.width * k, src.height * k); await save(`${name}.webp`, c); }

async function npc() {
  const im = await read("maren_idle.webp"), n = 4, w = im.w / n, h = im.h, T = 54 * PX, c = createCanvas(CW * n, CH), g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  for (let i = 0; i < n; i++) { const t = createCanvas(w, h), id = im.g.getImageData(i * w, 0, w, h); t.getContext("2d").putImageData(id, 0, 0); const b = bounds(id.data, w, h), k = T / (b.y1 - b.y0), hair = bounds(im.g.getImageData(i * w, 0, w, Math.round(h * 0.4)).data, w, Math.round(h * 0.4)); g.drawImage(t, i * CW + CW / 2 - ((hair.x0 + hair.x1) / 2) * k, FOOT - b.y1 * k, w * k, h * k); }
  await save("maren.webp", c); const p = await read("maren_potret.webp"); await save("maren-portrait.webp", p.c);
}
async function monsters() {
  const s = await read("slime.webp"), G = await read("penjaga_lumut.webp"), F = await read("wajah_monster.png");
  dropGround(s, 400, (r, g, b) => g > r * 1.12 && g > b * 1.12, 460);
  dropGround(G, 440, (r, g, b) => Math.max(r, g, b) < 95 || b > r * 1.02, 492);
  // Slime selebar 46 satuan; Penjaga setinggi sekitar 110 satuan. Titik kaki sedikit di atas tepi bawah supaya menapak.
  const ks = (46 * PX) / 350, kg = PX / 4.2;
  await sprite("slime", s.c, ks, 255, 449 - 38, 54 * PX, 62 * PX, 7 * PX);
  await sprite("guardian", G.c, kg, 258, 474, 92 * PX, 118 * PX, 7 * PX);
  // Satuan wajah = ukuran di Penjaga; Slime memakainya lebih kecil.
  for (const [i, mood] of ["calm", "angry", "hurt"].entries()) await sprite(`face-${mood}`, F.c, (20 * PX) / 124, i * 374 + 187, 122, 50 * PX, 26 * PX, 13 * PX);
}
await hero(); await npc(); await monsters();
