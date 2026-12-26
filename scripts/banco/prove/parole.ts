/*
 * Le parole della dashboard, su ogni schermata: ISO 24495-1, Google, Microsoft,
 * Apple e «Scrivere chiaro» ridotti a cio' che una macchina sa riconoscere.
 *
 *   npx tsx scripts/banco/prove/parole.ts
 *
 * Guarda due volte: cio' che si vede (testo, nomi per chi non vede, esempi nei
 * campi) e le frasi nel codice, perche' un errore raro non compare in nessuna
 * schermata. I messaggi degli studenti e le slide non contano: non sono nostri.
 */
import { readdirSync, readFileSync } from "node:fs";
import ts from "typescript";
import { accendi, apri } from "./banco";
import { SCHERMATE } from "./schermate";

const REGOLE: [regola: string, cosa: RegExp][] = [
  [
    "il sito parla di se'",
    /\b(non (sono riuscit|riesco|trovo|la trovo)|mi lascia|scelgo io|sappiamo|pubblichiamo|carico (i|la|le)\b|creo (il|l'))/i,
  ],
  ["punto esclamativo", /[a-zà-ù]!/i],
  ["puntini a mano", /\.\.\.|…\s*…/],
  ["abbreviazione", /\b(es|ecc|max|min|info|config|opz)\.?:/i],
  [
    "gergo",
    /\b(iframe|popup|login|firebase|template|editor|cover|widget|favicon|brandmark|canvas|layout preview|core cpu|device|admin|username|tag)\b/i,
  ],
  ["interiezione", /\b(ops|oops|attenzione|per favore|mi dispiace)\b/i],
  ["inglese salvato", /\b(unknown|not supported|blocked|timeout)\b/i],
  [
    "maiuscole a ogni parola",
    /^[A-Z][a-zà-ù]+ (?!(Instagram|WhatsApp|Agor|Safari|Chrome|Google|Leonardo|Milano|Genova|Torino|Studi|Centrale))[A-Z][a-zà-ù]+( [A-Z][a-zà-ù]+)*$/,
  ],
  [
    "parola sostituita",
    /segna(to)? pubblicat|l'ho pubblicat|è uscito|uscito il|raggruppa|staccat|coi tuoi|\bcarosello\b|togli il logo|leggi i più vecchi/i,
  ],
];
/** Un esempio, un nome salvato cosi' nel database, una risposta in inglese da tradurre, la voce del marchio. */
const NOSTRE = [
  "Napoli Centro",
  "Not Supported",
  "Logo Principale (Piattaforma Base)",
  "Favicon (Icona scheda browser)",
  "Brandmark Agorà (Quadrato)",
  "Inviaci il tuo spotted!",
];
const guai = new Map<string, Set<string>>();
const guarda = (testo: string, dove: string) => {
  if (NOSTRE.includes(testo)) return;
  for (const [regola, cosa] of REGOLE)
    if (cosa.test(testo)) {
      const k = `${regola}: «${testo.slice(0, 90)}»`;
      guai.set(k, (guai.get(k) ?? new Set()).add(dove));
    }
};

/** Nel codice: le stringhe e i testi veri, letti dal compilatore. Fuori classi, console e chiavi. */
const file = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? file(`${d}/${e.name}`) : /\.tsx?$/.test(e.name) ? [`${d}/${e.name}`] : [],
  );
const NON_SI_LEGGE = /^(className|kind|classico|style|accept|rel|href|key|id)$/;
for (const f of file("src/dashboard")) {
  const codice = ts.createSourceFile(
    f,
    readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const visita = (n: ts.Node): void => {
    if (ts.isImportDeclaration(n) || ts.isTypeNode(n)) return;
    if (ts.isJsxAttribute(n) && NON_SI_LEGGE.test(n.name.getText())) return;
    if (ts.isPropertyAssignment(n) && NON_SI_LEGGE.test(n.name.getText())) return;
    if (ts.isCallExpression(n) && /^console\.|\.includes$/.test(n.expression.getText())) return;
    const testo =
      ts.isJsxText(n) || ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)
        ? n.text
        : ts.isTemplateExpression(n)
          ? n.head.text + n.templateSpans.map((x) => `0${x.literal.text}`).join("")
          : "";
    const t = testo.replace(/\s+/g, " ").trim();
    if (/[a-zà-ù] [a-zà-ù0«]/i.test(t))
      guarda(t, `${f}:${codice.getLineAndCharacterOfPosition(n.getStart()).line + 1}`);
    ts.forEachChild(n, visita);
  };
  visita(codice);
}

/** Nella pagina: ogni nodo di testo e ogni nome, fuori da cio' che ha scritto uno studente. */
const leggi = () => {
  const suoi =
    ".a-capo, .quattro-righe, .testo, .testone, .lettura, .fogli, .mini, [data-slide], [data-tocca], [aria-hidden=true], .una-riga, .testi, dd, option, svg, mark, .ritocca .campo";
  const l: string[] = [];
  const w = document.createTreeWalker(document.querySelector(".ds")!, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode())
    if (n.textContent?.trim() && !n.parentElement!.closest(suoi) && n.parentElement!.checkVisibility())
      l.push(n.textContent.trim());
  for (const e of document.querySelectorAll(".ds [aria-label], .ds [placeholder], .ds [title]"))
    for (const a of ["aria-label", "placeholder", "title"]) {
      const v = e.getAttribute(a);
      if (v && e.checkVisibility() && !/^Apri: /.test(v) && !e.closest("dd, [data-persona], .confronto, .ritocca"))
        l.push(v);
    }
  return l;
};
const browser = await accendi();
// I due strumenti da finire hanno la loro grafica, ma le parole sono queste.
const coda: typeof SCHERMATE = [
  ...SCHERMATE,
  ["sfondi-post", "carousel", undefined, "?molti"],
  ["sfondi-storie", "story_template"],
];
let viste = 0;
await Promise.all(
  Array.from({ length: 8 }, async () => {
    for (let x = coda.shift(); x; x = coda.shift()) {
      const [nome, dove, passo, cerca] = x;
      const p = await apri(browser, "computer", dove, cerca);
      try {
        await passo?.(p);
        await p.waitForTimeout(400);
        for (const t of new Set(await p.evaluate(leggi))) guarda(t, nome);
        viste++;
      } catch (e) {
        guai.set(`non ci arrivo: ${(e as Error).message.replace(/\s+/g, " ").slice(0, 140)}`, new Set([nome]));
      }
      await p.context().close();
    }
  }),
);
await browser.close();
for (const [k, d] of [...guai].sort()) console.log(`KO  ${k}  [${[...d].slice(0, 3).join(", ")}]`);
console.log(`parole: ${viste} schermate, ${guai.size} da correggere`);
process.exit(guai.size ? 1 : 0);
