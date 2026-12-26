import { mulberry32, type Rng } from "@ltt/shared";
import { INK, blob, dabs, dark, ellipse, grain, light, line, makeCanvas, mix, poly, rgba, smooth, stroke, wash, type Pt } from "./watercolor.ts";

/** Gambar benda dunia. ax/ay = titik kaki di dalam kanvas (satuan piksel dunia), dasar depth sorting. */
export interface Art { canvas: HTMLCanvasElement; ax: number; ay: number }
type Ctx = CanvasRenderingContext2D;

function art(w: number, h: number, ax: number, ay: number, seed: number, draw: (ctx: Ctx, rng: Rng) => void): Art {
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.translate(ax, ay);
  draw(ctx, mulberry32(seed));
  grain(canvas);
  return { canvas, ax, ay };
}
/** Titik 3D (tile, tile, tinggi px) ke layar lokal. */
const P = (x: number, y: number, z = 0): Pt => [(x - y) * 32, (x + y) * 16 - z];

const GREENS = ["#7f9c66", "#8fa86c", "#6d9170"], PINES = ["#5b8068", "#668a63", "#4f7a70"], GOLDS = ["#d8b15c", "#d99a62", "#c9b868"];

function broadleaf(seed: number, color: string) {
  return art(120, 136, 60, 124, seed, (ctx, rng) => {
    wash(ctx, rng, smooth([[-5, 1], [-4, -22], [-9, -44], [-3, -40], [1, -50], [4, -40], [9, -46], [5, -22], [7, 1], [0, 3]]), "#94714f", { edge: 0.5, bloom: 0.35, ink: 0.5, box: [-9, -50, 18, 52] });
    const puffs: [number, number, number, number, number][] = [
      [-24, -54, 21, 17, 0.26], [24, -52, 21, 17, 0.3], [0, -50, 25, 17, 0.2], [-16, -74, 23, 19, 0.06], [18, -74, 22, 19, 0.1], [0, -92, 21, 17, -0.18],
    ];
    for (const [x, y, rx, ry, sh] of puffs) {
      const c = sh >= 0 ? dark(color, sh) : light(color, -sh), jx = (rng() - 0.5) * 6, jy = (rng() - 0.5) * 5;
      wash(ctx, rng, smooth(blob(rng, x + jx, y + jy, rx, ry, 0.13, 10)), c, { alpha: 0.95, edge: 0.34, bloom: 0.36, ink: 0.16, box: [x - rx, y - ry, rx * 2, ry * 2] });
      dabs(ctx, rng, light(c, 0.55), 9, x + jx - 4, y + jy - 5, rx * 0.7, ry * 0.6, 2.6, 0.5);
      dabs(ctx, rng, dark(c, 0.4), 7, x + jx + 4, y + jy + 6, rx * 0.7, ry * 0.5, 2.6, 0.32);
    }
  });
}
function pine(seed: number, color: string) {
  return art(96, 150, 48, 140, seed, (ctx, rng) => {
    wash(ctx, rng, poly([[-4, 1], [-3, -24], [3, -24], [5, 1]], rng), "#86654a", { edge: 0.5, ink: 0.5 });
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const y = -14 - i * 22, w = 35 - i * 5.6, top = y - 38, sk = (rng() - 0.5) * 4, c = mix(dark(color, 0.24), light(color, 0.14), i / (tiers - 1));
      const pts: Pt[] = [[sk, top]];
      for (let k = 0; k <= 5; k++) { const x = w - (k / 5) * w * 2; pts.push([x, y - Math.abs(x) * 0.12 + (k % 2 ? -4.5 : 2.5) + rng() * 2]); }
      wash(ctx, rng, poly(pts, rng, 2), c, { alpha: 0.96, edge: 0.36, bloom: 0.34, ink: 0.18, box: [-w, top, w * 2, 40] });
      for (let k = 0; k < 6; k++) { const x = (rng() - 0.5) * w * 1.1, yy = y - 6 - rng() * 14; stroke(ctx, line([x, yy], [x + (x > 0 ? 4 : -4), yy + 5]), rgba(k % 2 ? light(c, 0.5) : dark(c, 0.4), 0.42), 1.3); }
    }
  });
}
const bush = (seed: number, color: string) => art(64, 50, 32, 42, seed, (ctx, rng) => {
  for (const [x, y, r, s] of [[-12, -9, 13, 0.2], [12, -9, 13, 0.24], [0, -17, 15, 0.02]]) {
    wash(ctx, rng, smooth(blob(rng, x, y, r, r * 0.8, 0.14, 9)), dark(color, s), { edge: 0.36, bloom: 0.3, ink: 0.2, box: [x - r, y - r, r * 2, r * 2] });
    dabs(ctx, rng, light(color, 0.5), 5, x - 2, y - 3, r * 0.7, r * 0.5, 2.2, 0.5);
  }
  dabs(ctx, rng, seed % 2 ? "#c8694c" : "#f3e6f0", 7, 0, -13, 18, 10, 1.7, 1);
});
const rock = (seed: number, s = 1) => art(64, 50, 32, 40, seed, (ctx, rng) => {
  const g = "#a9a79f";
  wash(ctx, rng, poly([[-22 * s, 1], [-19 * s, -14], [-6, -25 * s], [9, -22 * s], [21 * s, -10], [22 * s, 2], [4, 7]], rng, 2), g, { edge: 0.45, bloom: 0.4, ink: 0.4, box: [-22, -26, 44, 34] });
  wash(ctx, rng, poly([[-6, -25 * s], [9, -22 * s], [3, -11], [-14, -11]], rng), light(g, 0.35), { alpha: 0.7, edge: 0.1 });
  dabs(ctx, rng, "#7f9c66", 14, -5, -17, 13, 6, 3, 0.55);
});

