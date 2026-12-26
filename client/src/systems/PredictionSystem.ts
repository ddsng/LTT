import { C2S, MAX_INPUT_QUEUE, STEPS_PER_TICK, STEP_MS, WORLD, stepPlayer, type InputStep, type MoveState, type PlayerData, type Vec2 } from "@ltt/shared";

/** Bagian koneksi yang dibutuhkan prediksi; dibuat minimal supaya bisa diuji tanpa browser. */
interface InputLink { connection: { isOpen: boolean }; send(type: string, payload: InputStep[]): void }

/**
 * Prediksi dan rekonsiliasi: gerakan lokal langsung tampil, lalu dicocokkan dengan posisi server.
 * Selisihnya dilebur perlahan sehingga koreksi kecil tidak terlihat.
 */
export class PredictionSystem {
  readonly pos: Vec2 = { x: 0, y: 0 };
  private cur: MoveState;
  private prev: Vec2;
  private pending: InputStep[] = [];
  private outbox: InputStep[] = [];
  private seq: number;
  private acc = 0;
  private offset: Vec2 = { x: 0, y: 0 };
  /** Besar koreksi terakhir (tile), untuk panel debug. */
  lastError = 0;

  constructor(private room: InputLink, me: PlayerData) {
    this.cur = this.copy(me); this.prev = { x: me.x, y: me.y }; this.seq = me.lastSeq;
    this.pos.x = me.x; this.pos.y = me.y;
  }
  private copy(p: PlayerData): MoveState { return { x: p.x, y: p.y, dodgeLeft: p.dodgeLeft, dodgeCd: p.dodgeCd, dodgeDx: p.dodgeDx, dodgeDy: p.dodgeDy }; }
  get dodging() { return this.cur.dodgeLeft > 0; }
  get dodgeCd() { return this.cur.dodgeCd; }
  get dodgeDir(): Vec2 { return { x: this.cur.dodgeDx, y: this.cur.dodgeDy }; }

  update(dtMs: number, sample: () => { x: number; y: number; d: boolean }, frozen: boolean, partner: Vec2 | null) {
    this.acc = Math.min(this.acc + dtMs, 250);
    while (this.acc >= STEP_MS) {
      this.acc -= STEP_MS;
      const s = sample(), input: InputStep = { s: ++this.seq, x: s.x, y: s.y, ...(s.d ? { d: 1 as const } : {}) };
      this.prev = { x: this.cur.x, y: this.cur.y };
      stepPlayer(this.cur, input, WORLD, { frozen, partner });
      this.pending.push(input); this.outbox.push(input);
      if (this.outbox.length >= STEPS_PER_TICK) this.flush();
    }
    if (this.pending.length > 240) this.pending.splice(0, this.pending.length - 240);
    const k = Math.exp(-dtMs / 90); this.offset.x *= k; this.offset.y *= k;
    const t = this.acc / STEP_MS;
    this.pos.x = this.prev.x + (this.cur.x - this.prev.x) * t + this.offset.x;
    this.pos.y = this.prev.y + (this.cur.y - this.prev.y) * t + this.offset.y;
  }
  private flush() {
    if (this.room.connection.isOpen) this.room.send(C2S.input, this.outbox.slice(-MAX_INPUT_QUEUE));
    this.outbox.length = 0;
  }

  reconcile(me: PlayerData, frozen: boolean, partner: Vec2 | null) {
    while (this.pending.length && this.pending[0].s <= me.lastSeq) this.pending.shift();
    const next = this.copy(me);
    let before: Vec2 = { x: next.x, y: next.y };
    for (const i of this.pending) { before = { x: next.x, y: next.y }; stepPlayer(next, i, WORLD, { frozen, partner }); }
    const ex = this.cur.x - next.x, ey = this.cur.y - next.y, err = Math.hypot(ex, ey);
    this.lastError = err;
    if (err > 2.5) { this.offset.x = this.offset.y = 0; this.prev = { x: next.x, y: next.y }; }
    else if (err > 1e-4) { this.offset.x += ex; this.offset.y += ey; this.prev = this.pending.length ? before : { x: next.x, y: next.y }; }
    this.cur = next;
  }
}
