import { MAP_SIZE } from "../constants/index.ts";
import type { EnemyKind } from "../constants/index.ts";
import type { ObjectKind, Vec2 } from "../types/index.ts";
import { CollisionWorld, type BridgeZone, type Collider } from "./collision.ts";
import { dist, distToPolyline, uv } from "./iso.ts";
import { fbm, mulberry32 } from "./rng.ts";

/**
 * Peta "Elaria Prototype": Greenfield Village di barat, sungai, Whispering Forest,
 * lalu tepi Forgotten Ruins di timur. Semua posisi di koordinat tile. Karena server
 * dan klien memakai modul yang sama, collision dan prediksi selalu cocok.
 */

export type PropKind =
  | "treeRound" | "treePine" | "treeGold" | "bush" | "rock" | "house" | "well" | "stall" | "lamp" | "fence"
  | "pillar" | "pillarBroken" | "arch" | "altar" | "sign" | "stump" | "log" | "lumenStone";
export interface Prop { kind: PropKind; x: number; y: number; variant: number; scale: number; flip: boolean }

export interface EnemySpawn { id: string; kind: EnemyKind; x: number; y: number }
export interface ObjectSpawn { id: string; kind: ObjectKind; x: number; y: number }

export const SPAWN: Vec2 = uv(-17, 44);
export const NPC_POS: Vec2 = uv(-15.5, 40);
export const VILLAGE_CENTER: Vec2 = uv(-19, 41);
export const RUINS_CENTER: Vec2 = uv(25, 35);
export const POND_CENTER: Vec2 = uv(10, 60);

export const RIVER: Vec2[] = [uv(-7, 0), uv(-3.5, 14), uv(-6.5, 24), uv(-4.5, 33), uv(-5, 40), uv(-4, 47), uv(-7, 58), uv(-4.5, 69), uv(-6, 81)];
export const RIVER_HALF = 1.3;
export const POND = { a: uv(8.2, 60.2), b: uv(12, 59.6), r: 1.25 };

export const BRIDGE: BridgeZone = { ...uv(-5, 40), ax: Math.SQRT1_2, ay: -Math.SQRT1_2, halfLen: 2.3, halfWidth: 1.0 };

export const PATHS: { pts: Vec2[]; half: number }[] = [
  { pts: [uv(-23, 42), uv(-18, 42.5), uv(-13, 41), uv(-9, 40), uv(-1, 40), uv(3, 41.5), uv(8, 38.5), uv(13, 40), uv(18, 37.5), uv(25, 35.5)], half: 0.62 },
  { pts: [uv(-20, 42), uv(-22, 37.5)], half: 0.45 },
  { pts: [uv(-15, 41), uv(-15, 34.5)], half: 0.45 },
  { pts: [uv(-18, 43), uv(-20, 49)], half: 0.45 },
  { pts: [uv(-14, 41.5), uv(-11, 48)], half: 0.45 },
];

export const CLEARINGS: { c: Vec2; r: number }[] = [
  { c: uv(3.5, 31), r: 2.5 },
  { c: uv(9, 47), r: 2.6 },
  { c: uv(14.5, 31), r: 2.5 },
  { c: uv(18.5, 45.5), r: 2.2 },
  { c: uv(4, 53), r: 2 },
];

export const ENEMY_SPAWNS: EnemySpawn[] = [
  ...[
    uv(2.6, 30), uv(4.6, 32.2), uv(8, 46), uv(10.4, 48), uv(13.4, 30), uv(15.6, 32),
    uv(17.6, 45), uv(19.4, 46.4), uv(4, 53), uv(12, 38.6),
  ].map((p, i) => ({ id: `slime-${i}`, kind: "slime" as const, ...p })),
];
export const GUARDIAN_SPAWN: EnemySpawn = { id: "guardian", kind: "guardian", ...uv(24, 36.5) };

