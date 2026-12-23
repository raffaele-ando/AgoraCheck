/*
 * L'inventario: preme OGNI elemento visibile di una scheda, uno per volta e
 * ripartendo ogni volta da capo, e dice quali non fanno niente, danno errore
 * o aprono una finestra del browser. Serve a trovare cio' che nessuno ha
 * pensato di provare.
 *
 *   node scripts/banco/prove/inventario.mjs <scheda> [tel] [passo preliminare]
 */
import { createRequire } from "module";
const { chromium } = createRequire("/")("playwright");
const [, , scheda, schermo = "desk", prima = ""] = process.argv;
const b = await chromium.launch();
const tel = schermo === "tel";
const opz = tel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1440, height: 900 } };
const SEL = 'button, a[href], input:not([type=file]), select, textarea, summary, [role=button], [tabindex="0"]';
const PASSI = {
  "": async () => {},
  riga: async (p) => { await p.locator("article").first().locator("p").click(); await p.waitForTimeout(300); },
  tecnici: async (p) => { await PASSI.riga(p); await p.locator("article").first().getByText("Dettagli tecnici").click(); await p.waitForTimeout(300); },
  profilo: async (p) => { await p.locator("h3", { hasText: "Sara M." }).click(); await p.waitForTimeout(400); },
  identita: async (p) => { await PASSI.profilo(p); await p.getByRole("button", { name: /Identità/ }).first().click(); },
  log: async (p) => { await PASSI.profilo(p); await p.getByRole("button", { name: /Log Ragg/ }).first().click(); },
  dispositivi: async (p) => { await p.getByText("Profili Dispositivo/Manuali").last().click(); await p.waitForTimeout(300); await p.locator("details[open] details summary").first().click().catch(() => {}); },
  messaggiStat: async (p) => { await p.getByRole("button", { name: /Totale Avvistamenti/ }).click(); await p.waitForTimeout(500); },
  dispositiviStat: async (p) => { await p.getByRole("button", { name: /Dispositivi Unici/ }).click(); await p.waitForTimeout(500); },
  identitaStat: async (p) => { await p.getByRole("button", { name: /Identità Unificate/ }).click(); await p.waitForTimeout(500); },
  visiteStat: async (p) => { await p.getByRole("button", { name: /Totale Utenti/ }).click(); await p.waitForTimeout(500); },
};
const apri = async () => {
  const c = await b.newContext({ ...opz, permissions: ["clipboard-read", "clipboard-write"] });
  const p = await c.newPage();
  p.setDefaultTimeout(3000);
  await p.goto(`http://localhost:4188/scripts/banco/index.html#${scheda}`);
  await p.waitForTimeout(1500);
  await PASSI[prima](p);
  await p.waitForTimeout(250);
  return p;
};
const elenco = (p) =>
  p.evaluate((sel) => {
    const top = [...document.querySelectorAll('[role="dialog"]')].at(-1);
    const visti = new Map();
    [...document.querySelectorAll(sel)].forEach((e, i) => {
      if (top && !top.contains(e)) return;
      const r = e.getBoundingClientRect();
      const s = getComputedStyle(e);
      if (e.closest("svg") || !e.checkVisibility({ contentVisibilityAuto: true })) return;
      if (!r.width || !r.height || s.visibility === "hidden" || s.pointerEvents === "none" || +s.opacity === 0 || e.disabled) return;
      const nome = (e.getAttribute("aria-label") || e.closest("label")?.innerText || e.innerText || e.placeholder || e.title || e.type || "?").trim().replace(/\s+/g, " ").slice(0, 44);
      const k = `${e.tagName.toLowerCase()}${e.type ? ":" + e.type : ""} ${nome.replace(/\d+/g, "N")}`;
      if (!visti.has(k)) visti.set(k, i);
    });
    return [...visti];
  }, SEL);
const p0 = await apri();
const tutti = await elenco(p0);
await p0.context().close();
const stato = (p) =>
  p.evaluate(() => JSON.stringify([
    document.body.innerHTML.length, document.body.innerText, location.hash, globalThis.__scritture.length, document.documentElement.className,
    [...document.querySelectorAll("details")].map((d) => d.open),
    [...document.querySelectorAll("input,select,textarea")].map((e) => (e.type === "checkbox" ? e.checked : e.value)),
    [...document.querySelectorAll("[aria-pressed],[aria-checked],[aria-expanded],[aria-current]")].map((e) => e.outerHTML.slice(0, 500)),
  ]));
let bene = 0;
const lavora = async () => {
  while (tutti.length) {
    const [nome, i] = tutti.shift();
    const p = await apri();
    const err = [], dlg = []; let giu = 0;
    p.on("pageerror", (e) => err.push(e.message.slice(0, 100)));
    p.on("dialog", (d) => { dlg.push(d.message().slice(0, 50)); d.dismiss(); });
    p.on("download", () => giu++);
    let nota = "";
    try {
      const e = p.locator(SEL).nth(i);
      const a = await stato(p);
      const tipo = await e.evaluate((x) => x.tagName + ":" + (x.type || ""));
      if (tipo.startsWith("SELECT")) await e.selectOption({ index: 1 });
      else if (/range/.test(tipo)) { await e.focus(); await p.keyboard.press("ArrowRight"); }
      else if (/color/.test(tipo)) await e.fill("#123456");
      else if (!/checkbox|radio/.test(tipo) && /^(TEXTAREA|INPUT:(text|search|email|number|))/.test(tipo)) await e.fill(/number/.test(tipo) ? "42" : "prova");
      else if ((await e.getAttribute("target")) === "_blank") nota = "collegamento";
      else if (tel) await e.tap(); else await e.click();
      await p.waitForTimeout(500);
      const d = await stato(p).catch(() => "altra pagina");
      if (!nota && a === d && !giu && !dlg.length) nota = "NESSUN EFFETTO";
    } catch (e) { nota = "NON SI PREME: " + e.message.replace(/\x1b\[\d+m/g, "").split("\n").filter((x) => /intercepts|Timeout|not/.test(x)).slice(0, 2).join(" ").slice(0, 170); }
    if (err.length) nota += " ERRORE " + err[0];
    if (dlg.length) nota += " FINESTRA DEL BROWSER " + dlg[0];
    if (nota && nota !== "collegamento") console.log(`${scheda}/${schermo}/${prima} | ${nome} | ${nota}`); else bene++;
    await p.context().close().catch(() => {});
  }
};
const N = tutti.length;
await Promise.all([lavora(), lavora(), lavora()]);
console.log(`${scheda}/${schermo}/${prima}: ${bene} su ${N} rispondono`);
await b.close();
