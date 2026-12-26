import * as Phaser from "phaser";
import { ENEMY, PLAYER, tileToScreen, type EnemyData, type Vec2 } from "@ltt/shared";
import { SPRITE_RES as RES } from "../art/sprites.ts";
import { Interpolator } from "../systems/Interpolator.ts";

/** Tata letak per monster dalam satuan dunia. `squash` = seberapa lentur badannya: Slime dari jeli, Penjaga dari batu. */
const LAYOUT = {
  slime: { oy: 55 / 62, faceY: 16, face: 0.78, look: 6, squash: 1, hop: 1, shadow: 0.66, bar: 60, mark: 54 },
  guardian: { oy: 111 / 118, faceY: 66, face: 1, look: 3, squash: 0.3, hop: 0.5, shadow: 1.05, bar: 118, mark: 116 },
} as const;

export class EnemyView {
  readonly pos: Vec2; readonly lerp = new Interpolator();
  private body: Phaser.GameObjects.Image; private face: Phaser.GameObjects.Image; private shadow: Phaser.GameObjects.Image;
  private bar: Phaser.GameObjects.Graphics; private mark: Phaser.GameObjects.Text;
  private readonly big: boolean; private readonly at: (typeof LAYOUT)[keyof typeof LAYOUT];
  private t = Math.random() * 1000; private stateT = 0; private state = ""; private flash = 0; private hpShown: number; private look = 0; private last: Vec2;
  constructor(scene: Phaser.Scene, readonly data: EnemyData) {
    this.big = data.enemyType === "guardian"; this.at = LAYOUT[data.enemyType]; this.hpShown = data.hp;
    this.pos = { x: data.x, y: data.y }; this.last = { ...this.pos };
    this.shadow = scene.add.image(0, 0, "shadow").setScale(this.at.shadow).setDepth(-500);
    this.body = scene.add.image(0, 0, data.enemyType).setOrigin(0.5, this.at.oy);
    this.face = scene.add.image(0, 0, "face-calm");
    this.bar = scene.add.graphics().setDepth(90000);
    this.mark = scene.add.text(0, 0, "!", { fontFamily: "Gabriela", fontSize: this.big ? "30px" : "22px", color: "#ffe08a", stroke: "#4a3a2e", strokeThickness: 5, resolution: 3 }).setOrigin(0.5, 1).setDepth(90001).setVisible(false);
    this.body.setAlpha(0); scene.tweens.add({ targets: this.body, alpha: 1, duration: 450 });
  }
  hit() { this.flash = 150; }
  /** Telegraph digambar di tanah: jalur terjangan yang terisi selama windup. */
  drawTelegraph(g: Phaser.GameObjects.Graphics) {
    if (this.data.state !== "windup") return;
    const def = ENEMY[this.data.enemyType], len = (def.lungeSpeed * def.lungeMs) / 1000 + def.radius, w = def.radius + PLAYER.radius, k = Math.min(1, this.stateT / def.windupMs);
    const { x, y } = this.pos, ax = this.data.aimX, ay = this.data.aimY;
    const lane = (l: number) => [[0, -w], [l - w * 0.6, -w], [l, 0], [l - w * 0.6, w], [0, w]].map(([a, c]) => { const s = tileToScreen(x + ax * a - ay * c, y + ay * a + ax * c); return new Phaser.Math.Vector2(s.x, s.y); });
    g.fillStyle(0xb8455a, 0.2).fillPoints(lane(len), true); g.fillStyle(0xb8455a, 0.34).fillPoints(lane(Math.max(w, len * k)), true); g.lineStyle(1.5, 0x8c2f48, 0.6).strokePoints(lane(len), true);
  }
  update(dt: number, now: number) {
    const e = this.data;
    this.lerp.sample(now, this.pos);
    if (e.state !== this.state) { this.state = e.state; this.stateT = 0; }
    this.t += dt; this.stateT += dt; this.flash = Math.max(0, this.flash - dt);
    const vx = this.pos.x - this.last.x, vy = this.pos.y - this.last.y, speed = Math.hypot(vx, vy) / Math.max(1, dt) * 1000; this.last = { ...this.pos };
    const s = tileToScreen(this.pos.x, this.pos.y);
    let sx = 1, sy = 1, hop = 0;
    const breathe = Math.sin(this.t / 330) * 0.035;
    if (e.state === "windup") { const k = Math.min(1, this.stateT / ENEMY[e.enemyType].windupMs); sx = 1 + 0.26 * k + Math.sin(this.t / 22) * 0.02 * k; sy = 1 - 0.3 * k; }
    else if (e.state === "attack") { sx = 1.12; sy = 0.98; hop = Math.sin(Math.min(1, this.stateT / ENEMY[e.enemyType].lungeMs) * Math.PI) * 14; }
    else if (e.state === "cooldown") { const k = Math.exp(-this.stateT / 160); sx = 1 + 0.2 * k * Math.cos(this.stateT / 45); sy = 1 - 0.2 * k * Math.cos(this.stateT / 45); }
    else if (e.state === "dead") { const k = Math.min(1, this.stateT / 420); sx = 1 + k * 0.7; sy = Math.max(0.05, 1 - k); }
    else if (speed > 0.25) { const p = (this.t / 95) % (Math.PI * 2); hop = Math.max(0, Math.sin(p)) * 7; sy = 1 + Math.sin(p) * 0.12; sx = 1 - Math.sin(p) * 0.09; }
    else { sy = 1 + breathe; sx = 1 - breathe; }
    const q = this.at; sx = 1 + (sx - 1) * q.squash; hop *= q.hop; if (e.state !== "dead") sy = 1 + (sy - 1) * q.squash;
    const aim = e.state === "windup" || e.state === "attack" ? { x: e.aimX, y: e.aimY } : speed > 0.25 ? { x: vx, y: vy } : null;
    if (aim) { const to = tileToScreen(aim.x, aim.y), l = Math.hypot(to.x, to.y) || 1; this.look += (to.x / l - this.look) * 0.15; }
    const alive = e.state !== "dead", fade = alive ? this.body.alpha : Math.max(0, 1 - this.stateT / 700);
    this.body.setPosition(s.x, s.y - hop).setScale(sx / RES, sy / RES).setDepth(s.y).setAlpha(fade);
    this.face.setPosition(s.x + this.look * q.look, s.y - hop - q.faceY * sy).setScale((q.face * sx) / RES, (q.face * sy) / RES).setDepth(s.y + 0.1).setAlpha(alive ? fade : 0);
    this.face.setTexture(this.flash > 0 ? "face-hurt" : e.state === "idle" || e.state === "return" || e.state === "cooldown" ? "face-calm" : "face-angry");
    this.shadow.setPosition(s.x, s.y).setAlpha((0.85 - hop * 0.02) * fade);
    if (this.flash > 90) this.body.setTint(0xffd0c0); else this.body.clearTint();
    this.mark.setVisible(e.state === "alert").setPosition(s.x, s.y - q.mark - Math.sin(Math.min(1, this.stateT / 180) * Math.PI) * 8);
    this.hpShown += (e.hp - this.hpShown) * Math.min(1, dt / 110);
    this.bar.clear();
    if (alive && (e.hp < e.maxHp || this.big)) {
      const w = this.big ? 74 : 34, h = this.big ? 6 : 4.4, x = s.x - w / 2, y = s.y - q.bar;
      this.bar.fillStyle(0x4a3a2e, 0.75).fillRoundedRect(x - 1.4, y - 1.4, w + 2.8, h + 2.8, 3).fillStyle(0xf4ead2, 0.95).fillRoundedRect(x, y, w, h, 2);
      if (this.hpShown > 0.5) this.bar.fillStyle(this.big ? 0x9a7fc4 : 0xc8694c, 1).fillRoundedRect(x, y, Math.max(3, (w * this.hpShown) / e.maxHp), h, 2);
    }
  }
  get screen() { return tileToScreen(this.pos.x, this.pos.y); }
  destroy() { for (const o of [this.body, this.face, this.shadow, this.bar, this.mark]) o.destroy(); }
}