function house(seed: number, roof: string, wall: string) {
  return art(250, 220, 125, 162, seed, (ctx, rng) => {
    const h = 1.32, H = 46, R = 50, o = 0.24;
    const face = (pts: Pt[], c: string) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); wash(ctx, rng, poly(pts, rng, 1), c, { edge: 0.4, bloom: 0.3, ink: 0.5, box: [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)] }); };
    const beam = (a: Pt, b: Pt, w = 3.4) => { stroke(ctx, line(a, b), "#7c5a41", w); stroke(ctx, line(a, b), rgba("#4a3426", 0.35), 1); };
    face([P(-h, h), P(h, h), P(h, h, H), P(-h, h, H)], wall);
    face([P(h, h), P(h, -h), P(h, -h, H), P(h, 0, H + R), P(h, h, H)], dark(wall, 0.16));
    // Pondasi batu
    for (let i = 0; i < 9; i++) { const t = -h + ((i + 0.5) / 9) * 2 * h; for (const p of [P(t, h, 3), P(h, t, 3)]) wash(ctx, rng, smooth(blob(rng, p[0], p[1], 7, 4.4, 0.12, 8)), mix("#a9a296", "#8d8a92", rng()), { edge: 0.4, ink: 0.3 }); }
    beam(P(-h, h), P(-h, h, H)); beam(P(h, h), P(h, h, H), 4); beam(P(h, -h), P(h, -h, H)); beam(P(h, h, H), P(h, -h, H)); beam(P(h, 0, H), P(h, 0, H + R - 8));
    // Jendela (sisi kiri) dan pintu (sisi kanan)
    const pane = (x0: number, x1: number, z0: number, z1: number, left: boolean) => {
      const q = (t: number, z: number) => (left ? P(t, h, z) : P(h, t, z));
      const quad = poly([q(x0, z0), q(x1, z0), q(x1, z1), q(x0, z1)]);
      wash(ctx, rng, quad, "#f6d98c", { edge: 0.3, bloom: 0 }); stroke(ctx, quad, "#7c5a41", 2.6);
      const m = (x0 + x1) / 2, zm = (z0 + z1) / 2; stroke(ctx, line(q(m, z0), q(m, z1)), "#7c5a41", 1.4); stroke(ctx, line(q(x0, zm), q(x1, zm)), "#7c5a41", 1.4);
      const [bx, by] = q(m, z0 - 3); dabs(ctx, rng, "#7f9c66", 12, bx, by, 13, 4, 3, 0.9); dabs(ctx, rng, "#c8566a", 8, bx, by - 2, 13, 4, 1.9, 1); dabs(ctx, rng, "#fff1d8", 5, bx, by - 2, 13, 4, 1.5, 1);
    };
    pane(-0.85, -0.25, 17, 35, true); pane(0.35, 0.95, 17, 35, true);
    const door = smooth([P(h, 0.42, 0), P(h, -0.32, 0), P(h, -0.34, 28), P(h, 0.05, 40), P(h, 0.44, 28)]);
    wash(ctx, rng, door, "#8b5f43", { edge: 0.5, ink: 0.6, bloom: 0.2, box: [30, -40, 40, 50] });
    ctx.fillStyle = "#e0b44c"; const [kx, ky] = P(h, -0.14, 15); ellipse(kx, ky, 1.6, 1.8)(ctx); ctx.fill();
    const [wx, wy] = P(h, 0, H + 18); wash(ctx, rng, ellipse(wx, wy, 6, 7.4), "#f6d98c", { edge: 0.3 }); stroke(ctx, ellipse(wx, wy, 6, 7.4), "#7c5a41", 2.2);
    // Cerobong
    const [cx, cy] = P(-0.6, -0.35, H + R - 12);
    face([[cx - 7, cy + 14], [cx + 7, cy + 18], [cx + 7, cy - 20], [cx - 7, cy - 24]], "#a08a7c"); wash(ctx, rng, ellipse(cx, cy - 22, 9, 4), "#8d7568", { edge: 0.5, ink: 0.4 });
    // Atap
    const L = h + o, slope: Pt[] = [P(-L, 0, H + R), P(L, 0, H + R), P(L, L, H - 7), P(-L, L, H - 7)];
    face([P(L, 0, H + R + 3), P(L, -L, H - 5), P(L - 0.12, -L, H - 9), P(L - 0.1, 0, H + R - 5)], dark(roof, 0.3));
    face(slope, roof);
    const at = (u: number, v: number): Pt => { const x = -L + u * 2 * L; return P(x, v * L, H + R + v * (-7 - R)); };
    for (let r = 1; r < 7; r++) for (let k = 0; k < 13; k++) {
      const u = (k + (r % 2) * 0.5) / 13; if (u > 0.985) continue;
      const a = at(u, r / 7), b = at(Math.min(1, u + 1 / 13), r / 7), m = at(Math.min(1, u + 0.5 / 13), r / 7 + 0.035);
      if (rng() < 0.3) { const a2 = at(u, (r - 1) / 7), b2 = at(Math.min(1, u + 1 / 13), (r - 1) / 7); ctx.fillStyle = rgba(rng() < 0.5 ? light(roof, 0.45) : dark(roof, 0.35), 0.24); poly([a2, b2, b, a])(ctx); ctx.fill(); }
      stroke(ctx, (c) => { c.beginPath(); c.moveTo(...a); c.quadraticCurveTo(...m, ...b); }, rgba(dark(roof, 0.55), 0.5), 1.1);
    }
    dabs(ctx, rng, "#8aa06a", 18, ...at(0.2, 0.85), 26, 8, 3.4, 0.55);
    stroke(ctx, line(P(-L, 0, H + R), P(L, 0, H + R)), rgba(dark(roof, 0.4), 0.85), 3.2);
    dabs(ctx, rng, "#7f9c66", 34, ...P(-0.3, h + 0.12), 46, 7, 3.2, 0.7);
  });
}

