/* Persone: sciogliere un dubbio, trovarne una, dirne il nome. */
import { at, b, foglio, linguetta, menu, ok, prova, scritture, testo, ultima, type Page } from "./banco";

const conta = async (p: Page, n: string) =>
  Number((await linguetta(p, new RegExp(`^${n}`)).innerText()).match(/\d+/)?.[0]);
const tutte = async (p: Page) => {
  await linguetta(p, /^Tutte/).click();
  await at(p, 250);
};
const apri = async (p: Page, nome: string) => {
  await tutte(p);
  await p.locator("[data-persona]", { hasText: nome }).first().click();
  await at(p);
};
/** Le scritture vere, senza i nomi Instagram che si copiano da soli. */
const W = async (p: Page) =>
  (await scritture(p, "profiles")).filter((x) => !(x[3] && Object.keys(x[3]).join() === "customInstagrams"));

void prova("persone", [
  [
    "unire: un tocco, e Annulla",
    "profiles",
    async (p) => {
      ok((await conta(p, "Da verificare")) === 2 && (await conta(p, "Tutte")) === 4, "partenza");
      await b(p, "Unisci").click();
      await at(p, 800);
      ok((await conta(p, "Tutte")) === 3 && (await conta(p, "Da verificare")) === 1, "non unite");
      await b(p.locator(".avviso"), "Annulla").click();
      await at(p, 800);
      ok((await conta(p, "Tutte")) === 4, "annulla");
    },
  ],
  [
    "«sono due» non torna, «dopo» si'",
    "profiles",
    async (p) => {
      await b(p, "Decidi dopo").click();
      await at(p, 200);
      ok(/Sono la stessa/.test(await testo(p)), "seconda");
      await b(p, "Decidi dopo").click();
      await at(p, 200);
      ok(/Hai visto tutte le coppie/.test(await testo(p)), "fine");
      await b(p, /^Confronta/).click();
      await at(p, 200);
      for (let i = 0; i < 2; i++) {
        await b(p, "Sono due persone").click();
        await at(p, 700);
      }
      ok(
        /Nessuna coppia da confrontare/.test(await testo(p)) &&
          (await W(p)).filter((x) => x[3]?.dismissedMatches).length === 2,
        "restano",
      );
    },
  ],
  [
    "cercare per nome e per Instagram, ordinare",
    "profiles",
    async (p) => {
      await tutte(p);
      const c = p.getByLabel("Cerca un nome o @instagram"),
        n = () => p.locator("[data-persona]");
      await c.fill("sara");
      await at(p, 200);
      ok((await n().count()) === 1, "nome");
      await c.fill("@mrcb");
      await at(p, 200);
      ok((await n().count()) === 1 && /Marco/.test(await n().first().innerText()), "instagram");
      await c.fill("");
      await p.getByLabel("Ordina").selectOption("nome");
      await at(p, 200);
      ok(/Luca/.test(await n().first().innerText()), "ordine");
    },
  ],
  [
    "dare un nome",
    "profiles",
    async (p) => {
      await apri(p, "Senza nome");
      await b(foglio(p), "Dai un nome").click();
      await at(p, 300);
      await foglio(p).getByLabel("Nome", { exact: true }).fill("Ragazzo del 90");
      await b(foglio(p), "Salva").click();
      await at(p, 900);
      ok(/Ragazzo del 90/.test(await foglio(p).innerText()) && (await b(foglio(p), "Modifica").isVisible()), "nome");
    },
  ],
  [
    "togliere un Instagram lo toglie anche dai messaggi",
    "profiles",
    async (p) => {
      await apri(p, "Sara M.");
      await b(foglio(p), "Modifica").click();
      await at(p, 300);
      const c = foglio(p).getByLabel("Instagram");
      ok(/sara\.mrt/.test(await c.inputValue()), await c.inputValue());
      await c.fill("https://instagram.com/Sara_Nuova");
      await b(foglio(p), "Salva").click();
      await at(p, 900);
      const u = (await W(p)).at(-1)![3]!;
      ok(
        JSON.stringify(u.customInstagrams) === '["sara_nuova"]' &&
          JSON.stringify(u.removedInstagrams).includes("sara.mrt"),
        JSON.stringify(u),
      );
    },
  ],
  [
    "dispositivi: non e' suo, e annulla",
    "profiles",
    async (p) => {
      await apri(p, "Sara M.");
      await linguetta(p, "Dispositivi").click();
      await at(p, 200);
      await b(foglio(p), "Separa da questa persona").click();
      await at(p, 800);
      ok((await W(p)).at(-1)![3]!.excludeFromAutoGrouping === true, "non staccato");
      await b(p.locator(".avviso"), "Annulla").click();
      await at(p, 700);
      ok(/2 dispositivi/.test(await foglio(p).innerText()), "annulla");
    },
  ],
  [
    "fuori dalle statistiche, e si vede",
    "profiles",
    async (p) => {
      await apri(p, "Sara M.");
      await linguetta(p, "Dispositivi").click();
      await b(foglio(p), "Escludi questa persona dalle statistiche").click();
      await at(p, 700);
      ok(
        /escluso dalle statistiche/.test(await foglio(p).innerText()) &&
          (await W(p)).at(-1)![3]!.ignoredFromAnalytics === true,
        "non si vede",
      );
    },
  ],
  [
    "perche' sono uniti, e i dati tecnici",
    "profiles",
    async (p) => {
      await apri(p, "Sara M.");
      await linguetta(p, "Perché sono uniti").click();
      await at(p, 200);
      ok(/Stesso nome utente Instagram/.test(await foglio(p).innerText()), "motivi");
      await b(foglio(p), "Copia").click();
      await at(p, 300);
      ok(/Motivi/.test(await p.evaluate(() => navigator.clipboard.readText())), "copia");
      await linguetta(p, "Dati tecnici").click();
      await at(p, 200);
      ok(/Prima volta/.test(await foglio(p).innerText()), "tecnici");
    },
  ],
  [
    "unire a mano",
    "profiles",
    async (p) => {
      await apri(p, "Sara M.");
      await b(foglio(p), "Unisci con…").click();
      await at(p, 300);
      await foglio(p)
        .getByRole("checkbox", { name: /Luca P\./ })
        .click();
      await b(foglio(p), "Unisci 1 persona").click();
      await at(p, 900);
      ok((await W(p)).at(-1)![3]!.linkedToProfileId, "non scritto");
      ok(/3 dispositivi/.test(await foglio(p).innerText()), "dispositivi");
    },
  ],
  [
    "dal messaggio alla persona, a un altro messaggio, e indietro",
    "messages?m=m1",
    async (p) => {
      await foglio(p)
        .getByRole("button", { name: /Chi ha scritto/ })
        .click();
      await at(p);
      ok(/p=/.test(p.url()), p.url());
      await foglio(p)
        .getByRole("button", { name: /Eastpak/ })
        .click();
      await at(p);
      ok(/Eastpak/.test(await foglio(p).innerText()) && /m=m3/.test(p.url()), "altro messaggio");
      await p.goBack();
      await at(p);
      ok(/p=/.test(p.url()) && /messaggi/.test(await foglio(p).innerText()), "indietro");
    },
  ],
  [
    "un indirizzo di prima apre la persona",
    "profiles/dev-d4e5f6",
    async (p) => ok(/Luca P\./.test(await foglio(p).innerText()), "non aperta"),
  ],
  [
    "il database rifiuta: si dice",
    "profiles",
    async (p) => {
      await b(p, "Unisci").click();
      await at(p, 700);
      ok(/Impossibile unire le persone/.test(await testo(p)), "zitto");
    },
    "?guasto",
  ],
  [
    "nessuno",
    "profiles",
    async (p) => {
      ok(
        /Nessuna coppia da confrontare/.test(await testo(p)) || /Nessuna persona, per ora/.test(await testo(p)),
        "vuoto",
      );
      await menu(p, /^Home/);
      ok(!(await ultima(p)).id, "scrive");
    },
    "?vuoto",
  ],
]);
