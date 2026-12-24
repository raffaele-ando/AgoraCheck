/*
 * Il movimento: registra gli spostamenti imprevisti del contenuto (la misura
 * del browser, layout-shift) e quanto dura cio' che entra, per le azioni che
 * aprono, chiudono o aggiungono qualcosa.
 */
import { createRequire } from "module";
const { chromium } = createRequire("/")("playwright");
const b = await chromium.launch();
const A = (p, i) => p.locator("[data-riga]").nth(i);
const v = (p, name) => p.getByRole("button", { name }).filter({ visible: true }).first();
const casi = [
  ["messages", "passaggio del mouse su 5 righe", async (p) => { for (let i = 0; i < 5; i++) { await A(p, i).hover(); await p.waitForTimeout(80); } }],
  ["messages", "apri un messaggio, poi un altro", async (p) => { await A(p, 2).click(); await p.waitForTimeout(400); await A(p, 4).click(); }],
  ["messages", "menu configurazione", async (p) => { await v(p, /Impostazioni/).click(); }],
  ["messages", "archivia e avviso", async (p) => { await v(p, "Archivia").click(); }],
  ["messages", "selezione: entra la barra", async (p) => { await v(p, "Seleziona").click(); }],
  ["profiles", "apri scheda profilo", async (p) => { await p.locator("h3", { hasText: "Sara M." }).click(); }],
  ["profiles", "finestra accorpa", async (p) => { await v(p, "Unisci…").click(); }],
  ["analytics", "caricamento statistiche", async () => {}],
  ["analytics", "dettaglio statistica", async (p) => { await v(p, /^Messaggi\s*67/).click(); }],
  ["settings", "caricamento impostazioni", async () => {}],
  ["studio/nuovo/spotted-carosello", "scrivi nello Studio", async (p) => { await p.getByPlaceholder("30 maggio").first().pressSequentially("martedì", { delay: 30 }); }],
];
const uno = async ([tab, nome, f]) => {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  await p.addInitScript(() => {
    globalThis.__sposta = [];
    new PerformanceObserver((l) => l.getEntries().forEach((e) => globalThis.__sposta.push([e.hadRecentInput, +e.value.toFixed(4)]))).observe({ type: "layout-shift", buffered: true });
  });
  await p.goto(`http://localhost:4188/scripts/banco/index.html#${tab}`);
  await p.waitForTimeout(2500);
  const prima = await p.evaluate(() => globalThis.__sposta.length);
  const caricamento = nome.startsWith("caricamento");
  await f(p);
  const anim = await p.evaluate(() => document.getAnimations().map((a) => [a.animationName || "js", a.effect?.getTiming().duration]).filter(([, d]) => d < 5000).slice(0, 4));
  await p.waitForTimeout(700);
  const s = (await p.evaluate(() => globalThis.__sposta)).slice(caricamento ? 0 : prima);
  const fuori = s.filter(([input]) => !input).reduce((x, [, n]) => x + n, 0);
  console.log(fuori > 0.02 ? "KO " : "ok ", `${tab}: ${nome} | spostamento ${fuori.toFixed(3)} |`, JSON.stringify(anim));
  await c.close();
};
while (casi.length) await Promise.all(casi.splice(0, 3).map(uno));
await b.close();