const well = art(90, 100, 45, 80, 31, (ctx, rng) => {
  for (const s of [-1, 1]) stroke(ctx, line([s * 20, -8], [s * 20, -50]), "#7c5a41", 4);
  wash(ctx, rng, smooth([[-25, -14], [25, -14], [25, 4], [0, 14], [-25, 4]]), "#aaa59c", { edge: 0.5, bloom: 0.3, ink: 0.5, box: [-25, -16, 50, 30] });
  for (let i = 0; i < 12; i++) stroke(ctx, smooth(blob(rng, -20 + (i % 6) * 8, -4 + Math.floor(i / 6) * 8 + (3 - Math.abs((i % 6) - 2.5)), 4, 3, 0.1, 7)), rgba(INK, 0.28), 0.9);
  wash(ctx, rng, ellipse(0, -14, 25, 11), "#c2bcb0", { edge: 0.5, ink: 0.5 }); wash(ctx, rng, ellipse(0, -13, 18, 7.4), "#4f8a93", { edge: 0.6 });
  stroke(ctx, line([0, -46], [0, -24]), "#8f7a5a", 1.3); wash(ctx, rng, poly([[-5, -28], [5, -28], [4, -19], [-4, -19]]), "#94714f", { edge: 0.5, ink: 0.5 });
  wash(ctx, rng, poly([[-31, -46], [0, -72], [31, -46], [24, -42], [0, -60], [-24, -42]], rng), "#c06a4c", { edge: 0.45, ink: 0.5 });
  wash(ctx, rng, poly([[-31, -46], [0, -72], [31, -46]], rng), "#c06a4c", { edge: 0.45, ink: 0.5, bloom: 0.3, box: [-31, -72, 62, 26] });
});
const stall = art(120, 110, 60, 84, 37, (ctx, rng) => {
  const h = 0.72;
  for (const [x, y] of [[-h, h], [h, h], [h, -h]]) stroke(ctx, line(P(x, y), P(x, y, 50)), "#7c5a41", 3.4);
  wash(ctx, rng, poly([P(-h, h), P(h, h), P(h, h, 20), P(-h, h, 20)], rng), "#b08a5e", { edge: 0.45, ink: 0.5 });
  wash(ctx, rng, poly([P(h, h), P(h, -h), P(h, -h, 20), P(h, h, 20)], rng), "#96724c", { edge: 0.45, ink: 0.5 });
  wash(ctx, rng, poly([P(-h, h, 20), P(h, h, 20), P(h, -h, 20), P(-h, -h, 20)], rng), "#cda878", { edge: 0.35, ink: 0.4 });
  for (const [x, y, c] of [[-0.3, 0.4, "#c8566a"], [0.1, 0.45, "#d8963f"], [0.42, 0.3, "#7f9c66"], [0.45, -0.2, "#c8566a"]] as const) { const [sx, sy] = P(x, y, 22); for (let i = 0; i < 5; i++) wash(ctx, rng, ellipse(sx + (rng() - 0.5) * 12, sy - rng() * 5, 3.4, 3.2), c, { edge: 0.5, ink: 0.3 }); }
  const n = 6, H2 = 60;
  for (let i = 0; i < n; i++) { const a = -0.95 + (i / n) * 1.9, b = a + 1.9 / n, c = i % 2 ? "#f3e6cc" : "#c8694c"; wash(ctx, rng, poly([P(a, -0.6, H2 + 8), P(b, -0.6, H2 + 8), P(b, 0.95, H2 - 14), P((a + b) / 2, 1, H2 - 20), P(a, 0.95, H2 - 14)]), c, { edge: 0.35, ink: 0.35 }); }
});
const lamp = art(40, 86, 20, 78, 41, (ctx, rng) => {
  stroke(ctx, line([0, 0], [0, -52], [7, -58]), "#6d5240", 3.4);
  wash(ctx, rng, poly([[1, -57], [13, -57], [11.6, -42], [2.4, -42]]), "#ffe6a0", { edge: 0.25, ink: 0.7 }); wash(ctx, rng, poly([[0, -56], [7, -64], [14, -56]]), "#5d4a44", { edge: 0.5, ink: 0.5 });
  dabs(ctx, rng, "#7f9c66", 8, 0, 0, 8, 3, 2.6, 0.8);
});
const fence = art(60, 56, 30, 38, 43, (ctx, rng) => {
  for (const z of [9, 18]) stroke(ctx, line(P(-0.5, 0, z), P(0.5, 0, z + 1)), "#a98762", 3.6);
  for (const x of [-0.42, 0, 0.42]) { const [a, b] = P(x, 0); wash(ctx, rng, poly([[a - 2.6, b], [a - 2.6, b - 23], [a, b - 27], [a + 2.6, b - 23], [a + 2.6, b]], rng, 0.5), "#c0a078", { edge: 0.45, ink: 0.5 }); }
  dabs(ctx, rng, "#7f9c66", 10, 0, 1, 18, 8, 2.6, 0.7);
});
const sign = (flip: boolean) => art(60, 64, 30, 56, 47, (ctx, rng) => {
  stroke(ctx, line([0, 0], [0, -40]), "#7c5a41", 4); const s = flip ? 1 : -1;
  wash(ctx, rng, poly([[-16 * s, -42], [14 * s, -40], [21 * s, -33], [14 * s, -26], [-16 * s, -27]], rng), "#caa577", { edge: 0.45, ink: 0.55 });
  stroke(ctx, line([-10 * s, -36], [9 * s, -35]), rgba(INK, 0.5), 1.2); stroke(ctx, line([-10 * s, -32], [4 * s, -31]), rgba(INK, 0.4), 1.2); dabs(ctx, rng, "#7f9c66", 8, 0, 0, 8, 3, 2.6, 0.8);
});

