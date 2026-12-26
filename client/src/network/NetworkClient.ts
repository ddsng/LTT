import { Client, type Room } from "@colyseus/sdk";
import { ROOM_NAME, type CharacterLook, type GameStateData } from "@ltt/shared";
import { NATIVE, serverUrl, sessionStore } from "../platform.ts";

export type GameRoom = Room<any, GameStateData>;
export interface Profile { name: string; look: CharacterLook }

const SESSION = "ltt.session", PROFILE = "ltt.profile", TOKEN = "ltt.token";

/** Token acak milik perangkat ini, supaya progres kembali saat masuk lagi ke room yang sama. */
function deviceToken() {
  // Di browser per tab: dua tab di komputer yang sama tetap dihitung sebagai dua pemain.
  let t = sessionStore.getItem(TOKEN);
  if (!t) { t = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""); sessionStore.setItem(TOKEN, t); }
  return t;
}
export function loadProfile(): Profile | null { try { return JSON.parse(localStorage.getItem(PROFILE) ?? "null"); } catch { return null; } }

export class NetworkClient {
  // Dibuat saat dipakai, karena di app alamat server bisa diganti dari menu.
  private get client() { return new Client(serverUrl()); }

  async create(p: Profile) { return this.open(this.client.create(ROOM_NAME, this.options(p)), p); }
  async join(code: string, p: Profile) { return this.open(this.client.joinById(code.trim().toUpperCase(), this.options(p)), p); }

  /** Setelah halaman dimuat ulang, lanjutkan sesi yang masih ditahan server. */
  async resume(code: string | null): Promise<GameRoom | null> {
    const raw = sessionStore.getItem(SESSION);
    if (!raw || (!code && !NATIVE)) return null;
    const s = JSON.parse(raw) as { code: string; token: string };
    if (code && s.code !== code) return null;
    try { return await this.open(this.client.reconnect(s.token)); } catch { sessionStore.removeItem(SESSION); return null; }
  }

  private options(p: Profile) { return { name: p.name, look: p.look, token: deviceToken() }; }
  private async open(pending: Promise<any>, p?: Profile): Promise<GameRoom> {
    const room = (await pending) as GameRoom;
    if (p) localStorage.setItem(PROFILE, JSON.stringify(p));
    const save = () => sessionStore.setItem(SESSION, JSON.stringify({ code: room.roomId, token: room.reconnectionToken }));
    save(); room.onReconnect(save);
    room.reconnection.minUptime = 0;
    room.onLeave(() => sessionStore.removeItem(SESSION));
    if (!room.state?.players?.get(room.sessionId)) await new Promise<void>((ok) => {
      const check = () => { if (room.state?.players?.get(room.sessionId)) { room.onStateChange.remove(check); ok(); } };
      room.onStateChange(check);
    });
    history.replaceState(null, "", `?room=${room.roomId}`);
    return room;
  }
}

export function joinErrorText(e: unknown) {
  const msg = String((e as Error)?.message ?? e);
  if (/locked|full|maxClients/i.test(msg)) return "Dunia itu sudah berisi dua petualang. Kalau salah satunya baru saja keluar, coba lagi dalam satu menit.";
  if (/not found|no rooms|invalid/i.test(msg)) return "Kode itu tidak ditemukan. Mungkin dunianya sudah ditutup.";
  return "Server tidak bisa dihubungi. Periksa koneksi lalu coba lagi.";
}
