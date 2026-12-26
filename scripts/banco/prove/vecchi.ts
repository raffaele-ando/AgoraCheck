/*
 * Una copia di sicurezza vecchia, appena ripristinata: la dashboard deve
 * mostrare le stesse cose che mostra coi nomi di oggi.
 *
 *   npx tsx scripts/banco/prove/vecchi.ts [computer|tablet|telefono]
 */
import { accendi, apri, at, b, foglio, linguetta, menu, ok, prova, scritture, type Page } from "./banco";

type Passo = (p: Page) => Promise<unknown>;
const tutte: Passo = async (p) => {
  await linguetta(p, /^Tutte/).click();
  await at(p, 300);
};
const primo: Passo = async (p) => {
  await tutte(p);
  await p.locator("[data-persona]").first().click();
  await at(p);
};
const scheda =
  (n: string): Passo =>
  async (p) => {
    await primo(p);
    await linguetta(p, n).click();
    await at(p, 300);
  };
const DOVE: [nome: string, hash: string, passo?: Passo][] = [
  ["persone", "profiles", tutte],
  ["dubbi", "profiles"],
  ["i dispositivi di una persona", "profiles", scheda("Dispositivi")],
  ["perche' sono uniti", "profiles", scheda("Perché sono uniti")],
  ["i suoi dati tecnici", "profiles", scheda("Dati tecnici")],
  [
    "i dati tecnici di un messaggio",
    "messages?m=x1",
    async (p) => {
      await foglio(p).locator("summary").click();
    },
  ],
  ["statistiche", "analytics"],
  ["home", "home"],
  ["i post", "post"],
];
const leggi = async (p: Page, passo?: Passo) => {
  await passo?.(p);
  await at(p, 500);
  return p.evaluate(() => document.querySelector(".ds")!.textContent!);
};

const browser = await accendi();
let uguali = 0;
const coda = [...DOVE];
await Promise.all(
  Array.from({ length: 3 }, async () => {
    for (let x = coda.shift(); x; x = coda.shift()) {
      const [nome, hash, passo] = x;
      const [oggi, prima] = await Promise.all(
        ["?tecnici", "?vecchi"].map(async (q) => {
          const p = await apri(browser, "computer", hash, q);
          const t = await leggi(p, passo);
          await p.context().close();
          return t;
        }),
      );
      if (oggi === prima && oggi!.length > 80) uguali++;
      else {
        let i = 0;
        while (oggi![i] === prima![i]) i++;
        console.log(`KO  ${nome} | oggi «${oggi!.slice(i, i + 60)}» | prima «${prima!.slice(i, i + 60)}»`);
      }
    }
  }),
);
await browser.close();
console.log(`copia vecchia: ${uguali} schermate uguali su ${DOVE.length}`);

await prova("copia vecchia", [
  [
    "leggere non scrive niente",
    "profiles",
    async (p) => {
      await primo(p);
      await menu(p, /^Home/).catch(() => {});
      await at(p, 1500);
      const w = (await scritture(p, "messages")).length + (await scritture(p, "visits")).length;
      ok(!w, `${w} scritture`);
    },
    "?vecchi",
  ],
  [
    "separare toglie anche il legame col nome vecchio",
    "profiles",
    async (p) => {
      await tutte(p);
      await p.locator("[data-persona]", { hasText: "Marco" }).first().click();
      await at(p);
      await linguetta(p, "Dispositivi").click();
      await at(p, 200);
      await b(foglio(p), "Separa da questa persona").click();
      await at(p, 700);
      const w = (await scritture(p, "profiles"))
        .map((x) => x[3]!)
        .filter((d) => d.excludeFromAutoGrouping === true)
        .at(-1)!;
      ok(
        w.linkedToProfileId === "«togli»" &&
          w.manualMergeProfileId === "«togli»" &&
          w.isolateFromAutoGrouping === "«togli»",
        JSON.stringify(w),
      );
    },
    "?vecchi",
  ],
]);
if (uguali !== DOVE.length) process.exitCode = 1;