const STONE = "#b6b1a8";
function column(ctx: Ctx, rng: Rng, x: number, y: number, h: number, broken: boolean) {
  wash(ctx, rng, poly([[x - 16, y], [x, y + 8], [x + 16, y], [x + 16, y - 8], [x, y - 1], [x - 16, y - 8]], rng), dark(STONE, 0.12), { edge: 0.45, ink: 0.45 });
  const top: Pt[] = broken ? [[x + 10, y - h + 8], [x + 4, y - h - 4], [x - 2, y - h + 3], [x - 10, y - h - 8]] : [[x + 10, y - h], [x - 10, y - h]];
  wash(ctx, rng, poly([[x - 11, y - 5], [x, y], [x + 11, y - 5], ...top], rng), STONE, { edge: 0.45, bloom: 0.4, ink: 0.45, box: [x - 11, y - h, 22, h] });
  for (const k of [-4, 3]) stroke(ctx, line([x + k, y - 8], [x + k, y - h + 12]), rgba(dark(STONE, 0.5), 0.35), 1.2);
  if (!broken) wash(ctx, rng, poly([[x - 15, y - h + 2], [x, y - h + 8], [x + 15, y - h + 2], [x + 15, y - h - 7], [x, y - h - 13], [x - 15, y - h - 7]], rng), light(STONE, 0.2), { edge: 0.4, ink: 0.45 });
  dabs(ctx, rng, "#7f9c66", 16, x - 3, y - h * 0.3, 9, h * 0.32, 3, 0.6); dabs(ctx, rng, "#7f9c66", 10, x, y + 2, 15, 5, 3, 0.8);
}
const rune = (ctx: Ctx, x: number, y: number, s: number, c = "#c9b4f2") => {
  for (const [w, a] of [[5, 0.25], [1.7, 0.95]]) { stroke(ctx, line([x, y - 5 * s], [x, y + 5 * s]), rgba(c, a), w); stroke(ctx, line([x - 3 * s, y - 2 * s], [x, y - 5 * s], [x + 3 * s, y - 2 * s]), rgba(c, a), w); stroke(ctx, ellipse(x, y + s, 2.6 * s, 2.6 * s), rgba(c, a), w); }
};
const pillar = (seed: number) => art(50, 112, 25, 98, seed, (ctx, rng) => { column(ctx, rng, 0, 0, 78, false); rune(ctx, 0, -46, 0.9); });
const pillarBroken = (seed: number) => art(74, 72, 34, 58, seed, (ctx, rng) => { column(ctx, rng, 0, 0, 36 + (seed % 3) * 6, true); wash(ctx, rng, poly([[17, 6], [22, -4], [33, -3], [36, 5], [26, 10]], rng), STONE, { edge: 0.45, ink: 0.4 }); });
const arch = art(130, 160, 65, 122, 71, (ctx, rng) => {
  column(ctx, rng, -32, -16, 74, false); column(ctx, rng, 32, 16, 74, false);
  wash(ctx, rng, smooth([[-50, -92], [-30, -112], [6, -106], [40, -86], [51, -62], [47, -52], [34, -64], [4, -84], [-24, -92], [-46, -80]]), STONE, { edge: 0.45, bloom: 0.4, ink: 0.5, box: [-50, -112, 100, 60] });
  rune(ctx, 3, -95, 0.9); dabs(ctx, rng, "#7f9c66", 30, -8, -103, 34, 7, 3.6, 0.7);
  for (let i = 0; i < 6; i++) { const x = -34 + i * 12, y = -96 + i * 6; stroke(ctx, (c) => { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y + 12, x - 1, y + 14 + rng() * 14); }, rgba("#6d9170", 0.75), 1.5); }
});
const altar = art(90, 70, 45, 48, 73, (ctx, rng) => {
  wash(ctx, rng, poly([[-34, -2], [0, 15], [34, -2], [34, -12], [0, 5], [-34, -12]], rng), dark(STONE, 0.16), { edge: 0.45, ink: 0.5 }); wash(ctx, rng, poly([[-34, -12], [0, 5], [34, -12], [0, -29]], rng), light(STONE, 0.14), { edge: 0.4, ink: 0.45, bloom: 0.3, box: [-34, -29, 68, 34] });
  stroke(ctx, ellipse(0, -12, 17, 8.5), rgba("#e8c868", 0.35), 5); stroke(ctx, ellipse(0, -12, 17, 8.5), "#e8c868", 1.6); dabs(ctx, rng, "#7f9c66", 14, -20, 2, 14, 5, 3, 0.75);
});
const stump = art(50, 40, 25, 30, 79, (ctx, rng) => {
  wash(ctx, rng, smooth([[-15, 4], [-12, -14], [12, -14], [16, 4], [0, 9]]), "#94714f", { edge: 0.5, ink: 0.5 }); wash(ctx, rng, ellipse(0, -14, 12, 6), "#d9bd8e", { edge: 0.4, ink: 0.5 }); stroke(ctx, ellipse(0, -14, 7, 3.4), rgba("#94714f", 0.7), 1); stroke(ctx, ellipse(0, -14, 3, 1.5), rgba("#94714f", 0.7), 1);
  wash(ctx, rng, smooth([[10, 0], [13, -8], [20, -7], [21, -1]]), "#c8694c", { edge: 0.4, ink: 0.4 }); stroke(ctx, line([15.5, 0], [15.5, 5]), "#f0e2c4", 3);
});
const log = art(84, 60, 42, 38, 83, (ctx, rng) => {
  wash(ctx, rng, poly([P(-0.6, 0, 0), P(0.6, 0, -3), P(0.6, 0, 14), P(-0.6, 0, 16)], rng), "#94714f", { edge: 0.5, bloom: 0.3, ink: 0.5, box: [-20, -26, 40, 40] }); const [x, y] = P(0.6, 0, 5.5); wash(ctx, rng, ellipse(x, y, 6.4, 8.8), "#d9bd8e", { edge: 0.4, ink: 0.5 }); stroke(ctx, ellipse(x, y, 3.2, 4.6), rgba("#94714f", 0.7), 1); dabs(ctx, rng, "#7f9c66", 16, -8, -16, 15, 6, 3.2, 0.75);
});
const lumenStone = (seed: number) => art(50, 70, 25, 58, seed, (ctx, rng) => { wash(ctx, rng, poly([[-14, 2], [-12, -30], [-3, -47], [7, -42], [13, -20], [15, 3], [0, 8]], rng, 2), "#9b99ac", { edge: 0.5, bloom: 0.4, ink: 0.45, box: [-14, -47, 29, 54] }); rune(ctx, 0, -22, 1.1); dabs(ctx, rng, "#7f9c66", 12, 0, 3, 14, 4, 3, 0.8); });

