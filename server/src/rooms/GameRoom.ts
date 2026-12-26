import { Room, type Client } from "@colyseus/core";
import {
  C2S, ENEMY, ENEMY_CORPSE_MS, ENEMY_RESPAWN_MS, ENEMY_SPAWNS, HERB_HEAL, LOOKS, PLAYER, RECONNECT_ALONE_SECONDS, RECONNECT_SECONDS, S2C, SPAWN, TICK_MS, WORLD,
  maxHpFor, xpToNext,
  type DialogMessage, type EnemySpawn, type FxEvent, type JoinOptions, type SkillId, type ToastMessage,
} from "@ltt/shared";
import { EnemyState, GameState, PlayerState, QuestState } from "../entities/state.ts";
import type { EnemyRuntime, PlayerRuntime } from "../world.ts";
import { enqueueInputs, updateMovement } from "../systems/MovementSystem.ts";
import { heal, tryAttack, trySkill, updateVitals } from "../systems/CombatSystem.ts";
import { updateEnemies } from "../systems/EnemyAISystem.ts";
import { initQuest, interact, onEnemyKilled, type QuestHost } from "../systems/QuestSystem.ts";
import { makeRoomCode, releaseRoomCode } from "./codes.ts";

type SavedProgress = Pick<PlayerState, "level" | "xp" | "gold" | "herbs"> & { items: string[] };
const pick = (v: unknown, max: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < max ? (v as number) : 0);
const cleanName = (v: unknown) => (typeof v === "string" ? v.replace(/[\p{C}<>]/gu, "").trim().slice(0, 16) : "") || "Petualang";

export class GameRoom extends Room<{ state: GameState }> implements QuestHost {
  override maxClients = 2;
  override patchRate = null; // patch dikirim tepat setelah tiap tick
  override maxMessagesPerSecond = 90;
  now = 0;
  private lastTick = performance.now();
  players = new Map<string, PlayerRuntime>();
  enemies = new Map<string, EnemyRuntime>();
  /** Progres pemain yang keluar, disimpan selama room hidup (pengganti database di prototype). */
  private saved = new Map<string, SavedProgress>();

  override onCreate() {
    this.roomId = makeRoomCode();
    this.state = new GameState({ quest: new QuestState() });
    this.setPrivate(true);
    initQuest(this);
    for (const s of ENEMY_SPAWNS) this.spawnEnemy(s);

    this.onMessage(C2S.input, (c, m) => enqueueInputs(this, c.sessionId, m));
    this.onMessage(C2S.attack, (c, m) => tryAttack(this, c.sessionId, m));
    this.onMessage(C2S.skill, (c, m) => trySkill(this, c.sessionId, m?.id as SkillId));
    this.onMessage(C2S.interact, (c, m) => interact(this, c.sessionId, m?.id));
    this.onMessage(C2S.useHerb, (c) => {
      const p = this.state.players.get(c.sessionId);
      if (p && p.hp > 0 && p.herbs > 0 && heal(this, p, HERB_HEAL) > 0) p.herbs--;
    });

    this.setTimestep(() => this.tick(), TICK_MS);
  }

  private tick() {
    // Diukur sendiri: clock.deltaTime Colyseus ikut di-reset oleh broadcastPatch() manual,
    // sehingga nilainya jauh lebih kecil dari waktu nyata.
    const t = performance.now();
    const step = Math.min(t - this.lastTick, 150);
    this.lastTick = t;
    this.now += step;
    updateMovement(this);
    updateEnemies(this, step / 1000);
    updateVitals(this, step / 1000);
    this.broadcastPatch();
  }

