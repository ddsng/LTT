import * as Phaser from "phaser";
import { facingFromWorld, tileToScreen, type CharacterLook, type PlayerAnim, type Vec2 } from "@ltt/shared";
import { DIR_FLIP, DIR_ROW, HERO_FOOT_Y, HERO_FRAMES, HERO_H, HERO_W, SPRITE_RES, heroAtlas, heroFrame, lookKey, spriteCanvas } from "../art/sprites.ts";

const R = SPRITE_RES;
/** Tekstur petualang untuk satu kombinasi warna; mengembalikan kuncinya. */
export function ensureHeroTexture(scene: Phaser.Scene, look: Omit<CharacterLook, "hairStyle">) {
  const key = lookKey(look); if (scene.textures.exists(key)) return key;
  const tex = scene.textures.addCanvas(key, heroAtlas(look))!;
  for (const anim of Object.keys(HERO_FRAMES) as PlayerAnim[]) for (let r = 0; r < 5; r++) for (let i = 0; i < HERO_FRAMES[anim].n; i++) { const f = heroFrame(anim, r, i); tex.add(`${anim}-${r}-${i}`, 0, f.x * R, f.y * R, HERO_W * R, HERO_H * R); }
  return key;
}
/** Nenek Maren hanya punya pose diam dengan satu arah. */
export function addNpcTexture(scene: Phaser.Scene) { const tex = scene.textures.addCanvas("maren", spriteCanvas("maren"))!; for (let i = 0; i < 4; i++) tex.add(`idle-2-${i}`, 0, i * HERO_W * R, 0, HERO_W * R, HERO_H * R); }

/** Sprite karakter untuk pemain lokal, partner, dan NPC. */
export class HeroView {
  readonly pos: Vec2 = { x: 0, y: 0 };
  readonly sprite: Phaser.GameObjects.Image;
  private shadow: Phaser.GameObjects.Image;
  private label?: Phaser.GameObjects.Text;
  private anim: PlayerAnim = "idle";
  private t = 0;
  private flash = 0;
  dir = 2;
  constructor(scene: Phaser.Scene, readonly texture: string, name?: string) {
    this.shadow = scene.add.image(0, 0, "shadow").setScale(0.56).setAlpha(0.85);
    this.sprite = scene.add.image(0, 0, texture, "idle-2-0").setScale(1 / R).setOrigin(0.5, HERO_FOOT_Y / HERO_H);
    if (name) this.label = scene.add.text(0, 0, name, { fontFamily: "Andika", fontSize: "11px", color: "#fff8e6", stroke: "#4a3a2e", strokeThickness: 3, resolution: 4 }).setOrigin(0.5, 1).setDepth(90000);
  }
  play(anim: PlayerAnim, restart = false) { if (restart || anim !== this.anim) { this.anim = anim; this.t = 0; } }
  get finished() { const d = HERO_FRAMES[this.anim]; return !d.loop && this.t >= d.n * d.ms; }
  get current() { return this.anim; }
  face(world: Vec2) { this.dir = facingFromWorld(world.x, world.y); }
  hurt() { this.flash = 160; }
  update(dt: number, opts: { ghost?: boolean } = {}) {
    this.t += dt; this.flash = Math.max(0, this.flash - dt);
    const d = HERO_FRAMES[this.anim], i = d.loop ? Math.floor(this.t / d.ms) % d.n : Math.min(d.n - 1, Math.floor(this.t / d.ms));
    this.sprite.setFrame(`${this.anim}-${DIR_ROW[this.dir]}-${i}`).setFlipX(DIR_FLIP[this.dir]);
    const s = tileToScreen(this.pos.x, this.pos.y);
    this.sprite.setPosition(s.x, s.y).setDepth(s.y).setAlpha(opts.ghost ? 0.45 : 1);
    this.shadow.setPosition(s.x, s.y).setDepth(-500).setAlpha(opts.ghost ? 0.3 : 0.85);
    if (this.flash > 0) this.sprite.setTint(0xffa08c); else this.sprite.clearTint();
    this.label?.setPosition(s.x, s.y - 60);
  }
  get screen() { return tileToScreen(this.pos.x, this.pos.y); }
  destroy() { this.sprite.destroy(); this.shadow.destroy(); this.label?.destroy(); }
}
