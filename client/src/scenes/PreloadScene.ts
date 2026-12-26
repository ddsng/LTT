import * as Phaser from "phaser";
import { ART, type Art } from "../art/props.ts";
import { GROUND_PX } from "../art/ground.ts";
import { artImage, loadSprites, spriteCanvas } from "../art/sprites.ts";
import { addNpcTexture } from "../entities/HeroView.ts";
import { el, uiRoot } from "../ui/dom.ts";

export const ANCHORS = new Map<string, { ox: number; oy: number }>();

/** Menyiapkan semua tekstur saat muat, dicicil per frame supaya bilah progres tetap bergerak. */
export class PreloadScene extends Phaser.Scene {
  constructor() { super("Preload"); }
  async create() {
    const fill = el("i"), box = el("div", { class: "loading" }, el("h1", {}, "Little Things Together"), el("div", { class: "stroke" }, fill), el("div", {}, "Melukis Elaria"));
    uiRoot().append(box);
    // MessageChannel, bukan rAF/setTimeout: keduanya dibatasi browser saat tab di latar belakang.
    const chan = new MessageChannel(); let wake = () => {};
    chan.port1.onmessage = () => wake();
    const breathe = () => new Promise<void>((r) => { wake = r; chan.port2.postMessage(0); });
    performance.mark("paint-start");
    let last = performance.now();
    const step = async (p: number) => { if (performance.now() - last > 30) { fill.style.width = `${Math.round(p * 100)}%`; await breathe(); last = performance.now(); } };
    await Promise.all([document.fonts.load("20px Gabriela"), document.fonts.load("16px Andika")]);
    for (let i = 0; i < ART.length; i++) {
      const [key, make] = ART[i], a: Art = make(), c = a.canvas;
      this.textures.addCanvas(key, c);
      const res = key.startsWith("glow") ? 1 : 2;
      ANCHORS.set(key, key.startsWith("glow") ? { ox: 0.5, oy: 0.5 } : { ox: (a.ax * res) / c.width, oy: (a.ay * res) / c.height });
      await step((i / ART.length) * 0.5);
    }
    try { await loadSprites((p) => { fill.style.width = `${Math.round(50 + p * 50)}%`; }); }
    catch (e) { console.error(e); box.lastChild!.textContent = "Gambar karakter gagal dimuat. Muat ulang halaman."; return; }
    for (const n of ["slime", "guardian", "face-calm", "face-angry", "face-hurt"] as const) this.textures.addCanvas(n, spriteCanvas(n));
    addNpcTexture(this);
    // Tanah sudah dilukis saat build (`npm run ground`); di HP, melukisnya langsung makan beberapa detik.
    const ground = document.createElement("canvas"); ground.width = GROUND_PX.w; ground.height = GROUND_PX.h;
    ground.getContext("2d")!.drawImage(artImage("ground"), 0, 0);
    this.textures.addCanvas("ground", ground);
    performance.measure("paint", "paint-start");
    fill.style.width = "100%";
    this.scene.start("World", { ground });
    setTimeout(() => box.classList.add("done"), 120); setTimeout(() => box.remove(), 900);
  }
}
