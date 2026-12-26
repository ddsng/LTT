import { randomInt } from "node:crypto";

/** Tanpa huruf/angka yang mudah tertukar saat dibacakan (0/O, 1/I/L, dst.). */
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const used = new Set<string>();

export function makeRoomCode() {
  let code: string;
  do code = Array.from({ length: 5 }, () => ALPHABET[randomInt(ALPHABET.length)]).join(""); while (used.has(code));
  used.add(code);
  return code;
}
export const releaseRoomCode = (code: string) => { used.delete(code); };
