/*
 * Le prove dello Studio: dai messaggi scelti al post segnato pubblicato.
 *
 *   node scripts/banco/prove/studio.mjs
 */
import { createRequire } from "module";
import { readFileSync } from "fs";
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
const W = (p) => p.evaluate(() => globalThis.__scritture.filter((x) => x[1] === "messages"));
const ok = (c, m) => { if (!c) throw new Error(m); };
const at = (p, ms = 450) => p.waitForTimeout(ms);
const campo = (p, n) => p.getByLabel(n).filter({ visible: true }).first();
/** Cio' che c'e' scritto sulla slide grande. */
const slide = (p) => p.evaluate(() => [...document.querySelectorAll("[data-tela]")].filter((t) => t.offsetWidth > 60 && t.offsetWidth < 1080).at(-1)?.innerText ?? "");
const dati = (f) => { const d = readFileSync(f); return [d.readUInt32BE(16), d.readUInt32BE(20), d.length]; };
const scaricati = async (p, quanti, f) => {
  const g = [];
  p.on("download", (d) => g.push(d));
  await f();
  for (let i = 0; i < 160 && g.length < quanti; i++) await at(p, 250);
  await at(p, 400);
  return Promise.all(g.map(async (d) => [d.suggestedFilename(), ...dati(await d.path())]));
};

