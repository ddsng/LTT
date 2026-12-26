import { screenToTile, type Vec2 } from "@ltt/shared";
import { el, uiRoot } from "./dom.ts";

const REACH = 48, DEAD = 9;

/** Joystick mengambang: muncul di tempat jempol kiri menyentuh layar. */
export class TouchStick {
  private box = el("div", { class: "stick hidden" }, el("i")); private nub = this.box.firstChild as HTMLElement;
  private id: number | null = null; private at: Vec2 = { x: 0, y: 0 };
  /** Arah gerak di dunia, panjang 0 atau 1. */
  dir: Vec2 = { x: 0, y: 0 };

  constructor(canvas: HTMLElement) {
    uiRoot().prepend(this.box);
    canvas.addEventListener("pointerdown", (e) => {
      if (e.pointerType !== "touch" || this.id !== null || e.clientX > innerWidth * 0.55) return;
      this.id = e.pointerId; this.at = { x: e.clientX, y: e.clientY };
      this.box.style.left = `${e.clientX}px`; this.box.style.top = `${e.clientY}px`; this.box.classList.remove("hidden"); this.move(e);
    });
    window.addEventListener("pointermove", (e) => { if (e.pointerId === this.id) this.move(e); });
    for (const t of ["pointerup", "pointercancel"] as const) window.addEventListener(t, (e) => { if (e.pointerId === this.id) this.release(); });
  }
  release() { this.id = null; this.dir = { x: 0, y: 0 }; this.box.classList.add("hidden"); }
  private move(e: PointerEvent) {
    let dx = e.clientX - this.at.x, dy = e.clientY - this.at.y; const l = Math.hypot(dx, dy);
    if (l > REACH) { dx *= REACH / l; dy *= REACH / l; }
    this.nub.style.transform = `translate(${dx}px, ${dy}px)`;
    if (l < DEAD) { this.dir = { x: 0, y: 0 }; return; }
    // screenToTile, bukan arah 8 mata angin: karakter berjalan persis ke arah jempol di layar.
    const w = screenToTile(dx, dy), n = Math.hypot(w.x, w.y); this.dir = { x: w.x / n, y: w.y / n };
  }
}
