import { schema, t, type SchemaType } from "@colyseus/schema";

/** State yang disinkronkan otomatis ke kedua klien. Field tanpa awalan "_" semuanya publik. */
export const PlayerState = schema({
  playerId: t.string().default(""),
  characterName: t.string().default("Petualang"),
  characterClass: t.string().default("Petualang"),
  outfit: t.uint8().default(0), hair: t.uint8().default(0), hairStyle: t.uint8().default(0), skin: t.uint8().default(0),
  level: t.uint8().default(1), xp: t.uint16().default(0),
  hp: t.uint16().default(100), maxHp: t.uint16().default(100), energy: t.uint8().default(100),
  // float64: rekonsiliasi prediksi membandingkan posisi secara presisi.
  x: t.float64().default(0), y: t.float64().default(0),
  direction: t.uint8().default(2),
  anim: t.string().default("idle"),
  gold: t.uint16().default(0), herbs: t.uint8().default(0),
  items: t.array("string"),
  connected: t.boolean().default(true),
  lastSeq: t.uint32().default(0),
  dodgeLeft: t.uint8().default(0), dodgeCd: t.uint8().default(0),
  dodgeDx: t.float64().default(0), dodgeDy: t.float64().default(0),
}, "PlayerState");
export type PlayerState = SchemaType<typeof PlayerState>;

export const EnemyState = schema({
  enemyId: t.string().default(""), enemyType: t.string().default("slime"),
  x: t.float32().default(0), y: t.float32().default(0),
  hp: t.uint16().default(1), maxHp: t.uint16().default(1),
  state: t.string().default("idle"),
  targetPlayerId: t.string().default(""),
  aimX: t.float32().default(0), aimY: t.float32().default(0),
}, "EnemyState");
export type EnemyState = SchemaType<typeof EnemyState>;

export const WorldObjectState = schema({
  objectId: t.string().default(""), kind: t.string().default("herb"),
  x: t.float32().default(0), y: t.float32().default(0),
  state: t.string().default("ready"),
}, "WorldObjectState");
export type WorldObjectState = SchemaType<typeof WorldObjectState>;

export const QuestState = schema({
  questId: t.string().default(""), title: t.string().default(""), description: t.string().default(""),
  status: t.string().default("inactive"),
  stage: t.uint8().default(0), progress: t.uint8().default(0), target: t.uint8().default(1),
  shared: t.boolean().default(true),
}, "QuestState");

export const GameState = schema({
  players: t.map(PlayerState), enemies: t.map(EnemyState), objects: t.map(WorldObjectState), quest: t.ref(QuestState),
}, "GameState");
export type GameState = SchemaType<typeof GameState>;
