/** Pembuat elemen kecil. Teks selalu lewat textContent, jadi nama pemain tidak bisa menyisipkan HTML. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith("on")) n.addEventListener(k.slice(2), v as EventListener);
    else if (k === "class") n.className = v as string;
    else if (k in n && k !== "list") (n as any)[k] = v; else n.setAttribute(k, String(v));
  }
  n.append(...kids.filter((k): k is Node | string => k !== null));
  return n;
}
export const svg = (body: string) => { const t = document.createElement("template"); t.innerHTML = `<svg viewBox="0 0 32 32" fill="none" stroke="#43372d" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`; return t.content.firstChild as SVGElement; };
export const uiRoot = () => document.getElementById("ui")!;
