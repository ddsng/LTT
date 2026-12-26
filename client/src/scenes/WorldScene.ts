import * as Phaser from "phaser";
import {
  ATTACK, BRIDGE, C2S, INTERACT_RANGE, PROPS, REGION_NAMES, RIVER, POND_CENTER, S2C, SKILLS, QuestStage,
  dist, facingFromWorld, mulberry32, regionAt, screenDirToWorld, screenToTile, tileToScreen, uv,
  type DialogMessage, type EnemyData, type FxEvent, type PlayerAnim, type PlayerData, type RegionId, type SkillId, type ToastMessage, type Vec2, type WorldObjectData,
} from "@ltt/shared";
import { GROUND } from "../art/ground.ts";
import { RES } from "../art/watercolor.ts";
import { EnemyView } from "../entities/EnemyView.ts";
import { HeroView, ensureHeroTexture } from "../entities/HeroView.ts";
import { cleanCode, isTouch } from "../platform.ts";
import { NetworkClient, type GameRoom } from "../network/NetworkClient.ts";
import { CameraSystem } from "../systems/CameraSystem.ts";
import { Fx } from "../systems/Fx.ts";
import { Interpolator } from "../systems/Interpolator.ts";
import { PredictionSystem } from "../systems/PredictionSystem.ts";
import { Hud } from "../ui/Hud.ts";
import { openMenu } from "../ui/Menu.ts";
import { TouchStick } from "../ui/TouchStick.ts";
import { ANCHORS } from "./PreloadScene.ts";

