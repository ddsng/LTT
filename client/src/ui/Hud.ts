import {
  BRIDGE, C2S, HERB_HEAL, LOOKS, MAP_SIZE, OBJECT_SPAWNS, PLAYER, QuestStage, RIVER, SKILLS, damageFor, tileToScreen, uv, xpToNext,
  type DialogMessage, type GameStateData, type PlayerData, type SkillId, type ToastMessage, type Vec2,
} from "@ltt/shared";
import { artImage } from "../art/sprites.ts";
import { inviteUrl, isTouch } from "../platform.ts";
import type { GameRoom } from "../network/NetworkClient.ts";
import { el, svg, uiRoot } from "./dom.ts";

const ICON = {
  attack: '<path d="M25 5 12 18M9 15l8 8M12 20l-6 6" stroke="#b4553a" stroke-width="3"/>',
  burst: '<circle cx="16" cy="16" r="5" fill="#ffe08a"/><path d="M16 3v5M16 24v5M3 16h5M24 16h5M7 7l3 3M22 22l3 3M25 7l-3 3M10 22l-3 3" stroke="#7f6cab" stroke-width="2.6"/>',
  mend: '<path d="M16 4c6 8 9 12 9 16a9 9 0 0 1-18 0c0-4 3-8 9-16z" fill="#a9d3dc"/><path d="M16 15v9M11.5 19.5h9" stroke="#fff8ea" stroke-width="3"/>',
  dodge: '<path d="M5 22c4-10 12-13 19-11M24 11l-7-3M24 11l-5 6M6 27h9" stroke="#5b7549" stroke-width="2.8"/>',
  act: '<path d="M6 8c0-2 2-3 4-3h12c2 0 4 1 4 3v9c0 2-2 3-4 3h-7l-6 6v-6c-2 0-3-1-3-3z" fill="#ffe08a"/><path d="M11 12.5h.1M16 12.5h.1M21 12.5h.1" stroke-width="3"/>',
  bag: '<path d="M8 13h16l2 14H6z" fill="#d9b382"/><path d="M11 13c0-9 10-9 10 0M13 18h6"/>',
  full: '<path d="M5 12V5h7M20 5h7v7M27 20v7h-7M12 27H5v-7" stroke-width="2.8"/>',
  char: '<circle cx="16" cy="11" r="6" fill="#f0cfa8"/><path d="M5 28c1-8 6-10 11-10s10 2 11 10z" fill="#a9d3dc"/>',
};
/** Aksi yang dipicu tombol di layar sentuh. */
export interface HudActions { attack(on: boolean): void; skill(id: SkillId): void; dodge(): void; interact(): void }
type SlotId = "attack" | SkillId | "dodge";
const HELP: [string, string][] = [["WASD", "bergerak"], ["Klik", "menyerang"], ["Q / E", "skill"], ["Spasi", "menghindar"], ["F", "interaksi"], ["I / Tab", "tas / karakter"]];

export class Hud {
  private root = el("div", { class: "hud" });
  private me = { name: el("b"), info: el("small"), hp: el("i"), hpText: el("em"), en: el("i"), xp: el("i") };
  private mate = { box: el("div", { class: "mate card hidden" }), name: el("b"), info: el("small"), hp: el("i") };
  private invite = el("div", { class: "invite card hidden" });
  private quest = el("div", { class: "questbox" });
  private toasts = el("div", { class: "toasts", role: "status" });
  private region = el("div", { class: "region" });
  private prompt = el("div", { class: "prompt card hidden" });
  private arrow = el("div", { class: "arrow hidden" }); private arrowIcon = svg('<path d="M6 7l20 9-20 9 5-9z" fill="#ffe08a"/>'); private arrowName = el("span");
  private down = el("div", { class: "down hidden" }); private net = el("div", { class: "net hidden" });
  private debug = el("div", { class: "debug hidden" });
  private map = el("canvas", { width: 376, height: 208 }); private mapBase: HTMLCanvasElement;
  private slots = {} as Record<SlotId, { box: HTMLElement; cover: HTMLElement; end: number; total: number }>;
  private skillBar!: HTMLElement; private act = el("div", { class: "slot card act hidden", title: "Interaksi" }, svg(ICON.act));
  private dialogBox: HTMLElement | null = null; private dialogNext: (() => void) | null = null;
  private panel: { kind: "bag" | "char"; box: HTMLElement } | null = null; private panelKey = "";
  private regionTimer = 0; private downSince = 0; private questKey = "";

