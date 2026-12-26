import {
  CHEST_REWARD, CLUE_LINES, ENEMY, GUARDIAN_SPAWN, HERB_RESPAWN_MS, INTERACT_RANGE, NPC_LINES, NPC_NAME, OBJECT_SPAWNS, PLAYER,
  QUEST_ID, QUEST_REWARD, QUEST_STAGES, QUEST_TITLE, QuestStage, type DialogMessage, type EnemySpawn,
} from "@ltt/shared";
import { WorldObjectState, type EnemyState, type PlayerState } from "../entities/state.ts";
import type { GameContext } from "../world.ts";
import { revive } from "./CombatSystem.ts";

export interface QuestHost extends GameContext {
  spawnEnemy(s: EnemySpawn): void;
  later(ms: number, fn: () => void): void;
  dialog(playerId: string, msg: DialogMessage): void;
}

export function initQuest(ctx: QuestHost) {
  for (const o of OBJECT_SPAWNS) {
    ctx.state.objects.set(o.id, new WorldObjectState({ objectId: o.id, kind: o.kind, x: o.x, y: o.y, state: o.kind === "clue" || o.kind === "bell" ? "hidden" : "ready" }));
  }
  ctx.state.quest.questId = QUEST_ID;
  ctx.state.quest.title = QUEST_TITLE;
  setStage(ctx, QuestStage.NotStarted);
}

export function setStage(ctx: QuestHost, stage: QuestStage) {
  const q = ctx.state.quest, def = QUEST_STAGES[stage];
  q.stage = stage; q.status = def.status; q.description = def.description; q.progress = 0; q.target = def.target;
  for (const o of ctx.state.objects.values()) {
    if (o.kind === "clue") o.state = stage === QuestStage.Tracks ? "ready" : "hidden";
    if (o.kind === "bell") o.state = stage === QuestStage.Guardian ? "used" : stage === QuestStage.Bell ? "ready" : "hidden";
  }
  if (stage === QuestStage.Guardian) ctx.spawnEnemy(GUARDIAN_SPAWN);
}

export function reward(ctx: QuestHost, p: PlayerState, r: { xp: number; gold: number; item?: string }) {
  p.gold += r.gold;
  if (r.item && !p.items.includes(r.item)) p.items.push(r.item);
  ctx.toast({ text: [r.item, `+${r.gold} gold`, `+${r.xp} XP`].filter(Boolean).join("  "), tone: "reward" }, p.playerId);
  ctx.grantXp(p, r.xp);
}

export function onEnemyKilled(ctx: QuestHost, e: EnemyState) {
  const def = ENEMY[e.enemyType as keyof typeof ENEMY];
  // XP dan gold diberikan ke masing-masing pemain yang ada di sekitar; tidak ada rebutan.
  for (const p of ctx.state.players.values()) {
    if (!p.connected || Math.hypot(p.x - e.x, p.y - e.y) > 14) continue;
    p.gold += def.gold;
    ctx.fx({ t: "loot", id: p.playerId, text: `+${def.xp} XP` });
    ctx.grantXp(p, def.xp);
  }
  if (e.enemyType === "guardian" && ctx.state.quest.stage === QuestStage.Guardian) {
    setStage(ctx, QuestStage.Bell);
    ctx.toast({ text: "Penjaga Lumut tertidur. Sesuatu berkilau di altar.", tone: "quest" });
  }
}

export function interact(ctx: QuestHost, playerId: string, targetId: unknown) {
  const p = ctx.state.players.get(playerId);
  if (!p || p.hp <= 0 || typeof targetId !== "string") return;
  const near = (o: { x: number; y: number }) => Math.hypot(o.x - p.x, o.y - p.y) <= INTERACT_RANGE + 0.3;

  const friend = ctx.state.players.get(targetId);
  if (friend) {
    if (friend !== p && friend.hp <= 0 && near(friend)) {
      revive(ctx, friend, PLAYER.reviveHpRatio);
      ctx.toast({ text: `${p.characterName} membantu ${friend.characterName} berdiri.`, tone: "info" });
    }
    return;
  }

  const o = ctx.state.objects.get(targetId), q = ctx.state.quest;
  if (!o || o.state !== "ready" || !near(o)) return;

  switch (o.kind) {
    case "npc": {
      const stage = q.stage as QuestStage;
      ctx.dialog(playerId, { speaker: NPC_NAME, lines: NPC_LINES[stage] });
      if (stage === QuestStage.NotStarted) {
        setStage(ctx, QuestStage.Tracks);
        ctx.toast({ text: `Quest baru: ${QUEST_TITLE}`, tone: "quest" });
      } else if (stage === QuestStage.Return) {
        setStage(ctx, QuestStage.Done);
        ctx.toast({ text: `Quest selesai: ${QUEST_TITLE}`, tone: "quest" });
        for (const each of ctx.state.players.values()) reward(ctx, each, QUEST_REWARD);
      }
      break;
    }
    case "clue": {
      ctx.toast({ text: CLUE_LINES[Math.min(q.progress, CLUE_LINES.length - 1)], tone: "quest" });
      o.state = "used";
      q.progress++;
      if (q.progress >= q.target) setStage(ctx, QuestStage.Guardian);
      break;
    }
    case "bell":
      setStage(ctx, QuestStage.Return);
      ctx.toast({ text: "Kalian mendapatkan Lonceng Musim.", tone: "quest" });
      break;
    case "herb":
      o.state = "used";
      p.herbs = Math.min(99, p.herbs + 1);
      ctx.fx({ t: "loot", id: playerId, text: "+1 Daun Embun" });
      ctx.later(HERB_RESPAWN_MS, () => { o.state = "ready"; });
      break;
    case "chest":
      o.state = "used";
      ctx.toast({ text: "Kalian menemukan peti tersembunyi di tepi Telaga Lumen!", tone: "info" });
      for (const each of ctx.state.players.values()) reward(ctx, each, CHEST_REWARD);
      break;
  }
}