const herb = art(40, 40, 20, 34, 91, (ctx, rng) => {
  for (const s of [-1.2, -0.6, 0, 0.6, 1.2]) { const x = s * 9, y = -15 + Math.abs(s) * 5; stroke(ctx, (c) => { c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(x * 0.3, y * 0.7, x, y); }, "#6d9170", 1.8); wash(ctx, rng, smooth(blob(rng, x, y - 2, 4, 4.4, 0.1, 6)), "#a9d3dc", { edge: 0.4, ink: 0.35 }); ctx.fillStyle = "#fff8d8"; ellipse(x, y - 2, 1.4, 1.4)(ctx); ctx.fill(); }
});
const chest = (open: boolean) => art(64, 60, 32, 46, 97, (ctx, rng) => {
  const w = 0.42, d = 0.3, H = 15, c = "#a5744a";
  if (open) wash(ctx, rng, poly([P(-w, -d, H), P(w, -d, H), P(w, -d - 0.1, H + 17), P(-w, -d - 0.1, H + 17)], rng), dark(c, 0.15), { edge: 0.5, ink: 0.6 });
  wash(ctx, rng, poly([P(-w, d), P(w, d), P(w, d, H), P(-w, d, H)], rng), c, { edge: 0.5, ink: 0.6 }); wash(ctx, rng, poly([P(w, d), P(w, -d), P(w, -d, H), P(w, d, H)], rng), dark(c, 0.18), { edge: 0.5, ink: 0.6 });
  if (open) wash(ctx, rng, poly([P(-w, d, H), P(w, d, H), P(w, -d, H), P(-w, -d, H)]), "#f2cf73", { edge: 0.6, ink: 0.4 });
  else { wash(ctx, rng, smooth([P(-w, d, H), P(w, d, H), P(w, d * 0.4, H + 9), P(w, -d, H + 4), P(-w, -d, H + 6), P(-w, 0, H + 11)]), light(c, 0.1), { edge: 0.5, ink: 0.6 }); }
  for (const x of [-0.25, 0.25]) stroke(ctx, line(P(x, d), P(x, d, H)), "#d9ac4c", 2.2); const [lx, ly] = P(0, d, H - 2); wash(ctx, rng, ellipse(lx, ly, 3, 3.4), "#e6bd58", { edge: 0.5, ink: 0.6 });
});
const bell = art(48, 56, 24, 46, 101, (ctx, rng) => {
  const g = "#e0ae48"; stroke(ctx, ellipse(0, -36, 4, 4), dark(g, 0.3), 2.4); wash(ctx, rng, ellipse(0, -5, 3.4, 3.4), dark(g, 0.35), { edge: 0.5, ink: 0.5 });
  wash(ctx, rng, smooth([[-5, -33], [5, -33], [9, -22], [11, -13], [17, -7], [0, -3], [-17, -7], [-11, -13], [-9, -22]]), g, { edge: 0.5, bloom: 0.4, ink: 0.6, box: [-16, -33, 32, 30] }); stroke(ctx, line([-5, -28], [-8, -14]), rgba("#fff6d8", 0.85), 2.2); stroke(ctx, line([-11, -11], [0, -8.5], [11, -11]), rgba(dark(g, 0.5), 0.6), 1.2);
});
const clue = art(64, 40, 32, 20, 103, (ctx, rng) => { for (const [x, y, r] of [[-14, 3, 8], [0, -3, 10], [15, 4, 7], [6, 8, 4], [-20, -4, 4]]) { wash(ctx, rng, smooth(blob(rng, x, y, r, r * 0.52, 0.2, 9)), "#8fbf7a", { alpha: 0.85, edge: 0.6 }); ctx.fillStyle = "rgba(255,255,255,.65)"; ellipse(x - r * 0.3, y - r * 0.18, r * 0.24, r * 0.12)(ctx); ctx.fill(); } });
const rail = art(220, 50, 110, 38, 107, (ctx, rng) => {
  const lift = (x: number) => (1 - (x / 92) ** 2) * 7;
  for (const z of [10, 21]) stroke(ctx, (c) => { c.beginPath(); for (let x = -92; x <= 92; x += 8) c.lineTo(x, -z - lift(x)); }, z > 15 ? "#a98060" : "#96704f", 4.2);
  for (let x = -92; x <= 92; x += 30.6) { const y = -lift(x); wash(ctx, rng, poly([[x - 3.4, y + 3], [x - 3.4, y - 26], [x, y - 30], [x + 3.4, y - 26], [x + 3.4, y + 3]], rng, 0.5), "#8b664a", { edge: 0.5, ink: 0.55 }); }
});

