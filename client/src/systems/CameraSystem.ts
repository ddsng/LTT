import type * as Phaser from "phaser";
import { GROUND } from "../art/ground.ts";

/** Kamera lembut dengan dead zone kecil dan sedikit melihat ke arah depan karakter [GDD §22]. */
export class CameraSystem {
  x = 0; y = 0;
  private lookX = 0; private lookY = 0; private shake = 0;
  constructor(private cam: Phaser.Cameras.Scene2D.Camera) {}
  static zoomFor(w: number, h: number, dpr: number) { return Math.max(1, Math.min(2.1, Math.min(h / 560, w / 860))) * dpr; }
  resize(w: number, h: number, dpr: number) { this.cam.setSize(w * dpr, h * dpr); this.cam.setZoom(CameraSystem.zoomFor(w, h, dpr)); }
  snap(x: number, y: number) { this.x = x; this.y = y; this.apply(); }
  kick(amount: number) { if (!matchMedia("(prefers-reduced-motion: reduce)").matches) this.shake = Math.max(this.shake, amount); }

  follow(tx: number, ty: number, aheadX: number, aheadY: number, dt: number) {
    const lk = 1 - Math.exp(-dt / 480);
    this.lookX += (aheadX * 42 - this.lookX) * lk; this.lookY += (aheadY * 26 - this.lookY) * lk;
    const dx = tx + this.lookX - this.x, dy = ty - 22 + this.lookY - this.y, d = Math.hypot(dx, dy), dead = 3;
    if (d > 700) return this.snap(tx, ty - 22);
    if (d > dead) { const k = (1 - Math.exp(-dt / 130)) * ((d - dead) / d); this.x += dx * k; this.y += dy * k; }
    this.shake *= Math.exp(-dt / 90);
    this.apply();
  }
  private apply() {
    const hw = this.cam.width / this.cam.zoom / 2, hh = this.cam.height / this.cam.zoom / 2;
    const clamp = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(hi, v)));
    this.x = clamp(this.x, GROUND.x + hw, GROUND.x + GROUND.w - hw); this.y = clamp(this.y, GROUND.y + hh, GROUND.y + GROUND.h - hh);
    const s = this.shake > 0.1 ? this.shake : 0;
    this.cam.centerOn(this.x + (Math.random() - 0.5) * s, this.y + (Math.random() - 0.5) * s);
  }
}
