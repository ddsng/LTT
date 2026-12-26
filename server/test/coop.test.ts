import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { Server } from "@colyseus/core";
import { QUEST_REWARD, QuestStage } from "@ltt/shared";
import { startServer } from "../src/app.ts";
import { Bot, sleep, until } from "./bot.ts";

const PORT = Number(process.env.COOP_PORT) || 25671, URL = `http://localhost:${PORT}`;
let server: Server;
before(async () => { server = await startServer(PORT); });
after(async () => { await server.gracefullyShutdown(false); });

test("dua pemain menamatkan Lonceng yang Hilang bersama", { timeout: 150_000 }, async (t) => {
  const t0 = Date.now(), mark = (what: string) => t.diagnostic(`${((Date.now() - t0) / 1000).toFixed(1)}s ${what}`);
  const a = await Bot.create(URL, "Ayu"), code = a.room.roomId;
  assert.match(code, /^[A-Z2-9]{5}$/);
  const b = await Bot.join(URL, code, "Bima");
  await until(() => a.state.players.size === 2 && b.state.players.size === 2, 3000, "keduanya saling terlihat");
  await assert.rejects(Bot.join(URL, code, "Citra"), "pemain ketiga harus ditolak");

  await a.use("maren");
  await until(() => b.state.quest.stage === QuestStage.Tracks, 2000, "quest aktif di klien B");
  assert.equal(a.dialogs.length, 1);
  mark("quest diterima");

  await Promise.all([a.use("clue-0"), b.goTo(b.state.objects.get("clue-1")!)]);
  b.room.send("f", { id: "clue-1" });
  await until(() => a.state.quest.progress === 2, 2000, "progres jejak dibagi");
  await Promise.all([a.use("clue-2"), b.goTo(b.state.objects.get("clue-2")!, 2.2)]);
  await until(() => b.state.quest.stage === QuestStage.Guardian && a.state.enemies.has("guardian"), 2000, "penjaga muncul");

  mark("jejak selesai");

  // HP musuh harus identik di kedua klien selama pertarungan.
  let samples = 0;
  const seen = new Set<number>();
  const watch = setInterval(() => {
    const ha = a.state.enemies.get("guardian")?.hp, hb = b.state.enemies.get("guardian")?.hp;
    if (ha !== undefined && ha === hb) { samples++; seen.add(ha); }
  }, 50);
  await Promise.all([a.hunt("guardian"), b.hunt("guardian")]);
  clearInterval(watch);
  assert.ok(samples > 20 && seen.size > 4, `HP penjaga tersinkron (${samples} sampel, ${seen.size} nilai)`);
  mark(`penjaga kalah (HP ${a.me.hp}/${b.me.hp})`);
  await until(() => a.state.quest.stage === QuestStage.Bell, 2000, "lonceng tersedia");

  await until(() => a.me.hp > 0 && b.me.hp > 0, 12000, "keduanya berdiri");
  await b.use("bell");
  await until(() => a.state.quest.stage === QuestStage.Return, 2000, "lonceng diambil");
  mark("lonceng diambil");
  await Promise.all([a.goTo(a.state.objects.get("maren")!), b.goTo(b.state.objects.get("maren")!)]);
  mark("kembali ke desa");
  // Dicatat setelah tiba di desa: slime yang dikalahkan di jalan juga memberi gold.
  const goldA = a.me.gold, goldB = b.me.gold;
  a.room.send("f", { id: "maren" });
  await until(() => b.state.quest.status === "completed", 2000, "quest selesai");
  await sleep(100);
  for (const [bot, gold] of [[a, goldA], [b, goldB]] as const) {
    assert.equal(bot.me.gold - gold, QUEST_REWARD.gold, "gold individual");
    assert.ok([...bot.me.items].includes(QUEST_REWARD.item), "item individual");
    assert.ok(bot.me.level >= 2, "naik level");
  }
  await a.leave(); await b.leave();
});