  override onJoin(client: Client, options: Partial<JoinOptions> & { token?: string } = {}) {
    const id = client.sessionId;
    const token = typeof options.token === "string" ? options.token.slice(0, 64) : "";
    const pos = WORLD.resolve({ x: SPAWN.x + (this.state.players.size ? 0.8 : -0.2), y: SPAWN.y }, PLAYER.radius);
    const p = new PlayerState({
      playerId: id, characterName: cleanName(options.name),
      outfit: pick(options.look?.outfit, LOOKS.outfit.length), hair: pick(options.look?.hair, LOOKS.hair.length),
      hairStyle: pick(options.look?.hairStyle, LOOKS.hairStyleName.length), skin: pick(options.look?.skin, LOOKS.skin.length),
      x: pos.x, y: pos.y,
    });
    const old = token ? this.saved.get(token) : undefined;
    if (old) {
      p.level = old.level; p.xp = old.xp; p.gold = old.gold; p.herbs = old.herbs;
      for (const i of old.items) p.items.push(i);
      this.saved.delete(token);
    }
    p.maxHp = maxHpFor(p.level); p.hp = p.maxHp;
    this.players.set(id, {
      id, token, queue: [], budget: 0, attackReadyAt: 0, skillReadyAt: { burst: 0, mend: 0 },
      invulnUntil: 0, downUntil: 0, animUntil: 0, energy: PLAYER.maxEnergy, hpRegen: 0,
    });
    this.state.players.set(id, p);
    for (const c of this.clients) if (c !== client) c.send(S2C.toast, { text: `${p.characterName} tiba di Elaria.`, tone: "info" } satisfies ToastMessage);
  }

  /** Koneksi putus: karakter ditahan, tidak bisa diserang, dan menunggu pemiliknya kembali. */
  override onDrop(client: Client) {
    const p = this.state.players.get(client.sessionId);
    if (p) p.connected = false;
    this.players.get(client.sessionId)!.queue.length = 0;
    this.allowReconnection(client, this.state.players.size > 1 ? RECONNECT_SECONDS : RECONNECT_ALONE_SECONDS);
  }

  override onReconnect(client: Client) {
    const p = this.state.players.get(client.sessionId);
    if (p) p.connected = true;
  }

  override onLeave(client: Client) {
    const id = client.sessionId, p = this.state.players.get(id), rt = this.players.get(id);
    if (p) {
      if (rt?.token) this.saved.set(rt.token, { level: p.level, xp: p.xp, gold: p.gold, herbs: p.herbs, items: [...p.items] });
      this.toast({ text: `${p.characterName} meninggalkan Elaria.`, tone: "info" });
    }
    this.state.players.delete(id);
    this.players.delete(id);
  }

  override onDispose() { releaseRoomCode(this.roomId); }

  // --- GameContext ---
  fx(e: FxEvent) { this.broadcast(S2C.fx, e); }
  toast(msg: ToastMessage, playerId?: string) {
    if (playerId) this.clients.getById(playerId)?.send(S2C.toast, msg);
    else this.broadcast(S2C.toast, msg);
  }
  dialog(playerId: string, msg: DialogMessage) { this.clients.getById(playerId)?.send(S2C.dialog, msg); }
  later(ms: number, fn: () => void) { this.clock.setTimeout(fn, ms); }

  spawnEnemy(s: EnemySpawn) {
    const hp = ENEMY[s.kind].maxHp;
    const home = WORLD.resolve(s, ENEMY[s.kind].radius);
    this.enemies.set(s.id, { id: s.id, home, until: Math.random() * 2000, wander: null, hitThisLunge: new Set(), knockX: 0, knockY: 0 });
    this.state.enemies.set(s.id, new EnemyState({ enemyId: s.id, enemyType: s.kind, x: home.x, y: home.y, hp, maxHp: hp }));
  }

  onEnemyKilled(e: EnemyState) {
    e.state = "dead"; e.targetPlayerId = "";
    const id = e.enemyId;
    this.later(ENEMY_CORPSE_MS, () => { this.state.enemies.delete(id); this.enemies.delete(id); });
    const spawn = ENEMY_SPAWNS.find((s) => s.id === id);
    if (spawn) this.later(ENEMY_RESPAWN_MS, () => this.spawnEnemy(spawn));
    onEnemyKilled(this, e);
  }

  grantXp(p: PlayerState, amount: number) {
    p.xp += amount;
    while (p.xp >= xpToNext(p.level)) {
      p.xp -= xpToNext(p.level);
      p.level++;
      p.maxHp = maxHpFor(p.level);
      if (p.hp > 0) p.hp = p.maxHp;
      this.fx({ t: "levelup", id: p.playerId, level: p.level });
    }
  }
}