/** Titik cahaya lembut untuk lentera, Lumen, dan partikel. */
function glow(color: string, r: number) {
  const { canvas, ctx } = makeCanvas(r * 2, r * 2, 1); const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, rgba(color, 0.9)); g.addColorStop(0.25, rgba(color, 0.42)); g.addColorStop(1, rgba(color, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, r * 2, r * 2);
  return { canvas, ax: r / RES_GLOW, ay: r / RES_GLOW };
}
const RES_GLOW = 2;
const splat = art(20, 20, 10, 10, 5, (ctx, rng) => { ctx.fillStyle = "#fff"; smooth(blob(rng, 0, 0, 7, 7, 0.25, 9))(ctx); ctx.fill(); });
const shadow = (() => { const { canvas, ctx } = makeCanvas(64, 32); const g = ctx.createRadialGradient(32, 16, 1, 32, 16, 30); g.addColorStop(0, "rgba(56,44,72,.5)"); g.addColorStop(0.6, "rgba(56,44,72,.3)"); g.addColorStop(1, "rgba(56,44,72,0)"); ctx.save(); ctx.translate(0, 8); ctx.scale(1, 0.5); ctx.fillStyle = g; ctx.fillRect(0, -16, 64, 64); ctx.restore(); return { canvas, ax: 32, ay: 16 }; })();
const ripple = art(60, 12, 30, 6, 9, (ctx) => { stroke(ctx, (c) => { c.beginPath(); c.moveTo(-24, 1); c.quadraticCurveTo(-10, -3, 2, 0); c.quadraticCurveTo(14, 3, 25, -1); }, "rgba(255,255,255,.85)", 1.8); });

