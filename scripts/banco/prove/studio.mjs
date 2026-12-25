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
const palco = (p) => p.locator("[data-palco]").filter({ visible: true }).last();
const slide = (p) => palco(p).innerText();
const fila = (p) => p.locator("[data-slide]").evaluateAll((x) => x.map((e) => e.dataset.slide));
const guarda = async (p, i) => { await p.locator("[data-slide]").nth(i).getByRole("button").click(); await at(p, 300); };
/** Si tocca la scritta sulla slide e la si cambia. */
const scrivi = async (p, campo, t, lascia = true) => {
  await palco(p).locator(`[data-tocca="${campo}"]`).click(); await at(p, 250);
  const c = p.locator("textarea:focus"); await c.fill(t); await at(p, 120);
  if (lascia) { if (await p.getByRole("button", { name: "Fatto" }).count()) await v(p, "Fatto").click(); else await p.keyboard.press("Escape"); await at(p, 200); }
};
const dati = (f) => { const d = readFileSync(f); return [d.readUInt32BE(16), d.readUInt32BE(20), d.length]; };
const scaricati = async (p, quanti, f) => {
  const g = [];
  p.on("download", (d) => g.push(d));
  await f();
  for (let i = 0; i < 160 && g.length < quanti; i++) await at(p, 250);
  await at(p, 400);
  return Promise.all(g.map(async (d) => [d.suggestedFilename(), ...dati(await d.path())]));
};
const nuovo = async (p, n) => { await v(p, "Nuovo").click(); await p.getByRole("menuitem", { name: n }).click(); await at(p, 600); };
const C = "studio/carosello/POLIMI";

