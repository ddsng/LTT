import {
  BRIDGE, MAP_SIZE, PATHS, POND, POND_CENTER, RIVER, RIVER_HALF, RUINS_CENTER, VILLAGE_CENTER,
  distToPolyline, distToSegment, fbm, mulberry32, noise2, tileToScreen, type Vec2,
} from "@ltt/shared";
import { dabs, dark, ellipse, grainPattern, line, poly, rgba, stroke, wash, type Pt } from "./watercolor.ts";

export const PAD = 170;
export const GROUND = { x: -MAP_SIZE * 32 - PAD, y: -PAD, w: MAP_SIZE * 64 + PAD * 2, h: MAP_SIZE * 32 + PAD * 2 };
const RES = 1.38; // 4015 px: aman untuk batas tekstur 4096
const FIELD = 0.72;
export const GROUND_PX = { w: Math.floor(GROUND.w * RES), h: Math.floor(GROUND.h * RES) };

type C3 = [number, number, number];
const hex = (h: string): C3 => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const lerp3 = (a: C3, b: C3, t: number): C3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sstep = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const C = {
  meadow: hex("#c6cc95"), meadow2: hex("#adbd80"), forest: hex("#93ab78"), forest2: hex("#75956c"), ruins: hex("#b9b8a3"), pond: hex("#94b59b"),
  path: hex("#e2cba0"), pathEdge: hex("#b3946a"), sand: hex("#d9c79c"), shallow: hex("#a5d3cc"), deep: hex("#5f9fae"), waterEdge: hex("#4a7f8c"), ink: hex("#5a6b4a"),
};
export const waterDist = (x: number, y: number) => Math.min(distToPolyline(x, y, RIVER) - RIVER_HALF, distToSegment(x, y, POND.a, POND.b) - POND.r);
export const pathDist = (x: number, y: number) => { let d = Math.hypot(x - VILLAGE_CENTER.x, y - VILLAGE_CENTER.y) - 1.9; for (const p of PATHS) d = Math.min(d, distToPolyline(x, y, p.pts) - p.half); return d; };

