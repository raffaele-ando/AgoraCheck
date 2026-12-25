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
const R = (p) => p.locator("[data-riga]").filter({ visible: true });
const v = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" }).filter({ visible: true }).first();
const testo = (p) => p.evaluate(() => document.body.innerText);
/** Le scritture sui messaggi: i profili si aggiornano da soli per conto loro. */
const W = (p) => p.evaluate(() => globalThis.__scritture.filter((x) => x[1] === "messages"));
const ok = (c, m) => { if (!c) throw new Error(m); };
const at = (p, ms = 450) => p.waitForTimeout(ms);
const titolo = (p) => p.locator("h1").filter({ visible: true }).innerText();
const conta = async (p) => +((await titolo(p)).match(/\d+/)?.[0] ?? 0);
/** Il messaggio su cui si e'. */
const qui = (p) => p.locator('[data-riga][aria-current="true"]');
const cosa = async (p) => (await qui(p).locator("[data-testo]").first().innerText()).trim();
const vista = async (p, n) => { await v(p, "Cosa leggere").click(); await p.getByRole("menuitemradio", { name: new RegExp(`^${n}`) }).click(); await at(p); };
/** Il terzo: ha gia' un ateneo, quindi si sceglie senza domande. */
const terzo = async (p) => { await R(p).nth(2).locator("[data-testo]").first().click(); await at(p, 300); };
const scegli = (p) => qui(p).getByRole("button", { name: "Scegli" }).click();
const archivia = (p) => qui(p).getByRole("button", { name: "Archivia" }).click();
const foglio = async (p, i = 2) => { await R(p).nth(i).getByRole("button", { name: "Altro su questo messaggio" }).click(); await at(p, 500); return p.getByRole("dialog"); };

