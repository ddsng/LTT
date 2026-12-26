import { MAP_SIZE } from "../constants/index.ts";
import type { Vec2 } from "../types/index.ts";

export type Collider =
  | { type: "circle"; x: number; y: number; r: number }
  | { type: "box"; x: number; y: number; hx: number; hy: number }
  | { type: "capsule"; a: Vec2; b: Vec2; r: number; water?: boolean };

/** Area yang menonaktifkan collider air (jembatan). */
export interface BridgeZone { x: number; y: number; ax: number; ay: number; halfLen: number; halfWidth: number }

export class CollisionWorld {
  private readonly cells: Collider[][] = Array.from({ length: MAP_SIZE * MAP_SIZE }, () => []);
  private readonly margin = 0.85;

  constructor(readonly colliders: readonly Collider[], readonly bridge: BridgeZone) {
    for (const c of colliders) {
      let x0: number, y0: number, x1: number, y1: number;
      if (c.type === "circle") { x0 = c.x - c.r; x1 = c.x + c.r; y0 = c.y - c.r; y1 = c.y + c.r; }
      else if (c.type === "box") { x0 = c.x - c.hx; x1 = c.x + c.hx; y0 = c.y - c.hy; y1 = c.y + c.hy; }
      else {
        x0 = Math.min(c.a.x, c.b.x) - c.r; x1 = Math.max(c.a.x, c.b.x) + c.r;
        y0 = Math.min(c.a.y, c.b.y) - c.r; y1 = Math.max(c.a.y, c.b.y) + c.r;
      }
      // Satu tile ekstra supaya entitas beradius < 1 cukup memeriksa sel tempatnya berdiri.
      for (let cy = Math.max(0, Math.floor(y0 - 1)); cy <= Math.min(MAP_SIZE - 1, Math.floor(y1 + 1)); cy++)
        for (let cx = Math.max(0, Math.floor(x0 - 1)); cx <= Math.min(MAP_SIZE - 1, Math.floor(x1 + 1)); cx++)
          this.cells[cy * MAP_SIZE + cx].push(c);
    }
  }

  onBridge(x: number, y: number) {
    const b = this.bridge, dx = x - b.x, dy = y - b.y;
    return Math.abs(dx * b.ax + dy * b.ay) <= b.halfLen && Math.abs(-dx * b.ay + dy * b.ax) <= b.halfWidth;
  }

  private near(x: number, y: number) {
    const cx = Math.max(0, Math.min(MAP_SIZE - 1, Math.floor(x)));
    const cy = Math.max(0, Math.min(MAP_SIZE - 1, Math.floor(y)));
    return this.cells[cy * MAP_SIZE + cx];
  }

  /** Dorong lingkaran keluar dari semua collider; hasilnya "meluncur" di sepanjang dinding. */
  resolve(p: Vec2, radius: number): Vec2 {
    let { x, y } = p;
    for (let iter = 0; iter < 3; iter++) {
      let moved = false;
      const bridge = this.onBridge(x, y);
      for (const c of this.near(x, y)) {
        let nx = 0, ny = 0, pen = 0;
        if (c.type === "box") {
          const qx = Math.max(c.x - c.hx, Math.min(c.x + c.hx, x));
          const qy = Math.max(c.y - c.hy, Math.min(c.y + c.hy, y));
          const dx = x - qx, dy = y - qy, d = Math.hypot(dx, dy);
          if (d > 1e-9) { pen = radius - d; nx = dx / d; ny = dy / d; }
          else {
            const ox = c.hx - Math.abs(x - c.x), oy = c.hy - Math.abs(y - c.y);
            if (ox < oy) { nx = x < c.x ? -1 : 1; pen = ox + radius; } else { ny = y < c.y ? -1 : 1; pen = oy + radius; }
          }
        } else {
          let qx: number, qy: number;
          if (c.type === "circle") { qx = c.x; qy = c.y; }
          else {
            if (c.water && bridge) continue;
            const dx = c.b.x - c.a.x, dy = c.b.y - c.a.y;
            const t = Math.max(0, Math.min(1, ((x - c.a.x) * dx + (y - c.a.y) * dy) / (dx * dx + dy * dy || 1)));
            qx = c.a.x + dx * t; qy = c.a.y + dy * t;
          }
          const dx = x - qx, dy = y - qy, d = Math.hypot(dx, dy);
          pen = radius + c.r - d;
          if (d > 1e-9) { nx = dx / d; ny = dy / d; } else nx = 1;
        }
        if (pen > 1e-6) { x += nx * pen; y += ny * pen; moved = true; }
      }
      const m = this.margin;
      x = Math.max(m, Math.min(MAP_SIZE - m, x));
      y = Math.max(m, Math.min(MAP_SIZE - m, y));
      if (!moved) break;
    }
    return { x, y };
  }

  /** Apakah lingkaran bisa berdiri di sini tanpa terdorong? */
  isFree(x: number, y: number, radius: number) {
    const p = this.resolve({ x, y }, radius);
    return Math.hypot(p.x - x, p.y - y) < 1e-3;
  }

  /** Gerak dengan sub-langkah pendek supaya tidak menembus objek tipis; batalkan bila tetap terjepit. */
  move(p: Vec2, dx: number, dy: number, radius: number): Vec2 {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.12));
    let cur = p;
    for (let i = 0; i < n; i++) {
      const next = this.resolve({ x: cur.x + dx / n, y: cur.y + dy / n }, radius);
      if (!this.isFree(next.x, next.y, radius * 0.9)) return cur;
      cur = next;
    }
    return cur;
  }
}
