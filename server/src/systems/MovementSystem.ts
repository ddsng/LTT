import { MAX_INPUT_QUEUE, MAX_STEP_BUDGET, STEPS_PER_TICK, WORLD, facingFromWorld, stepPlayer, type InputStep } from "@ltt/shared";
import { partnerOf, type GameContext } from "../world.ts";

/** Terima niat gerak dari klien. Data yang tidak masuk akal dibuang, bukan dipercaya. */
export function enqueueInputs(ctx: GameContext, id: string, raw: unknown) {
  const rt = ctx.players.get(id), p = ctx.state.players.get(id);
  if (!rt || !p || !Array.isArray(raw)) return;
  let last = rt.queue.at(-1)?.s ?? p.lastSeq;
  for (const i of raw.slice(0, MAX_INPUT_QUEUE) as InputStep[]) {
    if (!i || !Number.isInteger(i.s) || i.s <= last || i.s > 0xffffffff || !Number.isFinite(i.x) || !Number.isFinite(i.y)) continue;
    rt.queue.push({ s: i.s, x: i.x, y: i.y, ...(i.d ? { d: 1 as const } : {}) });
    last = i.s;
  }
  // Setelah koneksi tersendat lama, langkah lama dibuang; klien akan terkoreksi ke posisi server.
  if (rt.queue.length > MAX_INPUT_QUEUE) {
    const dropped = rt.queue.splice(0, rt.queue.length - MAX_INPUT_QUEUE);
    p.lastSeq = dropped[dropped.length - 1].s;
  }
}

export function updateMovement(ctx: GameContext) {
  for (const [id, p] of ctx.state.players) {
    const rt = ctx.players.get(id);
    if (!rt) continue;
    // Anggaran langkah = waktu nyata, jadi mengirim input lebih banyak tidak membuat pemain lebih cepat.
    rt.budget = Math.min(MAX_STEP_BUDGET, rt.budget + STEPS_PER_TICK);
    const partner = partnerOf(ctx, id);
    const m = { x: p.x, y: p.y, dodgeLeft: p.dodgeLeft, dodgeCd: p.dodgeCd, dodgeDx: p.dodgeDx, dodgeDy: p.dodgeDy };
    let mx = 0, my = 0, steps = 0;
    while (rt.budget >= 1 && rt.queue.length) {
      const input = rt.queue.shift()!;
      rt.budget--; steps++;
      stepPlayer(m, input, WORLD, { frozen: p.hp <= 0, partner });
      if (m.dodgeLeft > 0) rt.invulnUntil = Math.max(rt.invulnUntil, ctx.now + 60);
      p.lastSeq = input.s;
      mx = input.x; my = input.y;
    }
    p.x = m.x; p.y = m.y;
    p.dodgeLeft = m.dodgeLeft; p.dodgeCd = m.dodgeCd; p.dodgeDx = m.dodgeDx; p.dodgeDy = m.dodgeDy;

    if (p.hp <= 0) { p.anim = "dead"; continue; }
    const moving = Math.hypot(mx, my) > 0.01;
    if (m.dodgeLeft > 0) { p.anim = "dodge"; p.direction = facingFromWorld(m.dodgeDx, m.dodgeDy); }
    else if (ctx.now < rt.animUntil) { /* animasi attack/hurt sedang berjalan */ }
    else if (steps > 0 || !p.connected) {
      if (moving) p.direction = facingFromWorld(mx, my);
      p.anim = moving && p.connected ? "walk" : "idle";
    }
  }
}
