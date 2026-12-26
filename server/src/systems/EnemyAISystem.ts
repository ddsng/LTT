import { ENEMY, PLAYER, WORLD, inVillage, type EnemyKind } from "@ltt/shared";
import type { PlayerState } from "../entities/state.ts";
import type { GameContext } from "../world.ts";
import { damagePlayer } from "./CombatSystem.ts";

const targetable = (p: PlayerState | undefined): p is PlayerState => !!p && p.connected && p.hp > 0 && !inVillage(p.x, p.y);

/**
 * State machine [GDD §23]: idle -> alert -> chase -> windup -> attack -> cooldown -> chase.
 * "windup" adalah telegraph: arah dikunci di awal, sehingga pemain selalu sempat menghindar.
 */
export function updateEnemies(ctx: GameContext, dt: number) {
  const { state, now } = ctx;
  for (const e of state.enemies.values()) {
    if (e.state === "dead") continue;
    const rt = ctx.enemies.get(e.enemyId)!;
    const def = ENEMY[e.enemyType as EnemyKind];
    let vx = 0, vy = 0;
    const steer = (tx: number, ty: number, speed: number) => {
      const dx = tx - e.x, dy = ty - e.y, d = Math.hypot(dx, dy);
      if (d > 0.05) { vx = (dx / d) * speed; vy = (dy / d) * speed; }
      return d;
    };
    const homeDist = Math.hypot(e.x - rt.home.x, e.y - rt.home.y);
    let target = state.players.get(e.targetPlayerId);

    switch (e.state) {
      case "idle": {
        let best: PlayerState | null = null, bestD: number = def.detect;
        for (const p of state.players.values()) {
          const d = Math.hypot(p.x - e.x, p.y - e.y);
          if (targetable(p) && d < bestD) { best = p; bestD = d; }
        }
        if (best) { e.state = "alert"; e.targetPlayerId = best.playerId; rt.until = now + def.alertMs; break; }
        if (rt.wander) { if (steer(rt.wander.x, rt.wander.y, def.speed * 0.4) < 0.15 || now > rt.until) { rt.wander = null; rt.until = now + 1200 + Math.random() * 2600; } }
        else if (now > rt.until) {
          const a = Math.random() * Math.PI * 2, r = Math.random() * 1.6;
          rt.wander = { x: rt.home.x + Math.cos(a) * r, y: rt.home.y + Math.sin(a) * r }; rt.until = now + 3000;
        }
        break;
      }
      case "alert":
        if (now >= rt.until) e.state = "chase";
        break;
      case "chase": {
        if (!targetable(target) || homeDist > def.leash) { e.state = "return"; e.targetPlayerId = ""; rt.until = now + 9000; break; }
        // Pindah target bila partner jauh lebih dekat, supaya Warrior/partner bisa menarik perhatian.
        for (const p of state.players.values())
          if (targetable(p) && Math.hypot(p.x - e.x, p.y - e.y) < Math.hypot(target.x - e.x, target.y - e.y) - 1.2) { target = p; e.targetPlayerId = p.playerId; }
        const d = steer(target.x, target.y, def.speed);
        if (d <= def.attackRange) {
          vx = vy = 0;
          e.state = "windup"; rt.until = now + def.windupMs;
          e.aimX = d ? (target.x - e.x) / d : 1; e.aimY = d ? (target.y - e.y) / d : 0;
        }
        break;
      }
      case "windup":
        if (now >= rt.until) { e.state = "attack"; rt.until = now + def.lungeMs; rt.hitThisLunge.clear(); }
        break;
      case "attack": {
        vx = e.aimX * def.lungeSpeed; vy = e.aimY * def.lungeSpeed;
        for (const p of state.players.values()) {
          if (rt.hitThisLunge.has(p.playerId) || Math.hypot(p.x - e.x, p.y - e.y) > def.radius + PLAYER.radius + 0.22) continue;
          if (damagePlayer(ctx, p, def.damage)) rt.hitThisLunge.add(p.playerId);
        }
        if (now >= rt.until) { e.state = "cooldown"; rt.until = now + def.cooldownMs; if (e.enemyType === "guardian") ctx.fx({ t: "slam", id: e.enemyId }); }
        break;
      }
      case "cooldown":
        if (now >= rt.until) e.state = targetable(target) ? "chase" : "return";
        break;
      case "return":
        if (steer(rt.home.x, rt.home.y, def.speed * 1.4) < 0.4 || now > rt.until) {
          if (now > rt.until) { e.x = rt.home.x; e.y = rt.home.y; }
          e.state = "idle"; e.targetPlayerId = ""; rt.until = now + 1000; rt.wander = null;
          e.hp = e.maxHp;
        }
        break;
    }

    // Slime tidak saling menumpuk.
    for (const o of state.enemies.values()) {
      if (o === e || o.state === "dead") continue;
      const dx = e.x - o.x, dy = e.y - o.y, d = Math.hypot(dx, dy), min = def.radius + ENEMY[o.enemyType as EnemyKind].radius;
      if (d < min && d > 1e-6) { vx += (dx / d) * 1.6; vy += (dy / d) * 1.6; }
    }
    const kx = rt.knockX * Math.min(1, dt * 12), ky = rt.knockY * Math.min(1, dt * 12);
    rt.knockX -= kx; rt.knockY -= ky;
    const mx = vx * dt + kx, my = vy * dt + ky;
    if (Math.abs(mx) + Math.abs(my) > 1e-4) {
      const next = WORLD.move(e, mx, my, def.radius);
      e.x = next.x; e.y = next.y;
    }
  }
}
