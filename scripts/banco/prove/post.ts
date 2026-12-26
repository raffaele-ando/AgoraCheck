/* I post: le colonne, le tre tappe, le storie, quelli scritti a mano. */
import { readFileSync } from "node:fs";
import { at, b, foglio, linguetta, menu, ok, prova, scritture, testo, ultima, type Page } from "./banco";

const slide = (p: Page) => p.locator("[data-slide]").evaluateAll((l) => l.map((e) => e.dataset.slide ?? ""));
const viva = (p: Page) =>
  p.locator("[aria-hidden=false] > [data-viva], .sopra-tastiera [data-viva]").filter({ visible: true }).last();
/** Tocca la scritta sulla slide e la cambia, col mouse o col dito. */
const scrivi = async (p: Page, campo: string, t: string) => {
  await p.locator(`[aria-hidden=false] [data-tocca="${campo}"]`).first().click();
  await at(p, 250);
  const c = p.locator("textarea:focus, input:focus");
  await c.fill(t);
  await at(p, 150);
  if (await p.locator(".sopra-tastiera").count()) await b(p.locator(".sopra-tastiera"), "Fatto").click();
  await at(p, 200);
};
/** Dove la scritta non c'e' ancora, dal suo campo. */
const compila = async (p: Page, nome: string, t: string) => {
  const c = p.locator(".attrezzi .campo", { hasText: nome }).first();
  if (await c.evaluate((e) => e.tagName === "BUTTON")) {
    await c.click();
    await at(p, 250);
    await p.locator("textarea:focus").fill(t);
    await b(p.locator(".sopra-tastiera"), "Fatto").click();
  } else await c.locator("input, textarea").fill(t);
  await at(p, 200);
};
const scaricati = async (p: Page, quanti: number, fai: () => Promise<void>) => {
  const g: Promise<{ nome: string; w: number; h: number; peso: number }>[] = [];
  p.on("download", (d) =>
    g.push(
      d.path().then((f) => {
        const x = readFileSync(f);
        return { nome: d.suggestedFilename(), w: x.readUInt32BE(16), h: x.readUInt32BE(20), peso: x.length };
      }),
    ),
  );
  await fai();
  for (let i = 0; i < 200 && g.length < quanti; i++) await at(p, 200);
  await at(p, 500);
  return Promise.all(g);
};
const colonna = (p: Page, id: string) => p.locator(`[data-colonna="${id}"]`);

