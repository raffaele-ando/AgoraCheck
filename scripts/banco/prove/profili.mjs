/*
 * Le prove dei Profili: sciogliere un dubbio, trovare una persona.
 *
 *   node scripts/banco/prove/profili.mjs
 */
import { createRequire } from "module";
const { chromium } = createRequire("/")("playwright");
const b = await chromium.launch();
const U = "http://localhost:4188/scripts/banco/index.html";
const SCHERMI = {
  computer: { viewport: { width: 1440, height: 900 } },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  telefono: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
};
const v = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();
const testo = (p) => p.evaluate(() => document.body.innerText);
const W = (p) => p.evaluate(() => globalThis.__scritture.filter((x) => x[1] === "profiles" && !("customInstagrams" in (x[3] ?? {}) && Object.keys(x[3]).length < 3)));
const ok = (c, m) => { if (!c) throw new Error(m); };
const at = (p, ms = 500) => p.waitForTimeout(ms);
const conta = async (p, n) => +((await p.getByRole("navigation", { name: "Cosa guardare" }).getByRole("button", { name: new RegExp(`^${n}`) }).innerText()).match(/\d+/)?.[0] ?? 0);
const tutti = async (p) => { await v(p, /^Tutti/).click(); await at(p, 250); };
const apri = async (p, nome) => { await tutti(p); await p.locator("[data-persona]", { hasText: nome }).first().click(); await at(p); };

const PROVE = [
  ["unire: un tocco, e Annulla", async (p) => {
    ok((await conta(p, "Da verificare")) === 2 && (await conta(p, "Tutti")) === 4, "partenza");
    await v(p, "Unisci").click(); await at(p, 800); ok((await conta(p, "Tutti")) === 3 && (await conta(p, "Da verificare")) === 1, "non uniti");
    await v(p, "Annulla").click(); await at(p, 800); ok((await conta(p, "Tutti")) === 4, "annulla");
  }],
  ["«Non è la stessa» non torna; «Dopo» si'", async (p) => {
    await v(p, "Dopo").click(); await at(p, 200); ok(/Sono la stessa/.test(await testo(p)), "non passa alla seconda"); await v(p, "Dopo").click(); await at(p, 200);
    ok(/Le hai viste tutte/.test(await testo(p)), "fine"); await v(p, /^Rivedi/).click(); await at(p, 200);
    await v(p, "Non è la stessa").click(); await at(p, 700); await v(p, "Non è la stessa").click(); await at(p, 700); ok(/Nessun dubbio/.test(await testo(p)), "restano"); ok((await W(p)).filter((x) => x[3].dismissedMatches).length === 2, "non scritto");
  }],
  ["cercare per nome e per Instagram, e ordinare", async (p) => {
    await tutti(p); const c = p.getByLabel("Cerca nome"); const n = () => p.locator("[data-persona]").count();
    await c.fill("sara"); await at(p, 200); ok((await n()) === 1, "nome"); await c.fill("@mrcb"); await at(p, 200); ok((await n()) === 1 && /Marco/.test(await p.locator("[data-persona]").first().innerText()), "instagram"); await c.fill("");
    await p.getByLabel("Ordina per").selectOption("nome"); await at(p, 200); ok(/^Luca/.test(await p.locator("[data-persona]").first().innerText()), "ordine");
  }],
  ["dare un nome", async (p) => {
    await apri(p, "Non identificato"); await v(p, "Dai un nome").click(); await at(p); await p.getByRole("dialog").locator("input").first().fill("Ragazzo del 90"); await p.getByRole("dialog").getByRole("button", { name: "Salva" }).click(); await at(p, 800);
    ok(/Ragazzo del 90/.test(await testo(p)), "nome non visto"); ok(await v(p, "Modifica").isVisible(), "il pulsante non cambia");
  }],
  ["dispositivi: scollega e annulla", async (p) => {
    await apri(p, "Sara M."); await v(p, "Dispositivi").click(); await at(p, 200); await v(p, "Scollega").click(); await at(p, 800); ok((await W(p)).at(-1)[3].excludeFromAutoGrouping === true, "non scollegato"); await v(p, "Annulla").click(); await at(p, 600);
  }],
  ["escludi dalle statistiche, e si vede", async (p) => {
    await apri(p, "Sara M."); await v(p, "Altro").click(); await p.getByRole("menuitem", { name: /Escludi/ }).click(); await at(p, 700); ok(/fuori dalle statistiche/.test(await testo(p)), "non si vede");
  }],
  ["unisci a mano", async (p) => {
    await apri(p, "Sara M."); await v(p, "Unisci con…").click(); await at(p); await p.getByRole("dialog").getByRole("button", { name: /Luca P\./ }).click(); await p.getByRole("dialog").getByRole("button", { name: /^Unisci 1/ }).click(); await at(p, 800); ok((await W(p)).some((x) => x[3].linkedToProfileId), "non uniti");
  }],
  ["dal messaggio alla persona e ritorno", async (p) => {
    await p.goto("about:blank"); await p.goto(`${U}#messages/m1`); await at(p, 1600); await p.getByRole("dialog").getByRole("button", { name: "Non identificato" }).click(); await at(p, 1200); ok(/#profiles\//.test(p.url()), p.url()); ok(await v(p, "Unisci con…").isVisible(), "persona non aperta");
    await p.locator("[data-scorre]").getByTitle("Apri il messaggio").nth(1).click(); await at(p, 900); ok(/#messages\//.test(p.url()) && /Eastpak/.test(await testo(p)), "messaggio"); await p.goBack(); await at(p, 700); ok(/#profiles\//.test(p.url()), "indietro");
  }],
  ["il database rifiuta: si dice", async (p) => { await v(p, "Unisci").click(); await at(p, 700); ok(/Non sono riuscito a unire/.test(await testo(p)), "zitto"); }, "?guasto"],
  ["nessuno", async (p) => ok(/Nessun profilo/.test(await testo(p)), "vuoto"), "?vuoto"],
];
let ko = 0;
const coda = Object.keys(SCHERMI).flatMap((s) => PROVE.map((x) => [s, ...x]));
const N = coda.length;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (coda.length) {
    const [s, nome, f, q = ""] = coda.shift();
    const c = await b.newContext(SCHERMI[s]);
    const p = await c.newPage();
    p.setDefaultTimeout(5000);
    const err = [];
    p.on("pageerror", (e) => err.push(e.message));
    try {
      await p.goto(`${U}${q}#profiles`);
      await at(p, 1500);
      await f(p);
      ok(!err.length, `errore in pagina: ${err[0]}`);
      ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "la pagina esce di lato");
    } catch (e) { ko++; console.log(`KO  ${s} | ${nome} | ${e.message.split("\n").slice(0, 3).join(" ").slice(0, 240)}`); }
    await c.close();
  }
}));
await b.close();
console.log(`profili: ${N - ko} su ${N}`);
process.exit(ko ? 1 : 0);
