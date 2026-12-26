import { Capacitor } from "@capacitor/core";
import { SERVER_PORT } from "@ltt/shared";

/** true di app iPhone/Android, false di browser. */
export const NATIVE = Capacitor.isNativePlatform();

const root = document.documentElement;
/** Mode sentuh memunculkan joystick dan tombol besar. Laptop berlayar sentuh beralih saat layarnya pertama kali disentuh. */
export const isTouch = () => root.classList.contains("touch");
if (NATIVE || matchMedia("(pointer: coarse)").matches) root.classList.add("touch");
else window.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") root.classList.add("touch"); }, { capture: true });

/** App memuat halamannya sendiri, jadi alamat server disimpan terpisah dan bisa diganti dari menu. */
const SERVER = "ltt.server";
export function serverUrl(): string {
  if (NATIVE) return localStorage.getItem(SERVER) ?? import.meta.env.VITE_SERVER_URL ?? "";
  return import.meta.env.VITE_SERVER_URL || (import.meta.env.DEV ? `${location.protocol}//${location.hostname}:${SERVER_PORT}` : location.origin);
}
export function saveServerUrl(url: string) { localStorage.setItem(SERVER, url); }

/** Menerima alamat server saja atau tautan undangan lengkap; null kalau bukan alamat web. */
export function parseServer(text: string): { url: string; code: string | null } | null {
  const t = text.trim(); if (!t) return null;
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(t) ? t : `https://${t}`);
    if (!/^https?:$/.test(u.protocol) || !/[.:]|^localhost$/.test(u.host)) return null;
    return { url: u.origin, code: cleanCode(u.searchParams.get("room")) };
  } catch { return null; }
}
export const cleanCode = (c: string | null) => c?.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5) || null;

/** Tautan yang bisa dibuka teman di browser mana pun. */
export function inviteUrl(code: string) {
  // Saat pengembangan, halaman dan server memakai port berbeda; yang dibagikan adalah halamannya.
  return `${NATIVE ? serverUrl() : location.origin}/?room=${code}`;
}
/** App bisa ditutup kapan saja oleh sistem, jadi sesinya disimpan permanen; di browser cukup per tab. */
export const sessionStore = NATIVE ? localStorage : sessionStorage;