/** Semua tekstur, dibuat satu per satu supaya layar muat tetap responsif. */
export const ART: [string, () => Art][] = [
  ...GREENS.map((c, i) => [`treeRound-${i}`, () => broadleaf(11 + i, c)] as [string, () => Art]),
  ...PINES.map((c, i) => [`treePine-${i}`, () => pine(17 + i, c)] as [string, () => Art]),
  ...GOLDS.map((c, i) => [`treeGold-${i}`, () => broadleaf(23 + i, c)] as [string, () => Art]),
  ...GREENS.map((c, i) => [`bush-${i}`, () => bush(51 + i, c)] as [string, () => Art]),
  ["rock-0", () => rock(61)], ["rock-1", () => rock(62, 0.85)],
  ["house-0", () => house(3, "#c8694c", "#f0dfc0")], ["house-1", () => house(4, "#8b7a9c", "#f2e4cc")], ["house-2", () => house(5, "#b98a4a", "#ecdcc0")],
  ["well-0", () => well], ["stall-0", () => stall], ["lamp-0", () => lamp], ["fence-0", () => fence], ["sign-0", () => sign(true)], ["sign-1", () => sign(false)],
  ["pillar-0", () => pillar(66)], ["pillar-1", () => pillar(67)], ["pillarBroken-0", () => pillarBroken(68)], ["pillarBroken-1", () => pillarBroken(70)], ["arch-0", () => arch], ["altar-0", () => altar],
  ["stump-0", () => stump], ["log-0", () => log], ["lumenStone-0", () => lumenStone(87)], ["lumenStone-1", () => lumenStone(88)],
  ["herb", () => herb], ["chest-ready", () => chest(false)], ["chest-used", () => chest(true)], ["bell", () => bell], ["clue", () => clue], ["rail", () => rail],
  ["glow-gold", () => glow("#ffdc8c", 64)], ["glow-lav", () => glow("#cdb8ff", 64)], ["splat", () => splat], ["shadow", () => shadow], ["ripple", () => ripple],
];