export const OBJECT_SPAWNS: ObjectSpawn[] = [
  { id: "maren", kind: "npc", ...NPC_POS },
  { id: "clue-0", kind: "clue", ...uv(0.6, 40.4) },
  { id: "clue-1", kind: "clue", ...uv(8, 39.2) },
  { id: "clue-2", kind: "clue", ...uv(17, 38.6) },
  { id: "bell", kind: "bell", ...uv(27.2, 34) },
  { id: "chest", kind: "chest", ...uv(13.4, 57) },
  ...[uv(-9.5, 45), uv(2, 44), uv(6, 34.5), uv(11.5, 49.5), uv(12, 34), uv(20.5, 42), uv(7, 56.5), uv(-1, 34)]
    .map((p, i) => ({ id: `herb-${i}`, kind: "herb" as const, ...p })),
];

export const inVillage = (x: number, y: number) => x - y < -7.5;

export type RegionId = "village" | "forest" | "ruins" | "pond";
export const REGION_NAMES: Record<RegionId, string> = {
  village: "Greenfield Village", forest: "Whispering Forest", ruins: "Forgotten Ruins", pond: "Telaga Lumen",
};
export function regionAt(x: number, y: number): RegionId {
  if (inVillage(x, y)) return "village";
  if (dist({ x, y }, RUINS_CENTER) < 4.2) return "ruins";
  if (dist({ x, y }, POND_CENTER) < 3.2) return "pond";
  return "forest";
}

const prop = (kind: PropKind, p: Vec2, variant = 0, scale = 1, flip = false): Prop => ({ kind, ...p, variant, scale, flip });

function placeProps(): Prop[] {
  const props: Prop[] = [
    prop("house", uv(-24.5, 35.5), 0), prop("house", uv(-15, 31.2), 1, 1, true),
    prop("house", uv(-21.5, 51.6), 2, 1, true), prop("house", uv(-11.5, 51), 0),
    prop("well", uv(-19, 40)), prop("stall", uv(-10.6, 36.4)),
    prop("lamp", uv(-9.8, 37.4)), prop("lamp", uv(-0.2, 37.2)), prop("lamp", uv(-20.6, 44.4)), prop("lamp", uv(-13, 43.4)),
    prop("sign", uv(-9.6, 42.2)), prop("sign", uv(2.6, 39.2), 1),
    prop("arch", uv(21, 36.6)), prop("altar", uv(27.4, 33.4)),
    prop("pillar", uv(24, 31.6), 0), prop("pillar", uv(28.4, 36.4), 1), prop("pillarBroken", uv(21.6, 33.2), 0),
    prop("pillarBroken", uv(25.6, 39.2), 1), prop("pillarBroken", uv(29.6, 33.6), 0, 0.85),
    prop("lumenStone", uv(9, 57.2), 0), prop("lumenStone", uv(14.2, 60.6), 1, 0.85),
    prop("stump", uv(4.8, 29.6)), prop("log", uv(10.6, 45.6)), prop("stump", uv(16.4, 30)),
    prop("rock", uv(1.6, 33.6), 0), prop("rock", uv(20.6, 47.2), 1), prop("rock", uv(7, 48.6), 0, 0.8), prop("rock", uv(-2, 46), 1, 0.8),
  ];
  // Pagar kebun: deret tiang pendek supaya depth sorting tetap benar.
  for (let i = 0; i < 5; i++) props.push(prop("fence", { x: 9.2 + i, y: 33.4 }, 0));

  const fixed = props.map((p) => ({ x: p.x, y: p.y, r: p.kind === "house" ? 2.6 : p.kind === "stall" ? 1.7 : p.kind === "arch" ? 2.2 : 1.15 }));
  const objects = [...OBJECT_SPAWNS.map((o) => ({ x: o.x, y: o.y, r: o.kind === "npc" ? 1.6 : 1.1 })), { ...SPAWN, r: 2.4 }];

  const rng = mulberry32(20261);
  const trees: Prop[] = [];
  const edge = (x: number, y: number) => Math.min(x, y, MAP_SIZE - x, MAP_SIZE - y);
  for (let tries = 0; tries < 9000; tries++) {
    const x = 0.5 + rng() * (MAP_SIZE - 1), y = 0.5 + rng() * (MAP_SIZE - 1);
    const roll = rng(), variant = Math.floor(rng() * 3), scale = 0.85 + rng() * 0.35, flip = rng() < 0.5, kindRoll = rng();
    const village = inVillage(x, y), nearEdge = edge(x, y) < 1.9;
    const grove = fbm(x * 0.22, y * 0.22, 5);
    const chance = nearEdge ? 0.9 : village ? 0.05 : grove > 0.42 ? 0.85 : 0.3;
    if (roll > chance) continue;
    if (distToPolyline(x, y, RIVER) < RIVER_HALF + 0.75) continue;
    if (PATHS.some((p) => distToPolyline(x, y, p.pts) < p.half + 0.75)) continue;
    if (!nearEdge && village && dist({ x, y }, VILLAGE_CENTER) < 4.5) continue;
    if (CLEARINGS.some((c) => dist({ x, y }, c.c) < c.r)) continue;
    if (dist({ x, y }, RUINS_CENTER) < 3.9 || dist({ x, y }, POND_CENTER) < 3) continue;
    if (fixed.some((f) => dist({ x, y }, f) < f.r) || objects.some((o) => dist({ x, y }, o) < o.r)) continue;
    const small = kindRoll > 0.84;
    const gap = small ? 1.1 : 1.35;
    if (trees.some((t) => dist({ x, y }, t) < gap)) continue;
    const kind: PropKind = small ? "bush" : village ? (kindRoll < 0.6 ? "treeRound" : "treeGold")
      : kindRoll < 0.42 ? "treePine" : kindRoll < 0.76 ? "treeRound" : "treeGold";
    trees.push({ kind, x, y, variant, scale, flip });
  }
  return [...props, ...trees];
}

