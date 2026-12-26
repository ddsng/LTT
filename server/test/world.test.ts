import assert from "node:assert/strict";
import { test } from "node:test";
import { ENEMY_SPAWNS, GUARDIAN_SPAWN, OBJECT_SPAWNS, PLAYER, SPAWN, WORLD, mulberry32, screenDirToWorld, screenToTile, stepPlayer, tileToScreen, type MoveState } from "@ltt/shared";
import { findPath } from "./bot.ts";

const at = (x: number, y: number): MoveState => ({ x, y, dodgeLeft: 0, dodgeCd: 0, dodgeDx: 0, dodgeDy: 0 });

test("konversi isometric bolak-balik konsisten", () => {
  for (const [x, y] of [[0, 0], [3.5, 12.25], [39, 1]]) {
    const s = tileToScreen(x, y), t = screenToTile(s.x, s.y);
    assert.ok(Math.abs(t.x - x) < 1e-9 && Math.abs(t.y - y) < 1e-9);
  }
});

test("8 arah WASD punya kecepatan yang sama", () => {
  for (const [sx, sy] of [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]) {
    const d = screenDirToWorld(sx, sy);
    assert.ok(Math.abs(Math.hypot(d.x, d.y) - 1) < 1e-9);
  }
});

test("semua objek, musuh, dan NPC bisa dicapai dari titik awal", () => {
  assert.ok(WORLD.isFree(SPAWN.x, SPAWN.y, PLAYER.radius));
  for (const o of OBJECT_SPAWNS) assert.ok(findPath(SPAWN, o, 1.4), `${o.id} tidak terjangkau`);
  for (const e of [...ENEMY_SPAWNS, GUARDIAN_SPAWN]) assert.ok(findPath(SPAWN, e, 1.2), `${e.id} tidak terjangkau`);
});

test("gerak acak dan dodge tidak pernah menembus collision", () => {
  const rng = mulberry32(7);
  for (let run = 0; run < 12; run++) {
    const p = at(SPAWN.x, SPAWN.y);
    let a = rng() * 6.28;
    for (let i = 0; i < 4000; i++) {
      if (rng() < 0.03) a = rng() * 6.28;
      stepPlayer(p, { s: i, x: Math.cos(a), y: Math.sin(a), ...(rng() < 0.05 ? { d: 1 as const } : {}) }, WORLD, { frozen: false });
      assert.ok(WORLD.isFree(p.x, p.y, PLAYER.radius * 0.85), `terjepit di ${p.x},${p.y}`);
    }
  }
});

test("sungai hanya bisa diseberangi lewat jembatan", () => {
  // Berjalan lurus ke kanan layar di beberapa ketinggian selain jembatan harus tertahan air.
  const d = screenDirToWorld(1, 0);
  for (const v of [28, 48, 52]) {
    const p = at((v - 9.2) / 2, (v + 9.2) / 2);
    for (let i = 0; i < 400; i++) stepPlayer(p, { s: i, ...d }, WORLD, { frozen: false });
    assert.ok(p.x - p.y < -3.4, `menembus sungai di v=${v}: u=${(p.x - p.y).toFixed(2)}`);
  }
  const p = at((40 - 9) / 2, (40 + 9) / 2);
  for (let i = 0; i < 200; i++) stepPlayer(p, { s: i, ...d }, WORLD, { frozen: false });
  assert.ok(p.x - p.y > -2, "jembatan harus bisa dilewati");
});