const PROVE = [
  ["dalla scelta alla pubblicazione, senza riscrivere niente", "messages", async (p) => {
    const r = p.locator("[data-riga]").filter({ hasText: "Cercavo un tavolo" }).first(); await r.getByRole("button", { name: "Scegli" }).click(); await at(p, 700);
    await p.goto(`${U}#${C}`); await at(p, 900); await guarda(p, 1); ok(/Cercavo un tavolo/.test(await slide(p)), "non e' sulla slide");
    const f = await scaricati(p, 2, () => v(p, /^Scarica 2/).click()); ok(f.length === 2 && f.every((x) => x[1] === 1080 && x[2] === 1440 && x[3] > 40000 && /^polimi-/.test(x[0])), JSON.stringify(f));
    ok(/2 scaricate il/.test(await testo(p)), "non lo dice"); await v(p, "Segna pubblicate").click(); await at(p, 700);
    const w = (await W(p)).slice(-2); ok(w.every((x) => x[3].publishedAs === "carosello" && x[3].isArchived && !x[3].isValidatedForCarousel), "non pubblicate"); await p.getByRole("button", { name: "Annulla" }).last().click(); await at(p, 700); ok((await fila(p)).length === 2, "annulla");
  }],
  ["il messaggio che si legge si vede gia' sulla slide", "messages", async (p) => {
    const r = p.locator("[data-riga]").nth(4); const t = (await r.locator("[data-testo]").first().innerText()).trim();
    await r.locator("[data-testo]").first().click(); await at(p, 400); if (p.__s === "telefono") { await v(p, "Come viene").click(); await at(p, 700); }
    ok((await slide(p)).replace(/\s+/g, " ").includes(t), "non e' lui"); ok(/Così sarebbe/.test(await testo(p)), "non dice che e' una prova"); ok((await W(p)).length === 0, "ha scritto");
  }],
  ["si scrive sulla slide, e il messaggio non cambia", C, async (p) => {
    await guarda(p, 0); await scrivi(p, "dove", "Aula T1"); ok(/Aula T1/.test(await slide(p)), "non si vede"); await at(p, 900);
    const u = (await W(p)).at(-1)[3]; ok(u.slideTesti.dove === "Aula T1" && !("where" in u), "ha toccato il messaggio"); await v(p, "Ripristina il testo").click(); await at(p, 1000);
    ok(/Biblioteca Centrale/.test(await slide(p)) && (await W(p)).at(-1)[3].slideTesti === "«togli»", "non ripristina");
  }],
  ["la casella sta esattamente sopra la scritta", C, async (p) => {
    if (p.__s !== "computer") return;
    await guarda(p, 0); const prima = await palco(p).locator('[data-scritta="messaggio"]').boundingBox(); await palco(p).locator('[data-tocca="messaggio"]').click(); await at(p, 200);
    const q = await p.locator("textarea:focus").boundingBox(); ok(Math.abs(q.x - prima.x) < 1.5 && Math.abs(q.y - prima.y) < 1.5 && Math.abs(q.height - prima.height) < 3, JSON.stringify([prima, q]));
    await p.keyboard.press("Shift+Tab"); await at(p, 150); ok((await p.locator("textarea:focus").inputValue()) === "Biblioteca Centrale", "Tab non passa al campo prima");
  }],
  ["una correzione lasciata subito non si perde", C, async (p) => {
    await guarda(p, 0); await scrivi(p, "quando", "ieri", false); if (p.__s === "computer") await v(p, "Tutti gli atenei").click(); else { await v(p, "Fatto").click(); if (p.__s === "telefono") await v(p, "Torna ai messaggi").click(); }
    await at(p, 1000); ok((await W(p)).at(-1)?.[3].slideTesti?.quando === "ieri", "persa");
  }],
  ["un campo vuoto non lascia un riquadro, e si rimette", C, async (p) => {
    const n = () => palco(p).locator("img[src*=puntina]").count(); await guarda(p, 0); ok((await n()) === 1, "prima"); await scrivi(p, "dove", ""); ok((await n()) === 0, "la riga e' rimasta");
    await v(p, "+ Dove").click(); await at(p, 250); await p.locator("textarea:focus").fill("Aula Nova"); await at(p, 200); ok(/Aula Nova/.test((await slide(p)) + (await p.locator("textarea:focus").inputValue())) && (await n()) === 1, "non si rimette");
  }],
  ["ne escono 20, le altre aspettano", C, async (p) => {
    const f = await scaricati(p, 20, () => v(p, /^Scarica 20/).click()); ok(f.length === 20 && new Set(f.map((x) => x[0])).size === 20 && f.some((x) => /-01\.png/.test(x[0])) && f.some((x) => /-20\.png/.test(x[0])), `${f.length} file`);
    ok(f.every((x) => x[1] === 1080 && x[2] === 1440 && x[3] > 30000), "misure"); await v(p, "Segna pubblicate").click(); await at(p, 800); ok((await W(p)).filter((x) => x[3].publishedAs === "carosello").length === 20, "pubblicate"); ok((await fila(p)).length === 2, `${(await fila(p)).length} restano`);
  }, "?molti"],
  ["ordine: copertina, avanti", C, async (p) => {
    const a = await fila(p); await guarda(p, 2); await v(p, "In copertina").click(); await at(p, 700); ok((await fila(p))[0] === a[2], "copertina"); ok((await W(p)).some((x) => x[3].isFirstSlideOfCarousel === true && x[3].carouselOrder === 0), "non scritto"); ok(/Copertina/.test(await testo(p)), "non lo dice");
    await v(p, "Sposta dopo").click(); await at(p, 700); ok((await fila(p))[1] === a[2], "avanti");
  }, "?molti"],
  ["trascinare nella fila", C, async (p) => {
    if (p.__s !== "computer") return;
    const a = await fila(p); await guarda(p, 0); await at(p, 500); const [q, r] = [await p.locator("[data-slide]").nth(0).boundingBox(), await p.locator("[data-slide]").nth(2).boundingBox()];
    await p.mouse.move(q.x + 20, q.y + 20); await p.mouse.down(); await p.mouse.move(r.x + 34, r.y + 20, { steps: 16 }); await at(p, 200); await p.mouse.up(); await at(p, 800); const z = await fila(p); ok(z.indexOf(a[0]) === 2, `${a.slice(0, 3)} → ${z.slice(0, 3)}`);
  }, "?molti"],
  ["rimuovi, e annulla", C, async (p) => { const n = (await fila(p)).length; await guarda(p, 1); await v(p, "Rimuovi").click(); await at(p, 700); ok((await fila(p)).length === n - 1, "non rimossa"); await v(p, "Annulla").click(); await at(p, 700); ok((await fila(p)).length === n, "annulla"); }, "?molti"],
  ["il colore vale per l'ateneo", C, async (p) => { await p.getByRole("radio", { name: "Inchiostro" }).click(); await at(p, 300); ok(await p.evaluate(() => globalThis.__scritture.some((x) => x[2] === "studio" && x[3].varianti.POLIMI === "inchiostro")), "non salvato"); }],
  ["storia da un messaggio, e segna pubblicato", "messages", async (p) => {
    await p.locator("[data-riga]").nth(2).getByRole("button", { name: "Altro su questo messaggio" }).click(); await at(p, 500); await p.getByRole("dialog").getByRole("button", { name: "Crea storia" }).click(); await at(p, 1000); ok(/#studio\/storia\//.test(p.url()), p.url()); ok((await p.getByRole("dialog").count()) === 0, "il foglio resta sopra");
    const f = await scaricati(p, 1, () => v(p, "Scarica").click()); ok(f[0]?.[1] === 1080 && f[0][2] === 1920, JSON.stringify(f)); await v(p, "Segna pubblicato").click(); await at(p, 700); ok((await W(p)).at(-1)[3].publishedAs === "storia", "non pubblicato"); ok(!/#studio/.test(p.url()), "non torna");
  }],
  ["risultati: l'esito sta sul messaggio", "studio/risultati/p1", async (p) => { await scrivi(p, "esito1", "Un gelato"); await at(p, 900); ok(/Un gelato/.test(await slide(p)), "slide"); ok((await W(p)).at(-1)[3].resolution === "Un gelato", "messaggio"); }],
  ["sondaggio: le percentuali si toccano", "studio/storia/m5", async (p) => {
    ok(/Bovisa/.test(await slide(p)) && /Da casa/.test(await slide(p)), "risposte"); await v(p, "Fai la storia dei risultati").click(); await at(p, 700); await scrivi(p, "voti2", "62"); await at(p, 900); ok(/62%/.test(await slide(p)), "percentuale"); ok((await W(p)).at(-1)[3].slideTesti.voti2 === 62, "non salvata");
  }],
  ["da zero: la bozza resta, si ricomincia e si annulla", C, async (p) => {
    await nuovo(p, /^Divulgativo/); await v(p, "+ Testo").click(); await at(p, 200); await p.locator("textarea:focus").fill("Aule aperte la notte"); await at(p, 900); await p.reload(); await at(p, 1500); ok(/Aule aperte/.test(await slide(p)), "bozza persa");
    await v(p, "Ricomincia").click(); await at(p, 300); ok(!/Aule aperte/.test(await slide(p)), "non svuota"); await v(p, "Annulla").click(); await at(p, 300); ok(/Aule aperte/.test(await slide(p)), "annulla");
    await v(p, "Torna al carosello").click(); await at(p, 600);
  }],
  ["da zero: carosello a mano", "studio/nuovo/spotted-carosello", async (p) => {
    await scrivi(p, "messaggio", "Uno"); await v(p, "Aggiungi slide").click(); await at(p, 300); await scrivi(p, "messaggio", "Due"); ok(/Due/.test(await slide(p)), "due"); await v(p, "In copertina").click(); await at(p, 300); ok(/Due/.test(await slide(p)) && /Copertina/.test(await testo(p)), "ordine"); await v(p, "Rimuovi").click(); await at(p, 300); ok(/Uno/.test(await slide(p)), "rimuovi");
  }],
  ["una foto dal computer", "studio/nuovo/divulgativo", async (p) => {
    const [s] = await Promise.all([p.waitForEvent("filechooser"), v(p, "+ Immagine").click()]); await s.setFiles("public/studio/bersaglio.png"); await at(p, 600); ok((await palco(p).locator("img[src^=data]").count()) === 1, "non c'e'"); await v(p, "Rimuovi immagine").click(); await at(p, 200); ok((await palco(p).locator("img[src^=data]").count()) === 0, "resta");
  }],
  ["i due strumenti in fondo a «Nuovo»", C, async (p) => { for (const t of ["Carosello coi tuoi sfondi", "Storie coi tuoi sfondi"]) { await nuovo(p, t); await at(p, 900); ok((await testo(p)).includes(t), t); await v(p, "Torna ai messaggi").click(); await at(p, 500); if (p.__s === "telefono") { await p.locator("[data-carosello]").click(); await at(p, 600); } } }],
  ["Indietro chiude il palco, non la dashboard", "messages", async (p) => {
    if (p.__s !== "telefono") return;
    await p.locator("[data-carosello]").click(); await at(p, 600); ok((await p.locator("[data-palco]").count()) === 1, "non si apre"); await p.goBack(); await at(p, 500); ok((await p.locator("[data-palco]").count()) === 0 && p.url().endsWith("#messages"), p.url());
    await p.locator("[data-carosello]").click(); await at(p, 500); await v(p, "Torna ai messaggi").click(); await at(p, 500); ok((await p.locator("[data-palco]").count()) === 0, "la freccia non chiude");
  }],
  ["niente di scelto: dice cosa fare", C, async (p) => ok(/è vuoto. Scegli un messaggio/.test(await testo(p)), "vuoto"), "?vuoto"],
  ["il database rifiuta: si dice, e il testo resta", C, async (p) => { await guarda(p, 0); await scrivi(p, "dove", "Aula X"); await at(p, 1000); ok(/Non sono riuscito a salvare/.test(await testo(p)) && /Aula X/.test(await slide(p)), "zitto, o testo buttato"); }, "?guasto"],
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
