import type { Vec2 } from "@ltt/shared";

/** Menampilkan entitas lain ~100 ms di belakang server supaya gerakannya mulus meski paket datang tidak rata. */
export class Interpolator {
  static readonly DELAY = 105;
  private buf: { t: number; x: number; y: number }[] = [];
  push(t: number, p: Vec2) {
    const last = this.buf.at(-1);
    if (last && Math.hypot(last.x - p.x, last.y - p.y) > 3) this.buf.length = 0; // teleport
    this.buf.push({ t, x: p.x, y: p.y });
    if (this.buf.length > 20) this.buf.shift();
  }
  sample(now: number, out: Vec2) {
    const t = now - Interpolator.DELAY, b = this.buf;
    if (!b.length) return;
    let i = b.length - 1;
    while (i > 0 && b[i].t > t) i--;
    const a = b[i], c = b[i + 1];
    if (!c || t <= a.t) { out.x = a.x; out.y = a.y; return; }
    const k = Math.min(1, (t - a.t) / Math.max(1, c.t - a.t));
    out.x = a.x + (c.x - a.x) * k; out.y = a.y + (c.y - a.y) * k;
  }
}
