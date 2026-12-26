import { mulberry32, type Rng } from "@ltt/shared";

/** Kuas cat air prosedural: semua aset prototype dilukis di sini, tanpa file gambar eksternal. */
export const RES = 2;
export type Pt = [number, number];
export type Trace = (ctx: CanvasRenderingContext2D) => void;
export const INK = "#4a3a2e";

const rgb = (h: string) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
export function mix(a: string, b: string, t: number) {
  const x = rgb(a), y = rgb(b);
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("");
}
export const rgba = (h: string, a: number) => { const [r, g, b] = rgb(h); return `rgba(${r},${g},${b},${a})`; };
export const dark = (h: string, t: number) => mix(h, "#3b2f45", t);
export const light = (h: string, t: number) => mix(h, "#fff6dc", t);

export function makeCanvas(w: number, h: number, res = RES) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(w * res); canvas.height = Math.ceil(h * res);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(res, res); ctx.lineCap = "round"; ctx.lineJoin = "round";
  return { canvas, ctx };
}

/** Kurva halus lewat titik-titik. */
export const smooth = (pts: Pt[]): Trace => (ctx) => {
  const n = pts.length, mid = (a: Pt, b: Pt): Pt => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  ctx.beginPath();
  ctx.moveTo(...mid(pts[n - 1], pts[0]));
  for (let i = 0; i < n; i++) ctx.quadraticCurveTo(...pts[i], ...mid(pts[i], pts[(i + 1) % n]));
  ctx.closePath();
};
/** Poligon bersudut dengan sisi sedikit goyah, seperti garis tangan. */
export const poly = (pts: Pt[], rng?: Rng, wobble = 0.8): Trace => {
  const jit = pts.map(() => (rng ? [(rng() - 0.5) * wobble * 2, (rng() - 0.5) * wobble * 2] : [0, 0]));
  return (ctx) => {
    ctx.beginPath(); ctx.moveTo(...pts[0]);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      ctx.quadraticCurveTo((a[0] + b[0]) / 2 + jit[i][0], (a[1] + b[1]) / 2 + jit[i][1], ...b);
    }
    ctx.closePath();
  };
};
export const line = (...pts: Pt[]): Trace => (ctx) => { ctx.beginPath(); ctx.moveTo(...pts[0]); for (const p of pts.slice(1)) ctx.lineTo(...p); };
export const ellipse = (x: number, y: number, rx: number, ry: number, rot = 0): Trace => (ctx) => { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
export function blob(rng: Rng, x: number, y: number, rx: number, ry: number, wobble = 0.16, n = 11): Pt[] {
  const off = rng() * 6.28;
  return Array.from({ length: n }, (_, i) => {
    const a = off + (i / n) * Math.PI * 2, r = 1 + (rng() - 0.5) * 2 * wobble;
    return [x + Math.cos(a) * rx * r * 1.08, y + Math.sin(a) * ry * r * 1.08];
  });
}

interface WashOpts { alpha?: number; edge?: number; bloom?: number; ink?: number; box?: [number, number, number, number] }
/** Satu sapuan: isi warna, noda pigmen acak, lalu tepi yang mengumpul lebih gelap. */
export function wash(ctx: CanvasRenderingContext2D, rng: Rng, trace: Trace, color: string, o: WashOpts = {}) {
  const { alpha = 1, edge = 0.4, bloom = 0.3, ink = 0, box } = o;
  ctx.save();
  trace(ctx); ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fill();
  ctx.globalAlpha = 1; ctx.clip();
  if (box && bloom > 0) {
    const [x, y, w, h] = box;
    for (let i = 0; i < 7; i++) {
      const cx = x + rng() * w, cy = y + rng() * h, r = Math.max(w, h) * (0.18 + rng() * 0.32);
      const c = rng() < 0.5 ? light(color, 0.55) : dark(color, 0.32);
      const g = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      g.addColorStop(0, rgba(c, bloom)); g.addColorStop(0.75, rgba(c, bloom * 0.55)); g.addColorStop(1, rgba(c, 0));
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, w + r * 2, h + r * 2);
    }
  }
  if (edge > 0) {
    trace(ctx);
    ctx.strokeStyle = rgba(dark(color, 0.45), edge * 0.45); ctx.lineWidth = 4.5; ctx.stroke();
    ctx.strokeStyle = rgba(dark(color, 0.55), edge); ctx.lineWidth = 1.6; ctx.stroke();
  }
  ctx.restore();
  if (ink > 0) stroke(ctx, trace, rgba(INK, ink), 0.9);
}
export function stroke(ctx: CanvasRenderingContext2D, trace: Trace, color: string, width = 1) {
  ctx.save(); trace(ctx); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); ctx.restore();
}
export function dabs(ctx: CanvasRenderingContext2D, rng: Rng, color: string, n: number, x: number, y: number, rx: number, ry: number, size: number, alpha = 0.5) {
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.28, r = Math.sqrt(rng());
    ctx.fillStyle = rgba(color, alpha * (0.5 + rng() * 0.5));
    ellipse(x + Math.cos(a) * rx * r, y + Math.sin(a) * ry * r, size * (0.6 + rng() * 0.8), size * (0.35 + rng() * 0.4), rng() * 3)(ctx);
    ctx.fill();
  }
}

let grainTile: HTMLCanvasElement | null = null;
export function grainPattern(ctx: CanvasRenderingContext2D) {
  if (!grainTile) {
    grainTile = document.createElement("canvas"); grainTile.width = grainTile.height = 192;
    const g = grainTile.getContext("2d")!, img = g.createImageData(192, 192), rng = mulberry32(99);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = rng();
      const d = v > 0.5;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = d ? 255 : 50;
      img.data[i + 3] = Math.pow(Math.abs(v - 0.5) * 2, 2.2) * 34;
    }
    g.putImageData(img, 0, 0);
  }
  return ctx.createPattern(grainTile, "repeat")!;
}
/** Butiran kertas di atas cat, hanya pada bagian yang sudah terlukis. */
export function grain(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d")!;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = grainPattern(ctx);
  ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore();
}
