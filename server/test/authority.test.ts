import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Server } from "@colyseus/core";
import { C2S, PLAYER, SPAWN } from "@ltt/shared";
import { startServer } from "../src/app.ts";
import { Bot, sleep, until } from "./bot.ts";

const PORT = 25672, URL = `http://localhost:${PORT}`;
let server: Server;
before(async () => { server = await startServer(PORT); });
after(async () => { await server.gracefullyShutdown(false); });

test("mengirim input berlebih tidak membuat pemain lebih cepat", async () => {
  const a = await Bot.create(URL, "Kilat");
  await sleep(300);
  const x0 = a.me.x, y0 = a.me.y, t0 = Date.now();
  let s = 1_000_000;
  const flood = setInterval(() => a.room.send(C2S.input, Array.from({ length: 30 }, () => ({ s: s++, x: 50, y: -50 }))), 50);
  await sleep(1000);
  clearInterval(flood);
  const v = Math.hypot(a.me.x - x0, a.me.y - y0) / ((Date.now() - t0) / 1000);
  assert.ok(v < PLAYER.speed * 1.4, `kecepatan ${v.toFixed(2)} tile/detik`);
  assert.ok(v > 1, "tetap bergerak");
  await a.leave();
});

test("pesan rusak diabaikan dan cooldown ditegakkan server", async () => {
  const a = await Bot.create(URL, "<b>Usil</b>");
  assert.ok(!/[<>]/.test(a.me.characterName));
  for (const m of [null, 5, "x", { x: "NaN" }, [], [null], [{ s: -1, x: 1, y: 1 }], [{ s: 1e12, x: 1, y: 1 }]]) {
    a.room.send(C2S.input, m); a.room.send(C2S.attack, m); a.room.send(C2S.skill, m); a.room.send(C2S.interact, m);
  }
  a.room.send(C2S.interact, { id: "chest" }); // terlalu jauh
  a.room.send(C2S.skill, { id: "constructor" });
  let swings = 0;
  a.room.onMessage("fx", (e: any) => { if (e.t === "swing") swings++; });
  let left = false;
  a.room.onLeave(() => { left = true; });
  await sleep(1100); // jendela batas pesan per detik yang baru
  for (let i = 0; i < 40; i++) { a.room.send(C2S.attack, { x: 1, y: 0 }); await sleep(25); }
  assert.ok(!left && a.room.connection.isOpen, "pesan rusak tidak boleh memutus koneksi");
  assert.ok(swings >= 2 && swings <= 4, `${swings} ayunan dalam ~1 detik`);
  assert.equal(a.state.objects.get("chest")!.state, "ready");
  assert.ok(Number.isFinite(a.me.x) && Math.hypot(a.me.x - SPAWN.x, a.me.y - SPAWN.y) < 1.5);
  await a.leave();
});

test("koneksi putus: karakter ditahan lalu dilanjutkan", async () => {
  const a = await Bot.create(URL, "Ayu"), b = await Bot.join(URL, a.room.roomId, "Bima");
  b.room.reconnection.minUptime = 0;
  const id = b.id;
  await sleep(200);
  b.room.connection.close(4010);
  await until(() => a.state.players.get(id)?.connected === false, 3000, "terlihat terputus");
  await until(() => a.state.players.get(id)?.connected === true, 8000, "tersambung lagi");
  const x = a.state.players.get(id)!.x;
  b.setDir(-1, 0);
  await until(() => Math.abs(a.state.players.get(id)!.x - x) > 0.5, 3000, "bisa bergerak lagi");
  await a.leave(); await b.leave();
});

test("keluar lalu masuk lagi mempertahankan progres selama room hidup", async () => {
  const a = await Bot.create(URL, "Ayu"), code = a.room.roomId;
  const b = await Bot.join(URL, code, "Bima", { token: "rahasia-bima" });
  await b.use("herb-0");
  await until(() => b.me.herbs === 1, 2000, "memungut daun");
  await b.leave();
  await until(() => a.state.players.size === 1, 3000, "B keluar");
  const b2 = await Bot.join(URL, code, "Bima", { token: "rahasia-bima" });
  assert.equal(b2.me.herbs, 1);
  await a.leave(); await b2.leave();
});

test("jam simulasi server berjalan sesuai waktu nyata", async () => {
  const a = await Bot.create(URL, "Jam");
  a.room.send(C2S.skill, { id: "burst" });
  await until(() => a.me.energy < 80, 1000, "energi terpakai");
  const e0 = a.me.energy;
  await sleep(2000);
  const rate = (a.me.energy - e0) / 2;
  assert.ok(Math.abs(rate - PLAYER.energyRegen) < 1.2, `regen ${rate}/detik`);
  await a.leave();
});
