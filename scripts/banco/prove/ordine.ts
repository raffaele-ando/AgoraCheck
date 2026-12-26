/*
 * Il progetto resta in ordine: niente file, funzioni o pacchetti che non usa
 * nessuno, e ogni cartella dipende solo da quelle giuste.
 *
 *   npx tsx scripts/banco/prove/ordine.ts
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import ts from "typescript";

const elenco = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? elenco(`${d}/${e.name}`) : [`${d}/${e.name}`],
  );
const sorgenti = [
  ...elenco("src"),
  ...elenco("scripts"),
  ...elenco("cloudflare"),
  "server.ts",
  "vite.config.ts",
  "vite.banco.config.ts",
];
const codice = sorgenti.filter((f) => /\.tsx?$/.test(f) && !/\.d\.ts$/.test(f));
const errori: string[] = [];

/** Da qui parte il sito, o li chiama uno strumento per nome. */
const INIZI =
  /^(src\/main\.tsx|src\/video\/remotion\.tsx|src\/marchio\/copertura\.ts|src\/orbite\/(apertura|scena)\.ts|server\.ts|vite.*|cloudflare\/.*|scripts\/.*|.*\.test\.ts)$/;
/** La dashboard precedente e' congelata; dove si riconoscono i dispositivi un errore costerebbe caro. */
const FERMI = /^src\/(classica|bacheca|dispositivi)\//;
/** Pacchetti che si usano da riga di comando, o che servono solo ai tipi. */
const STRUMENTI = /^(@types\/|@remotion\/cli$|prettier$|typescript$|tsx$)/;
/** Chi sta sotto non sa niente di chi lo mostra. */
const SCHERMATE = ["bacheca", "dashboard", "classica", "sfondi", "video", "orbite"];
const VIETATO: Record<string, string[]> = {
  messaggi: SCHERMATE,
  dati: SCHERMATE,
  dispositivi: SCHERMATE,
  componenti: SCHERMATE,
  marchio: SCHERMATE,
  studio: SCHERMATE,
  bacheca: ["dashboard", "classica", "sfondi", "video", "orbite", "componenti", "studio"],
};

const alberi = new Map(
  codice.map((f) => [
    f,
    ts.createSourceFile(
      f,
      readFileSync(f, "utf8"),
      ts.ScriptTarget.Latest,
      true,
      f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
    ),
  ]),
);
const nomi = new Map<string, Map<string, number>>();
const usati = new Set<string>();
const pacchetti = new Set<string>();
const tutti = new Set(sorgenti);
for (const [f, s] of alberi) {
  const conta = new Map<string, number>();
  const chiama = (testo: string) => {
    if (!testo.startsWith(".")) {
      pacchetti.add(
        testo
          .split("/")
          .slice(0, testo.startsWith("@") ? 2 : 1)
          .join("/"),
      );
      return;
    }
    const base = join(dirname(f), testo);
    const file = [base, `${base}.ts`, `${base}.tsx`, `${base}/index.ts`].find((x) => tutti.has(x));
    if (!file) return;
    usati.add(file);
    const [da, a] = [f, file].map((x) => x.match(/^src\/(\w+)\//)?.[1]);
    if (da && a && VIETATO[da]?.includes(a)) errori.push(`${f} dipende da ${a}/: ${da}/ non deve saperne niente`);
  };
  const visita = (n: ts.Node): void => {
    if (ts.isIdentifier(n)) conta.set(n.text, (conta.get(n.text) ?? 0) + 1);
    if (
      (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) &&
      n.moduleSpecifier &&
      ts.isStringLiteral(n.moduleSpecifier)
    )
      chiama(n.moduleSpecifier.text);
    if (
      ts.isCallExpression(n) &&
      n.expression.kind === ts.SyntaxKind.ImportKeyword &&
      ts.isStringLiteralLike(n.arguments[0]!)
    )
      chiama(n.arguments[0].text);
    ts.forEachChild(n, visita);
  };
  visita(s);
  nomi.set(f, conta);
}
for (const f of sorgenti.filter((x) => x.endsWith(".css")))
  for (const m of readFileSync(f, "utf8").matchAll(/@import (?:url\()?["'](\.[^"']+)/g))
    usati.add(join(dirname(f), m[1]!));
for (const f of sorgenti)
  if (/^src\/.*\.(tsx?|css)$/.test(f) && !INIZI.test(f) && !usati.has(f) && f !== "src/index.css")
    errori.push(`${f} non lo usa niente`);

for (const [f, s] of alberi) {
  if (!f.startsWith("src/") || FERMI.test(f) || INIZI.test(f)) continue;
  for (const x of s.statements) {
    const segni = ts.canHaveModifiers(x) ? ts.getModifiers(x) : undefined;
    if (
      !segni?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ||
      segni.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)
    )
      continue;
    const suoi = ts.isVariableStatement(x)
      ? x.declarationList.declarations.map((d) => d.name.getText())
      : "name" in x && x.name
        ? [(x.name as ts.Identifier).text]
        : [];
    for (const n of suoi)
      if (![...nomi].some(([g, c]) => g !== f && c.has(n)))
        errori.push(
          `${f} esporta «${n}», ma ${nomi.get(f)!.get(n)! > 1 ? "serve solo li' dentro" : "non lo usa niente"}`,
        );
  }
}

const { dependencies = {}, devDependencies = {} } = JSON.parse(readFileSync("package.json", "utf8")) as Record<
  string,
  Record<string, string>
>;
const css = sorgenti
  .filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(f, "utf8"))
  .join();
for (const p of Object.keys({ ...dependencies, ...devDependencies }))
  if (!pacchetti.has(p) && !STRUMENTI.test(p) && !css.includes(`"${p}"`))
    errori.push(`package.json: «${p}» non lo usa niente`);

// Su Mac e Windows due nomi cosi' sono lo stesso file.
const visti = new Map<string, string>();
for (const f of [...sorgenti, ...elenco("public"), ...elenco("docs")]) {
  const k = f.toLowerCase().replace(/\.tsx?$/, "");
  const altro = visti.get(k);
  if (altro) errori.push(`${f} e ${altro} si confondono: cambia solo una maiuscola o l'estensione`);
  visti.set(k, f);
}
errori.forEach((e) => console.log(`KO  ${e}`));
console.log(`ordine: ${sorgenti.length} file, ${errori.length} fuori posto`);
process.exit(errori.length ? 1 : 0);
