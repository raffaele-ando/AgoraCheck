/* Home, Statistiche, Impostazioni, e cio' che tiene insieme tutto. */
import { at, b, foglio, linguetta, menu, ok, prova, scritture, testo, type Page } from "./banco";

const etichetta = (p: Page) => p.getByLabel("Testo", { exact: true });
const inclusa = async (p: Page, t: string) => JSON.stringify(await scritture(p, "settings")).includes(t);

void prova("pagine", [
  [
    "Home: si va dove dice",
    "home",
    async (p) => {
      ok(/61/.test(await p.locator(".eroe").innerText()), "conto");
      await p.locator(".copertina", { hasText: "PoliMi" }).first().click();
      await at(p);
      ok(/#post\/POLIMI/.test(p.url()), p.url());
      await p.goBack();
      await at(p);
      await p.locator(".recenti button").first().click();
      await at(p);
      ok(/#post\/uscito/.test(p.url()), p.url());
      await p.goBack();
      await at(p);
      await b(p, /negli ultimi 7 giorni/).click();
      await at(p, 900);
      ok(/Messaggi ricevuti/.test(await testo(p)), "statistiche");
      await b(p, "Torna alla Home").click();
      await at(p);
      await b(p, /potrebbero essere la stessa/).click();
      await at(p);
      ok(/Sono la stessa persona/.test(await testo(p)), "persone");
    },
  ],
  [
    "il menu porta ovunque, e Indietro torna",
    "home",
    async (p) => {
      for (const [n, h] of [
        ["Messaggi", "messages"],
        ["Post", "post"],
        ["Persone", "profiles"],
      ] as const) {
        await menu(p, new RegExp(n));
        await at(p, 300);
        ok(p.url().includes(`#${h}`), p.url());
      }
      await p.goBack();
      await at(p, 300);
      ok(/#post/.test(p.url()), p.url());
    },
  ],
  [
    "statistiche: il periodo cambia i conti",
    "analytics",
    async (p) => {
      ok(/66 messaggi da 2 persone/.test((await testo(p)).replace(/\s+/g, " ")), "30 giorni");
      await linguetta(p, "7 giorni").click();
      await at(p, 300);
      ok(!/66 messaggi/.test((await testo(p)).replace(/\s+/g, " ")), "7 giorni");
      await b(p, /^18 set: 2 messaggi/).focus();
      await at(p, 150);
      ok(/2 messaggi, 18 set/.test(await testo(p)), "grafico");
    },
  ],
  [
    "statistiche: niente dati, niente numeri inventati",
    "analytics",
    async (p) => {
      const t = await testo(p);
      ok(
        /Nessun messaggio in questo periodo/.test(t) &&
          /Nessuna visita registrata/.test(t) &&
          !/NaN|Infinity|undefined/.test(t),
        t.slice(0, 200),
      );
    },
    "?vuoto",
  ],
  [
    "cosa si conta: chiede, e si ricorda",
    "analytics",
    async (p) => {
      await b(p, "Impostazioni").click();
      await at(p, 500);
      if (!/conteggi/.test(p.url())) {
        await p.goBack();
        await at(p);
        await p.locator(".collegamento").click();
        await at(p, 700);
      }
      ok(/#settings\/conteggi/.test(p.url()), p.url());
      await p.getByRole("switch", { name: "Tutti i browser" }).click();
      await at(p, 300);
      await b(foglio(p), "Tutti i browser").click();
      await at(p);
      ok(await inclusa(p, '"trackAllBrowsers":true'), "non scritto");
      const q = p.getByRole("switch", { name: "Conta questo dispositivo" });
      await q.click();
      ok((await p.evaluate(() => localStorage.getItem("IGNORE_ANALYTICS"))) === "false", "dispositivo");
    },
  ],
  [
    "impostazioni: si cambia sezione senza perdere niente",
    "settings/link",
    async (p, s) => {
      await etichetta(p).fill("NUOVO");
      if (s === "telefono") {
        await b(p, "Tutte le impostazioni").click();
        await at(p, 300);
        ok(/non salvate/.test(await foglio(p).innerText()), "non chiede");
        await b(foglio(p), "Salva ed esci").click();
        await at(p, 700);
        ok((await inclusa(p, "NUOVO")) && /#settings$/.test(p.url()), p.url());
        return;
      }
      await b(p, "Salva").click();
      await at(p);
      ok((await inclusa(p, "NUOVO")) && !(await p.locator(".pannello:not([hidden]) .avanti").count()), "salva");
    },
  ],
  [
    "non salvato: resta, esci, salva, Indietro",
    "home",
    async (p) => {
      await p.evaluate(() => {
        location.hash = "#settings/link";
      });
      await at(p, 900);
      await etichetta(p).fill("NUOVO");
      await menu(p, /^Home/).catch(() => {});
      await b(foglio(p), "Resta qui").click();
      await at(p, 200);
      ok((await etichetta(p).inputValue()) === "NUOVO", "resta");
      await p.goBack();
      await at(p, 300);
      ok(/#settings\/link/.test(p.url()) && /non salvate/.test(await foglio(p).innerText()), "Indietro perde");
      await b(foglio(p), "Esci senza salvare").click();
      await at(p);
      ok(!/settings/.test(p.url()) && !(await inclusa(p, "NUOVO")), p.url());
    },
  ],
  [
    "non salvato e il database rifiuta: si resta",
    "settings/link",
    async (p) => {
      await etichetta(p).fill("NUOVO");
      await menu(p, /^Home/);
      await b(foglio(p), "Salva ed esci").click();
      await at(p, 700);
      ok(/#settings/.test(p.url()) && /Impossibile salvare/.test(await testo(p)), "esce");
    },
    "?guasto",
  ],
  [
    "WhatsApp: corregge, rifiuta, aggiunge una zona",
    "settings/whatsapp",
    async (p) => {
      const c = p.getByLabel("Milano", { exact: true });
      await c.fill("ciao");
      await b(p, "Salva").click();
      await at(p, 300);
      ok(/Questi link non sono validi: Milano/.test(await testo(p)) && !(await inclusa(p, "ciao")), "ciao");
      await c.fill("chat.whatsapp.com/AbC1");
      await b(p, "Salva").click();
      await at(p);
      ok(await inclusa(p, "https://chat.whatsapp.com/AbC1"), "https");
      await p.getByLabel("Aggiungi una zona").fill("napoli");
      await b(p, "Aggiungi").click();
      await at(p, 200);
      ok((await p.getByLabel("Napoli", { exact: true }).count()) === 1, "zona");
      await b(p, "Elimina Napoli").click();
      await at(p, 200);
      ok((await p.getByLabel("Napoli", { exact: true }).count()) === 0, "togli");
    },
  ],
  [
    "eventi: aggiungi, nascondi, salva, togli",
    "settings/eventi",
    async (p) => {
      await b(p, "Aggiungi un evento").click();
      await p.getByLabel("Titolo").filter({ visible: true }).first().fill("Festa");
      await p.getByRole("switch", { name: "Festa" }).click();
      await b(p, "Salva").click();
      await at(p);
      ok(await inclusa(p, '"enabled":false,"targetLocation":"all","title":"Festa"'), "non salvato");
      await b(p, "Elimina l'evento").click();
      await at(p, 200);
      ok((await p.locator("[data-evento]").count()) === 0, "togli");
    },
  ],
  [
    "accessi: email sbagliata, dai, togli",
    "settings/accessi",
    async (p) => {
      const c = p.getByLabel("Email della persona da aggiungere");
      await c.fill("ciao@");
      await b(p, "Dai l'accesso").click();
      await at(p, 200);
      ok(/non è completo/.test(await testo(p)), "controllo");
      await c.fill("prova@gmail.com");
      await b(p, "Dai l'accesso").click();
      await at(p);
      await b(p, "Togli l'accesso a prova@gmail.com").click();
      await at(p, 200);
      await b(foglio(p), "Togli l'accesso").click();
      await at(p);
      const w = await scritture(p, "admins");
      ok(w.length === 2 && w[1]![0] === "delete", `${w.length}`);
    },
  ],
  [
    "loghi: grandezza, e annulla le modifiche",
    "settings/loghi",
    async (p) => {
      const c = p.getByLabel("Nome della zona");
      await c.focus();
      for (let i = 0; i < 4; i++) await p.keyboard.press("ArrowRight");
      await at(p, 200);
      ok(/120%/.test(await testo(p)), "valore");
      await b(p, "Annulla le modifiche").click();
      await at(p, 200);
      ok(!/120%/.test(await testo(p)), "torna");
      await c.focus();
      await p.keyboard.press("ArrowRight");
      await b(p, "Salva").click();
      await at(p);
      ok(
        (await scritture(p, "settings")).some((x) => x[2] === "logo_scales"),
        "salva",
      );
    },
  ],
  [
    "tema scuro, e si ricorda",
    "settings/account",
    async (p) => {
      await p.getByRole("switch", { name: "Tema scuro" }).click();
      await at(p, 200);
      ok(
        await p.evaluate(
          () => document.documentElement.classList.contains("dark-theme") && localStorage.getItem("theme") === "dark",
        ),
        "non cambia",
      );
    },
  ],
  [
    "il database non risponde: lo dice",
    "home",
    async (p) => {
      await at(p, 5200);
      ok(/Impossibile caricare i dati/.test(await testo(p)) && (await b(p, "Ricarica").isVisible()), "zitto");
    },
    "?bloccato",
  ],
]);