const PROVE = [
  ["dieci decisioni, dieci tocchi", async (p) => {
    await terzo(p); const n = await conta(p); let tocchi = 0;
    for (let i = 0; i < 10; i++) {
      await (i % 2 ? archivia(p) : scegli(p)); tocchi++; await at(p, 500);
      if (await p.getByRole("dialog").count()) { await p.getByRole("dialog").getByRole("button", { name: "PoliMi" }).click(); tocchi++; await at(p, 500); }
    }
    ok((await conta(p)) === n - 10, `${await conta(p)} invece di ${n - 10}`); ok(tocchi <= 13, `${tocchi} tocchi`);
    const w = await W(p); ok(w.filter((x) => x[3].isValidatedForCarousel).length === 5, "scelti");
  }],
  ["il prossimo e' quello dopo; annulla lo riporta", async (p) => {
    await terzo(p); const t = await cosa(p); const dopo = (await R(p).nth(3).locator("[data-testo]").first().innerText()).trim();
    await scegli(p); await at(p, 500); ok((await cosa(p)) === dopo, `dopo c'e' «${await cosa(p)}»`);
    await v(p, "Annulla").click(); await at(p, 700); ok((await cosa(p)) === t, "annulla"); const u = (await W(p)).at(-1)[3]; ok(u.isValidatedForCarousel === false && u.chosenAt === "«togli»", "resto della scelta");
  }],
  ["si puo' decidere anche uno su cui non si e'", async (p) => {
    const t = (await R(p).nth(3).locator("[data-testo]").first().innerText()).trim(); const prima = await cosa(p);
    await R(p).nth(3).getByRole("button", { name: "Archivia" }).click(); await at(p, 600); ok((await R(p).nth(3).locator("[data-testo]").first().innerText()).trim() !== t, "e' ancora li'"); ok(p.__s === "telefono" || (await cosa(p)) === prima, "ha cambiato messaggio");
  }],
  ["un doppio tocco decide un messaggio solo", async (p) => { await terzo(p); await qui(p).getByRole("button", { name: "Archivia" }).dblclick(); await at(p, 700); ok((await W(p)).length === 1, `${(await W(p)).length} scritture`); }],
  ["scorrendo cambia il messaggio, fino all'ultimo", async (p) => {
    const giu = (y) => p.evaluate((y) => { const e = document.querySelector("[data-elenco]"); (e.scrollHeight > e.clientHeight + 2 ? e : window).scrollBy(0, y); }, y);
    const a = await cosa(p); await giu(500); await at(p, 300); const b = await cosa(p); ok(a !== b, "fermo");
    for (let i = 0; i < 6; i++) { await giu(9e4); await at(p, 200); } ok((await qui(p).getAttribute("data-riga")) === (await R(p).last().getAttribute("data-riga")), "l'ultimo non ci arriva");
  }],
  ["scegliere senza ateneo lo chiede, e si annulla", async (p) => {
    await R(p).nth(0).getByRole("button", { name: "Scegli" }).click(); await p.getByRole("dialog").getByRole("button", { name: "Bocconi" }).click(); await at(p, 500);
    const u = (await W(p)).at(-1)[3]; ok(u.area === "BOCCONI" && u.city === "MILANO" && u.isValidatedForCarousel, "non scritto"); ok(/Scelto per Bocconi/.test(await testo(p)), "avviso");
    await v(p, "Annulla").click(); await at(p); ok((await W(p)).at(-1)[3].area === "«togli»", "ateneo rimasto");
  }],
  ["l'ateneo divide il lavoro", async (p) => {
    const n = await conta(p); await p.getByRole("navigation", { name: "Atenei" }).getByRole("button", { name: /^PoliMi/ }).click(); await at(p, 500); const k = await conta(p); ok(k > 0 && k < n, `${k} di ${n}`);
    ok(/PoliMi/.test(await testo(p)), "carosello"); await v(p, "Tutti gli atenei").click(); await at(p); ok((await conta(p)) === n, "tutti");
  }],
  ["un pubblicato di un mese fa, e il suo esito", async (p) => {
    await vista(p, "Pubblicati"); ok((await conta(p)) === 2, await titolo(p)); await R(p).nth(0).getByRole("button", { name: "Com'è finita?" }).click(); await at(p, 500);
    await p.getByLabel("Com'è finita?").fill("Un caffè insieme"); await at(p, 1100); ok((await W(p)).at(-1)[3].resolution === "Un caffè insieme", "esito");
    await v(p, "Chiudi").click(); await at(p, 500); ok(await R(p).nth(0).getByRole("button", { name: "Storia dei risultati" }).isVisible(), "il passo dopo");
  }],
  ["l'esito scritto e lasciato subito non si perde", async (p) => {
    await vista(p, "Pubblicati"); const d = await foglio(p, 0); await d.getByLabel("Com'è finita?").fill("Si sono visti"); await p.keyboard.press("Escape"); await at(p, 600);
    const u = (await W(p)).at(-1); ok(u?.[3].resolution === "Si sono visti" && u[2] === "p2", "perso");
  }],
  ["segna pubblicato un archiviato vecchio", async (p) => {
    await vista(p, "Archiviati"); const d = await foglio(p, 0); await d.getByRole("button", { name: "Segna pubblicato" }).click(); await at(p, 700); const u = (await W(p)).at(-1)[3]; ok(u.publishedAt && u.publishedBy && u.isArchived, "non pubblicato"); ok((await p.getByRole("dialog").count()) === 0, "il foglio resta");
  }],
  ["il foglio: ateneo, persona, Indietro", async (p) => {
    const d = await foglio(p); await d.getByLabel("Ateneo").selectOption("BOCCONI"); await at(p); ok((await W(p)).at(-1)[3].area === "BOCCONI", "ateneo");
    await p.goBack(); await at(p, 500); ok((await p.getByRole("dialog").count()) === 0 && /#messages$/.test(p.url()), "Indietro non chiude");
  }],
  ["selezione: molti insieme e annulla", async (p) => {
    const n = await conta(p); await v(p, "Cosa leggere").click(); await p.getByRole("menuitem", { name: /^Seleziona/ }).click(); await at(p, 200);
    for (const i of [2, 3, 4]) await R(p).nth(i).locator("[data-testo]").first().click(); await v(p, "Scegli").click(); await at(p, 700); ok(/3 scelti/.test(await testo(p)), "avviso"); ok((await conta(p)) === n - 3, "conteggio");
    await v(p, "Annulla").click(); await at(p, 600); ok((await conta(p)) === n, "annulla");
  }],
  ["tenere premuto comincia a selezionare", async (p) => {
    if (p.__s !== "telefono") return;
    const q = await R(p).nth(2).locator("[data-testo]").first().boundingBox(); const c = await p.context().newCDPSession(p); const t = [{ x: q.x + 40, y: q.y + 10 }];
    await c.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: t }); await at(p, 700); await c.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); await at(p, 300); ok(/1 selezionato/.test(await testo(p)), "non seleziona");
  }],
  ["elimina chiede, e Annulla non tocca niente", async (p) => {
    let d = await foglio(p); await d.getByRole("button", { name: "Elimina" }).click(); await at(p); await p.getByRole("dialog").last().getByRole("button", { name: "Annulla" }).click(); await at(p); ok((await W(p)).length === 0, "ha scritto");
    await p.getByRole("dialog").getByRole("button", { name: "Elimina" }).click(); await at(p); await p.getByRole("dialog").last().getByRole("button", { name: "Elimina", exact: true }).click(); await at(p, 800); ok((await W(p)).at(-1)[0] === "delete", "non eliminato"); ok((await p.getByRole("dialog").count()) === 0, "foglio aperto su niente");
  }],
  ["cercare guarda in ogni stato", async (p) => {
    await v(p, "Cerca").click(); await p.getByLabel("Cerca in tutti i messaggi").fill("calvino"); await at(p); ok((await R(p).count()) === 1 && /Pubblicato/.test(await R(p).first().innerText()), "non trovato, o non dice lo stato");
    await p.getByLabel("Cerca in tutti i messaggi").fill("zzz"); await at(p); ok(/Nessun risultato/.test(await testo(p)), "vuoto"); await v(p, "Chiudi la ricerca").click(); await at(p); ok((await R(p).count()) > 20, "ricerca rimasta");
  }],
  ["un collegamento apre il messaggio, nel suo stato", async (p) => { await p.goto("about:blank"); await p.goto(`${U}#messages/p1`); await at(p, 1600); ok(/Calvino/.test(await p.getByRole("dialog").innerText()), "foglio"); await v(p, "Chiudi").click(); await at(p, 500); ok(/pubblicat/.test(await titolo(p)) && /Calvino/.test(await cosa(p)), "non e' sul messaggio"); }],
  ["il database rifiuta: si dice e si torna li'", async (p) => { await terzo(p); const t = await cosa(p); await scegli(p); await at(p, 800); ok(/Non sono riuscito a salvare/.test(await testo(p)), "zitto"); ok((await cosa(p)) === t, "non e' tornato"); }, "?guasto"],
  ["vuoto, bloccato, limitato", async (p) => {
    ok(/Hai letto tutto/.test(await testo(p)), "vuoto");
    await p.goto(`${U}?limitato#studio/carosello/POLIMI`); await at(p, 1500); ok((await p.getByRole("button", { name: "Scegli" }).count()) === 0 && (await p.locator("[data-palco]").count()) === 0, "vede cio' che non puo'"); await R(p).nth(1).getByRole("button", { name: "Archivia" }).click(); await at(p); ok((await W(p)).length === 1, "non archivia");
    await p.getByRole("button", { name: "Altro", exact: true }).click(); ok((await p.getByRole("menuitem", { name: "Profili" }).count()) === 0, "profili a chi non puo'");
    await p.goto(`${U}?bloccato#messages`); await at(p, 6500); ok(/I dati non arrivano/.test(await testo(p)), "bloccato");
  }, "?vuoto"],
  ["tutto da tastiera", async (p) => {
    if (p.__s === "telefono") return;
    await p.keyboard.press("j"); await at(p, 700); await p.keyboard.press("j"); await at(p, 700); const t = await cosa(p); await p.keyboard.press("s"); await at(p); await p.keyboard.press("e"); await at(p); await p.keyboard.press("p"); await at(p); ok((await W(p)).length === 3, `${(await W(p)).length} scritture`); ok((await cosa(p)) !== t, "fermo");
    await p.keyboard.press("/"); await at(p, 100); await p.keyboard.type("sese"); ok((await W(p)).length === 3, "le lettere scritte decidono"); await p.keyboard.press("Escape"); await at(p); ok((await R(p).count()) > 20, "Esc"); await p.keyboard.press("o"); await at(p, 500); ok((await p.getByRole("dialog").count()) === 1, "O non apre");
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
    p.__s = s;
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
