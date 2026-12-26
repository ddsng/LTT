import { TILE_H, TILE_W } from "../constants/index.ts";
import type { Vec2 } from "../types/index.ts";

/** Konversi koordinat [GDD §20]. */
export const tileToScreen = (x: number, y: number): Vec2 => ({ x: (x - y) * (TILE_W / 2), y: (x + y) * (TILE_H / 2) });
export const screenToTile = (sx: number, sy: number): Vec2 => ({ x: sx / TILE_W + sy / TILE_H, y: sy / TILE_H - sx / TILE_W });

/** Input relatif layar (WASD) -> arah dunia ternormalisasi [GDD §21]. */
export function screenDirToWorld(sx: number, sy: number): Vec2 {
  const x = sx + sy, y = sy - sx;
  const len = Math.hypot(x, y);
  return len < 1e-6 ? { x: 0, y: 0 } : { x: x / len, y: y / len };
}

/** Arah dunia -> salah satu dari 8 arah hadap di layar (0 = kanan, searah jarum jam). */
export function facingFromWorld(x: number, y: number): number {
  const s = tileToScreen(x, y);
  return (Math.round(Math.atan2(s.y, s.x) / (Math.PI / 4)) + 8) % 8;
}

/** Koordinat bantu untuk menata map: u = kanan layar, v = bawah layar. */
export const uv = (u: number, v: number): Vec2 => ({ x: (v + u) / 2, y: (v - u) / 2 });
export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

export function distToSegment(px: number, py: number, a: Vec2, b: Vec2) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / l2));
  return Math.hypot(px - (a.x + dx * t), py - (a.y + dy * t));
}
export function distToPolyline(px: number, py: number, pts: readonly Vec2[]) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) best = Math.min(best, distToSegment(px, py, pts[i - 1], pts[i]));
  return best;
}
