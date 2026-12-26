/* Leggere e decidere: uno alla volta, nell'elenco, dal foglio. */
import { at, b, foglio, linguetta, menu, ok, prova, scritture, testo, ultima, type Page } from "./banco";

const qui = (p: Page) => p.locator("[data-uno]");
const cosa = async (p: Page) => (await qui(p).locator(".testone").innerText()).trim();
const restano = async (p: Page) => Number((await p.locator(".restano b").innerText()).replace(/\D/g, ""));
const pollice = (p: Page, n: string) => p.locator(".pollici").getByRole("button", { name: n }).click();
const elenco = async (p: Page) => {
  await linguetta(p, "Elenco").click();
  await at(p, 300);
};
const carta = (p: Page, i: number) => p.locator("[data-carta]").nth(i);
const conta = async (p: Page, stato: string) =>
  Number((await linguetta(p, new RegExp(`^${stato}`)).innerText()).match(/\d+/)?.[0]);
const trascina = async (p: Page, x: number) => {
  const q = (await qui(p).boundingBox())!;
  await p.mouse.move(q.x + 120, q.y + q.height / 2);
  await p.mouse.down();
  await p.mouse.move(q.x + 120 + x, q.y + q.height / 2, { steps: 8 });
  await p.mouse.up();
};

void prova("messaggi", [
  [
    "dieci decisioni, dieci tocchi",
    "home",
    async (p) => {
      await b(p, /da leggere.*Leggi/).click();
      await at(p);
      const n = await restano(p);
      let tocchi = 0;
      for (let i = 0; i < 10; i++) {
        await pollice(p, i % 2 ? "Scarta" : "Tieni");
        tocchi++;
        await at(p, 520);
        if (await p.getByRole("dialog").count()) {
          await b(foglio(p), "PoliMi").click();
          tocchi++;
          await at(p, 450);
        }
      }
      ok((await restano(p)) === n - 10, `${await restano(p)} invece di ${n - 10}`);
      ok(tocchi <= 13, `${tocchi} tocchi`);
      ok((await scritture(p)).filter((x) => x[3]?.isValidatedForCarousel).length === 5, "tenuti");
    },
  ],
  [
    "annulla torna indietro, anche due volte",
    "messages",
    async (p) => {
      const a = await cosa(p);
      await pollice(p, "Scarta");
      await at(p, 600);
      const c = await cosa(p);
      ok(a !== c, "fermo");
      await pollice(p, "Scarta");
      await at(p, 600);
      await pollice(p, "Annulla");
      await at(p, 600);
      ok((await cosa(p)) === c, "primo");
      await pollice(p, "Annulla");
      await at(p, 600);
      ok((await cosa(p)) === a, "secondo");
      ok((await ultima(p)).isArchived === false, "archiviato");
      ok(await p.locator(".pollici .torna").isDisabled(), "si puo' ancora annullare");
    },
  ],
  [
    "senza ateneo si chiede, e annullare rimette tutto",
    "messages",
    async (p) => {
      const a = await cosa(p);
      await pollice(p, "Tieni");
      await at(p, 300);
      ok(/Di quale ateneo/.test(await testo(p)) && (await scritture(p)).length === 0, "non chiede");
      await b(foglio(p), "Bocconi").click();
      await at(p, 600);
      const u = await ultima(p);
      ok(u.area === "BOCCONI" && u.city === "MILANO" && u.isValidatedForCarousel, "non scritto");
      ok(/Aggiunto al post Bocconi/.test(await testo(p)), "avviso");
      await b(p, "Annulla").first().click();
      await at(p, 600);
      ok((await ultima(p)).area === "«togli»" && (await cosa(p)) === a, "resta l'ateneo");
    },
  ],
  [
    "trascinare decide; poco non basta",
    "messages",
    async (p, s) => {
      if (s !== "computer") return;
      const a = await cosa(p);
      await trascina(p, 60);
      await at(p, 400);
      ok((await cosa(p)) === a && !(await scritture(p)).length, "ha deciso troppo presto");
      await trascina(p, -200);
      await at(p, 700);
      ok((await cosa(p)) !== a && (await ultima(p)).isArchived === true, "non scartato");
    },
  ],
  [
    "un doppio tocco ne decide uno solo",
    "messages",
    async (p) => {
      await p.locator(".pollici").getByRole("button", { name: "Scarta" }).dblclick();
      await at(p, 800);
      ok((await scritture(p)).length === 1, `${(await scritture(p)).length}`);
    },
  ],
  [
    "saltare non decide, e si rivedono",
    "messages",
    async (p) => {
      const a = await cosa(p);
      await b(p, "Salta").click();
      await at(p, 200);
      ok((await cosa(p)) !== a && !(await scritture(p)).length, "salta");
    },
  ],
  [
    "il post accanto si riempie",
    "messages",
    async (p) => {
      await b(p, "Salta").click();
      await at(p, 200);
      await b(p, "Salta").click();
      await at(p, 300);
      const prima = Number((await p.locator(".accanto small").innerText()).split(" ")[0]);
      await pollice(p, "Tieni");
      await at(p, 700);
      await p.locator(".accanto .tondo").click();
      await at(p, 500);
      ok(/#post\//.test(p.url()), p.url());
      ok(prima >= 0, "conto");
    },
  ],
  [
    "tutto da tastiera",
    "messages",
    async (p, s) => {
      if (s !== "computer") return;
      const a = await cosa(p);
      await p.keyboard.press("ArrowLeft");
      await at(p, 700);
      ok((await cosa(p)) !== a, "sinistra");
      await p.keyboard.press("u");
      await at(p, 600);
      ok((await cosa(p)) === a, "u");
      await p.keyboard.press("ArrowDown");
      await at(p, 200);
      await p.keyboard.press("ArrowDown");
      await at(p, 200);
      await p.keyboard.press("ArrowRight");
      await at(p, 700);
      ok((await ultima(p)).isValidatedForCarousel, "destra");
      const n = (await scritture(p)).length;
      await qui(p).getByRole("button", { name: "Dettagli" }).click();
      await at(p);
      await p.keyboard.press("ArrowLeft");
      await at(p, 500);
      ok((await scritture(p)).length === n, "decide sotto al foglio");
      await p.keyboard.press("Escape");
      await at(p);
      ok((await p.getByRole("dialog").count()) === 0, "Esc");
    },
  ],
  [
    "elenco: tieni, scarta, stati e conti",
    "messages",
    async (p) => {
      await elenco(p);
      const n = await conta(p, "Nuovi");
      await b(carta(p, 2), "Tieni").click();
      await at(p, 600);
      await b(carta(p, 2), "Scarta").click();
      await at(p, 600);
      ok(
        (await conta(p, "Nuovi")) === n - 2 && (await conta(p, "Tenuti")) === 4 && (await conta(p, "Scartati")) === 2,
        "conti",
      );
    },
  ],
  [
    "elenco: trascinare sul post di un ateneo",
    "messages",
    async (p, s) => {
      if (s !== "computer") return;
      await elenco(p);
      const q = (await carta(p, 0).boundingBox())!,
        d = (await p.locator(".dove-mettere button", { hasText: "UniGe" }).boundingBox())!;
      await p.mouse.move(q.x + 120, q.y + 80);
      await p.mouse.down();
      await p.mouse.move(d.x + 60, d.y + 30, { steps: 14 });
      await at(p, 150);
      await p.mouse.up();
      await at(p, 700);
      const u = await ultima(p);
      ok(u.area === "UNIGE" && u.isValidatedForCarousel, JSON.stringify(u));
      ok((await p.getByRole("dialog").count()) === 0, "si e' aperto il foglio");
    },
  ],
  [
    "elenco: filtro per ateneo, e la vista si ricorda",
    "messages",
    async (p) => {
      await elenco(p);
      await p.getByRole("group", { name: "Ateneo" }).getByRole("button", { name: "PoliMi" }).click();
      await at(p, 300);
      const t = await p.locator("[data-carta] .etichetta").allInnerTexts();
      ok(t.length > 2 && t.every((x) => x === "PoliMi"), t.slice(0, 4).join());
      await menu(p, /^Home/);
      await at(p, 200);
      await menu(p, /Messaggi/);
      await at(p, 300);
      ok((await linguetta(p, "Elenco").getAttribute("aria-selected")) === "true", "dimenticata");
    },
  ],
  [
    "cercare guarda in ogni stato, anche per nome",
    "messages",
    async (p) => {
      await elenco(p);
      const c = p.getByLabel("Cerca nei messaggi");
      await c.fill("calvino");
      await at(p, 300);
      ok(
        (await p.locator("[data-carta]").count()) === 1 && /Pubblicato/.test(await carta(p, 0).innerText()),
        "calvino",
      );
      await c.fill("sara m");
      await at(p, 300);
      ok((await p.locator("[data-carta]").count()) > 5, "per nome");
      await c.fill("zzz");
      await at(p, 300);
      ok(/Nessun messaggio contiene «zzz»/.test(await testo(p)), "vuoto");
      await b(p, "Togli i filtri").click();
      await at(p, 300);
      ok((await p.locator("[data-carta]").count()) > 10, "filtri");
    },
  ],
  [
    "molti insieme, e annulla",
    "messages",
    async (p) => {
      await elenco(p);
      const n = await conta(p, "Nuovi");
      await b(p, "Seleziona").click();
      for (const i of [2, 3, 4]) await carta(p, i).locator(".testo").click();
      await b(p.locator(".scelti"), "Tieni").click();
      await at(p, 700);
      ok((await conta(p, "Nuovi")) === n - 3 && /3 messaggi tenuti/.test(await testo(p)), "tieni");
      await b(p.locator(".avviso"), "Annulla").click();
      await at(p, 700);
      ok((await conta(p, "Nuovi")) === n, "annulla");
    },
  ],
  [
    "molti insieme: altro, e della stessa persona",
    "messages",
    async (p) => {
      await elenco(p);
      await b(p, "Seleziona").click();
      for (const i of [0, 1]) await carta(p, i).locator(".testo").click();
      await b(p.locator(".scelti"), "Altro").click();
      await p.getByRole("menuitem", { name: "Unisci in una persona" }).click();
      await at(p, 300);
      await p.getByLabel("Nome della persona").fill("Quella del treno");
      await b(foglio(p), "Unisci").click();
      await at(p, 700);
      const w = (await scritture(p)).filter((x) => x[3]?.profileGroupId === "Quella del treno");
      ok(w.length === 2, `${w.length}`);
    },
  ],
  [
    "il foglio: esito, ateneo, e chi ha scritto",
    "messages?m=p2",
    async (p) => {
      await foglio(p).getByLabel("Com'è finita").fill("Un caffè");
      await at(p, 1100);
      ok((await ultima(p)).resolution === "Un caffè", "esito");
      await foglio(p).getByLabel("Ateneo", { exact: true }).selectOption("UNIMI");
      await at(p);
      ok((await ultima(p)).area === "UNIMI", "ateneo");
      await foglio(p)
        .getByRole("button", { name: /Chi ha scritto/ })
        .click();
      await at(p);
      ok(/dispositiv/.test(await foglio(p).innerText()), "persona");
      await b(foglio(p), "Indietro").click();
      await at(p);
      ok(/Un caffè/.test(await foglio(p).getByLabel("Com'è finita").inputValue()), "non torna al messaggio");
    },
  ],
  [
    "l'esito lasciato subito non si perde",
    "messages?m=p2",
    async (p) => {
      await foglio(p).getByLabel("Com'è finita").fill("Si sono visti");
      await b(foglio(p), "Chiudi").click();
      await at(p, 700);
      ok((await ultima(p)).resolution === "Si sono visti", "perso");
    },
  ],
  [
    "dal foglio: tieni, segna pubblicato, elimina",
    "messages",
    async (p) => {
      await elenco(p);
      await carta(p, 2).locator(".testo").click();
      await at(p);
      await b(foglio(p), "Tieni").click();
      await at(p, 700);
      ok((await ultima(p)).isValidatedForCarousel && !(await p.getByRole("dialog").count()), "tieni");
      await carta(p, 2).locator(".testo").click();
      await at(p);
      await b(foglio(p), "Segna come pubblicato").click();
      await at(p, 700);
      ok((await ultima(p)).publishedAt, "pubblicato");
      await carta(p, 2).locator(".testo").click();
      await at(p);
      await b(foglio(p), "Elimina").click();
      await at(p, 300);
      await b(foglio(p), "Annulla").click();
      await at(p, 300);
      ok((await scritture(p)).length === 2, "ha eliminato lo stesso");
      await b(foglio(p), "Elimina").click();
      await at(p, 300);
      await b(foglio(p), "Elimina").click();
      await at(p, 700);
      ok((await scritture(p)).at(-1)![0] === "delete" && !(await p.getByRole("dialog").count()), "elimina");
    },
  ],
  [
    "Indietro chiude il foglio, non la pagina",
    "messages",
    async (p) => {
      await elenco(p);
      await carta(p, 1).locator(".testo").click();
      await at(p);
      await p.goBack();
      await at(p);
      ok(!(await p.getByRole("dialog").count()) && /#messages/.test(p.url()), p.url());
    },
  ],
  [
    "i collegamenti di prima aprono la cosa giusta",
    "messages/p1",
    async (p) => {
      ok(/Calvino/.test(await foglio(p).innerText()), "foglio");
      await b(foglio(p), "Chiudi").click();
      await at(p, 300);
      ok(!/p1/.test(p.url()), p.url());
    },
  ],
  [
    "un messaggio che non c'e' piu' lo dice",
    "messages?m=boh",
    async (p) => ok(/non c'è più/.test(await testo(p)), "zitto"),
  ],
  [
    "il database rifiuta: si dice, e il messaggio torna",
    "messages",
    async (p) => {
      const a = await cosa(p);
      await pollice(p, "Scarta");
      await at(p, 900);
      ok(/Impossibile salvare/.test(await testo(p)) && (await cosa(p)) === a, "perso");
    },
    "?guasto",
  ],
  [
    "niente da leggere",
    "messages",
    async (p) => {
      ok(/Hai letto tutto/.test(await testo(p)), "vuoto");
      await menu(p, /^Home/);
      await at(p);
      ok(/Hai letto tutto/.test(await testo(p)), "home");
    },
    "?vuoto",
  ],
  [
    "accesso limitato: legge e scarta, e basta",
    "post/POLIMI",
    async (p) => {
      ok(/#messages/.test(p.url()), p.url());
      ok(
        !(await p.getByRole("button", { name: "Tieni" }).count()) &&
          !(await p.locator(".accanto").count()) &&
          !(await p
            .locator(".barra")
            .getByRole("button", { name: /Persone|Post|Home/ })
            .count()),
        "vede cio' che non puo'",
      );
      await pollice(p, "Scarta");
      await at(p, 700);
      ok((await scritture(p)).length === 1, "non scarta");
      await menu(p, "Impostazioni");
      await at(p, 700);
      ok(/Esci/.test(await testo(p)) && !/Loghi/.test(await testo(p)), "impostazioni");
    },
    "?limitato",
  ],
]);
