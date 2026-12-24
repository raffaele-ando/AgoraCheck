/*
 * La coerenza: una cosa ha un nome solo e una forma sola, dappertutto.
 *
 *   node scripts/banco/prove/coerenza.mjs [desk|tel] [cartella delle foto] [dark]
 *
 * Il menu diceva «Configurazione» e la pagina «Impostazioni Dashboard»:
 * nessuna prova lo vedeva, perche' ognuna guarda una schermata per volta.
 * Questa le apre tutte, legge ogni parola (anche quelle che si sentono e non
 * si vedono) e le confronta con le regole di `pezzi/parole.tsx`.
 */
import { createRequire } from "module";
import { writeFileSync } from "fs";
import { SCHERMATE } from "./schermate.mjs";
const { chromium } = createRequire("/")("playwright");
const [, , dove = "desk", foto, tema = "light"] = process.argv;
const LARGO = { desk: 1440, tel: 390, stretto: 320, tablet: 820, medio: 1180 }[dove];
const tocco = LARGO < 1200;
const U = "http://localhost:4188/scripts/banco/index.html";

const VIETATE = [
  /Configurazione|Config\.|Dashboard Limitata|Editor Template|Riepilogo Template|Stato Template/,
  /Avvistament|Effettuati|Identità Unificate|Macro|mega-profilo|Profilo Aggregato|Sconosciut[oa]\b(?! del treno)|Profilo senza nome/i,
  /\bAccorpa|\bEsporta|\bTogli\b|Stats|Reset Join|Timeline|Info Tecniche|Log Raggr/,
  /\bCover\b|\bBox\b|\bLabel\b|\bDevice\b|\bPreview\b|\bTimings\b|\bStatus\b|\bWhen\b|\bWhere\b|\bWho\b|Asse [XY]|\bcasell[ae]\b/,
  /\bN\/A\b|\bND\b|\bUnknown\b|undefined|\bnull\b|NaN|\[object/,
  /DEFAULT|\bdefault\b|MILANO|TORINO|GENOVA|permission|Firestore/,
  /da leggere|Cosa\/Chi|In-App|irreversibile/,
];
const NOMI = new Set(
  ("Instagram Biblioteca Centrale Architettura Città Studi Golgi Bar Community Gruppo Ricerca Sondaggio Risultati Tutte Non WhatsApp Chrome Safari Firefox Android Windows Mac OS X Agorà AGORÀ Studio Milano Torino Genova Roma Napoli Centro Bovisa PoliMi UniMi Hunimed Bocconi Bicocca " +
    "Cattolica IULM UniSR UniTo PoliTo UniGe IT Marco Bianchi Mario Rossi Luigi Luca Sara B. P. M. M.B. J K E C S Esc Invio IP GPU CPU RAM PDF Google Crema Inchiostro POLIMI SPOTTED POSTED Prova Leonardo Trifoglio Spotted").split(" "),
);
const DATA = /\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b|\b\d{1,2} (gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic) (\d{4} )?\d{1,2}:\d\d/;

function giudica(t, tipo) {
  const e = [];
  for (const r of VIETATE) if (r.test(t)) e.push(`parola fuori dal glossario «${t.match(r)[0]}»`);
  if (/\.\.\./.test(t)) e.push("tre punti al posto di …");
  if (/"/.test(t)) e.push("virgolette diritte");
  if (DATA.test(t)) e.push("data in un altro formato");
  if (/\b1 (?:messaggi|dispositivi|profili|risultati|selezionati|visite|sfondi|schede)\b/.test(t)) e.push("plurale sbagliato");
  if (/[aeiou]'(?=[\s.,]|$)/.test(t) && !/po'/.test(t)) e.push("apostrofo al posto dell'accento");
  if (t.length < 70) {
    const parole = t.split(/\s+/);
    const alte = parole.filter((w, i) => i > 0 && /^[A-ZÀ-Ù][a-zà-ù]/.test(w) && !/[.:·?!«]$/.test(parole[i - 1]) && !/^[·—«]$/.test(parole[i - 1]) && !NOMI.has(w.replace(/[.,;:)?»]+$/, "")));
    if (alte.length) e.push(`maiuscola di troppo: ${alte.join(", ")}`);
  }
  if (/^[a-zà-ù]/.test(t) && !/^(iOS|iPadOS|macOS|https)/.test(t) && ["button", "h1", "h2", "h3", "label", "th"].includes(tipo)) e.push("comincia minuscola");
  return e;
}

/** Tutto cio' che si legge o si ascolta, tranne quello che scrivono gli utenti. */
const leggi = () => {
  const fuori = "[data-testo], [data-tela], pre, code, script, style, option[value=''], textarea, .font-mono, [aria-hidden=true], [style*='scale(']";
  const out = [];
  const dentro = document.querySelectorAll('[role="dialog"]');
  const radici = dentro.length ? [dentro[dentro.length - 1]] : [document.body];
  for (const r of radici) {
    const w = document.createTreeWalker(r, NodeFilter.SHOW_ELEMENT);
    for (let n = r; n; n = w.nextNode()) {
      if (n.closest(fuori) || !n.checkVisibility?.({ visibilityProperty: true })) continue;
      const proprio = [...n.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join("").replace(/\s+/g, " ").trim();
      const tipo = n.closest("button,h1,h2,h3,label,th,dd,time")?.tagName.toLowerCase() ?? n.tagName.toLowerCase();
      // La maiuscola iniziale si chiede al testo intero del comando, non a un suo pezzo.
      const capo = n.matches("button,h1,h2,h3,label,th") && n.innerText?.trim().startsWith(proprio) ? tipo : "testo";
      if (proprio && tipo !== "dd") out.push([proprio, capo]);
      for (const a of ["aria-label", "title", "placeholder", "alt"]) {
        const x = n.getAttribute(a);
        if (x && tipo !== "dd") out.push([x.replace(/\s+/g, " "), a]);
      }
    }
  }
  return out;
};

/** Le forme: misure che devono venire da una scala, non dal caso. */
const forme = (tocco) => {
  const e = [];
  const radice = [...document.querySelectorAll('[role="dialog"]')].at(-1) ?? document.body;
  const scala = { raggi: [0, 4, 6, 8, 12, 16], corpi: [11, 12, 13, 15, 16, 19, 26, 44] };
  for (const n of radice.querySelectorAll("*")) {
    if (n.closest("[data-tela], svg, [aria-hidden=true], [style*='scale('], header h1") || !n.checkVisibility?.()) continue;
    const s = getComputedStyle(n), q = n.getBoundingClientRect();
    if (!q.width || !q.height) continue;
    const chi = `${n.tagName.toLowerCase()} «${(n.innerText || n.getAttribute("aria-label") || "").trim().slice(0, 30)}»`;
    const r = parseFloat(s.borderTopLeftRadius);
    if (r < 100 && !scala.raggi.includes(r) && !["INPUT", "HTML"].includes(n.tagName)) e.push(`raggio ${r}: ${chi}`);
    if ([...n.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim())) {
      const c = parseFloat(s.fontSize);
      if (!scala.corpi.includes(c)) e.push(`corpo ${c}: ${chi}`);
      if (c === 11 && innerWidth >= 360 && !n.closest("nav.fixed")) e.push(`corpo 11: ${chi}`);
    }
    if (n.matches("button, a[href], select, input:not([type=checkbox]):not([type=range]):not([type=file])") && !n.matches("[class*='after:-inset'], h3 button, .font-mono")) {
      if (tocco && q.height < 43.5) e.push(`bersaglio alto ${Math.round(q.height)}: ${chi}`);
    }
    if (n.matches("button:not([class*='after:-inset'])") && !n.closest("article") && n.scrollWidth > n.clientWidth + 2) e.push(`testo tagliato: ${chi}`);
  }
  if (document.documentElement.scrollWidth > innerWidth) e.push(`la pagina esce di ${document.documentElement.scrollWidth - innerWidth} pixel`);
  return [...new Set(e)];
};

const b = await chromium.launch();
const errori = new Map();
const testi = new Set();
const segna = (k, dove) => errori.set(k, [...(errori.get(k) ?? []), dove]);
const coda = [...SCHERMATE];
const titoli = {};
const giro = async () => {
  while (coda.length) {
    const [scheda, nome, vai, q = ""] = coda.shift();
    const c = await b.newContext({ viewport: { width: LARGO, height: tocco && LARGO < 800 ? 844 : 900 }, hasTouch: tocco, isMobile: LARGO < 800, deviceScaleFactor: 1 });
    await c.addInitScript((t) => { localStorage.setItem("theme", t); localStorage.setItem("agora_theme", t); }, tema);
    const p = await c.newPage();
    p.setDefaultTimeout(5000);
    p.on("pageerror", (e) => segna(`errore in pagina: ${e.message.slice(0, 120)}`, nome));
    await p.goto(`${U}${q}#${scheda}`);
    await p.waitForTimeout(1300);
    if (!nome.includes("-")) {
      titoli[nome] = await p.evaluate(() => {
        const h = [...document.querySelectorAll("h1")].filter((x) => x.checkVisibility() && !x.closest("header, [aria-hidden=true]")).map((x) => [x.innerText.trim(), Math.round(x.getBoundingClientRect().top)]);
        const m = [...document.querySelectorAll('header [aria-current="page"], nav.fixed [aria-current="page"]')].filter((x) => x.checkVisibility()).map((x) => x.innerText.replace(/\d+/g, "").trim());
        return { h, m };
      });
    }
    try { await vai(p); } catch (e) { segna(`non ci arrivo: ${e.message.split("\n")[0].slice(0, 110)}`, nome); }
    await p.waitForTimeout(450);
    for (const [t, tipo] of await p.evaluate(leggi)) {
      testi.add(t);
      for (const x of giudica(t, tipo)) segna(`${x} — ${t.slice(0, 90)}`, nome);
    }
    for (const x of await p.evaluate(forme, tocco)) segna(x, nome);
    if (foto) await p.screenshot({ path: `${foto}/${nome}-${LARGO}-${tema}.png` });
    await c.close();
  }
};
await Promise.all([giro(), giro(), giro(), giro()]);
await b.close();

const cime = new Set();
for (const [nome, { h, m }] of Object.entries(titoli)) {
  if (nome === "account") continue;
  if (h.length !== 1) segna(`${h.length} titoli di pagina`, nome);
  else {
    cime.add(h[0][1]);
    if (m.length && m[0] !== h[0][0]) segna(`il menu dice «${m[0]}», la pagina «${h[0][0]}»`, nome);
  }
}
if (cime.size > 1) segna(`titoli di pagina ad altezze diverse: ${[...cime].join(", ")}`, "tutte");
if (foto) writeFileSync(`${foto}/testi-${LARGO}.txt`, [...testi].sort().join("\n"));
for (const [k, d] of [...errori].sort()) console.log(`KO  ${k}\n      ${[...new Set(d)].slice(0, 5).join(", ")}${new Set(d).size > 5 ? "…" : ""}`);
console.log(`${dove}: ${SCHERMATE.length} schermate, ${testi.size} testi, ${errori.size} incoerenze`);
process.exit(errori.size ? 1 : 0);