  constructor(private room: GameRoom, ground: HTMLCanvasElement, actions: HudActions) {
    const bar = (cls: string, fill: HTMLElement, extra: HTMLElement | null = null) => el("div", { class: `bar ${cls}` }, fill, extra);
    const slot = (id: SlotId, key: string, title: string) => { const cover = el("i"), box = el("div", { class: `slot card ${id}`, title }, svg(ICON[id]), cover, el("kbd", {}, key)); this.slots[id] = { box, cover, end: 0, total: 1 }; return box; };
    this.mate.box.append(el("div", { class: "row" }, this.mate.name, this.mate.info), bar("hp", this.mate.hp));
    const copy = el("button", { type: "button", class: "btn", onclick: async () => {
      const url = inviteUrl(room.roomId);
      if (isTouch() && navigator.share) { try { await navigator.share({ title: "Little Things Together", text: `Masuk ke duniaku di Elaria. Kodenya ${room.roomId}.`, url }); } catch { /* lembar berbagi ditutup */ } return; }
      try { await navigator.clipboard.writeText(url); copy.textContent = "Tautan tersalin"; } catch { copy.textContent = "Bagikan kodenya saja"; }
      setTimeout(() => { copy.textContent = "Salin tautan"; }, 2200);
    } }, isTouch() ? "Ajak teman" : "Salin tautan");
    this.invite.append(isTouch() ? "Kode duniamu" : "Ajak teman dengan kode", el("strong", {}, room.roomId), copy);
    this.arrow.append(el("div", {}, this.arrowIcon, this.arrowName));
    // pointerdown, bukan click: aksi langsung terasa dan bisa ditekan bersamaan dengan joystick.
    const press = (n: HTMLElement, on: () => void, off?: () => void) => {
      n.addEventListener("pointerdown", (e) => { e.preventDefault(); n.setPointerCapture(e.pointerId); n.classList.add("on"); on(); });
      n.addEventListener("lostpointercapture", () => { n.classList.remove("on"); off?.(); });
    };
    const tool = (kind: "bag" | "char", name: string) => el("button", { type: "button", class: "card", "aria-label": name, onclick: () => this.togglePanel(kind) }, svg(ICON[kind]));
    const help = el("div", { class: "help" }, ...HELP.map(([k, v]) => el("div", {}, el("kbd", {}, k), v)));
    setTimeout(() => { help.style.opacity = "0"; }, 40000);
    this.root.append(
      this.down, el("div", { class: "me card" }, el("div", { class: "row" }, this.me.name, this.me.info), bar("hp", this.me.hp, this.me.hpText), bar("en", this.me.en), bar("xp", this.me.xp)),
      this.mate.box, this.invite, el("div", { class: "map" }, this.map), this.quest,
      this.skillBar = el("div", { class: "skills" }, slot("attack", "Klik", "Serangan"), slot("burst", "Q", `${SKILLS.burst.name}: serangan melingkar, ${SKILLS.burst.energy} energi`), slot("mend", "E", `${SKILLS.mend.name}: memulihkan kalian berdua, ${SKILLS.mend.energy} energi`), slot("dodge", "Spasi", "Menghindar"), this.act),
      el("div", { class: "tools" }, tool("bag", "Tas"), tool("char", "Karakter dan quest"), this.fullButton()),
      help, this.region, this.toasts, this.prompt, this.arrow, this.debug, this.net);
    press(this.slots.attack.box, () => actions.attack(true), () => actions.attack(false));
    for (const id of ["burst", "mend"] as const) press(this.slots[id].box, () => actions.skill(id));
    press(this.slots.dodge.box, () => actions.dodge()); press(this.act, () => actions.interact()); press(this.prompt, () => actions.interact());
    uiRoot().append(this.root);
    this.mapBase = this.bakeMap(ground);
  }