/** Lukis tanah sebagai satu ilustrasi menerus, bukan ubin berulang. Dijalankan oleh client/tools/build-ground.ts. */
export function* paintGround(): Generator<number, HTMLCanvasElement> {
  const fw = Math.ceil(GROUND.w * FIELD), fh = Math.ceil(GROUND.h * FIELD);
  const field = document.createElement("canvas"); field.width = fw; field.height = fh;
  const fctx = field.getContext("2d")!, img = fctx.createImageData(fw, fh), d = img.data;
  for (let py = 0; py < fh; py++) {
    if (py % 60 === 0) yield (py / fh) * 0.8;
    const sy = py / FIELD + GROUND.y;
    for (let px = 0; px < fw; px++) {
      const sx = px / FIELD + GROUND.x, x = sx / 64 + sy / 32, y = sy / 32 - sx / 64;
      const rim = Math.min(x, y, MAP_SIZE - x, MAP_SIZE - y);
      if (rim < -1.6) continue;
      const n1 = fbm(x * 0.55, y * 0.55, 3), n2 = noise2(x * 2.6, y * 2.6, 8), n3 = noise2(x * 7, y * 7, 12);
      const e = rim + (n1 - 0.5) * 2.4 + (n2 - 0.5) * 0.5;
      if (e < -0.5) continue;
      const u = x - y;
      let c = lerp3(lerp3(C.meadow, C.meadow2, sstep(0.35, 0.7, n1)), lerp3(C.forest, C.forest2, sstep(0.35, 0.68, n1)), sstep(-7, 1.5, u + (n1 - 0.5) * 8));
      const rd = Math.hypot(x - RUINS_CENTER.x, y - RUINS_CENTER.y); if (rd < 6) c = lerp3(c, C.ruins, sstep(5.4, 2.6, rd + (n1 - 0.5) * 3) * 0.85);
      const pd = Math.hypot(x - POND_CENTER.x, y - POND_CENTER.y); if (pd < 5) c = lerp3(c, C.pond, sstep(4.6, 2, pd) * 0.75);
      // Genangan pigmen: garis halus tempat dua sapuan bertemu.
      const band = Math.abs(((n1 * 5 + n2 * 0.35) % 1) - 0.5); c = lerp3(c, C.ink, sstep(0.05, 0, band) * 0.1);
      const wob = (n2 - 0.5) * 0.32 + (n3 - 0.5) * 0.12;
      const p = pathDist(x, y) + wob;
      if (p < 0.2) { c = lerp3(c, lerp3(C.path, C.pathEdge, sstep(-0.22, 0.02, p) * 0.55 + (n3 - 0.5) * 0.14), sstep(0.2, -0.02, p)); }
      const w = waterDist(x, y) + wob * 0.55;
      if (w < 0.55) {
        c = lerp3(c, C.sand, sstep(0.55, 0.12, w) * 0.8);
        if (w < 0.06) { const wc = lerp3(C.shallow, C.deep, sstep(-0.12, -1.05, w + (n1 - 0.5) * 0.7)); c = lerp3(c, lerp3(wc, C.waterEdge, sstep(-0.16, 0, w) * 0.65), sstep(0.06, -0.02, w)); }
      }
      const lum = 1 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.07, edge = sstep(0.42, 0.02, e) * 0.34;
      const i = (py * fw + px) * 4;
      d[i] = c[0] * lum * (1 - edge * 0.7); d[i + 1] = c[1] * lum * (1 - edge * 0.55); d[i + 2] = c[2] * lum * (1 - edge * 0.6);
      d[i + 3] = 255 * sstep(-0.18, 0.1, e);
    }
  }
  fctx.putImageData(img, 0, 0);

  const canvas = document.createElement("canvas"); canvas.width = GROUND_PX.w; canvas.height = GROUND_PX.h;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high"; ctx.drawImage(field, 0, 0, canvas.width, canvas.height);
  yield 0.84;
  ctx.setTransform(RES, 0, 0, RES, -GROUND.x * RES, -GROUND.y * RES); ctx.lineCap = "round"; ctx.lineJoin = "round";
  const rng = mulberry32(404);

  // Jalan berbatu di alun-alun dan reruntuhan
  const slab = (cx: number, cy: number, r: number, n: number, color: string) => {
    for (let i = 0; i < n; i++) {
      const a = rng() * 6.28, q = Math.sqrt(rng()) * r, s = tileToScreen(cx + Math.cos(a) * q, cy + Math.sin(a) * q), w = 6 + rng() * 6;
      const pts: Pt[] = Array.from({ length: 6 }, (_, k) => [s.x + Math.cos(k * 1.047) * w * (0.85 + rng() * 0.3), s.y + Math.sin(k * 1.047) * w * 0.5 * (0.85 + rng() * 0.3)]);
      wash(ctx, rng, poly(pts, rng, 0.6), rng() < 0.5 ? color : dark(color, 0.1), { alpha: 0.6, edge: 0.32, bloom: 0 });
    }
  };
  slab(VILLAGE_CENTER.x, VILLAGE_CENTER.y, 1.8, 60, "#cdbb9a"); slab(RUINS_CENTER.x, RUINS_CENTER.y, 3, 90, "#b3aea6");
  yield 0.88;

  for (let i = 0; i < 5200; i++) {
    const x = rng() * MAP_SIZE, y = rng() * MAP_SIZE, s = tileToScreen(x, y), k = rng();
    if (Math.min(x, y, MAP_SIZE - x, MAP_SIZE - y) < 0.7 || waterDist(x, y) < 0.3) continue;
    const pd = pathDist(x, y), village = x - y < -7.5;
    if (pd < 0.05) { if (k < 0.3) { ctx.fillStyle = rgba("#a98a62", 0.4); ellipse(s.x, s.y, 1.5 + rng() * 1.8, 1 + rng())(ctx); ctx.fill(); } continue; }
    if (k < 0.7) {
      const c = rng() < 0.5 ? "#5f7f52" : rng() < 0.6 ? "#7d9a5c" : "#d3d99a", h = 4 + rng() * 5;
      for (const q of [-1, 0, 1]) stroke(ctx, (g) => { g.beginPath(); g.moveTo(s.x + q * 1.6, s.y); g.quadraticCurveTo(s.x + q * 2, s.y - h * 0.6, s.x + q * 3.4 + 1, s.y - h * (q ? 0.8 : 1)); }, rgba(c, 0.55), 1.2);
    } else if (k < (village ? 0.92 : 0.8)) {
      const c = ["#f6efe0", "#e6b8c0", "#f1d06f", "#b9a7dc"][Math.floor(rng() * 4)];
      for (let q = 0; q < 3; q++) { const fx = s.x + (rng() - 0.5) * 14, fy = s.y + (rng() - 0.5) * 7; ctx.fillStyle = rgba(c, 0.95); for (let m = 0; m < 5; m++) { ellipse(fx + Math.cos(m * 1.257) * 1.5, fy + Math.sin(m * 1.257) * 1.15, 1.15, 0.95)(ctx); ctx.fill(); } ctx.fillStyle = "#d99a3a"; ellipse(fx, fy, 0.75, 0.65)(ctx); ctx.fill(); }
    } else if (!village && k < 0.84) {
      wash(ctx, rng, ellipse(s.x, s.y - 4, 4, 2.6), "#c8694c", { edge: 0.4, ink: 0.35 }); stroke(ctx, line([s.x, s.y - 2.4], [s.x, s.y + 1.5]), "#f0e2c4", 2.2);
    } else dabs(ctx, rng, village ? "#9fb072" : "#5c7c58", 6, s.x, s.y, 13, 6, 4.5, 0.2);
    if (i % 900 === 0) yield 0.88 + (i / 5200) * 0.08;
  }

  // Lantai jembatan; pagarnya sprite terpisah supaya ikut depth sorting.
  const at = (along: number, across: number): Vec2 => tileToScreen(BRIDGE.x + BRIDGE.ax * along - BRIDGE.ay * across, BRIDGE.y + BRIDGE.ay * along + BRIDGE.ax * across);
const under = at(0, 1.28);
  for (let i = 0; i < 6; i++) { ctx.fillStyle = "rgba(38,62,88,.07)"; ellipse(under.x, under.y, 62 - i * 4, 15 - i * 1.6)(ctx); ctx.fill(); }
  const planks = 20;
  for (let i = 0; i < planks; i++) {
    const a = at(-2.15 + (i / planks) * 4.3, -1.14), b = at(-2.15 + ((i + 0.93) / planks) * 4.3, 1.14), lift = (1 - ((i - planks / 2 + 0.5) / (planks / 2)) ** 2) * 6;
    wash(ctx, rng, poly([[a.x, a.y - lift], [b.x, a.y - lift], [b.x, b.y - lift + 2], [a.x, b.y - lift + 2]], rng, 0.7), ["#b98f67", "#a97f5a", "#c49c74"][i % 3], { edge: 0.4, bloom: 0.25, ink: 0.35, box: [a.x, a.y, b.x - a.x, b.y - a.y] });
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = "source-atop"; ctx.fillStyle = grainPattern(ctx); ctx.fillRect(0, 0, canvas.width, canvas.height);
  yield 1;
  return canvas;
}
