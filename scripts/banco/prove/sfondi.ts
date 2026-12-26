/* I due strumenti coi tuoi sfondi: da finire, ma quello che fanno lo devono fare. */
import { at, b, foglio, ok, prova, scritture, testo, type Page } from "./banco";

const ordine = async (p: Page) => (await p.locator("ul li p.line-clamp-3").allInnerTexts()).map((x) => x.split(" ")[0]);
const settings = (p: Page) => scritture(p, "settings");
void prova(
  "sfondi",
  [
    [
      "l'ordine: frecce, copertina, annulla",
      "carousel",
      async (p) => {
        const [x, y, z] = await ordine(p);
        await p.getByLabel("Sposta giù").first().click();
        await at(p);
        ok((await ordine(p)).join() === [y, x, z].join(), "giù");
        await b(p, /^(Usa come|In) copertina/).click();
        await at(p);
        ok((await ordine(p))[0] === x, "copertina");
        await b(p.locator(".avviso"), "Annulla").click();
        await at(p);
        ok((await ordine(p)).join() === [x, y, z].join(), (await ordine(p)).join());
      },
    ],
    [
      "togliere, e annullare",
      "carousel",
      async (p) => {
        await p.getByLabel("Togli dal post").first().click();
        await at(p, 700);
        ok((await ordine(p)).length === 2, "resta");
        await b(p.locator(".avviso"), "Annulla").click();
        await at(p, 700);
        ok((await ordine(p)).length === 3, "annulla");
      },
    ],
    [
      "uno sfondo: si carica e si toglie",
      "carousel",
      async (p) => {
        await p.locator("input[type=file]").first().setInputFiles("public/studio/agora.png");
        await at(p, 1800);
        ok(
          (await settings(p)).some((x) => /carousel_bg/.test(x[2])),
          "non salvato",
        );
        await p.getByLabel(/^Togli lo sfondo 1/).click();
        await at(p);
        if (await p.getByRole("dialog").count()) await foglio(p).getByRole("button").last().click();
        await at(p);
      },
    ],
    [
      "un cursore lasciato subito si salva",
      "carousel",
      async (p) => {
        const n = (await settings(p)).length;
        const r = p.locator(".ac-next input[type=range]").first();
        await r.focus();
        await p.keyboard.press("ArrowRight");
        await b(p, "Torna ai post").click();
        await at(p, 800);
        ok((await settings(p)).length > n, "perso");
      },
    ],
    [
      "scarica",
      "carousel",
      async (p) => {
        let n = 0;
        p.on("download", () => n++);
        await b(p, /Scarica \d/).click();
        await at(p, 300);
        if (await p.getByRole("dialog").count())
          await foglio(p)
            .getByRole("button", { name: /Scarica \d/ })
            .click();
        for (let i = 0; i < 40 && n < 3; i++) await at(p, 300);
        ok(n === 3, `${n}`);
      },
    ],
    [
      "le storie: un modello si modifica",
      "story_template",
      async (p) => {
        await b(p, "Quando").click();
        await p.locator(".ac-next input[type=checkbox]").first().click();
        await at(p, 900);
        ok((await settings(p)).length + (await scritture(p, "config")).length > 0, "non salva");
        ok(!/undefined|NaN/.test(await testo(p)), "testo");
      },
    ],
    [
      "il database rifiuta: torna com'era",
      "carousel",
      async (p) => {
        const a = await ordine(p);
        await p.getByLabel("Sposta giù").first().click();
        await at(p, 700);
        ok((await ordine(p)).join() === a.join() && /Impossibile/.test(await testo(p)), "resta spostato");
      },
      "?guasto",
    ],
  ],
  ["computer", "telefono"],
);