  // --- Peta mini ---
  private toMap(p: Vec2) { const s = tileToScreen(p.x, p.y); return { x: 188 + (s.x / (MAP_SIZE * 64)) * 368, y: 12 + (s.y / (MAP_SIZE * 32)) * 184 }; }
  private bakeMap(ground: HTMLCanvasElement) {
    const c = el("canvas", { width: 376, height: 208 }), g = c.getContext("2d")!, m = (p: Vec2) => { const q = this.toMap(p); return [q.x, q.y] as const; };
    g.beginPath(); for (const p of [[0, 0], [MAP_SIZE, 0], [MAP_SIZE, MAP_SIZE], [0, MAP_SIZE]]) g.lineTo(...m({ x: p[0], y: p[1] })); g.closePath();
    g.save(); g.clip(); const sx = 368 / (MAP_SIZE * 64), sy = 184 / (MAP_SIZE * 32), pad = 170; g.drawImage(ground, 188 - (MAP_SIZE * 32 + pad) * sx, 12 - pad * sy, (MAP_SIZE * 64 + pad * 2) * sx, (MAP_SIZE * 32 + pad * 2) * sy);
    g.strokeStyle = "rgba(80,140,155,.8)"; g.lineWidth = 8; g.beginPath(); for (const p of RIVER) g.lineTo(...m(p)); g.stroke();
    g.strokeStyle = "#a97f5a"; g.lineWidth = 7; g.beginPath(); g.moveTo(...m({ x: BRIDGE.x - 1.2, y: BRIDGE.y + 1.2 })); g.lineTo(...m({ x: BRIDGE.x + 1.2, y: BRIDGE.y - 1.2 })); g.stroke(); g.restore();
    g.strokeStyle = "#4a3a2e"; g.lineWidth = 4; g.lineJoin = "round";
    g.beginPath(); for (const p of [[0, 0], [MAP_SIZE, 0], [MAP_SIZE, MAP_SIZE], [0, MAP_SIZE]]) g.lineTo(...m({ x: p[0], y: p[1] })); g.closePath(); g.stroke();
    return c;
  }
  drawMap(state: GameStateData, meId: string, mePos: Vec2) {
    const g = this.map.getContext("2d")!; g.clearRect(0, 0, 376, 208); g.drawImage(this.mapBase, 0, 0);
    const dot = (p: Vec2, r: number, c: string) => { const q = this.toMap(p); g.beginPath(); g.arc(q.x, q.y, r, 0, 7); g.fillStyle = c; g.fill(); g.strokeStyle = "#3a2c24"; g.lineWidth = 2.5; g.stroke(); };
    for (const e of state.enemies.values()) if (e.state !== "dead" && Math.hypot(e.x - mePos.x, e.y - mePos.y) < 9) dot(e, 4, "#b4455a");
    const goal = questGoal(state);
    if (goal) { const q = this.toMap(goal), k = 9 + Math.sin(performance.now() / 260) * 2; g.save(); g.translate(q.x, q.y); g.rotate(Math.PI / 4); g.fillStyle = "#ffd766"; g.strokeStyle = "#3a2c24"; g.lineWidth = 2.5; g.fillRect(-k / 2, -k / 2, k, k); g.strokeRect(-k / 2, -k / 2, k, k); g.restore(); }
    for (const [id, p] of state.players) if (id !== meId) dot(p, 7, LOOKS.outfit[p.outfit]);
    dot(mePos, 8, "#fff8e6");
  }