const PROVE = [
  ["dalla scelta alla pubblicazione, senza riscrivere niente", "messages", async (p) => {
    await p.locator("[data-riga]").nth(2).click(); await at(p); await v(p, "Scegli").click(); await at(p);
    await p.goto(`${U}#studio/carosello/POLIMI`); await at(p, 1200);
    ok(/felpa gialla/.test(await slide(p)), "il messaggio non e' sulla slide");
    const f = await scaricati(p, 1, () => v(p, /^Scarica/).click());
    ok(f.length === 1 && f[0][1] === 1080 && f[0][2] === 1440 && f[0][3] > 40000 && /^polimi-/.test(f[0][0]), JSON.stringify(f));
    ok(/1 slide scaricata/.test(await testo(p)), "la fascia non c'e'");
    await v(p, "Segna pubblicata").click(); await at(p, 600);
    const u = (await W(p)).at(-1)[3]; ok(u.publishedAs === "carosello" && u.isArchived && !u.isValidatedForCarousel, "non pubblicato");
    ok(p.url().endsWith("#studio"), "finito il carosello non torna allo Studio");
    await p.getByRole("button", { name: "Annulla" }).last().click(); await at(p, 600); ok(/PoliMi/.test(await testo(p)), "annulla non lo riporta");
  }],
  ["correggere cambia la slide e non il messaggio", "studio/carosello/POLIMI", async (p) => {
    await campo(p, "Dove").fill("Aula T1"); ok(/Aula T1/.test(await slide(p)), "non si vede subito"); await at(p, 1000);
    const u = (await W(p)).at(-1)[3]; ok(u.slideTesti.dove === "Aula T1" && !("where" in u), "ha toccato il messaggio");
    await v(p, "Ripristina il testo originale").click(); await at(p, 1000);
    ok(/Biblioteca Centrale/.test(await slide(p)) && (await W(p)).at(-1)[3].slideTesti === "«togli»", "non ripristina");
  }],
  ["una correzione lasciata subito non si perde", "studio/carosello/POLIMI", async (p) => {
    await campo(p, "Quando").fill("ieri"); await v(p, "Torna allo Studio").click(); await at(p, 500);
    ok((await W(p)).at(-1)?.[3].slideTesti?.quando === "ieri", "persa");
  }],
  ["un campo vuoto non lascia un riquadro vuoto", "studio/carosello/POLIMI", async (p) => {
    const n = () => p.evaluate(() => [...document.querySelectorAll("[data-tela]")].filter((t) => t.offsetWidth > 60).at(-1).querySelectorAll("img[src*=puntina]").length);
    ok((await n()) === 1, "prima"); await campo(p, "Dove").fill(""); await at(p, 200); ok((await n()) === 0, "la riga e' rimasta");
  }],
  ["23 scelti: ne escono 20, tre aspettano", "studio/carosello/POLIMI", async (p) => {
    ok(/Scarica 20/.test(await testo(p)), "non dice 20");
    const f = await scaricati(p, 20, () => v(p, /^Scarica 20/).click());
    ok(f.length === 20, `${f.length} file`); ok(new Set(f.map((x) => x[0])).size === 20 && f.some((x) => /-01\.png/.test(x[0])) && f.some((x) => /-20\.png/.test(x[0])), "nomi");
    ok(f.every((x) => x[1] === 1080 && x[2] === 1440 && x[3] > 30000), "misure");
    await v(p, "Segna pubblicate").click(); await at(p, 700);
    ok((await W(p)).filter((x) => x[3].publishedAs === "carosello").length === 20, "pubblicate"); ok(/Scarica [23]\b/.test(await testo(p)), "le ultime non restano");
  }, "?molti"],
  ["ordine: copertina, avanti, indietro", "studio/carosello/POLIMI", async (p) => {
    const prima = await slide(p); await v(p, "Slide successiva").click(); await at(p, 200); const seconda = await slide(p); ok(prima !== seconda, "non avanza");
    await v(p, "In copertina").click(); await at(p, 600);
    ok((await slide(p)) === seconda && /1 di 20/.test(await testo(p)), "la copertina non segue"); ok((await W(p)).some((x) => x[3].isFirstSlideOfCarousel === true && x[3].carouselOrder === 0), "non scritto");
    await v(p, "Sposta dopo").click(); await at(p, 600); ok(/2 di 20/.test(await testo(p)) && (await slide(p)) === seconda, "sposta dopo");
  }, "?molti"],
  ["trascinare", "studio/carosello/POLIMI", async (p) => {
    if (p.__s !== "computer") return;
    const l = () => p.locator("[data-slide]").evaluateAll((x) => x.map((e) => e.dataset.slide));
    const a = await l(); const h = p.getByLabel("Trascina per spostare"); const [q, r] = [await h.nth(0).boundingBox(), await h.nth(2).boundingBox()];
    await p.mouse.move(q.x + 10, q.y + 10); await p.mouse.down(); await p.mouse.move(r.x + 10, r.y + 20, { steps: 14 }); await at(p, 150); await p.mouse.up(); await at(p, 800);
    const z = await l(); ok(z.indexOf(a[0]) === 2 && z[0] === a[1], `${a.slice(0, 3)} → ${z.slice(0, 3)}`);
  }, "?molti"],
  ["rimuovi dal carosello, e annulla", "studio/carosello/POLIMI", async (p) => {
    await v(p, "Slide successiva").click(); await v(p, "Rimuovi dal carosello").click(); await at(p, 600);
    ok((await W(p)).at(-1)[3].isValidatedForCarousel === false, "non rimosso"); await v(p, "Annulla").click(); await at(p, 600); ok(/Scarica 20/.test(await testo(p)), "annulla");
  }, "?molti"],
  ["storia da un messaggio: 1080x1920, e segna pubblicato", "messages", async (p) => {
    await p.locator("[data-riga]").nth(2).click(); await at(p); await v(p, "Altro").click(); await p.getByRole("menuitem", { name: "Crea storia" }).click(); await at(p, 900);
    ok(/#studio\/storia\//.test(p.url()), p.url());
    const f = await scaricati(p, 1, () => v(p, "Scarica").click()); ok(f[0]?.[1] === 1080 && f[0][2] === 1920, JSON.stringify(f));
    await v(p, "Segna pubblicato").click(); await at(p, 600); ok((await W(p)).at(-1)[3].publishedAs === "storia", "non pubblicato");
  }],
  ["risultati: l'esito sta sul messaggio", "studio/risultati/p2", async (p) => {
    await campo(p, "Primo esito").fill("Un gelato"); await at(p, 1100); ok(/Un gelato/.test(await slide(p)), "slide"); ok((await W(p)).at(-1)[3].resolution === "Un gelato", "messaggio");
  }],
  ["sondaggio e suoi risultati", "studio/storia/m5", async (p) => {
    ok(/Bovisa/.test(await slide(p)) && /Da casa/.test(await slide(p)), "risposte"); await v(p, "Fai la storia dei risultati").click(); await at(p, 500);
    await p.locator("input[type=range]").nth(1).fill("62"); await at(p, 1000); ok(/62%/.test(await slide(p)), "percentuale"); ok((await W(p)).at(-1)[3].slideTesti.voti2 === 62, "non salvata");
    const f = await scaricati(p, 1, () => v(p, "Scarica").click()); ok(f.length === 1, "non scaricata");
  }],
  ["da zero: la bozza resta, si ricomincia e si annulla", "studio", async (p) => {
    await v(p, /^Divulgativo/).click(); await at(p); await campo(p, "Titolo").fill("Aule aperte la notte"); await at(p, 700); await v(p, "Torna allo Studio").click(); await at(p);
    ok(/Bozza da finire/.test(await testo(p)), "non dice della bozza"); await p.reload(); await at(p, 1200); await v(p, /^Divulgativo/).click(); await at(p); ok(/Aule aperte/.test(await slide(p)), "bozza persa");
    await v(p, "Altro").click(); await p.getByRole("menuitem", { name: "Ricomincia" }).click(); await at(p); ok(!/Aule aperte/.test(await slide(p)), "non svuota"); await v(p, "Annulla").click(); await at(p); ok(/Aule aperte/.test(await slide(p)), "annulla");
  }],
  ["da zero: carosello a mano", "studio/nuovo/spotted-carosello", async (p) => {
    await campo(p, "Messaggio").fill("Uno"); await campo(p, "Messaggio").blur(); await at(p, 200); await v(p, "Aggiungi slide").click(); await at(p, 200); await campo(p, "Messaggio").fill("Due"); await campo(p, "Messaggio").blur(); await at(p, 200);
    await v(p, "In copertina").click(); await at(p, 200); ok(/Due/.test(await slide(p)) && /1 di 2/.test(await testo(p)), "ordine"); await v(p, "Rimuovi dal carosello").click(); await at(p, 200); ok(/Uno/.test(await slide(p)), "rimuovi");
  }],
  ["testo troppo lungo: lo dice", "studio/nuovo/spotted-carosello", async (p) => {
    await campo(p, "Messaggio").fill("Parole su parole che non finiscono mai ".repeat(110)); await at(p); ok(/Non ci sta/.test(await testo(p)), "nessun avviso");
  }],
  ["archivio: i due strumenti funzionano e si torna", "studio", async (p) => {
    for (const t of ["Carosello coi tuoi sfondi", "Storie coi tuoi sfondi"]) { await v(p, t).click(); await at(p, 1200); ok((await testo(p)).includes(t), t); await v(p, "Torna allo Studio").click(); await at(p); ok(/Da pubblicare/.test(await testo(p)), "ritorno"); }
  }],
  ["Indietro, e un indirizzo che non c'e'", "studio", async (p) => {
    await v(p, /^PoliMi/).click(); await at(p); await p.goBack(); await at(p); ok(/Da pubblicare/.test(await testo(p)), "indietro");
    await p.goto("about:blank"); await p.goto(`${U}#studio/carosello/BOH`); await at(p, 1200); ok(/Da pubblicare/.test(await testo(p)), "indirizzo rotto");
  }],
  ["niente di scelto: dice cosa fare", "studio", async (p) => { ok(/Niente da pubblicare/.test(await testo(p)), "vuoto"); await v(p, "Vai ai messaggi").click(); await at(p); ok(/#messages/.test(p.url()), "non ci porta"); }, "?vuoto"],
  ["il database rifiuta: si dice", "studio/carosello/POLIMI", async (p) => {
    await campo(p, "Dove").fill("Aula X"); await at(p, 1100); ok(/Non sono riuscito a salvare/.test(await testo(p)), "zitto"); ok(/Aula X/.test(await slide(p)), "ha buttato il testo");
  }, "?guasto"],
];
let ko = 0;
const solo = process.argv[2];
const coda = Object.keys(SCHERMI).filter((s) => !solo || s === solo).flatMap((s) => PROVE.map((x) => [s, ...x]));
const N = coda.length;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (coda.length) {
    const [s, nome, dove, f, q = ""] = coda.shift();
    const c = await b.newContext({ ...SCHERMI[s], acceptDownloads: true });
    const p = await c.newPage();
    p.__s = s;
    p.setDefaultTimeout(5000);
    const err = [];
    p.on("pageerror", (e) => err.push(e.message));
    try {
      await p.goto(`${U}${q}#${dove}`);
      await at(p, 1500);
      await f(p);
      ok(!err.length, `errore in pagina: ${err[0]}`);
      ok((await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "la pagina esce di lato");
    } catch (e) { ko++; console.log(`KO  ${s} | ${nome} | ${e.message.split("\n").slice(0, 3).join(" ").slice(0, 260)}`); }
    await c.close();
  }
}));
await b.close();
console.log(`studio: ${N - ko} su ${N}`);
process.exit(ko ? 1 : 0);
