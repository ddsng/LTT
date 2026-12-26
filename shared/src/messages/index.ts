import type { SkillId } from "../constants/index.ts";
import type { CharacterLook } from "../types/index.ts";

export interface JoinOptions { name: string; look: CharacterLook }

/** Satu langkah input 1/60 detik. Klien mengirim niat gerak, bukan posisi. */
export interface InputStep { s: number; x: number; y: number; d?: 1 }

/** Klien -> server */
export const C2S = {
  input: "i",        // InputStep[]
  attack: "a",       // { x, y } arah di koordinat dunia
  skill: "k",        // { id }
  interact: "f",     // { id }
  useHerb: "h",
} as const;

/** Server -> klien (kejadian sesaat; semua state permanen lewat schema) */
export const S2C = { fx: "fx", dialog: "dialog", toast: "toast" } as const;

export type FxEvent =
  | { t: "swing"; id: string; x: number; y: number }
  | { t: "hit"; id: string; dmg: number; dead: boolean }
  | { t: "hurt"; id: string; dmg: number }
  | { t: "skill"; id: string; skill: SkillId }
  | { t: "heal"; id: string; amount: number }
  | { t: "slam"; id: string }
  | { t: "levelup"; id: string; level: number }
  | { t: "revive"; id: string }
  | { t: "down"; id: string }
  | { t: "loot"; id: string; text: string };

export interface DialogMessage { speaker: string; lines: string[] }
export interface ToastMessage { text: string; tone: "quest" | "reward" | "info" }