export const PROPS: readonly Prop[] = placeProps();

const PROP_COLLIDERS: Partial<Record<PropKind, (p: Prop) => Collider[]>> = {
  treeRound: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.3 }],
  treePine: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.3 }],
  treeGold: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.28 }],
  bush: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.32 }],
  rock: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.42 * p.scale }],
  house: (p) => [{ type: "box", x: p.x, y: p.y, hx: 1.4, hy: 1.4 }],
  well: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.55 }],
  stall: (p) => [{ type: "box", x: p.x, y: p.y, hx: 0.75, hy: 0.75 }],
  lamp: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.12 }],
  sign: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.14 }],
  fence: (p) => [{ type: "box", x: p.x, y: p.y, hx: 0.5, hy: 0.08 }],
  pillar: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.36 }],
  pillarBroken: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.38 }],
  // Gerbang: dua tiang di kiri dan kanan jalan, tengahnya bisa dilewati.
  arch: (p) => [{ type: "circle", x: p.x - 1, y: p.y, r: 0.3 }, { type: "circle", x: p.x + 1, y: p.y, r: 0.3 }],
  altar: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.55 }],
  stump: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.32 }],
  log: (p) => [{ type: "capsule", a: { x: p.x - 0.55, y: p.y }, b: { x: p.x + 0.55, y: p.y }, r: 0.2 }],
  lumenStone: (p) => [{ type: "circle", x: p.x, y: p.y, r: 0.32 }],
};

function buildColliders(): Collider[] {
  const out: Collider[] = PROPS.flatMap((p) => PROP_COLLIDERS[p.kind]?.(p) ?? []);
  for (let i = 1; i < RIVER.length; i++) out.push({ type: "capsule", a: RIVER[i - 1], b: RIVER[i], r: RIVER_HALF, water: true });
  out.push({ type: "capsule", a: POND.a, b: POND.b, r: POND.r, water: true });
  for (const side of [-1, 1]) {
    const cx = BRIDGE.x + side * 1.08 * Math.SQRT1_2, cy = BRIDGE.y + side * 1.08 * Math.SQRT1_2;
    const lx = BRIDGE.ax * 2, ly = BRIDGE.ay * 2;
    out.push({ type: "capsule", a: { x: cx - lx, y: cy - ly }, b: { x: cx + lx, y: cy + ly }, r: 0.08 });
  }
  out.push({ type: "circle", ...NPC_POS, r: 0.28 });
  return out;
}

export const WORLD = new CollisionWorld(buildColliders(), BRIDGE);
