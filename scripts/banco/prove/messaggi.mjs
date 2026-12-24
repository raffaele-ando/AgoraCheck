/*
 * Le prove della pagina Messaggi: il lavoro vero, contando le azioni.
 *
 *   node scripts/banco/prove/messaggi.mjs            tutte, a tre larghezze
 *
 * Serve il banco acceso sulla porta 4188 (vedi prove.mjs).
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
const R = (p) => p.locator("[data-riga]");
const v = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();
const scheda = (p, n) => p.getByRole("navigation", { name: "Stato dei messaggi" }).getByRole("button", { name: new RegExp(`^${n}`) });
const conta = async (p, n) => +((await scheda(p, n).innerText()).match(/\d+/)?.[0] ?? 0);
const testo = (p) => p.evaluate(() => document.body.innerText);
/** Le scritture sui messaggi: i profili si aggiornano da soli per conto loro. */
const W = (p) => p.evaluate(() => globalThis.__scritture.filter((x) => x[1] === "messages"));
const aperto = async (p) => (await p.locator("[data-scorre] [data-testo]").first().innerText()).trim();
const ok = (c, m) => { if (!c) throw new Error(m); };
const at = (p, ms = 450) => p.waitForTimeout(ms);
/** Il terzo: ha gia' un ateneo, quindi si sceglie senza domande. */
const apri = async (p, i = 2) => { await R(p).nth(i).click(); await at(p); };

