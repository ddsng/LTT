import { Client, type Room } from "@colyseus/sdk";
import { C2S, INTERACT_RANGE, MAP_SIZE, PLAYER, ROOM_NAME, S2C, WORLD, type GameStateData, type InputStep, type Vec2 } from "@ltt/shared";

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
export async function until(cond: () => boolean, ms: number, what: string) {
  const end = Date.now() + ms;
  while (!cond()) { if (Date.now() > end) throw new Error(`Waktu habis menunggu: ${what}`); await sleep(20); }
}

const RES = 4; // sel A* per tile
const N = MAP_SIZE * RES;
let grid: Uint8Array | null = null;
function walkGrid() {
  if (grid) return grid;
  grid = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) grid[y * N + x] = WORLD.isFree((x + 0.5) / RES, (y + 0.5) / RES, PLAYER.radius + 0.04) ? 1 : 0;
  return grid;
}

/** BFS dari `from` sampai jarak `reach` dari `to`. Null berarti tidak terjangkau. */
export function findPath(from: Vec2, to: Vec2, reach = 0.4): Vec2[] | null {
  const g = walkGrid(), prev = new Int32Array(N * N).fill(-1), q: number[] = [];
  const cell = (v: number) => Math.max(0, Math.min(N - 1, Math.floor(v * RES)));
  let start = cell(from.y) * N + cell(from.x);
  if (!g[start]) {
    let best = Infinity;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const i = (cell(from.y) + dy) * N + cell(from.x) + dx;
      if (g[i] && dx * dx + dy * dy < best) { best = dx * dx + dy * dy; start = i; }
    }
  }
  prev[start] = start; q.push(start);
  for (let h = 0; h < q.length; h++) {
    const c = q[h], cx = c % N, cy = (c - cx) / N, p = { x: (cx + 0.5) / RES, y: (cy + 0.5) / RES };
    if (Math.hypot(p.x - to.x, p.y - to.y) <= reach) {
      const path: Vec2[] = [];
      for (let i = c; i !== start; i = prev[i]) path.push({ x: ((i % N) + 0.5) / RES, y: (Math.floor(i / N) + 0.5) / RES });
      return path.reverse();
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = cx + dx, ny = cy + dy, n = ny * N + nx;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N || !g[n] || prev[n] !== -1) continue;
      if (dx && dy && (!g[cy * N + nx] || !g[ny * N + cx])) continue;
      prev[n] = c; q.push(n);
    }
  }
  return null;
}

/** Pemain otomatis yang hanya memakai pesan yang sama dengan klien asli. */
export class Bot {
  seq = 0;
  toasts: string[] = []; dialogs: string[] = [];
  private dir: Vec2 = { x: 0, y: 0 };
  private dodge = false;
  private timer: ReturnType<typeof setInterval>;
  private lastAttack = 0;
  private constructor(readonly room: Room<any, GameStateData>) {
    this.listen();
    let last = performance.now(), acc = 0;
    this.timer = setInterval(() => {
      const now = performance.now(); acc += now - last; last = now;
      const steps: InputStep[] = [];
      while (acc >= 1000 / 60) { acc -= 1000 / 60; steps.push({ s: ++this.seq, ...this.dir, ...(this.dodge ? { d: 1 as const } : {}) }); this.dodge = false; }
      if (steps.length && room.connection.isOpen) room.send(C2S.input, steps);
    }, 50);
  }
  private listen() {
    this.room.onMessage(S2C.toast, (m: any) => { this.toasts.push(m.text); });
    this.room.onMessage(S2C.dialog, (m: any) => { this.dialogs.push(m.speaker); });
    this.room.onMessage(S2C.fx, () => {});
  }
  static async create(url: string, name: string, extra = {}) { return Bot.wrap(await new Client(url).create(ROOM_NAME, { name, ...extra })); }
  static async join(url: string, code: string, name: string, extra = {}) { return Bot.wrap(await new Client(url).joinById(code, { name, ...extra })); }
  private static async wrap(room: any) {
    const b = new Bot(room);
    await until(() => !!room.state?.players?.get(room.sessionId), 3000, "state awal");
    return b;
  }
  get id() { return this.room.sessionId; }
  get state() { return this.room.state as GameStateData; }
  get me() { return this.state.players.get(this.id)!; }
  stop() { this.dir = { x: 0, y: 0 }; }
  setDir(x: number, y: number) { const l = Math.hypot(x, y) || 1; this.dir = { x: x / l, y: y / l }; }
  rollNow() { this.dodge = true; }
  async leave() { clearInterval(this.timer); await this.room.leave(); }

