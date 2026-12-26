import type { FxEvent, InputStep, SkillId, ToastMessage, Vec2 } from "@ltt/shared";
import type { EnemyState, GameState, PlayerState } from "./entities/state.ts";

/** Data server yang tidak dikirim ke klien. */
export interface PlayerRuntime {
  id: string;
  token: string;
  queue: InputStep[];
  budget: number;
  attackReadyAt: number;
  skillReadyAt: Record<SkillId, number>;
  invulnUntil: number;
  downUntil: number;
  animUntil: number;
  energy: number;
  hpRegen: number;
}

export interface EnemyRuntime {
  id: string;
  home: Vec2;
  until: number;
  wander: Vec2 | null;
  hitThisLunge: Set<string>;
  knockX: number; knockY: number;
}

/** Konteks yang dipakai semua system; GameRoom yang mengimplementasikannya. */
export interface GameContext {
  now: number;
  state: GameState;
  players: Map<string, PlayerRuntime>;
  enemies: Map<string, EnemyRuntime>;
  fx(e: FxEvent): void;
  toast(msg: ToastMessage, playerId?: string): void;
  grantXp(p: PlayerState, amount: number): void;
  onEnemyKilled(e: EnemyState): void;
}

export const partnerOf = (ctx: GameContext, id: string): PlayerState | null => {
  for (const [other, p] of ctx.state.players) if (other !== id && p.connected) return p;
  return null;
};
