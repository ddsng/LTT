import assert from "node:assert/strict";
import net from "node:net";
import { after, before, test } from "node:test";
import type { Server } from "@colyseus/core";
import { Client } from "@colyseus/sdk";
import { ROOM_NAME, S2C, screenDirToWorld, tileToScreen } from "@ltt/shared";
import { PredictionSystem } from "../../client/src/systems/PredictionSystem.ts";
import { startServer } from "../src/app.ts";
import { sleep, until } from "./bot.ts";

const PORT = 25673, PROXY = 25674;
let server: Server, proxy: net.Server;

/** Proxy TCP yang menunda data 50–85 ms per arah: kira-kira ping 135 ms dengan jitter. */
before(async () => {
  server = await startServer(PORT);
  const pipe = (a: net.Socket, b: net.Socket) => {
    let last = 0;
    a.on("data", (d) => { last = Math.max(last, performance.now() + 50 + Math.random() * 35); setTimeout(() => { if (!b.destroyed) b.write(d); }, last - performance.now()); });
    a.on("close", () => b.destroy()); a.on("error", () => b.destroy());
  };
  proxy = net.createServer((c) => { const s = net.connect(PORT, "127.0.0.1"); c.setNoDelay(true); s.setNoDelay(true); pipe(c, s); pipe(s, c); });
  await new Promise<void>((r) => proxy.listen(PROXY, r));
});
after(async () => { proxy.close(); await server.gracefullyShutdown(false); });

test("prediksi klien tetap mulus pada ping ~135 ms dengan jitter", async () => {
  const room: any = await new Client(`http://localhost:${PROXY}`).create(ROOM_NAME, { name: "Jauh" });
  for (const t of Object.values(S2C)) room.onMessage(t, () => {});
  await until(() => !!room.state?.players?.get(room.sessionId), 4000, "state awal");
  const me = () => room.state.players.get(room.sessionId);
  const pred = new PredictionSystem(room, me());
  const errors: number[] = [], jumps: number[] = [];
  room.onStateChange(() => { pred.reconcile(me(), false, null); errors.push(pred.lastError); });

  let dir = { x: 0, y: 0 }, dodge = false, last = performance.now(), prev = { ...pred.pos }, moved = 0;
  const loop = setInterval(() => {
    const now = performance.now(), dt = now - last; last = now;
    pred.update(dt, () => { const d = dodge; dodge = false; return { ...dir, d }; }, false, null);
    const step = Math.hypot(pred.pos.x - prev.x, pred.pos.y - prev.y); moved += step;
    jumps.push(step - (11 * dt) / 1000); prev = { ...pred.pos };
  }, 16);

  // Input harus terasa instan: karakter bergerak sebelum server sempat menjawab.
  dir = screenDirToWorld(-1, 0);
  await sleep(60);
  assert.ok(moved > 0.05, "gerakan lokal tidak menunggu server");
  for (let i = 0; i < 24; i++) { const a = i * 2.4; dir = screenDirToWorld(Math.cos(a), Math.sin(a)); if (i % 5 === 2) dodge = true; await sleep(200); }
  dir = { x: 0, y: 0 };
  await sleep(700);
  clearInterval(loop);
  const sorted = errors.slice().sort((a, b) => a - b), px = (t: number) => Math.hypot(...Object.values(tileToScreen(t, 0)));
  const p95 = sorted[Math.floor(sorted.length * 0.95)], max = sorted.at(-1)!;
  console.log(`# koreksi p95 ${px(p95).toFixed(2)} px, maks ${px(max).toFixed(2)} px dari ${errors.length} patch, jarak ${moved.toFixed(1)} tile`);
  assert.ok(px(p95) < 2, "koreksi harus nyaris tak terlihat");
  assert.ok(Math.max(...jumps) < 0.35, `lompatan visual ${Math.max(...jumps).toFixed(2)} tile`);
  assert.ok(Math.hypot(pred.pos.x - me().x, pred.pos.y - me().y) < 0.02, "klien dan server berakhir di titik yang sama");
  await room.leave();
});
