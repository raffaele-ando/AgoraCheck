/*
 * I nomi che non si possono cambiare.
 *
 * Il codice si puo' spostare e riscrivere; questi nomi no, perche' stanno gia'
 * da qualche altra parte: nel database, nelle copie di sicurezza, nella memoria
 * dei browser, nei link condivisi. La prova li ricava dal codice e li confronta
 * con l'elenco in `contratto.json`.
 *
 *   npx tsx scripts/banco/prove/contratto.ts            # controlla
 *   npx tsx scripts/banco/prove/contratto.ts --scrivi   # aggiorna l'elenco: solo per un nome NUOVO
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

const radice = process.argv.find((a) => a.startsWith("--in="))?.slice(5) ?? ".";
const ELENCO = new URL("./contratto.json", import.meta.url);
const file = (d: string): string[] =>
  readdirSync(d, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? file(`${d}/${e.name}`)
      : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name)
        ? [`${d}/${e.name}`]
        : [],
  );
const trovati: Record<string, Set<string>> = {
  documenti: new Set(),
  campi: new Set(),
  browser: new Set(),
  indirizzi: new Set(),
  account: new Set(),
};
const forma = (n: ts.Node, costanti: Map<string, string>): string | null => {
  if (ts.isStringLiteralLike(n)) return n.text;
  if (ts.isTemplateExpression(n)) return n.head.text + n.templateSpans.map((s) => `*${s.literal.text}`).join("");
  if (ts.isIdentifier(n)) return costanti.get(n.text) ?? "*";
  if (ts.isBinaryExpression(n)) return `${forma(n.left, costanti) ?? "*"}${forma(n.right, costanti) ?? "*"}`;
  return "*";
};
/** I nomi dei campi, anche dentro a un oggetto annidato. */
const campi = (n: ts.Node) => {
  if (ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n)) {
    const k = n.name.getText().replace(/["']/g, "");
    if (/^\w+$/.test(k)) trovati.campi!.add(k);
  }
  ts.forEachChild(n, campi);
};

for (const f of file(`${radice}/src`)) {
  const s = ts.createSourceFile(
    f,
    readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  );
  const costanti = new Map<string, string>();
  const raccogli = (n: ts.Node): void => {
    if (ts.isVariableDeclaration(n) && n.initializer && ts.isStringLiteralLike(n.initializer))
      costanti.set(n.name.getText(), n.initializer.text);
    ts.forEachChild(n, raccogli);
  };
  raccogli(s);
  const visita = (n: ts.Node): void => {
    if (ts.isCallExpression(n)) {
      const chi = n.expression.getText(),
        a = n.arguments;
      if (/^(doc|collection)$/.test(chi) && a[0]?.getText() === "db")
        trovati.documenti!.add(
          a
            .slice(1)
            .map((x) => (ts.isSpreadElement(x) ? "*" : forma(x, costanti)))
            .join("/"),
        );
      if (/(local|session)Storage\.(get|set|remove)Item$/.test(chi)) trovati.browser!.add(forma(a[0]!, costanti)!);
      if (/(^|\.)(setDoc|updateDoc|addDoc|set|update)$/.test(chi) && /doc\(|rif|ref|Ref/i.test(a[0]?.getText() ?? ""))
        for (const x of a.slice(1)) campi(x);
      if (/^(suTutti|aggiungi)$/.test(chi)) for (const x of a.slice(1)) campi(x);
    }
    if (
      ts.isVariableDeclaration(n) &&
      n.initializer &&
      /^(payload|dati|ritocco)$/.test(n.name.getText()) &&
      ts.isObjectLiteralExpression(n.initializer)
    )
      campi(n.initializer);
    if (
      ts.isBinaryExpression(n) &&
      n.operatorToken.kind === ts.SyntaxKind.EqualsToken &&
      /^(payload|dati)\.\w+$/.test(n.left.getText())
    )
      trovati.campi!.add(n.left.getText().split(".")[1]!);
    if (
      ts.isVariableDeclaration(n) &&
      n.initializer &&
      /\/(messaggi|flusso)\/messaggi\.ts$/.test(f) &&
      /=>\s*\(\{|SENZA_/.test(n.getText())
    )
      campi(n.initializer);
    if (
      ts.isJsxAttribute(n) &&
      n.name.getText() === "path" &&
      n.initializer &&
      ts.isStringLiteral(n.initializer) &&
      /App\.tsx$/.test(f)
    )
      trovati.indirizzi!.add(n.initializer.text);
    if (
      /(identity|codice)\.ts$/.test(f) &&
      ts.isVariableDeclaration(n) &&
      n.initializer &&
      /KEY|IDB|RELAY_PARAM/.test(n.name.getText())
    )
      for (const m of n.initializer.getText().matchAll(/"([^"]+)"/g)) trovati.browser!.add(m[1]!);
    if (ts.isStringLiteralLike(n) && /^[\w.]+@gmail\.com$/.test(n.text) && !/^(nome|email|tuo)@/.test(n.text))
      trovati.account!.add("amministratore");
    ts.forEachChild(n, visita);
  };
  visita(s);
  if (/indirizzo\.ts$/.test(f))
    for (const m of readFileSync(f, "utf8").matchAll(/"([a-z_]+)"/g)) trovati.indirizzi!.add(`#${m[1]}`);
}
const regole = readFileSync(`${radice}/firestore.rules`, "utf8");
for (const m of regole.matchAll(/match \/(\w+)\//g))
  if (m[1] !== "databases") trovati.documenti!.add(`regole: ${m[1]}`);
const adesso = Object.fromEntries(Object.entries(trovati).map(([k, v]) => [k, [...v].sort()]));
if (process.argv.includes("--scrivi") || !existsSync(ELENCO))
  writeFileSync(ELENCO, `${JSON.stringify(adesso, null, 2)}\n`);
const atteso = JSON.parse(readFileSync(ELENCO, "utf8")) as Record<string, string[]>;
let male = 0;
for (const k of Object.keys(adesso)) {
  for (const x of atteso[k]!.filter((y) => !adesso[k]!.includes(y))) {
    male++;
    console.log(`KO  ${k}: «${x}» non c'e' piu'`);
  }
  for (const x of adesso[k]!.filter((y) => !atteso[k]!.includes(y))) {
    male++;
    console.log(`KO  ${k}: «${x}» e' nuovo. Se e' voluto: --scrivi`);
  }
}
console.log(`contratto: ${Object.values(adesso).flat().length} nomi, ${male} cambiati`);
process.exit(male ? 1 : 0);
