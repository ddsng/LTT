import * as Phaser from "phaser";
import { ATTACK, tileToScreen, type SkillId, type Vec2 } from "@ltt/shared";
import type { CameraSystem } from "./CameraSystem.ts";

interface Live { t: number; life: number; draw(k: number): void; end(): void }

/** Efek sesaat: tebasan, cipratan cat, angka damage, dan lingkaran skill. */
export class Fx {
  private live: Live[] = [];
  private pool: Phaser.GameObjects.Image[] = [];
  constructor(private scene: Phaser.Scene, readonly cam: CameraSystem) {}
  update(dt: number) { this.live = this.live.filter((f) => { f.t += dt; if (f.t >= f.life) { f.end(); return false; } f.draw(f.t / f.life); return true; }); }

  slash(pos: Vec2, aim: Vec2) {
    const g = this.scene.add.graphics(), a0 = Math.atan2(aim.y, aim.x), p = { ...pos }, half = ATTACK.halfAngle, r = ATTACK.range * 0.95;
    g.setDepth(tileToScreen(p.x + aim.x, p.y + aim.y).y);
    const at = (a: number, q: number) => { const s = tileToScreen(p.x + Math.cos(a) * q, p.y + Math.sin(a) * q); return new Phaser.Math.Vector2(s.x, s.y - 16); };
    this.live.push({ t: 0, life: 210, end: () => g.destroy(), draw: (k) => {
      const head = a0 - half + half * 2 * Math.min(1, k * 2), tail = a0 - half + half * 2 * Math.max(0, k * 1.6 - 0.6), out = [], inn = [], n = 12;
      for (let i = 0; i <= n; i++) { const f = i / n, a = tail + (head - tail) * f; out.push(at(a, r)); inn.push(at(a, r - 0.62 * Math.sin(f * Math.PI * 0.75 + 0.3))); }
      g.clear().fillStyle(0xfff6dc, 0.8 * (1 - k)).fillPoints([...out, ...inn.reverse()], true).lineStyle(2, 0xe0b44c, 0.9 * (1 - k)).strokePoints(out, false);
    } });
  }
  splash(x: number, y: number, color: number, n: number) {
    for (let i = 0; i < n; i++) {
      const img = this.pool.pop() ?? this.scene.add.image(0, 0, "splat"), a = Math.random() * 6.28, v = 26 + Math.random() * 56, s = 0.1 + Math.random() * 0.24;
      img.setVisible(true).setTint(color).setDepth(60000);
      this.live.push({ t: 0, life: 320 + Math.random() * 260, end: () => { img.setVisible(false); this.pool.push(img); }, draw: (k) => { img.setPosition(x + Math.cos(a) * v * k, y + Math.sin(a) * v * 0.55 * k - 30 * k * (1 - k) * 2.4 + 16 * k * k).setScale(s * (1 - k * 0.5)).setAlpha(1 - k * k); } });
    }
  }
  number(x: number, y: number, text: string, color: string, size = 17) {
    const t = this.scene.add.text(x + (Math.random() - 0.5) * 12, y, text, { fontFamily: "Gabriela", fontSize: `${size}px`, color, stroke: "#4a2f2a", strokeThickness: 4, resolution: 3 }).setOrigin(0.5, 1).setDepth(95000);
    this.live.push({ t: 0, life: 850, end: () => t.destroy(), draw: (k) => { t.y = y - 24 * (1 - (1 - k) ** 2); t.setAlpha(k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35).setScale(k < 0.12 ? 0.7 + k * 3.4 : 1.1 - Math.min(0.1, (k - 0.12) * 0.5)); } });
  }
  ring(pos: Vec2, radius: number, kind: SkillId) {
    const g = this.scene.add.graphics().setDepth(-300), s = tileToScreen(pos.x, pos.y), rx = radius * 45.25, [c1, c2] = kind === "burst" ? [0xffe08a, 0xb9a2ee] : [0xc5ecb4, 0xa9d3dc];
    this.live.push({ t: 0, life: 560, end: () => g.destroy(), draw: (k) => {
      const e = 1 - (1 - k) ** 3, w = rx * 2 * e;
      g.clear().fillStyle(c2, 0.36 * (1 - k)).fillEllipse(s.x, s.y, w, w / 2, 48).lineStyle(6 * (1 - k) + 1, c1, 1 - k).strokeEllipse(s.x, s.y, w, w / 2, 48).lineStyle(2, c2, 0.9 * (1 - k)).strokeEllipse(s.x, s.y, w * 0.72, w * 0.36, 48);
    } });
    for (let i = 0; i < 18; i++) {
      const m = this.scene.add.image(0, 0, kind === "burst" ? "glow-lav" : "glow-gold").setBlendMode(Phaser.BlendModes.ADD).setDepth(70001), a = (i / 18) * 6.283, d = rx * (0.4 + Math.random() * 0.6), h = 24 + Math.random() * 34;
      this.live.push({ t: 0, life: 560 + Math.random() * 380, end: () => m.destroy(), draw: (k) => { m.setPosition(s.x + Math.cos(a) * d * Math.min(1, k * 1.7), s.y + Math.sin(a) * d * 0.5 * Math.min(1, k * 1.7) - h * k).setScale(0.22 * (1 - k)).setAlpha(1 - k); } });
    }
  }
}