  // --- Status ---
  update(state: GameStateData, meId: string, prompt: { text: string; x: number; y: number } | null, dodgeCd: number) {
    const me = state.players.get(meId); if (!me) return;
    let mate: PlayerData | null = null; for (const [id, p] of state.players) if (id !== meId) mate = p;
    const set = (n: HTMLElement, v: string) => { if (n.textContent !== v) n.textContent = v; }, fill = (n: HTMLElement, v: number) => { n.style.transform = `scaleX(${Math.max(0, Math.min(1, v)).toFixed(3)})`; };
    set(this.me.name, me.characterName); set(this.me.info, `Level ${me.level}`); fill(this.me.hp, me.hp / me.maxHp); set(this.me.hpText, `${me.hp} / ${me.maxHp}`); fill(this.me.en, me.energy / PLAYER.maxEnergy); fill(this.me.xp, me.xp / xpToNext(me.level));
    this.mate.box.classList.toggle("hidden", !mate); this.invite.classList.toggle("hidden", !!mate);
    if (mate) { set(this.mate.name, mate.characterName); set(this.mate.info, !mate.connected ? "terputus" : mate.hp <= 0 ? "butuh bantuan" : `Level ${mate.level}`); fill(this.mate.hp, mate.hp / mate.maxHp); }
    const q = state.quest, key = `${q.stage}/${q.progress}`;
    if (key !== this.questKey) { this.questKey = key; this.quest.replaceChildren(el("b", {}, q.title), el("p", {}, q.description + (q.target > 1 ? ` (${q.progress}/${q.target})` : ""))); }
    this.prompt.classList.toggle("hidden", !prompt || !!this.dialogBox); this.act.classList.toggle("hidden", !prompt);
    if (prompt) { if (this.prompt.dataset.t !== prompt.text) { this.prompt.dataset.t = prompt.text; this.prompt.replaceChildren(el("kbd", {}, "F"), prompt.text); } this.prompt.style.left = `${prompt.x}px`; this.prompt.style.top = `${prompt.y}px`; }
    const now = performance.now();
    this.slots.dodge.end = now + (dodgeCd / 60) * 1000; this.slots.dodge.total = 1500;
    for (const s of Object.values(this.slots)) s.cover.style.transform = `scaleY(${Math.max(0, Math.min(1, (s.end - now) / s.total)).toFixed(3)})`;
    this.slots.burst.box.classList.toggle("low", me.energy < SKILLS.burst.energy); this.slots.mend.box.classList.toggle("low", me.energy < SKILLS.mend.energy);
    const isDown = me.hp <= 0; if (isDown && !this.downSince) this.downSince = now; if (!isDown) this.downSince = 0;
    this.down.classList.toggle("hidden", !isDown);
    if (isDown) { const left = Math.max(0, Math.ceil((PLAYER.downedMs - (now - this.downSince)) / 1000)), t = mate?.connected ? `${mate.characterName} bisa membantumu berdiri, atau kamu bangun di desa dalam ${left} detik.` : `Kamu akan bangun di desa dalam ${left} detik.`; if (this.down.dataset.t !== t) { this.down.dataset.t = t; this.down.replaceChildren(el("b", {}, "Kamu kelelahan"), t); } }
    if (this.panel) this.renderPanel(me, state);
  }
  cooldown(id: SlotId, ms: number) { this.slots[id].end = performance.now() + ms; this.slots[id].total = ms; }
  ready(id: SlotId) { return performance.now() >= this.slots[id].end; }
  partnerArrow(a: { x: number; y: number; angle: number; name: string } | null) { this.arrow.classList.toggle("hidden", !a); if (a) { this.arrow.style.left = `${a.x}px`; this.arrow.style.top = `${a.y}px`; this.arrowIcon.style.transform = `rotate(${a.angle}rad)`; if (this.arrowName.textContent !== a.name) this.arrowName.textContent = a.name; } }
  setDebug(text: string | null) { this.debug.classList.toggle("hidden", text === null); if (text !== null) this.debug.textContent = text; }

  toast(m: ToastMessage) { const n = el("div", { class: `toast card ${m.tone}` }, m.text); this.toasts.append(n); while (this.toasts.children.length > 3) this.toasts.firstChild!.remove(); setTimeout(() => { n.style.opacity = "0"; }, 4200); setTimeout(() => n.remove(), 4800); }
  showRegion(name: string) { this.region.textContent = name; this.region.classList.add("on"); clearTimeout(this.regionTimer); this.regionTimer = window.setTimeout(() => this.region.classList.remove("on"), 2300); }

  // --- Dialog ---
  get busy() { return !!this.dialogBox; }
  dialog(m: DialogMessage) {
    this.closeDialog(); this.closePanel();
    const p = el("p"), hint = el("small"), face = el("canvas", { width: 224, height: 248 }), g = face.getContext("2d")!; let i = 0;
    const im = artImage("maren-portrait"), k = Math.min(224 / im.width, 248 / im.height); g.imageSmoothingQuality = "high"; g.drawImage(im, (224 - im.width * k) / 2, 248 - im.height * k, im.width * k, im.height * k);
    const show = () => { p.textContent = m.lines[i]; hint.textContent = `${isTouch() ? "Ketuk" : "F"} untuk ${i < m.lines.length - 1 ? "lanjut" : "menutup"}`; };
    this.dialogNext = () => { if (++i < m.lines.length) show(); else this.closeDialog(); };
    this.dialogBox = el("div", { class: "dialog card", role: "dialog", "aria-label": m.speaker, onclick: () => this.advanceDialog() }, face, el("b", {}, m.speaker), p, hint);
    show(); this.root.append(this.dialogBox); this.skillBar.classList.add("hidden");
  }
  advanceDialog() { this.dialogNext?.(); }
  closeDialog() { this.skillBar.classList.remove("hidden"); this.dialogBox?.remove(); this.dialogBox = null; this.dialogNext = null; }

