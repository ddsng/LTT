/**
 * Melukis tanah sekali di sini, supaya HP cukup mengunduh hasilnya: client/public/art/ground.webp.
 * Jalankan `npm run ground` setiap kali map.ts atau ground.ts berubah.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createCanvas, type Canvas } from "@napi-rs/canvas";

(globalThis as any).document = { createElement: () => createCanvas(1, 1) };
const { paintGround } = await import("../src/art/ground.ts");
const g = paintGround(); let r = g.next(); while (!r.done) r = g.next();
const c = r.value as unknown as Canvas, out = fileURLToPath(new URL("../public/art/ground.webp", import.meta.url)), data = await c.encode("webp", 84);
writeFileSync(out, data); console.log(`ground.webp ${c.width}x${c.height}, ${Math.round(data.length / 1000)} kB`);
