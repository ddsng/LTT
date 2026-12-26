import type { EnemyKind } from "../constants/index.ts";

export interface Vec2 { x: number; y: number }

export interface CharacterLook { outfit: number; hair: number; hairStyle: number; skin: number }

export type PlayerAnim = "idle" | "walk" | "attack" | "dodge" | "hurt" | "dead";

export interface PlayerData extends CharacterLook {
  playerId: string;
  characterName: string;
  characterClass: string;
  level: number; xp: number;
  hp: number; maxHp: number; energy: number;
  x: number; y: number;
  /** 0–7 searah jarum jam di layar, 0 = kanan. */
  direction: number;
  anim: PlayerAnim;
  gold: number; herbs: number;
  items: Iterable<string> & { length: number };
  connected: boolean;
  lastSeq: number;
  dodgeLeft: number; dodgeCd: number; dodgeDx: number; dodgeDy: number;
}

export type EnemyAIState = "idle" | "alert" | "chase" | "windup" | "attack" | "cooldown" | "return" | "dead";

export interface EnemyData {
  enemyId: string;
  enemyType: EnemyKind;
  x: number; y: number;
  hp: number; maxHp: number;
  state: EnemyAIState;
  targetPlayerId: string;
  /** Arah serangan yang sudah dikunci, untuk menggambar telegraph. */
  aimX: number; aimY: number;
}

export type ObjectKind = "npc" | "clue" | "herb" | "chest" | "bell";
export interface WorldObjectData { objectId: string; kind: ObjectKind; x: number; y: number; state: "ready" | "hidden" | "used" }

export type QuestStatus = "inactive" | "active" | "completed";
export interface QuestData {
  questId: string; title: string; description: string;
  status: QuestStatus; stage: number; progress: number; target: number; shared: boolean;
}

export interface GameStateData {
  players: Map<string, PlayerData>;
  enemies: Map<string, EnemyData>;
  objects: Map<string, WorldObjectData>;
  quest: QuestData;
}