const CODES = { up: ["KeyW", "ArrowUp"], down: ["KeyS", "ArrowDown"], left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"] };
const DIRS = Array.from({ length: 8 }, (_, d) => screenDirToWorld(Math.cos((d * Math.PI) / 4), Math.sin((d * Math.PI) / 4)));
const dpr = () => Math.min(2, window.devicePixelRatio || 1);

export class WorldScene extends Phaser.Scene {
  private cam!: CameraSystem; private fx!: Fx; private groundCanvas!: HTMLCanvasElement;
  private net = new NetworkClient();
  private room: GameRoom | null = null; private hud!: Hud; private pred!: PredictionSystem;
  private self!: HeroView; private maren!: HeroView; private marenMark!: Phaser.GameObjects.Text;
  private mates = new Map<string, { view: HeroView; lerp: Interpolator; data: PlayerData }>();
  private foes = new Map<string, EnemyView>(); private things = new Map<string, { img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image | null; data: WorldObjectData }>();
  private tall: { img: Phaser.GameObjects.Image; x: number; y: number; w: number; h: number; sway: number }[] = [];
  private motes: { img: Phaser.GameObjects.Image; a: number; s: number }[] = []; private ripples: { img: Phaser.GameObjects.Image; p: number; x: number }[] = [];
  private telegraph!: Phaser.GameObjects.Graphics;
  private keys = new Set<string>(); private pointer = { x: 0, y: 0, down: false };
  private stick!: TouchStick; private touchAttack = false;
  private wantDodge = false; private facing = 2; private region: RegionId | null = null; private regionT = 0; private target: string | null = null;
  private debug = false; private ping = 0; private clock = 0; private swingUntil = 0;

  constructor() { super("World"); }
  create(data: { ground: HTMLCanvasElement }) {
    this.groundCanvas = data.ground;
    this.cameras.main.setBackgroundColor("#f4ead6");
    this.cam = new CameraSystem(this.cameras.main); this.fx = new Fx(this, this.cam);
    this.buildWorld();
    const fit = () => { const d = dpr(); this.scale.resize(innerWidth * d, innerHeight * d); this.cam.resize(innerWidth, innerHeight, d); };
    fit(); window.addEventListener("resize", fit);
    const start = tileToScreen(uv(-13, 41).x, uv(-13, 41).y); this.cam.snap(start.x, start.y);
    void this.enter();
  }

  private async enter() {
    const code = cleanCode(new URLSearchParams(location.search).get("room"));
    const room = await this.net.resume(code);
    if (room) this.begin(room); else openMenu(this.net, code, (r) => this.begin(r));
  }

  // --- Dunia statis ---
  private place(key: string, x: number, y: number, scale = 1, flip = false) {
    const a = ANCHORS.get(key)!, s = tileToScreen(x, y);
    return this.add.image(s.x, s.y, key).setOrigin(flip ? 1 - a.ox : a.ox, a.oy).setScale(scale / RES).setFlipX(flip).setDepth(s.y);
  }
  private buildWorld() {
    this.add.image(GROUND.x, GROUND.y, "ground").setOrigin(0).setDisplaySize(GROUND.w, GROUND.h).setDepth(-1000);
    this.telegraph = this.add.graphics().setDepth(-400);
    for (const p of PROPS) {
      const img = this.place(`${p.kind}-${p.variant}`, p.x, p.y, p.scale, p.flip), s = tileToScreen(p.x, p.y);
      const tree = p.kind.startsWith("tree");
      if (tree || p.kind === "bush" || p.kind === "rock" || p.kind === "well") this.add.image(s.x + 3, s.y, "shadow").setScale((tree ? 1.15 : 0.85) * p.scale).setAlpha(0.6).setDepth(-600);
      if (p.kind === "house") this.add.image(s.x + 14, s.y + 4, "shadow").setScale(3.7, 3.4).setAlpha(0.5).setDepth(-600);
      if (tree || p.kind === "house" || p.kind === "arch") this.tall.push({ img, x: s.x, y: s.y, w: p.kind === "house" ? 92 : p.kind === "arch" ? 0 : 34, h: p.kind === "house" ? 128 : 118, sway: tree ? p.x * 1.7 + p.y : NaN });
      if (p.kind === "lamp") this.glow("glow-gold", s.x + 7, s.y - 50, 1, 0.42);
      if (p.kind === "lumenStone" || p.kind === "pillar") this.glow("glow-lav", s.x, s.y - 28, 1.1, 0.5);
      if (p.kind === "altar") this.glow("glow-gold", s.x, s.y - 12, 1.4, 0.32);
    }
    for (const side of [-1, 1]) this.place("rail", BRIDGE.x + side * 1.12 * Math.SQRT1_2, BRIDGE.y + side * 1.12 * Math.SQRT1_2);
    const pond = tileToScreen(POND_CENTER.x, POND_CENTER.y); this.glow("glow-lav", pond.x, pond.y, 3.6, 0.2);
    const rng = mulberry32(3);
    for (let i = 0; i < 46; i++) {
      const k = Math.floor(rng() * (RIVER.length - 1)), t = rng(), a = RIVER[k], b = RIVER[k + 1], off = (rng() - 0.5) * 1.5;
      const p = i < 6 ? { x: POND_CENTER.x + (rng() - 0.5) * 1.6, y: POND_CENTER.y + (rng() - 0.5) * 1.6 } : { x: a.x + (b.x - a.x) * t + off * 0.7, y: a.y + (b.y - a.y) * t - off * 0.7 }, s = tileToScreen(p.x, p.y);
      this.ripples.push({ img: this.add.image(s.x, s.y, "ripple").setScale((0.35 + rng() * 0.35) / 1).setAlpha(0).setDepth(-900), p: rng() * 6.28, x: s.x });
    }
    for (let i = 0; i < 44; i++) this.motes.push({ img: this.add.image(0, 0, i % 3 ? "glow-gold" : "glow-lav").setScale(0.05 + rng() * 0.09).setBlendMode(Phaser.BlendModes.ADD).setDepth(80000).setPosition(rng() * 1400, rng() * 900), a: rng() * 6.28, s: 5 + rng() * 9 });
    this.maren = new HeroView(this, "maren", "Nenek Maren"); const n = uv(-15.5, 40); this.maren.pos.x = n.x; this.maren.pos.y = n.y; this.maren.dir = 2;
    this.marenMark = this.add.text(0, 0, "!", { fontFamily: "Gabriela", fontSize: "30px", color: "#ffd766", stroke: "#4a3a2e", strokeThickness: 6, resolution: 3 }).setOrigin(0.5, 1).setDepth(90001);
  }
  private glow(key: string, x: number, y: number, scale: number, alpha: number) {
    const img = this.add.image(x, y, key).setScale(scale).setAlpha(alpha).setBlendMode(Phaser.BlendModes.ADD).setDepth(70000);
    this.tweens.add({ targets: img, alpha: alpha * 0.7, duration: 1300 + (Math.abs(x * 7) % 900), yoyo: true, repeat: -1, ease: "Sine.inOut" });
    return img;
  }

  // --- Mulai bermain ---
  private begin(room: GameRoom) {
    this.room = room;
    const me = room.state.players.get(room.sessionId)!;
    this.pred = new PredictionSystem(room, me); this.hud = new Hud(room, this.groundCanvas, {
      attack: (on) => { this.touchAttack = on; }, skill: (id) => this.useSkill(id), dodge: () => { this.wantDodge = true; }, interact: () => this.interact(),
    });
    this.self = this.makeHero(me); this.facing = me.direction;
    const s = tileToScreen(me.x, me.y); this.cam.snap(s.x, s.y);
    room.onStateChange(() => this.onPatch());
    room.onMessage(S2C.fx, (e: FxEvent) => this.onFx(e));
    room.onMessage(S2C.toast, (m: ToastMessage) => this.hud.toast(m));
    room.onMessage(S2C.dialog, (m: DialogMessage) => this.hud.dialog(m));
    room.onDrop(() => this.hud.connection("lost")); room.onReconnect(() => this.hud.connection("ok")); room.onLeave(() => { this.room = null; this.hud.connection("left"); });
    this.onPatch(); this.bindInput();
    if (isTouch() && innerHeight > innerWidth) this.hud.toast({ text: "Putar HP ke samping supaya pandangan lebih luas.", tone: "info" });
    window.setInterval(() => { if (this.debug) room.ping((ms) => { this.ping = ms; }); }, 1000);
  }
  private makeHero(p: PlayerData) {
    const key = ensureHeroTexture(this, p);
    const v = new HeroView(this, key, p.characterName); v.pos.x = p.x; v.pos.y = p.y; v.dir = p.direction; return v;
  }
  private get me() { return this.room!.state.players.get(this.room!.sessionId)!; }
  private get partner(): PlayerData | null { for (const m of this.mates.values()) if (m.data.connected) return m.data; return null; }

  private onPatch() {
    if (!this.room) return;
    const st = this.room.state, now = performance.now(), me = this.me; if (!me) return;
    for (const [id, p] of st.players) {
      if (id === this.room.sessionId) continue;
      let m = this.mates.get(id);
      if (!m) { m = { view: this.makeHero(p), lerp: new Interpolator(), data: p }; this.mates.set(id, m); }
      m.data = p; m.lerp.push(now, p);
    }
    for (const [id, m] of this.mates) if (!st.players.has(id)) { m.view.destroy(); this.mates.delete(id); }
    for (const [id, e] of st.enemies) { let v = this.foes.get(id); if (v && v.data !== e) { v.destroy(); v = undefined; } if (!v) { v = new EnemyView(this, e as EnemyData); this.foes.set(id, v); } v.lerp.push(now, e); }
    for (const [id, v] of this.foes) if (!st.enemies.has(id)) { v.destroy(); this.foes.delete(id); }
    for (const [id, o] of st.objects) this.syncObject(id, o);
    this.pred.reconcile(me, me.hp <= 0, this.partner);
  }
  private syncObject(id: string, o: WorldObjectData) {
    if (o.kind === "npc") return;
    const t = this.things.get(id), show = o.kind === "chest" || o.state === "ready", key = o.kind === "chest" ? `chest-${o.state}` : o.kind;
    if (t && (!show || t.img.texture.key !== key)) { t.img.destroy(); t.glow?.destroy(); this.things.delete(id); }
    if (show && !this.things.has(id)) {
      const lift = o.kind === "bell" ? 14 : 0, img = this.place(key, o.x, o.y), s = tileToScreen(o.x, o.y); img.y -= lift; if (o.kind === "clue") img.setDepth(-450); if (o.kind === "bell") img.setDepth(s.y + 24);
      const shine = o.state === "ready" ? this.glow(o.kind === "bell" ? "glow-gold" : "glow-lav", s.x, s.y - 12 - lift, o.kind === "bell" ? 1.3 : 0.75, 0.55).setDepth(s.y + (o.kind === "bell" ? 23 : 25)) : null;
      this.things.set(id, { img, glow: shine, data: o });
    }
  }

  // --- Input ---
  private bindInput() {
    window.addEventListener("keydown", (e) => {
      if (!this.room || e.target instanceof HTMLInputElement) return;
      if (["Tab", "Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
      if (e.repeat) return;
      this.keys.add(e.code);
      if (this.hud.busy) { if (["KeyF", "Space", "Enter"].includes(e.code)) this.hud.advanceDialog(); if (e.code === "Escape") this.hud.closeDialog(); return; }
      switch (e.code) {
        case "Space": this.wantDodge = true; break;
        case "KeyF": this.interact(); break;
        case "KeyQ": this.useSkill("burst"); break; case "KeyE": this.useSkill("mend"); break;
        case "KeyI": this.hud.togglePanel("bag"); break; case "Tab": this.hud.togglePanel("char"); break;
        case "Escape": this.hud.closePanel(); break; case "F3": e.preventDefault(); this.debug = !this.debug; break;
      }
    });
    window.addEventListener("keyup", (e) => this.keys.delete(e.code));
    const release = () => { this.keys.clear(); this.pointer.down = this.touchAttack = false; this.stick.release(); };
    window.addEventListener("blur", release); document.addEventListener("visibilitychange", release);
    const canvas = this.game.canvas; this.stick = new TouchStick(canvas);
    window.addEventListener("pointermove", (e) => { this.pointer.x = e.clientX; this.pointer.y = e.clientY; });
    canvas.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") { if (this.hud.busy) this.hud.advanceDialog(); return; } if (e.button === 0) { this.pointer.x = e.clientX; this.pointer.y = e.clientY; this.pointer.down = true; (document.activeElement as HTMLElement)?.blur?.(); } });
    window.addEventListener("pointerup", (e) => { if (e.pointerType !== "touch") this.pointer.down = false; }); canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  private moveDir(): Vec2 {
    if (this.hud.busy) return { x: 0, y: 0 };
    if (this.stick.dir.x || this.stick.dir.y) return this.stick.dir;
    const on = (c: string[]) => (c.some((k) => this.keys.has(k)) ? 1 : 0); return screenDirToWorld(on(CODES.right) - on(CODES.left), on(CODES.down) - on(CODES.up));
  }
  private interact() { if (this.target) this.room?.send(C2S.interact, { id: this.target }); }
  /** Di layar sentuh tidak ada mouse untuk membidik: serang monster terdekat, atau ke arah hadap. */
  private touchAim(): Vec2 {
    const pos = this.self.pos; let best = ATTACK.range + 1.4, aim = DIRS[this.facing];
    for (const f of this.foes.values()) { const d = dist(f.pos, pos); if (f.data.state !== "dead" && d > 0.01 && d < best) { best = d; aim = { x: (f.pos.x - pos.x) / d, y: (f.pos.y - pos.y) / d }; } }
    return aim;
  }
  private mouseAim(): Vec2 {
    const c = this.cameras.main, wx = c.midPoint.x + (this.pointer.x - innerWidth / 2) * dpr() / c.zoom, wy = c.midPoint.y + (this.pointer.y - innerHeight / 2) * dpr() / c.zoom, s = this.self.screen;
    const d = screenToTile(wx - s.x, wy - (s.y - 16)), l = Math.hypot(d.x, d.y) || 1; return { x: d.x / l, y: d.y / l };
  }
  private tryAttack() {
    if (!(this.pointer.down || this.touchAttack) || this.hud.busy || this.me.hp <= 0 || this.pred.dodging || !this.hud.ready("attack")) return;
    const aim = this.touchAttack ? this.touchAim() : this.mouseAim();
    this.room!.send(C2S.attack, aim); this.hud.cooldown("attack", ATTACK.cooldownMs); this.swing(this.self, aim); this.facing = this.self.dir;
  }
  private useSkill(id: SkillId) { if (this.me.hp > 0 && this.hud.ready(id) && this.me.energy >= SKILLS[id].energy) this.room!.send(C2S.skill, { id }); }
  private swing(v: HeroView, aim: Vec2) { v.face(aim); v.play("attack", true); this.fx.slash(v.pos, aim); if (v === this.self) this.swingUntil = performance.now() + ATTACK.animMs; }

  // --- Kejadian dari server ---
  private viewOf(id: string): HeroView | undefined { return id === this.room?.sessionId ? this.self : this.mates.get(id)?.view; }
  private onFx(e: FxEvent) {
    const mine = e.id === this.room?.sessionId, v = this.viewOf(e.id), at = v?.screen;
    switch (e.t) {
      case "swing": if (!mine && v) this.swing(v, e); break;
      case "hit": { const f = this.foes.get(e.id); if (!f) break; f.hit(); const s = f.screen; this.fx.number(s.x, s.y - (f.data.enemyType === "guardian" ? 78 : 44), `${e.dmg}`, "#fff4d6"); this.fx.splash(s.x, s.y - 14, f.data.enemyType === "guardian" ? 0xa79bc4 : 0x8fc07c, e.dead ? 16 : 6); if (e.dead) this.cam.kick(4); break; }
      case "hurt": if (v && at) { v.hurt(); this.fx.number(at.x, at.y - 60, `-${e.dmg}`, "#ff9c86"); this.fx.splash(at.x, at.y - 20, 0xc8694c, 5); if (mine) this.cam.kick(7); } break;
      case "skill": if (v && at) { if (mine) this.hud.cooldown(e.skill, SKILLS[e.skill].cooldownMs); v.play("attack", true); if (mine) this.swingUntil = performance.now() + ATTACK.animMs; this.fx.ring(v.pos, SKILLS[e.skill].radius, e.skill); } break;
      case "heal": if (at) this.fx.number(at.x, at.y - 60, `+${e.amount}`, "#c5ecb4"); break;
      case "levelup": if (at && v) { this.fx.number(at.x, at.y - 74, `Level ${e.level}!`, "#ffe08a", 20); this.fx.ring(v.pos, 1.8, "burst"); } break;
      case "loot": if (at && mine) this.fx.number(at.x, at.y - 68, e.text, "#ffe9b0", 12); break;
      case "slam": { const f = this.foes.get(e.id); if (f) { const s = f.screen; this.fx.splash(s.x, s.y, 0xb3946a, 14); this.cam.kick(5); } break; }
      case "revive": if (v) this.fx.ring(v.pos, 1.5, "mend"); break;
    }
  }

  // --- Loop utama ---
  override update(_t: number, dtRaw: number) {
    const dt = Math.min(dtRaw, 100), now = performance.now(); this.clock += dt;
    this.ambient(dt); this.fx.update(dt);
    this.maren.update(dt); const ms = this.maren.screen;
    const stage = this.room?.state.quest.stage; this.marenMark.setVisible(stage === QuestStage.NotStarted || stage === QuestStage.Return).setPosition(ms.x, ms.y - 74 + Math.sin(this.clock / 260) * 3);
    if (!this.room) { if (!this.self) { const c = tileToScreen(uv(-13, 41).x, uv(-13, 41).y); this.cam.snap(c.x + Math.sin(this.clock / 9000) * 260 - innerWidth * 0.1, c.y + Math.sin(this.clock / 7000) * 40); } return; }
    const me = this.me; if (!me) return;
    const frozen = me.hp <= 0, dir = this.moveDir(), moving = Math.hypot(dir.x, dir.y) > 0;
    if (moving) this.facing = facingIndex(dir);
    this.pred.update(dt, () => { const d = this.wantDodge && !frozen && this.pred.dodgeCd <= 1; const v = d && !moving ? DIRS[this.facing] : dir; this.wantDodge = false; return { x: v.x, y: v.y, d }; }, frozen, this.partner);
    this.tryAttack();

    const v = this.self; v.pos.x = this.pred.pos.x; v.pos.y = this.pred.pos.y;
    if (frozen) v.play("dead");
    else if (this.pred.dodging) { v.play("dodge"); v.face(this.pred.dodgeDir); }
    else if (now < this.swingUntil) { /* ayunan sedang berjalan */ }
    else { v.play(me.anim === "hurt" && !moving ? "hurt" : moving ? "walk" : "idle"); v.dir = this.facing; }
    v.update(dt);
    for (const m of this.mates.values()) {
      m.lerp.sample(now, m.view.pos);
      if (!(m.data.anim === "attack" && m.view.current === "attack")) { m.view.play(m.data.anim as PlayerAnim); m.view.dir = m.data.direction; }
      m.view.update(dt, { ghost: !m.data.connected });
    }
    this.telegraph.clear(); for (const f of this.foes.values()) { f.update(dt, now); f.drawTelegraph(this.telegraph); }

    const s = v.screen, a = (this.facing * Math.PI) / 4; this.cam.follow(s.x, s.y, moving ? Math.cos(a) : 0, moving ? Math.sin(a) : 0, dt);
    const near = [...this.foes.values()].filter((f) => f.data.state !== "dead" && dist(f.pos, v.pos) < 5.5).map((f) => f.screen);
    this.fadeTall([s, ...[...this.mates.values()].map((m) => m.view.screen)], near, dt);
    this.pickTarget(); this.updateHud();
    // Nama wilayah baru muncul setelah pemain benar-benar masuk, bukan saat mondar-mandir di perbatasan.
    const r = regionAt(v.pos.x, v.pos.y); this.regionT = r === this.region ? 0 : this.regionT + dt;
    if (r !== this.region && (this.regionT > 700 || !this.region)) { this.region = r; this.regionT = 0; this.hud.showRegion(REGION_NAMES[r]); }
  }
  private ambient(dt: number) {
    const v = this.cameras.main.worldView, t = this.clock;
    for (const m of this.motes) {
      m.a += dt * 0.0006 * (m.s % 2 < 1 ? 1 : -1); const i = m.img; i.x += Math.cos(m.a) * m.s * dt * 0.001; i.y += (Math.sin(m.a * 1.3) * m.s - 3) * dt * 0.001;
      if (i.x < v.x - 20) i.x += v.width + 40; else if (i.x > v.right + 20) i.x -= v.width + 40; if (i.y < v.y - 20) i.y += v.height + 40; else if (i.y > v.bottom + 20) i.y -= v.height + 40;
      i.setAlpha(0.55 + Math.sin(t / 700 + m.s * 9) * 0.4);
    }
    for (const r of this.ripples) { const k = (t / 2600 + r.p) % 6.283; r.img.setAlpha(Math.max(0, Math.sin(k)) * 0.65); r.img.x = r.x + Math.sin(k * 0.5) * 9; }
  }
  /** Pohon dan rumah yang menutupi karakter menjadi tembus pandang; pohon lain bergoyang pelan. */
  private fadeTall(heroes: Vec2[], foes: Vec2[], dt: number) {
    const v = this.cameras.main.worldView, k = Math.min(1, dt / 130);
    for (const o of this.tall) {
      if (o.x < v.x - 130 || o.x > v.right + 130 || o.y < v.y - 20 || o.y > v.bottom + 170) continue;
      const covers = (h: Vec2) => h.y < o.y && h.y > o.y - o.h && Math.abs(h.x - o.x) < o.w;
      o.img.alpha += ((heroes.some(covers) ? 0.42 : foes.some(covers) ? 0.6 : 1) - o.img.alpha) * k; if (!Number.isNaN(o.sway)) o.img.rotation = Math.sin(this.clock / 1500 + o.sway) * 0.011;
    }
  }
  private project(x: number, y: number) { const c = this.cameras.main, d = dpr(); return { x: innerWidth / 2 + ((x - c.midPoint.x) * c.zoom) / d, y: innerHeight / 2 + ((y - c.midPoint.y) * c.zoom) / d }; }
  private promptText = "";
  private promptAt: Vec2 | null = null;
  private pickTarget() {
    this.target = null; this.promptAt = null; if (this.me.hp <= 0) return;
    let best = INTERACT_RANGE; const pos = this.self.pos;
    const LABEL = { npc: "Bicara", clue: "Periksa jejak", herb: "Petik Daun Embun", chest: "Buka peti", bell: "Ambil lonceng" };
    for (const [id, o] of this.room!.state.objects) { const d = dist(o, pos); if (o.state === "ready" && d < best) { best = d; this.target = id; this.promptText = LABEL[o.kind]; const s = tileToScreen(o.x, o.y); this.promptAt = { x: s.x, y: s.y - (o.kind === "npc" ? 78 : 42) }; } }
    for (const [id, m] of this.mates) if (m.data.hp <= 0 && dist(m.view.pos, pos) < INTERACT_RANGE) { this.target = id; this.promptText = `Bantu ${m.data.characterName} berdiri`; const s = m.view.screen; this.promptAt = { x: s.x, y: s.y - 44 }; }
  }
  private updateHud() {
    const st = this.room!.state, id = this.room!.sessionId;
    this.hud.update(st, id, this.promptAt ? { text: this.promptText, ...this.project(this.promptAt.x, this.promptAt.y) } : null, this.pred.dodgeCd);
    this.hud.drawMap(st, id, this.self.pos);
    const mate = [...this.mates.values()][0]; let arrow = null;
    if (mate) { const s = mate.view.screen, p = this.project(s.x, s.y - 24), m = 54; if (p.x < 0 || p.y < 0 || p.x > innerWidth || p.y > innerHeight) { const dx = p.x - innerWidth / 2, dy = p.y - innerHeight / 2, k = Math.min((innerWidth / 2 - m) / Math.abs(dx || 1), (innerHeight / 2 - m) / Math.abs(dy || 1)); arrow = { x: innerWidth / 2 + dx * k, y: innerHeight / 2 + dy * k, angle: Math.atan2(dy, dx), name: mate.data.characterName }; } }
    this.hud.partnerArrow(arrow);
    this.hud.setDebug(this.debug ? `FPS ${this.game.loop.actualFps.toFixed(0)}  ping ${this.ping} ms\ntile ${this.self.pos.x.toFixed(2)}, ${this.self.pos.y.toFixed(2)}\nkoreksi ${this.pred.lastError.toFixed(4)}\nmusuh ${this.foes.size}` : null);
  }
}
const facingIndex = (w: Vec2) => facingFromWorld(w.x, w.y);
