/*
 * Ogni schermata, a ogni misura: niente esce, niente e' troppo piccolo, i testi
 * vengono dalla scala, si leggono, e parlano tutti allo stesso modo.
 *
 *   npx tsx scripts/banco/prove/coerenza.ts <computer|medio|tablet|telefono|piccolo> [dark] [cartella delle foto]
 */
import { accendi, apri, type NomeSchermo } from "./banco";
import { SCHERMATE } from "./schermate";

const [, , s = "computer", tema = "light", foto] = process.argv as [string, string, NomeSchermo?, string?, string?];
const tocco = s !== "computer";

/** Gira nella pagina: rida' cio' che non va. */
const guarda = (tocco: boolean): string[] => {
  const male = new Set<string>();
  const ds = document.querySelector<HTMLElement>(".ds")!;
  const sopra = [...ds.querySelectorAll<HTMLElement>('[role="dialog"], [role="menu"]')].at(-1);
  const radice = sopra ?? ds;
  const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
  const tela = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
  const rgba = (c: string) => { tela.clearRect(0, 0, 1, 1); tela.fillStyle = c; tela.fillRect(0, 0, 1, 1); return [...tela.getImageData(0, 0, 1, 1).data]; };
  const sfondo = (e: Element | null): number[] | null => { for (let x = e; x; x = x.parentElement) { const st = getComputedStyle(x); if (st.backgroundImage !== "none") return null; const c = rgba(st.backgroundColor); if (c[3] === 255) return c.slice(0, 3); if (c[3]! > 0) return null; } return [255, 255, 255]; };
  if (ds.scrollWidth > ds.clientWidth + 1) male.add(`la pagina esce di ${ds.scrollWidth - ds.clientWidth}px`);
  if (!sopra && ds.querySelectorAll("h1:not([aria-hidden] *)").length !== 1) male.add(`${ds.querySelectorAll("h1:not([aria-hidden] *)").length} titoli di pagina`);
  for (const n of radice.querySelectorAll<HTMLElement>("*")) {
    if (n.closest("[data-tela], svg, .ac-next, .scacchi, .solo-lettore, [aria-hidden=true], [inert]") || !n.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
    const st = getComputedStyle(n), q = n.getBoundingClientRect();
    if (!q.width || !q.height) continue;
    const chi = `${n.tagName.toLowerCase()}${n.className && typeof n.className === "string" ? "." + n.className.trim().split(/\s+/)[0] : ""} «${(n.getAttribute("aria-label") || n.innerText || "").trim().slice(0, 28)}»`;
    const suo = [...n.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join("").trim();
    if (suo) {
      const c = parseFloat(st.fontSize);
      if (![13, 15, 17, 20, 28, 34, 72].includes(c)) male.add(`corpo ${c}: ${chi}`);
      if (!["400", "700"].includes(st.fontWeight)) male.add(`peso ${st.fontWeight}: ${chi}`);
      if (!/Figtree/.test(st.fontFamily) && !n.closest(".codice")) male.add(`carattere ${st.fontFamily.slice(0, 20)}: ${chi}`);
      const f = sfondo(n), t = rgba(st.color);
      if (f && t[3] === 255 && !n.closest(":disabled")) { const [a, b] = [lum(t.slice(0, 3)), lum(f)]; const r = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (r < (c >= 20 ? 3 : 4.5)) male.add(`contrasto ${r.toFixed(1)}: ${chi}`); }
      if (/undefined|NaN|\[object|\bnull\b/.test(suo)) male.add(`testo rotto: ${suo.slice(0, 40)}`);
      if (!n.closest(".a-capo, .testo, textarea, .codice, .mezzo, .confronto li, .domanda li, .portata") && (/\.\.\./.test(suo) || / - /.test(suo) || /[aeiou]'(\s|$|[.,])/.test(suo.replace(/po'/g, "")))) male.add(`scritto male: ${suo.slice(0, 40)}`);
    }
    if (n.matches("button, a[href], select, input:not([type=file]), textarea, summary, [role=menuitem]") && !n.matches("[data-tocca], .collegamento, .campo-grafico button, .carta > .testo") && !n.closest(".tendina > select")) {
      if (tocco && (q.height < 39.5 || q.width < 39.5)) male.add(`bersaglio ${Math.round(q.width)}x${Math.round(q.height)}: ${chi}`);
      if (q.right > innerWidth + 1 && !n.closest(".linguette, .filtri, .recenti, .colonne, .nastro, .scala")) male.add(`fuori dallo schermo: ${chi}`);
      if (n.matches("button, a") && !(n.innerText.trim() || n.getAttribute("aria-label"))) male.add(`senza nome: ${n.outerHTML.slice(0, 80)}`);
    }
    if (n.matches(".una-riga") && n.closest(".bt, .due, .linguette, .passi") && n.scrollWidth > n.clientWidth + 1) male.add(`tagliato: ${chi}`);
  }
  return [...male];
};

const browser = await accendi();
const male = new Map<string, string[]>();
const coda = [...SCHERMATE];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let x = coda.shift(); x; x = coda.shift()) {
    const [nome, dove, passo, cerca] = x;
    const trovati: string[] = [];
    try {
      const p = await apri(browser, s, dove, cerca, tema);
      p.on("pageerror", (e) => trovati.push(`errore in pagina: ${e.message.slice(0, 100)}`));
      await passo?.(p);
      await p.waitForTimeout(500);
      trovati.push(...(await p.evaluate(guarda, tocco)));
      if (foto) await p.screenshot({ path: `${foto}/${nome}-${s}.png` });
      await p.context().close();
    } catch (e) {
      trovati.push(`non ci arrivo: ${(e as Error).message.replace(/\s+/g, " ").slice(0, 160)}`);
    }
    for (const t of trovati) male.set(t, [...(male.get(t) ?? []), nome]);
  }
}));
await browser.close();
for (const [t, dove] of [...male].sort()) console.log(`KO  ${t}  [${dove.slice(0, 4).join(", ")}${dove.length > 4 ? "…" : ""}]`);
console.log(`${s} ${tema}: ${SCHERMATE.length} schermate, ${male.size} incoerenze`);
process.exit(male.size ? 1 : 0);
