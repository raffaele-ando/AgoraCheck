/*
 * Cio' che tutte le prove hanno in comune.
 *
 *   npx vite build --config vite.banco.config.ts
 *   npx vite preview --config vite.banco.config.ts --port 4188
 *   npx tsx scripts/banco/prove/messaggi.ts [computer|tablet|telefono]
 *
 * Il banco e' la dashboard vera col database finto. Nell'indirizzo: ?vuoto
 * ?molti ?lento ?guasto (non salva) ?bloccato (non risponde) ?limitato (accesso
 * di chi non e' il capo) ?lunghi (testi e nomi difficili). Playwright non e' una dipendenza: si usa quello
 * installato sulla macchina.
 */
import { createRequire } from "node:module";
import type { Browser, Locator, Page, Schermo } from "playwright";

const { chromium } = createRequire("/")("playwright") as typeof import("playwright");
export type { Locator, Page };
export const INDIRIZZO = "http://localhost:4188/scripts/banco/index.html";
/** L'ora dei dati finti: «oggi» resta oggi. */
export const ORA = new Date("2026-09-18T21:30:00");
export const SCHERMI = {
  computer: { viewport: { width: 1440, height: 900 } },
  medio: { viewport: { width: 1180, height: 820 }, hasTouch: true },
  tablet: { viewport: { width: 820, height: 1180 }, hasTouch: true },
  telefono: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  grande: { viewport: { width: 430, height: 932 }, isMobile: true, hasTouch: true },
  orizzontale: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true },
  /** Il telefono con la tastiera aperta: resta meta' schermo. */
  tastiera: { viewport: { width: 390, height: 480 }, isMobile: true, hasTouch: true },
  piccolo: { viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true },
} satisfies Record<string, Schermo>;
export type NomeSchermo = keyof typeof SCHERMI;

export const accendi = (): Promise<Browser> => chromium.launch();
export async function apri(b: Browser, s: NomeSchermo, hash: string, cerca = "", tema = "light"): Promise<Page> {
  const c = await b.newContext({
    ...SCHERMI[s],
    permissions: ["clipboard-read", "clipboard-write"],
    acceptDownloads: true,
  });
  await c.addInitScript((t: string) => {
    if (!localStorage.getItem("theme")) localStorage.setItem("theme", t);
  }, tema);
  // tsx lascia questo aiuto nelle funzioni che girano nella pagina.
  await c.addInitScript({ content: "globalThis.__name = (f) => f" });
  const p = await c.newPage();
  await p.clock.install({ time: ORA });
  p.setDefaultTimeout(5000);
  await p.goto(`${INDIRIZZO}${cerca}#${hash}`);
  await p.locator(".barra").waitFor({ timeout: 15000 });
  await p.waitForTimeout(900);
  return p;
}

export type Scrittura = [operazione: string, raccolta: string, id: string, dati: Record<string, unknown> | undefined];
export const scritture = (p: Page, raccolta = "messages") =>
  p.evaluate(
    (r: string) => (globalThis as unknown as { __scritture: Scrittura[] }).__scritture.filter((x) => x[1] === r),
    raccolta,
  );
export const ultima = async (p: Page, raccolta?: string) => (await scritture(p, raccolta)).at(-1)?.[3] ?? {};
export const ok = (c: unknown, m: string) => {
  if (!c) throw new Error(m);
};
export const at = (p: Page, ms = 450) => p.waitForTimeout(ms);
/** Un comando in vista, col suo nome. */
export const b = (p: Page | Locator, name: string | RegExp) =>
  p
    .getByRole("button", { name, exact: typeof name === "string" })
    .filter({ visible: true })
    .first();
export const linguetta = (p: Page, name: string | RegExp) =>
  p.getByRole("tab", { name }).filter({ visible: true }).first();
export const menu = (p: Page, name: string | RegExp) => p.locator(".barra").getByRole("button", { name }).click();
export const testo = (p: Page) => p.evaluate(() => document.body.innerText);
export const foglio = (p: Page) => p.getByRole("dialog").last();

export type Prova = [nome: string, dove: string, fai: (p: Page, s: NomeSchermo) => Promise<unknown>, cerca?: string];
export async function prova(cosa: string, prove: Prova[], schermi: NomeSchermo[] = ["computer", "tablet", "telefono"]) {
  const solo = process.argv[2];
  const quali = schermi.filter((s) => !solo || s === solo);
  const browser = await accendi();
  const coda = quali.flatMap((s) => prove.map((x) => ({ s, x })));
  const tutte = coda.length;
  let male = 0;
  const lavora = async () => {
    for (let c = coda.shift(); c; c = coda.shift()) {
      const {
        s,
        x: [nome, dove, fai, cerca],
      } = c;
      const errori: string[] = [];
      let p: Page | undefined;
      try {
        p = await apri(browser, s, dove, cerca);
        p.on("pageerror", (e) => errori.push(`errore in pagina: ${e.message}`));
        p.on("dialog", (d) => {
          errori.push(`finestra del browser: ${d.message()}`);
          void d.dismiss();
        });
        await fai(p, s);
      } catch (e) {
        errori.push((e as Error).message.replace(/\s+/g, " ").slice(0, 260));
      }
      if (errori.length) {
        male++;
        console.log(`KO  ${s} | ${nome} | ${errori[0]}`);
      }
      await p?.context().close();
    }
  };
  await Promise.all(Array.from({ length: 5 }, lavora));
  await browser.close();
  console.log(`${cosa}: ${tutte - male} su ${tutte}`);
  process.exit(male ? 1 : 0);
}
