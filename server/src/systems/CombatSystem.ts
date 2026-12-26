import {
  ATTACK, ENEMY, PLAYER, SKILLS, WORLD, damageFor, facingFromWorld, inVillage,
  SPAWN, type EnemyKind, type SkillId,
} from "@ltt/shared";
import type { EnemyState, PlayerState } from "../entities/state.ts";
import type { GameContext } from "../world.ts";

export function damageEnemy(ctx: GameContext, by: PlayerState, e: EnemyState, dmg: number, dx: number, dy: number, knock: number) {
  if (e.state === "dead") return;
  e.hp = Math.max(0, e.hp - dmg);
  const rt = ctx.enemies.get(e.enemyId)!;
  const heavy = e.enemyType === "guardian" ? 0.2 : 1;
  rt.knockX += dx * knock * heavy; rt.knockY += dy * knock * heavy;
  ctx.fx({ t: "hit", id: e.enemyId, dmg, dead: e.hp === 0 });
  if (e.hp === 0) ctx.onEnemyKilled(e);
  else if (e.state === "idle" || e.state === "return") { e.state = "chase"; e.targetPlayerId = by.playerId; }
}

export function tryAttack(ctx: GameContext, id: string, raw: { x?: unknown; y?: unknown }) {
  const p = ctx.state.players.get(id), rt = ctx.players.get(id);
  if (!p || !rt || p.hp <= 0 || p.dodgeLeft > 0) return;
  const x = Number(raw?.x), y = Number(raw?.y), len = Math.hypot(x, y);
  if (!Number.isFinite(len) || len < 1e-6) return;
  if (ctx.now < rt.attackReadyAt - ATTACK.toleranceMs) return;
  rt.attackReadyAt = Math.max(ctx.now, rt.attackReadyAt) + ATTACK.cooldownMs;

  const ax = x / len, ay = y / len;
  p.direction = facingFromWorld(ax, ay);
  p.anim = "attack"; rt.animUntil = ctx.now + ATTACK.animMs;
  ctx.fx({ t: "swing", id, x: ax, y: ay });

  for (const e of ctx.state.enemies.values()) {
    if (e.state === "dead") continue;
    const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
    const r = ENEMY[e.enemyType as EnemyKind].radius;
    if (d > ATTACK.range + r) continue;
    const cos = d < 1e-6 ? 1 : (dx * ax + dy * ay) / d;
    // Dari jarak sangat dekat, arah tidak perlu presisi.
    if (d > r + 0.35 && cos < Math.cos(ATTACK.halfAngle)) continue;
    damageEnemy(ctx, p, e, damageFor(p.level), d ? dx / d : ax, d ? dy / d : ay, ATTACK.knockback);
  }
}

export function trySkill(ctx: GameContext, id: string, skill: SkillId) {
  const p = ctx.state.players.get(id), rt = ctx.players.get(id);
  if (!p || !rt || p.hp <= 0 || !Object.hasOwn(SKILLS, skill)) return;
  const def = SKILLS[skill];
  if (ctx.now < rt.skillReadyAt[skill] - ATTACK.toleranceMs || rt.energy < def.energy) return;
  rt.skillReadyAt[skill] = ctx.now + def.cooldownMs;
  rt.energy -= def.energy; p.energy = Math.floor(rt.energy);
  p.anim = "attack"; rt.animUntil = ctx.now + ATTACK.animMs;
  ctx.fx({ t: "skill", id, skill });

  if (skill === "burst") {
    const s = SKILLS.burst;
    for (const e of ctx.state.enemies.values()) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
      if (d > s.radius + ENEMY[e.enemyType as EnemyKind].radius) continue;
      damageEnemy(ctx, p, e, s.damage + (p.level - 1) * PLAYER.damagePerLevel, d ? dx / d : 1, d ? dy / d : 0, s.knockback);
    }
  } else {
    const s = SKILLS.mend;
    for (const o of ctx.state.players.values())
      if (o.hp > 0 && Math.hypot(o.x - p.x, o.y - p.y) <= s.radius) heal(ctx, o, s.heal);
  }
}

export function heal(ctx: GameContext, p: PlayerState, amount: number) {
  const gained = Math.min(amount, p.maxHp - p.hp);
  if (gained <= 0) return 0;
  p.hp += gained;
  ctx.fx({ t: "heal", id: p.playerId, amount: gained });
  return gained;
}

export function damagePlayer(ctx: GameContext, p: PlayerState, dmg: number) {
  const rt = ctx.players.get(p.playerId);
  if (!rt || p.hp <= 0 || !p.connected || ctx.now < rt.invulnUntil) return false;
  p.hp = Math.max(0, p.hp - dmg);
  rt.invulnUntil = ctx.now + PLAYER.hurtInvulnMs;
  ctx.fx({ t: "hurt", id: p.playerId, dmg });
  if (p.hp === 0) {
    rt.downUntil = ctx.now + PLAYER.downedMs;
    p.anim = "dead";
    ctx.fx({ t: "down", id: p.playerId });
  } else { p.anim = "hurt"; rt.animUntil = ctx.now + 220; }
  return true;
}

export function revive(ctx: GameContext, p: PlayerState, hpRatio: number) {
  const rt = ctx.players.get(p.playerId)!;
  p.hp = Math.max(1, Math.round(p.maxHp * hpRatio));
  p.anim = "idle"; rt.animUntil = 0; rt.invulnUntil = ctx.now + 1500;
  ctx.fx({ t: "revive", id: p.playerId });
}

/** Regenerasi energi, pemulihan di desa, dan bangkit otomatis. */
export function updateVitals(ctx: GameContext, dt: number) {
  for (const [id, p] of ctx.state.players) {
    const rt = ctx.players.get(id);
    if (!rt) continue;
    rt.energy = Math.min(PLAYER.maxEnergy, rt.energy + PLAYER.energyRegen * dt);
    p.energy = Math.floor(rt.energy);
    if (p.hp <= 0) {
      if (ctx.now >= rt.downUntil) {
        const pos = WORLD.resolve({ x: SPAWN.x + (id < (partnerId(ctx, id) ?? "") ? 0.6 : -0.6), y: SPAWN.y }, PLAYER.radius);
        p.x = pos.x; p.y = pos.y; p.dodgeLeft = 0;
        revive(ctx, p, 1);
      }
    } else if (p.hp < p.maxHp && inVillage(p.x, p.y)) {
      rt.hpRegen += PLAYER.villageHpRegen * dt;
      const whole = Math.floor(rt.hpRegen);
      if (whole > 0) { rt.hpRegen -= whole; p.hp = Math.min(p.maxHp, p.hp + whole); }
    }
  }
}
const partnerId = (ctx: GameContext, id: string) => [...ctx.state.players.keys()].find((k) => k !== id);
