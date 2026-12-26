/* Ogni schermata, foglio e finestra della dashboard, col modo di arrivarci. */
import { b, foglio, linguetta, type Page } from "./banco";

type Passo = (p: Page) => Promise<unknown>;
const elenco: Passo = (p) => linguetta(p, "Elenco").click();
const tutte: Passo = (p) => linguetta(p, /^Tutte/).click();
const sara: Passo = async (p) => {
  await tutte(p);
  await p.locator("[data-persona]", { hasText: "Sara" }).first().click();
  await p.waitForTimeout(400);
};
const selezione: Passo = async (p) => {
  await elenco(p);
  await b(p, "Seleziona").click();
  for (const i of [0, 1]) await p.locator("[data-carta] .testo").nth(i).click();
};
const evento: Passo = (p) => b(p, "Aggiungi un evento").click();
export const SCHERMATE: [nome: string, dove: string, passo?: Passo, cerca?: string][] = [
  ["home", "home"],
  ["home-vuota", "home", undefined, "?vuoto"],
  ["home-piena", "home", undefined, "?molti"],
  ["uno", "messages"],
  ["uno-vuoto", "messages", undefined, "?vuoto"],
  ["uno-limitato", "messages", undefined, "?limitato"],
  ["uno-ateneo", "messages", (p) => p.locator(".pollici .si").click()],
  ["elenco", "messages", elenco],
  ["elenco-selezione", "messages", selezione],
  [
    "elenco-altro",
    "messages",
    async (p) => {
      await selezione(p);
      await b(p.locator(".scelti"), "Altro").click();
    },
  ],
  [
    "elenco-persona",
    "messages",
    async (p) => {
      await selezione(p);
      await b(p.locator(".scelti"), "Altro").click();
      await p.getByRole("menuitem", { name: "Unisci in una persona" }).click();
    },
  ],
  [
    "elenco-pubblicati",
    "messages",
    async (p) => {
      await elenco(p);
      await linguetta(p, /^Pubblicati/).click();
    },
  ],
  [
    "elenco-niente",
    "messages",
    async (p) => {
      await elenco(p);
      await p.getByLabel("Cerca nei messaggi").fill("zzz");
    },
  ],
  ["foglio", "messages?m=m1"],
  ["foglio-nuovo", "messages?m=x3"],
  ["foglio-pubblicato", "messages?m=p1"],
  [
    "foglio-tecnici",
    "messages?m=m2",
    async (p) => {
      await foglio(p).locator("summary").click();
      await foglio(p)
        .locator(".tecnici")
        .evaluate((e) => e.scrollIntoView());
    },
  ],
  ["foglio-elimina", "messages?m=m2", (p) => b(foglio(p), "Elimina").click()],
  ["post", "post"],
  ["post-vuoto", "post", undefined, "?vuoto"],
  ["post-nuovo", "post", (p) => b(p, "Nuovo post").click()],
  ["post-link", "post", (p) => b(p, "Copia un link").click()],
  ["slide", "post/POLIMI", undefined, "?molti"],
  ["ritocca", "post/POLIMI/ritocca", undefined, "?molti"],
  [
    "ritocca-scrive",
    "post/POLIMI/ritocca",
    (p) => p.locator("[aria-hidden=false] [data-tocca=messaggio]").first().click(),
    "?molti",
  ],
  ["pubblica", "post/POLIMI/pubblica", undefined, "?molti"],
  ["post-niente", "post/IULM"],
  ["uscito", "post/uscito/p1"],
  ["storia", "post/storia/m1"],
  ["risultati", "post/risultati/p1"],
  ["sondaggio", "post/risultati/m5"],
  ["divulgativo", "post/nuovo/divulgativo"],
  ["invito", "post/nuovo/invito"],
  ["dubbi", "profiles"],
  ["persone", "profiles", tutte],
  ["persona", "profiles", sara],
  [
    "persona-dispositivi",
    "profiles",
    async (p) => {
      await sara(p);
      await linguetta(p, "Dispositivi").click();
    },
  ],
  [
    "persona-perche",
    "profiles",
    async (p) => {
      await sara(p);
      await linguetta(p, "Perché sono uniti").click();
    },
  ],
  [
    "persona-tecnici",
    "profiles",
    async (p) => {
      await sara(p);
      await linguetta(p, "Dati tecnici").click();
    },
  ],
  [
    "persona-nome",
    "profiles",
    async (p) => {
      await sara(p);
      await b(foglio(p), "Modifica").click();
    },
  ],
  [
    "persona-unisci",
    "profiles",
    async (p) => {
      await sara(p);
      await b(foglio(p), "Unisci con…").click();
    },
  ],
  ["statistiche", "analytics"],
  ["statistiche-vuote", "analytics", undefined, "?vuoto"],
  ["impostazioni", "settings"],
  ...["loghi", "eventi", "whatsapp", "link", "conteggi", "accessi", "account"].map((x): [string, string] => [
    `imp-${x}`,
    `settings/${x}`,
  ]),
  ["imp-evento", "settings/eventi", evento],
  [
    "imp-non-salvate",
    "settings/eventi",
    async (p) => {
      await evento(p);
      await p
        .locator(".barra")
        .getByRole("button", { name: /Post|Persone/ })
        .first()
        .click();
    },
  ],
  // I momenti di passaggio.
  [
    "avviso",
    "messages",
    async (p) => {
      await b(p, "Salta").click();
      await b(p, "Salta").click();
      await p.locator(".pollici .no").click();
      await p.waitForTimeout(500);
    },
  ],
  [
    "avviso-elenco",
    "messages",
    async (p) => {
      await elenco(p);
      await b(p.locator("[data-carta]").nth(1), "Scarta").click();
      await p.waitForTimeout(400);
    },
  ],
  [
    "avviso-errore",
    "post/POLIMI/ritocca",
    async (p) => {
      await p.locator("[aria-hidden=false] [data-tocca=dove]").first().click();
      await p.locator("textarea:focus, input:focus").fill("Aula X");
      if (await p.locator(".sopra-tastiera").count()) await b(p.locator(".sopra-tastiera"), "Fatto").click();
      await p.waitForTimeout(1100);
    },
    "?guasto",
  ],
  [
    "trascina",
    "messages",
    async (p) => {
      const q = (await p.locator("[data-uno]").boundingBox())!;
      await p.mouse.move(q.x + 200, q.y + 120);
      await p.mouse.down();
      await p.mouse.move(q.x + 110, q.y + 120, { steps: 6 });
    },
  ],
  [
    "scarica",
    "post/POLIMI/pubblica",
    async (p) => {
      await b(p, "Scarica 20 slide").click();
      await p.waitForTimeout(300);
    },
    "?molti",
  ],
  ["carica", "home", undefined, "?bloccato"],
  ["carica-uno", "messages", undefined, "?bloccato"],
  ["bloccata", "home", (p) => p.waitForTimeout(4800), "?bloccato"],
  // Testi e nomi difficili.
  ["lungo-home", "home", undefined, "?lunghi"],
  ["lungo-uno", "messages", undefined, "?lunghi"],
  ["lungo-elenco", "messages", elenco, "?lunghi"],
  ["lungo-foglio", "messages?m=m2", undefined, "?lunghi"],
  [
    "lungo-persona",
    "profiles",
    async (p) => {
      await tutte(p);
      await p.locator("[data-persona]", { hasText: "Quella" }).first().click();
    },
    "?lunghi",
  ],
  ["lungo-persone", "profiles", tutte, "?lunghi"],
  ["lungo-uscito", "post/uscito/p1", undefined, "?lunghi"],
  ["lungo-ritocca", "post/POLIMI/ritocca", undefined, "?lunghi"],
  ["lungo-dubbi", "profiles", undefined, "?lunghi"],
];