const PROVE = [
  ["dieci decisioni, dieci tocchi", async (p) => {
    await apri(p);
    const [n, s] = p.__largo ? [await conta(p, "Nuovi"), await conta(p, "Scelti")] : [61, 3];
    let tocchi = 0;
    for (let i = 0; i < 10; i++) {
      await v(p, i % 2 ? "Archivia" : "Scegli").click();
      tocchi++;
      await at(p);
      if (await p.getByRole("dialog").count()) { await p.getByRole("dialog").getByRole("button", { name: "PoliMi" }).click(); tocchi++; await at(p); }
    }
    if (!p.__largo) { await v(p, "Torna all'elenco").click(); await at(p, 600); }
    ok((await conta(p, "Nuovi")) === n - 10, `nuovi ${await conta(p, "Nuovi")} invece di ${n - 10}`);
    ok((await conta(p, "Scelti")) === s + 5, "scelti sbagliati");
    ok(tocchi <= 12, `${tocchi} tocchi`);
    return `${tocchi} tocchi`;
  }],
  ["annulla riporta il messaggio com'era", async (p) => {
    await apri(p); const t = await aperto(p);
    await v(p, "Scegli").click(); await at(p); ok((await aperto(p)) !== t, "non e' passato al prossimo");
    await v(p, "Annulla").click(); await at(p); ok((await aperto(p)) === t, "annulla non riporta");
    const u = (await W(p)).at(-1)[3]; ok(u.isValidatedForCarousel === false && u.chosenAt === "«togli»", "resto della scelta");
  }],
  ["un doppio tocco decide un messaggio solo", async (p) => {
    await apri(p); await v(p, "Archivia").dblclick(); await at(p, 700);
    ok((await W(p)).filter((x) => x[1] === "messages").length === 1, "due scritture");
  }],
  ["scegliere senza ateneo lo chiede, e si annulla", async (p) => {
    await apri(p, 0); await v(p, "Scegli").click(); await p.getByRole("dialog").getByRole("button", { name: "Bocconi" }).click(); await at(p);
    const u = (await W(p)).at(-1)[3]; ok(u.area === "BOCCONI" && u.city === "MILANO" && u.isValidatedForCarousel, "non scritto");
    ok(/Scelto per Bocconi/.test(await testo(p)), "avviso"); await v(p, "Annulla").click(); await at(p);
    ok((await W(p)).at(-1)[3].area === "«togli»", "ateneo rimasto");
  }],
  ["un pubblicato di un mese fa, e il suo esito", async (p) => {
    await scheda(p, "Pubblicati").click(); await at(p); await R(p).nth(0).click(); await at(p);
    await p.getByLabel("Com'è finita?").fill("Un caffè insieme"); await at(p, 1100);
    ok((await W(p)).at(-1)[3].resolution === "Un caffè insieme", "esito non salvato"); ok(await v(p, "Storia dei risultati").isVisible(), "manca il passo dopo");
  }],
  ["l'esito scritto e lasciato subito non si perde", async (p) => {
    await scheda(p, "Pubblicati").click(); await at(p); await R(p).nth(0).click(); await at(p);
    await p.getByLabel("Com'è finita?").fill("Si sono visti"); await v(p, "Messaggio successivo").click(); await at(p);
    const u = (await W(p)).at(-1); ok(u?.[3].resolution === "Si sono visti" && u[2] === "p2", "perso o sul messaggio sbagliato");
  }],
  ["segna pubblicato un archiviato vecchio", async (p) => {
    await scheda(p, "Archiviati").click(); await at(p); await R(p).nth(0).click(); await at(p);
    await v(p, "Altro").click(); await p.getByRole("menuitem", { name: "Segna pubblicato" }).click(); await at(p, 700);
    const u = (await W(p)).at(-1)[3]; ok(u.publishedAt && u.publishedBy && u.isArchived, "non pubblicato");
  }],
  ["selezione: molti insieme e annulla", async (p) => {
    await v(p, "Seleziona").click(); for (const i of [2, 3, 4]) await R(p).nth(i).click();
    await v(p, "Scegli").click(); await at(p, 700); ok(/3 scelti/.test(await testo(p)), "avviso"); ok((await conta(p, "Scelti")) === 6, "conteggio");
    await v(p, "Annulla").click(); await at(p, 600); ok((await conta(p, "Scelti")) === 3, "annulla");
  }],
  ["elimina chiede, e Annulla non tocca niente", async (p) => {
    await apri(p); await v(p, "Altro").click(); await p.getByRole("menuitem", { name: "Elimina" }).click(); await at(p);
    await p.getByRole("dialog").getByRole("button", { name: "Annulla" }).click(); await at(p); ok((await W(p)).length === 0, "ha scritto");
    await v(p, "Altro").click(); await p.getByRole("menuitem", { name: "Elimina" }).click(); await at(p);
    await p.getByRole("dialog").getByRole("button", { name: "Elimina" }).click(); await at(p, 700); ok((await W(p)).at(-1)[0] === "delete", "non eliminato");
  }],
  ["cercare guarda in ogni stato", async (p) => {
    await p.getByLabel("Cerca in tutti i messaggi").fill("calvino"); await at(p); ok((await R(p).count()) === 1, "non trovato"); ok(/Pubblicato/.test(await R(p).first().innerText()), "stato non detto");
    await p.getByLabel("Cerca in tutti i messaggi").fill("zzz"); await at(p); await p.getByRole("button", { name: "Rimuovi i filtri" }).filter({ visible: true }).last().click(); await at(p); ok((await R(p).count()) > 20, "filtri rimasti");
  }],
  ["collegamento a un messaggio, e Indietro", async (p) => {
    await p.goto("about:blank"); await p.goto(`${U}#messages/p1`); await at(p, 1500); ok(/Calvino/.test(await aperto(p)), "non aperto");
  }, ],
  ["Indietro chiude il messaggio, non la dashboard", async (p) => {
    if (p.__largo) return "solo telefono";
    await R(p).nth(5).click(); await at(p, 600); ok(/#messages\/x/.test(p.url()), p.url()); await p.goBack(); await at(p, 600);
    ok((await p.locator("[data-scorre]").count()) === 0 && p.url().endsWith("#messages"), "non torna all'elenco");
  }],
  ["il database rifiuta: si dice e si resta", async (p) => {
    await apri(p); const t = await aperto(p); await v(p, "Scegli").click(); await at(p, 700);
    ok(/Non sono riuscito a salvare/.test(await testo(p)), "nessun errore"); ok((await aperto(p)) === t, "non e' tornato sul messaggio");
  }, "?guasto"],
  ["vuoto, bloccato, limitato", async (p) => {
    ok(/Nessun messaggio nuovo/.test(await testo(p)), "vuoto");
    await p.goto(`${U}?limitato#messages`); await at(p, 1500); ok((await scheda(p, "Scelti").count()) === 0, "scelti a chi non puo'"); await apri(p); ok((await p.getByRole("button", { name: "Scegli" }).count()) === 0, "scegli a chi non puo'");
    await p.goto(`${U}?bloccato#messages`); await at(p, 6500); ok(/I dati non arrivano/.test(await testo(p)), "bloccato");
  }, "?vuoto"],
  ["tutto da tastiera", async (p) => {
    if (!p.__largo) return "solo con la tastiera";
    await p.keyboard.press("j"); await p.keyboard.press("j"); await at(p); const t = await aperto(p);
    await p.keyboard.press("s"); await at(p); await p.keyboard.press("e"); await at(p); await p.keyboard.press("p"); await at(p);
    ok((await W(p)).length === 3, `${(await W(p)).length} scritture`); ok((await aperto(p)) !== t, "fermo");
    await p.keyboard.press("/"); await p.keyboard.type("sese"); ok((await W(p)).length === 3, "le lettere scritte decidono"); await p.keyboard.press("Escape"); await at(p); ok((await R(p).count()) > 20, "Esc non pulisce");
  }],
];
let ko = 0;
const coda = Object.keys(SCHERMI).flatMap((s) => PROVE.map((x) => [s, ...x]));
const N = coda.length;
await Promise.all(Array.from({ length: 5 }, async () => {
  while (coda.length) {
    const [s, nome, f, q = ""] = coda.shift();
    const c = await b.newContext({ ...SCHERMI[s], permissions: ["clipboard-read", "clipboard-write"] });
    const p = await c.newPage();
    p.__largo = s !== "telefono";
    p.setDefaultTimeout(5000);
    const err = [];
    p.on("pageerror", (e) => err.push(e.message));
    try {
      await p.goto(`${U}${q}#messages`);
      await at(p, 1200);
      await f(p);
      ok(!err.length, `errore in pagina: ${err[0]}`);
      const fuori = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      ok(fuori <= 0, `la pagina esce di ${fuori}`);
    } catch (e) { ko++; console.log(`KO  ${s} | ${nome} | ${e.message.split("\n").slice(0, 2).join(" ")}`); }
    await c.close();
  }
}));
await b.close();
console.log(`messaggi: ${N - ko} su ${N}`);
process.exit(ko ? 1 : 0);
