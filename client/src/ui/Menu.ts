import { LOOKS, type CharacterLook } from "@ltt/shared";
import { DIR_FLIP, DIR_ROW, HERO_FOOT_Y, HERO_FRAMES, HERO_H, HERO_W, SPRITE_RES, heroAtlas, heroFrame } from "../art/sprites.ts";
import { joinErrorText, loadProfile, type GameRoom, type NetworkClient, type Profile } from "../network/NetworkClient.ts";
import { NATIVE, isTouch, parseServer, saveServerUrl, serverUrl } from "../platform.ts";
import { el, uiRoot } from "./dom.ts";

/** Menu pembuka: buat karakter, lalu buat dunia atau masuk dengan kode. */
export function openMenu(net: NetworkClient, invited: string | null, onRoom: (r: GameRoom) => void) {
  const saved = loadProfile(), look: CharacterLook = saved?.look ?? { outfit: Math.floor(Math.random() * 6), hair: Math.floor(Math.random() * 5), hairStyle: 0, skin: 1 };
  const name = el("input", { type: "text", maxLength: 16, value: saved?.name ?? "", placeholder: "Petualang", autocomplete: "off" });
  const code = el("input", { type: "text", maxLength: 5, value: invited ?? "", autocomplete: "off", spellcheck: false });
  // Hanya di app: halaman web sudah tahu alamat servernya sendiri.
  const server = el("input", { type: "url", value: serverUrl(), placeholder: "https://...", autocomplete: "off", autocapitalize: "off", spellcheck: false });
  const useServer = () => {
    if (!NATIVE) return true;
    const s = parseServer(server.value); if (!s) return false;
    saveServerUrl(s.url); server.value = s.url; if (s.code) code.value = s.code; return true;
  };
  server.addEventListener("change", useServer);
  const err = el("p", { class: "err", role: "alert" }), preview = el("canvas", { width: 232, height: 296 });
  const row = (label: string, key: keyof CharacterLook, names: readonly string[], colors?: readonly string[]) => {
    const btns = names.map((n, i) => el("button", { type: "button", class: colors ? "sw" : "chip", title: n, "aria-label": `${label}: ${n}`, onclick: () => { look[key] = i; sync(); } }, colors ? "" : n));
    btns.forEach((b, i) => { if (colors) b.style.background = colors[i]; });
    const sync = () => btns.forEach((b, i) => b.setAttribute("aria-pressed", String(look[key] === i)));
    sync();
    return el("div", { role: "group", "aria-label": label }, el("span", {}, label), ...btns);
  };
  const go = async (join: boolean) => {
    if (!useServer()) { err.textContent = "Tempel tautan undangan dari teman, atau alamat server game."; server.focus(); return; }
    if (join && code.value.trim().length !== 5) { err.textContent = "Kode dunia terdiri dari 5 karakter."; code.focus(); return; }
    const p: Profile = { name: name.value.trim() || "Petualang", look };
    err.textContent = ""; create.disabled = joinBtn.disabled = true;
    try { const room = await (join ? net.join(code.value, p) : net.create(p)); cancelAnimationFrame(raf); (document.activeElement as HTMLElement)?.blur?.(); menu.remove(); scrollTo(0, 0); onRoom(room); }
    catch (e) { console.warn(e); err.textContent = joinErrorText(e); }
    finally { create.disabled = joinBtn.disabled = false; }
  };
  const create = el("button", { type: "button", class: invited ? "btn" : "btn main", onclick: () => go(false) }, "Buat dunia baru");
  const joinBtn = el("button", { type: "button", class: invited ? "btn main" : "btn", onclick: () => go(true) }, invited ? `Masuk ke dunia ${invited}` : "Gabung");
  code.addEventListener("keydown", (e) => { if (e.key === "Enter") void go(true); });
  name.addEventListener("keydown", (e) => { if (e.key === "Enter") void go(!!invited); });
  const joinRow = el("div", { class: "joinrow" }, el("label", { class: "field" }, "Punya kode dari teman?", code), joinBtn);
  const menu = el("div", { class: "menu card" },
    el("h1", {}, "Little Things Together"),
    el("p", {}, invited ? "Temanmu sudah menunggu di Elaria." : "Petualangan kecil untuk dua orang di dunia Elaria."),
    el("div", { class: "look" }, preview, el("div", {}, el("label", { class: "field" }, "Nama", name),
      el("div", { class: "opts" }, row("Pakaian", "outfit", LOOKS.outfitName, LOOKS.outfit), row("Rambut", "hair", LOOKS.hairName, LOOKS.hair), row("Kulit", "skin", LOOKS.skinName, LOOKS.skin)))),
    ...(invited ? [joinBtn, el("div", { style: "margin-top:12px;text-align:center" }, create)] : [create, joinRow]), NATIVE ? el("label", { class: "field server" }, "Tautan undangan atau alamat server", server) : null, err);
  uiRoot().append(menu);

  const ctx = preview.getContext("2d")!; let raf = 0;
  const draw = (t: number) => {
    const turn = [2, 2, 1, 0, 2, 3, 4, 2][Math.floor(t / 1500) % 8], f = HERO_FRAMES.walk;
    const c = heroFrame("walk", DIR_ROW[turn], Math.floor(t / (f.ms * 1.3)) % f.n), R = SPRITE_RES, k = 3.9;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, 232, 296); ctx.imageSmoothingQuality = "high";
    ctx.setTransform(DIR_FLIP[turn] ? -k : k, 0, 0, k, 116, 268);
    ctx.drawImage(heroAtlas(look), c.x * R, c.y * R, HERO_W * R, HERO_H * R, -HERO_W / 2, -HERO_FOOT_Y, HERO_W, HERO_H);
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  if (!isTouch()) name.focus(); // di HP, fokus otomatis memunculkan keyboard yang menutupi menu
}