  // --- Panel tas dan karakter ---
  togglePanel(kind: "bag" | "char") { const same = this.panel?.kind === kind; this.closePanel(); if (!same) { this.panel = { kind, box: el("div", { class: "panel card" }) }; this.panelKey = ""; this.root.append(this.panel.box); } }
  closePanel() { this.panel?.box.remove(); this.panel = null; }
  private renderPanel(me: PlayerData, s: GameStateData) {
    const items = [...me.items], q = s.quest, key = [this.panel!.kind, me.level, me.xp, me.hp, me.maxHp, me.gold, me.herbs, items.join(), q.stage, q.progress].join("|"); if (key === this.panelKey) return; this.panelKey = key;
    const dl = (rows: [string, string][]) => el("dl", {}, ...rows.flatMap(([a, b]) => [el("dt", {}, a), el("dd", {}, b)]));
    const kids = this.panel!.kind === "bag"
      ? [el("h2", {}, "Tas"), dl([["Gold", `${me.gold}`], ["Daun Embun", `${me.herbs}`]]), el("button", { type: "button", class: "btn", disabled: me.herbs === 0 || me.hp >= me.maxHp || me.hp <= 0, onclick: () => this.room.send(C2S.useHerb) }, `Pakai Daun Embun (+${HERB_HEAL} HP)`), items.length ? el("ul", {}, ...items.map((i) => el("li", {}, i))) : el("p", {}, "Belum ada benda koleksi.")]
      : [el("h2", {}, me.characterName), dl([["Level", `${me.level}`], ["XP", `${me.xp} / ${xpToNext(me.level)}`], ["HP", `${me.hp} / ${me.maxHp}`], ["Serangan", `${damageFor(me.level)}`]]), el("h2", {}, q.title), el("p", {}, q.description), this.leaveButton()];
    this.panel!.box.replaceChildren(el("button", { type: "button", class: "close", "aria-label": "Tutup", onclick: () => this.closePanel() }, "×"), ...kids);
  }

  /** App tidak punya tombol kembali seperti browser, jadi keluar lewat sini. Dua ketukan supaya tidak terpencet. */
  private leaveButton() {
    const b = el("button", { type: "button", class: "btn", onclick: () => { if (b.dataset.sure) { void this.room.leave(); return; } b.dataset.sure = "1"; b.textContent = "Ketuk lagi untuk keluar"; } }, "Keluar dari dunia"); return b;
  }

  /** Menyembunyikan bilah alamat dan mengunci posisi mendatar. Safari di iPhone tidak mendukungnya, jadi tombolnya tidak muncul di sana. */
  private fullButton() {
    if (!document.fullscreenEnabled) return null;
    return el("button", { type: "button", class: "card", "aria-label": "Layar penuh", onclick: async () => {
      try {
        if (document.fullscreenElement) { await document.exitFullscreen(); return; }
        await document.documentElement.requestFullscreen({ navigationUI: "hide" });
        await (screen.orientation as any)?.lock?.("landscape");
      } catch { /* ditolak browser; game tetap jalan seperti biasa */ }
    } }, svg(ICON.full));
  }

  // --- Koneksi ---
  connection(state: "ok" | "lost" | "left") {
    this.net.classList.toggle("hidden", state === "ok"); if (state === "ok") return;
    this.net.replaceChildren(el("div", { class: "card" }, el("b", {}, state === "lost" ? "Koneksi terputus" : "Kamu keluar dari dunia ini"), state === "lost" ? "Menyambung kembali. Karaktermu aman menunggu." : "Dunia tidak bisa dihubungi lagi.", el("div", {}, el("button", { type: "button", class: "btn", onclick: () => { location.href = location.pathname; } }, "Kembali ke menu"))));
  }
}

/** Titik tujuan quest untuk peta mini. */
export function questGoal(s: GameStateData): Vec2 | null {
  const o = (id: string) => OBJECT_SPAWNS.find((x) => x.id === id)!;
  switch (s.quest.stage as QuestStage) {
    case QuestStage.NotStarted: case QuestStage.Return: return o("maren");
    case QuestStage.Tracks: for (const id of ["clue-0", "clue-1", "clue-2"]) if (s.objects.get(id)?.state === "ready") return o(id); return null;
    case QuestStage.Guardian: return s.enemies.get("guardian") ?? uv(24, 36.5);
    case QuestStage.Bell: return o("bell");
    default: return null;
  }
}