  private route: { to: Vec2; path: Vec2[]; at: number } | null = null;
  /** Satu langkah kemudi menuju tujuan. False bila tidak ada jalan. */
  steerTo(to: Vec2, reach: number) {
    const r = this.route, now = Date.now();
    if (!r || now - r.at > 1500 || Math.hypot(r.to.x - to.x, r.to.y - to.y) > 0.8) {
      const path = findPath(this.me, to, reach);
      if (!path) { this.route = null; this.stop(); return false; }
      this.route = { to: { x: to.x, y: to.y }, path, at: now };
    }
    // Ikuti titik sedikit di depan titik jalur terdekat, supaya latensi tidak membuat bot berputar di waypoint lama.
    const path = this.route!.path; let near = 0, best = Infinity;
    path.forEach((c, i) => { const d = Math.hypot(this.me.x - c.x, this.me.y - c.y); if (d < best) { best = d; near = i; } });
    const aim = path[Math.min(path.length - 1, near + 2)] ?? to;
    this.setDir(aim.x - this.me.x, aim.y - this.me.y);
    return true;
  }
  async goTo(to: Vec2, reach = INTERACT_RANGE - 0.2, ms = 40000) {
    const end = Date.now() + ms;
    this.route = null;
    while (Math.hypot(this.me.x - to.x, this.me.y - to.y) > reach + 0.15) {
      if (Date.now() > end) throw new Error(`${this.me.characterName} gagal mencapai ${to.x.toFixed(1)},${to.y.toFixed(1)} dari ${this.me.x.toFixed(1)},${this.me.y.toFixed(1)}`);
      if (!this.steerTo(to, reach)) throw new Error(`Tidak ada jalan ke ${to.x},${to.y}`);
      this.swingNearby();
      await sleep(25);
    }
    this.stop();
  }
  /** Serang musuh terdekat bila dalam jangkauan. */
  swingNearby() {
    if (Date.now() - this.lastAttack < 505) return;
    for (const e of this.state.enemies.values()) {
      const dx = e.x - this.me.x, dy = e.y - this.me.y;
      if (e.state !== "dead" && Math.hypot(dx, dy) < 1.9) { this.room.send(C2S.attack, { x: dx, y: dy }); this.lastAttack = Date.now(); return; }
    }
  }
  async hunt(id: string, ms = 60000) {
    const end = Date.now() + ms;
    for (let e = this.state.enemies.get(id); e && e.state !== "dead"; e = this.state.enemies.get(id)) {
      if (Date.now() > end) throw new Error(`Gagal mengalahkan ${id}`);
      const dx = e.x - this.me.x, dy = e.y - this.me.y, d = Math.hypot(dx, dy);
      if (e.state === "windup" && d < 2.6) { this.setDir(-e.aimY, e.aimX); this.rollNow(); }
      else if (d > 1.7) { const p = findPath(this.me, e, 1.2); if (p?.length) this.setDir(p[Math.min(1, p.length - 1)].x - this.me.x, p[Math.min(1, p.length - 1)].y - this.me.y); }
      else this.stop();
      if (this.me.energy >= 30 && d < 2.5) this.room.send(C2S.skill, { id: "burst" });
      if (this.me.hp < 45) this.room.send(C2S.skill, { id: "mend" });
      this.swingNearby();
      await sleep(40);
    }
    this.stop();
  }
  async use(id: string) {
    const o = this.state.objects.get(id)!;
    await this.goTo(o);
    this.room.send(C2S.interact, { id });
  }
}