void prova("post", [
  [
    "dall'inizio alla fine: tieni, scarica, pubblica, annulla",
    "messages",
    async (p, s) => {
      await linguetta(p, "Elenco").click();
      await at(p, 300);
      const c = p.locator("[data-carta]", { hasText: "Cercavo un tavolo" }).first();
      await b(c, "Tieni").click();
      await at(p, 600);
      await menu(p, /^Post/);
      await at(p);
      await colonna(p, "lavoro").locator("[data-post=POLIMI] .capo").click();
      await at(p);
      ok((await slide(p)).length === 2, "non e' nel post");
      await b(p, "Pubblica").click();
      await at(p, 300);
      const f = await scaricati(p, 2, () => b(p, "Scarica 2 slide").click());
      ok(
        f.length === 2 && f.every((x) => x.w === 1080 && x.h === 1440 && x.peso > 40000 && /^polimi-/.test(x.nome)),
        JSON.stringify(f),
      );
      ok(/2 slide scaricate/.test(await testo(p)), "non lo dice");
      await b(p, "Segna come pubblicato").click();
      await at(p, 800);
      const w = (await scritture(p)).slice(-2);
      ok(
        w.every((x) => x[3]?.publishedAs === "carosello" && x[3]?.isArchived),
        "non pubblicato",
      );
      ok(/#post$/.test(p.url()), p.url());
      if (s === "telefono") {
        await linguetta(p, /Pubblicati/).click();
        await at(p, 600);
      }
      ok(
        /oggi|18 set/.test(await colonna(p, "uscito").innerText()) &&
          /2 slide/.test(await colonna(p, "uscito").innerText()),
        "non e' fra gli usciti",
      );
      await b(p.locator(".avviso"), "Annulla").click();
      await at(p, 700);
      ok((await colonna(p, "uscito").locator(".un-post").count()) === 2, "annulla");
    },
  ],
  [
    "dalle colonne: scarica, e la carta avanza",
    "post",
    async (p, s) => {
      const f = await scaricati(p, 1, () =>
        b(colonna(p, "lavoro").locator("[data-post=BICOCCA]"), "Scarica la slide").click(),
      );
      ok(f.length === 1, `${f.length}`);
      ok((await colonna(p, "pronto").locator("[data-post=BICOCCA]").count()) === 1, "ferma");
      if (s === "telefono") {
        await linguetta(p, /Da pubblicare/).click();
        await at(p, 600);
      }
      await b(colonna(p, "pronto"), "Segna come pubblicato").click();
      await at(p, 700);
      ok((await ultima(p)).publishedAs === "carosello", "pubblica");
    },
  ],
  [
    "trascinare un post fra le colonne",
    "post",
    async (p, s) => {
      if (s !== "computer") return;
      const q = (await colonna(p, "lavoro").locator("[data-post=MILANO]").boundingBox())!,
        d = (await colonna(p, "pronto").boundingBox())!;
      const f = await scaricati(p, 1, async () => {
        await p.mouse.move(q.x + 200, q.y + 50);
        await p.mouse.down();
        await p.mouse.move(d.x + 100, d.y + 200, { steps: 12 });
        await at(p, 150);
        await p.mouse.up();
      });
      ok(f.length === 1 && (await colonna(p, "pronto").locator("[data-post=MILANO]").count()) === 1, "non scarica");
      const r = (await colonna(p, "pronto").locator("[data-post=MILANO]").boundingBox())!,
        u = (await colonna(p, "uscito").boundingBox())!;
      await p.mouse.move(r.x + 200, r.y + 50);
      await p.mouse.down();
      await p.mouse.move(u.x + 100, u.y + 200, { steps: 12 });
      await at(p, 150);
      await p.mouse.up();
      await at(p, 700);
      ok((await ultima(p)).publishedAt, "non pubblica");
    },
  ],
  [
    "una slide aggiunta dopo lo scarico riporta in lavorazione",
    "post/BICOCCA/pubblica",
    async (p) => {
      await scaricati(p, 1, () => b(p, "Scarica la slide").click());
      await p.evaluate(() => {
        location.hash = "#messages?m=x1";
      });
      await at(p, 700);
      await foglio(p).getByLabel("Ateneo", { exact: true }).selectOption("BICOCCA");
      await at(p);
      await b(foglio(p), "Tieni").click();
      await at(p, 800);
      await menu(p, /^Post/);
      await at(p);
      ok(/1 nuova da scaricare/.test(await colonna(p, "lavoro").innerText()), await colonna(p, "lavoro").innerText());
    },
  ],
  [
    "ne escono 20, le altre aspettano",
    "post/POLIMI/pubblica",
    async (p, s) => {
      if (s === "tablet") return;
      const f = await scaricati(p, 20, () => b(p, "Scarica 20 slide").click());
      ok(
        f.length === 20 &&
          new Set(f.map((x) => x.nome)).size === 20 &&
          f.some((x) => /-01\.png/.test(x.nome)) &&
          f.some((x) => /-20\.png/.test(x.nome)),
        `${f.length}`,
      );
      await b(p, "Segna come pubblicato").click();
      await at(p, 900);
      ok((await scritture(p)).filter((x) => x[3]?.publishedAs === "carosello").length === 20, "pubblicate");
      ok(/2 di 20/.test(await colonna(p, "lavoro").innerText()), "le altre");
    },
    "?molti",
  ],
  [
    "ordine: frecce, copertina, annulla",
    "post/POLIMI",
    async (p) => {
      const a = await slide(p);
      await p.getByRole("button", { name: "Sposta dopo la slide 1", exact: true }).click();
      await at(p, 700);
      ok((await slide(p))[1] === a[0], "freccia");
      ok(
        (await scritture(p)).some((x) => x[3]?.isFirstSlideOfCarousel === true && x[3]?.carouselOrder === 0),
        "non scritto",
      );
      await p.locator("[data-slide] > button").nth(4).click();
      await at(p, 700);
      await b(p, "Usa come copertina").click();
      await at(p, 800);
      await b(p, "Slide").click();
      await at(p);
      ok((await slide(p))[0] === a[4], "copertina");
      await b(p.locator(".avviso"), "Annulla").click();
      await at(p, 700);
      ok((await slide(p))[0] === a[1], "annulla");
    },
    "?molti",
  ],
  [
    "ordine: trascinando, e da tastiera",
    "post/POLIMI",
    async (p, s) => {
      if (s !== "computer") return;
      const a = await slide(p);
      const [q, r] = [
        (await p.locator("[data-slide]").nth(0).boundingBox())!,
        (await p.locator("[data-slide]").nth(2).boundingBox())!,
      ];
      await p.mouse.move(q.x + 60, q.y + 60);
      await p.mouse.down();
      await p.mouse.move(r.x + 80, r.y + 60, { steps: 16 });
      await at(p, 200);
      await p.mouse.up();
      await at(p, 800);
      ok((await slide(p)).indexOf(a[0]!) === 2, (await slide(p)).slice(0, 3).join());
      const z = await slide(p);
      await p.locator("[data-slide] > button").nth(0).focus();
      await p.keyboard.press("Space");
      await at(p, 200);
      await p.keyboard.press("ArrowRight");
      await at(p, 300);
      await p.keyboard.press("Space");
      await at(p, 700);
      ok((await slide(p))[1] === z[0], "tastiera");
    },
    "?molti",
  ],
  [
    "si tocca la scritta e si cambia; il messaggio no",
    "post/POLIMI/ritocca",
    async (p) => {
      await scrivi(p, "dove", "Aula T1");
      ok(/Aula T1/.test(await viva(p).innerText()), "non si vede");
      await at(p, 1000);
      const u = await ultima(p);
      ok((u.slideTesti as Record<string, string>).dove === "Aula T1" && !("where" in u), JSON.stringify(u));
      await b(p, "Ripristina il testo originale").click();
      await at(p, 1000);
      ok(
        /Biblioteca Centrale/.test(await viva(p).innerText()) && (await ultima(p)).slideTesti === "«togli»",
        "non torna",
      );
    },
  ],
  [
    "una correzione lasciata subito non si perde",
    "post/POLIMI/ritocca",
    async (p) => {
      await scrivi(p, "quando", "ieri");
      await menu(p, /^Home/);
      await at(p, 1000);
      ok(((await ultima(p)).slideTesti as Record<string, string> | undefined)?.quando === "ieri", "persa");
    },
  ],
  [
    "un campo vuoto toglie il riquadro, e si rimette",
    "post/POLIMI/ritocca",
    async (p) => {
      const n = () => viva(p).locator("img[src*=puntina]").count();
      ok((await n()) === 1, "prima");
      await scrivi(p, "dove", "");
      ok((await n()) === 0, "resta");
      await compila(p, "Dove", "Aula Nova");
      ok((await n()) === 1 && /Aula Nova/.test(await viva(p).innerText()), "non torna");
    },
  ],
  [
    "sfogliare le slide",
    "post/POLIMI/ritocca",
    async (p) => {
      ok(/1 di 22/.test(await testo(p)), "inizio");
      await b(p, "Slide successiva").click();
      await at(p, 700);
      await b(p, "Slide successiva").click();
      await at(p, 800);
      ok(/3 di 22/.test((await testo(p)).replace(/\s+/g, " ")), "avanti");
      await p.locator(".nastro").evaluate((e) => e.scrollTo({ left: e.clientWidth * 5, behavior: "instant" }));
      await at(p, 700);
      ok(/6 di 22/.test((await testo(p)).replace(/\s+/g, " ")), "col dito");
    },
    "?molti",
  ],
  [
    "togliere dal post, e annullare",
    "post/POLIMI/ritocca",
    async (p) => {
      await b(p, "Togli dal post").click();
      await at(p, 800);
      ok(/1 di 21/.test((await testo(p)).replace(/\s+/g, " ")), "resta");
      await b(p.locator(".avviso"), "Annulla").click();
      await at(p, 800);
      ok(/di 22/.test((await testo(p)).replace(/\s+/g, " ")), "annulla");
    },
    "?molti",
  ],
  [
    "il colore vale per tutto il post",
    "post/POLIMI/ritocca",
    async (p) => {
      await p.getByRole("radio", { name: "Inchiostro" }).click();
      await at(p);
      ok(
        (await scritture(p, "settings")).some(
          (x) => x[2] === "studio" && (x[3]?.varianti as Record<string, string>).POLIMI === "inchiostro",
        ),
        "non salvato",
      );
    },
  ],
  [
    "storia da un messaggio, scaricata e pubblicata",
    "messages?m=x2",
    async (p) => {
      await b(foglio(p), "Crea una storia per Instagram").click();
      await at(p, 700);
      ok(/#post\/storia\//.test(p.url()) && !(await p.getByRole("dialog").count()), p.url());
      const f = await scaricati(p, 1, () => b(p, "Scarica").click());
      ok(f[0]?.w === 1080 && f[0].h === 1920, JSON.stringify(f));
      await b(p, "Segna come pubblicata").click();
      await at(p, 700);
      ok((await ultima(p)).publishedAs === "storia" && /#post$/.test(p.url()), "non pubblicata");
    },
  ],
  [
    "com'e' finita sta sul messaggio",
    "studio/risultati/p1",
    async (p) => {
      ok(/#post\/risultati\/p1/.test(p.url()), p.url());
      await scrivi(p, "esito1", "Un gelato");
      await at(p, 1000);
      ok((await ultima(p)).resolution === "Un gelato", "non salvato");
    },
  ],
  [
    "sondaggio: tenuto, diventa una carta sua",
    "messages?m=m5",
    async (p) => {
      await b(foglio(p), "Tieni").click();
      await at(p, 700);
      await menu(p, /^Post/);
      await at(p);
      const c = colonna(p, "lavoro").locator("[data-post=m5]");
      ok(/Sondaggio/.test(await c.innerText()), "carta");
      await c.locator(".capo").click();
      await at(p, 700);
      ok(/Bovisa/.test(await viva(p).innerText()), "risposte");
      await linguetta(p, "Risultati").click();
      await at(p, 700);
      await scrivi(p, "voti2", "62");
      await at(p, 1000);
      ok(
        /62%/.test(await viva(p).innerText()) && ((await ultima(p)).slideTesti as Record<string, number>).voti2 === 62,
        "voti",
      );
    },
  ],
  [
    "scritto a mano: la bozza resta, si ricomincia e si annulla",
    "post",
    async (p) => {
      await b(p, "Nuovo post").click();
      await p.getByRole("menuitem", { name: /^Divulgativo/ }).click();
      await at(p, 600);
      await compila(p, "Testo", "Aule aperte la notte");
      await at(p, 800);
      await p.reload();
      await at(p, 1600);
      ok(/Aule aperte/.test(await viva(p).innerText()), "persa");
      await b(p, "Svuota la bozza").click();
      await at(p, 300);
      ok(!/Aule aperte/.test(await viva(p).innerText()), "non svuota");
      await b(p.locator(".avviso"), "Annulla").click();
      await at(p, 300);
      ok(/Aule aperte/.test(await viva(p).innerText()), "annulla");
    },
  ],
  [
    "scritto a mano: piu' slide",
    "post/nuovo/spotted-carosello",
    async (p) => {
      await compila(p, "Messaggio", "Uno");
      await b(p, "Aggiungi una slide").click();
      await at(p, 700);
      await compila(p, "Messaggio", "Due");
      await b(p, "Sposta prima").click();
      await at(p, 800);
      ok(/1 di 2/.test((await testo(p)).replace(/\s+/g, " ")) && /Due/.test(await viva(p).innerText()), "ordine");
      await b(p, "Elimina la slide").click();
      await at(p, 700);
      ok(/Uno/.test(await viva(p).innerText()), "togli");
    },
  ],
  [
    "una foto dal computer",
    "post/nuovo/divulgativo",
    async (p) => {
      await p.locator(".ritocca input[type=file]").evaluate((e) => {
        (e as HTMLInputElement).hidden = false;
      });
      await b(p, "Scegli un'immagine")
        .click()
        .catch(() => {});
      await p.locator(".ritocca input[type=file]").setInputFiles("public/studio/bersaglio.png");
      await at(p, 700);
      ok((await viva(p).locator("img[src^=data]").count()) === 1, "non c'e'");
      await b(p, "Togli").click();
      await at(p, 200);
      ok((await viva(p).locator("img[src^=data]").count()) === 0, "resta");
    },
  ],
  [
    "il link per la storia",
    "post",
    async (p) => {
      await b(p, "Copia un link").click();
      await at(p, 300);
      await foglio(p).getByLabel("Zona").selectOption("BOCCONI");
      await b(foglio(p), "Copia il link").click();
      await at(p, 300);
      ok(
        (await p.evaluate(() => navigator.clipboard.readText())) ===
          "https://agora.theproject.world/milano/bocconi/spotted",
        await p.evaluate(() => navigator.clipboard.readText()),
      );
    },
  ],
  [
    "un post uscito: si riguarda, e si rimette in lavorazione",
    "post/uscito/p1",
    async (p) => {
      ok(/Si sono trovati/.test(await testo(p)), "esito");
      await b(p, "Rimetti in lavorazione").click();
      await at(p, 700);
      ok((await ultima(p)).isValidatedForCarousel, "non torna");
    },
  ],
  [
    "i due strumenti coi tuoi sfondi",
    "post",
    async (p) => {
      for (const t of ["Post con i tuoi sfondi", "Storie con i tuoi sfondi"]) {
        await b(p, "Nuovo post").click();
        await p.getByRole("menuitem", { name: new RegExp(t) }).click();
        await at(p, 1200);
        ok((await p.locator("h1").innerText()) === t && (await p.locator(".ac-next button").count()) > 1, t);
        await b(p, "Torna ai post").click();
        await at(p);
      }
    },
  ],
  [
    "niente ancora: dice cosa fare",
    "post",
    async (p) => {
      ok(/Tieni un messaggio per iniziare un post/.test(await testo(p)), "colonne");
      await p.evaluate(() => {
        location.hash = "#post/POLIMI";
      });
      await at(p);
      ok(/Il post è vuoto/.test(await testo(p)), "post");
    },
    "?vuoto",
  ],
  [
    "il database rifiuta: si dice, e il testo resta",
    "post/POLIMI/ritocca",
    async (p) => {
      await scrivi(p, "dove", "Aula X");
      await at(p, 1100);
      ok(/Impossibile salvare/.test(await testo(p)) && /Aula X/.test(await viva(p).innerText()), "zitto");
    },
    "?guasto",
  ],
]);
