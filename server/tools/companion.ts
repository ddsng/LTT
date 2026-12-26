import { C2S, ENEMY, SERVER_PORT, type EnemyKind } from "@ltt/shared";
import { Bot, sleep } from "../test/bot.ts";

/** Teman otomatis untuk mencoba co-op sendirian: npm run companion -- KODE */
const code = process.argv[2];
if (!code) { console.error("Pakai: npm run companion -- KODE"); process.exit(1); }
const bot = await Bot.join(process.env.SERVER_URL ?? `http://localhost:${SERVER_PORT}`, code.toUpperCase(), "Bima", { look: { outfit: 3, hair: 3, hairStyle: 0, skin: 2 } });
bot.room.onLeave(() => process.exit(0));
console.log(`Bima masuk ke dunia ${code}`);
for (;;) {
  await sleep(60);
  const friend = [...bot.state.players.entries()].find(([id]) => id !== bot.id)?.[1], me = bot.me;
  if (!me) break;
  if (!friend || me.hp <= 0) { bot.stop(); continue; }
  const far = (o: { x: number; y: number }) => Math.hypot(o.x - me.x, o.y - me.y);
  if (friend.hp <= 0 && far(friend) < 1.6) bot.room.send(C2S.interact, { id: [...bot.state.players.keys()].find((k) => k !== bot.id) });
  const foe = [...bot.state.enemies.values()].filter((e) => e.state !== "dead" && e.targetPlayerId && far(e) < 6).sort((a, b) => far(a) - far(b))[0];
  if (foe?.state === "windup" && far(foe) < 2.6 && foe.targetPlayerId === bot.id) { bot.setDir(-foe.aimY, foe.aimX); bot.rollNow(); await sleep(250); continue; }
  const goal = friend.hp <= 0 ? friend : foe ?? friend, reach = goal === friend ? (friend.hp <= 0 ? 1.1 : 2.4) : 1.2 + ENEMY[(goal as { enemyType: EnemyKind }).enemyType].radius;
if (far(goal) > reach) bot.steerTo(goal, reach * 0.8); else bot.stop();
  if ((me.hp < 45 || friend.hp < 45) && me.energy >= 35) bot.room.send(C2S.skill, { id: "mend" });
  bot.swingNearby();
}
process.exit(0);
