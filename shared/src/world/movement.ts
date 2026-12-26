import { DODGE, PARTY_LEASH, PLAYER, STEP_MS } from "../constants/index.ts";
import type { InputStep } from "../messages/index.ts";
import type { Vec2 } from "../types/index.ts";
import type { CollisionWorld } from "./collision.ts";

/** Bagian state pemain yang disimulasikan sama persis di klien (prediksi) dan server (otoritas). */
export interface MoveState { x: number; y: number; dodgeLeft: number; dodgeCd: number; dodgeDx: number; dodgeDy: number }

const DT = STEP_MS / 1000;

export function stepPlayer(p: MoveState, input: InputStep, world: CollisionWorld, opts: { frozen: boolean; partner?: Vec2 | null }) {
  if (p.dodgeCd > 0) p.dodgeCd--;
  if (opts.frozen) { p.dodgeLeft = 0; return; }

  let ix = Number.isFinite(input.x) ? input.x : 0;
  let iy = Number.isFinite(input.y) ? input.y : 0;
  const len = Math.hypot(ix, iy);
  if (len > 1) { ix /= len; iy /= len; }

  if (input.d && p.dodgeCd === 0 && len > 0.01) {
    p.dodgeLeft = DODGE.steps;
    p.dodgeCd = DODGE.cooldownSteps;
    const l = Math.hypot(ix, iy);
    p.dodgeDx = ix / l; p.dodgeDy = iy / l;
  }

  let vx = ix * PLAYER.speed, vy = iy * PLAYER.speed;
  if (p.dodgeLeft > 0) {
    p.dodgeLeft--;
    vx = p.dodgeDx * DODGE.speed; vy = p.dodgeDy * DODGE.speed;
  }
  if (vx === 0 && vy === 0) return;

  const next = world.move(p, vx * DT, vy * DT, PLAYER.radius);
  if (opts.partner) {
    const before = Math.hypot(p.x - opts.partner.x, p.y - opts.partner.y);
    const after = Math.hypot(next.x - opts.partner.x, next.y - opts.partner.y);
    // Hanya menahan saat melewati batas dari dalam. Jika party sudah terpisah (mis. bangkit di desa), bebas bergerak.
    if (after > PARTY_LEASH && before <= PARTY_LEASH) return;
  }
  p.x = next.x; p.y = next.y;
}
