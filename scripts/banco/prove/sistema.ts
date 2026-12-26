/*
 * Il sistema si rispetta: nei fogli di stile della dashboard niente misure o
 * colori scritti a mano, nei componenti niente stili di Tailwind. E in tutto il
 * codice nuovo niente `any`: dove c'e', TypeScript non controlla piu' niente.
 *
 *   npx tsx scripts/banco/prove/sistema.ts
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const file = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((x) => (x.isDirectory() ? file(join(d, x.name)) : [join(d, x.name)]));
const errori: string[] = [];
const segna = (f: string, riga: number, cosa: string) => errori.push(`${f}:${riga} ${cosa}`);
/** Multipli di 4, piu' 1–3 per i fili e gli allineamenti. */
const PASSO = (n: number) => n % 4 === 0 || n <= 3 || n === 6 || n === 10 || n === 330;

/** L'ingresso serve a tutte e due le dashboard, e ha la grafica della bacheca. */
const INGRESSO = /dashboard\/(Accesso|Scelta)\./;
for (const f of [...file("src/componenti"), ...file("src/dashboard")].filter((x) => !INGRESSO.test(x))) {
  const righe = readFileSync(f, "utf8").split("\n");
  if (f.endsWith(".css") && !f.endsWith("valori.css"))
    righe.forEach((r, i) => {
      if (/^\s*(\*|\/\*)/.test(r)) return;
      for (const m of r.matchAll(/(font-size|font-weight): ([^;]+);/g))
        if (!m[2]!.startsWith("var(--")) segna(f, i + 1, `${m[1]}: ${m[2]}`);
      // Il bianco delle carte nell'arancione e la crema della slide non cambiano col tema.
      for (const m of r.matchAll(/#[0-9a-f]{3,8}\b/gi))
        if (!["#ffffff", "#f4ead9"].includes(m[0].toLowerCase())) segna(f, i + 1, `colore ${m[0]}`);
      for (const m of r.matchAll(/border-radius: ([^;]+);/g))
        if (!/^(var\(--r\d\)( var\(--r\d\)| 0)*|0|4px( 4px 0 0)?|8px|16px|28px|inherit|0 var.*)$/.test(m[1]!))
          segna(f, i + 1, `angolo ${m[1]}`);
      for (const m of r.matchAll(/(?:padding|margin|gap)[a-z-]*: ([^;]+);/g))
        for (const n of m[1]!.matchAll(/(?<![\w.-])(\d+)px/g))
          if (!PASSO(Number(n[1]))) segna(f, i + 1, `spazio ${n[1]}px`);
    });
  if (/\.tsx?$/.test(f))
    righe.forEach((r, i) => {
      const c = r.match(/className="([^"]*)"/)?.[1];
      if (
        c &&
        /\b(text-(sm|lg|\[|gray|white)|bg-(gray|white|indigo)|rounded-|p[xy]?-\d|m[tblrxy]?-\d|dark:|next:|flex-1)/.test(
          c,
        )
      )
        segna(f, i + 1, `classe fuori dal sistema «${c}»`);
      // I pezzi che si ripetono hanno un componente: Riga, Avanti, Riquadro, Blocco, CartaVuota.
      const amano =
        /src\/dashboard/.test(f) &&
        r.match(/className=[{"`]+(riga|avanti|scheda modulo|blocco|copertina altra)["` ]/)?.[1];
      if (amano) segna(f, i + 1, `«${amano}» scritta a mano: c'e' un componente in src/componenti/Righe.tsx`);
      if (/sfondi\/Icone|react-icons/.test(r)) segna(f, i + 1, "icona di un'altra famiglia");
    });
}
/**
 * Restano fuori la dashboard precedente coi suoi pannelli, che e' congelata, e
 * il riconoscimento dei dispositivi: li' un errore renderebbe nuove le persone
 * gia' riconosciute.
 */
const FERMI = /src\/classica\/|src\/bacheca\/|dispositivi\/codice\.|\.test\.|prove\/sistema/;
for (const f of [...file("src"), ...file("scripts"), ...file("cloudflare"), "server.ts", "vite.config.ts"].filter(
  (x) => /\.tsx?$/.test(x) && !FERMI.test(x),
))
  readFileSync(f, "utf8")
    .split("\n")
    .forEach((r, i) => /:\s*any\b|\bas any\b|<any>/.test(r) && segna(f, i + 1, "any"));
// Gli stili che si scaricano solo con la loro pagina non bastano a chi li usa altrove.
const dentro = (f: string) => new Set([...readFileSync(f, "utf8").matchAll(/\.([a-z][a-z0-9-]*)/g)].map((m) => m[1]!));
const css = file("src").filter((f) => /src\/(componenti|dashboard)\/.*\.css$/.test(f));
const tardi = (f: string) => /\/(statistiche|impostazioni)\//.test(f);
const subito = new Set(css.filter((f) => !tardi(f)).flatMap((f) => [...dentro(f)]));
const dopo = new Map(css.filter(tardi).map((f) => [f.split("/").at(-2)!, dentro(f)]));
for (const f of file("src/dashboard").filter((x) => x.endsWith(".tsx") && !INGRESSO.test(x)))
  for (const m of readFileSync(f, "utf8").matchAll(/className="([^"]+)"/g))
    for (const c of m[1]!.split(/\s+/))
      if (!subito.has(c) && !dopo.get(f.split("/").at(-2)!)?.has(c) && !/^(ac-next|w-|h-|home$)/.test(c))
        errori.push(`${f} la classe «${c}» non ha uno stile che arrivi in tempo`);
errori.forEach((e) => console.log(`KO  ${e}`));
console.log(`sistema: ${errori.length} valori fuori`);
process.exit(errori.length ? 1 : 0);
