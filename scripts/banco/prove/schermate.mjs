/*
 * Ogni schermata, finestra e menu della dashboard, col modo di arrivarci.
 * Le usa `coerenza.mjs` per leggere i testi e per fare le foto: una
 * schermata nuova si aggiunge qui, e da quel momento e' controllata.
 */
const v = (p, name) => p.getByRole("button", { name }).filter({ visible: true }).first();
const R = (p, i) => p.locator("[data-riga]").nth(i);
const tutti = async (p) => { await v(p, /^Tutti/).click(); await p.waitForTimeout(200); };
const persona = (vista, nome = "Non identificato") => async (p) => { await tutti(p); await p.locator("[data-persona]", { hasText: nome }).first().click(); await p.waitForTimeout(500); if (vista) await v(p, vista).click(); };
const seleziona = async (p) => { await v(p, "Cosa leggere").click(); await p.getByRole("menuitem", { name: /^Seleziona/ }).click(); await p.waitForTimeout(200); for (const i of [0, 1]) await R(p, i).locator("[data-testo]").first().click(); };
const conferma = (p) => p.getByRole("dialog").waitFor();

export const SCHERMATE = [
  ["messages", "tavolo", async () => {}],
  ["messages", "tavolo-pieno", async () => {}, "?molti"],
  ["messages/m1", "tavolo-foglio", async () => {}],
  ["messages/p1", "tavolo-foglio-tecnici", async (p) => p.getByText("Dati tecnici").click()],
  ["messages", "tavolo-leggere", async (p) => v(p, "Cosa leggere").click()],
  ["messages", "tavolo-altro", async (p) => v(p, /^Altro/).click()],
  ["messages", "tavolo-ateneo", async (p) => { await R(p, 0).getByRole("button", { name: "Scegli" }).click(); await conferma(p); }],
  ["messages/m2", "tavolo-elimina", async (p) => { await v(p, "Elimina").click(); await p.waitForTimeout(300); }],
  ["messages", "tavolo-selezione", seleziona],
  ["messages", "tavolo-raggruppa", async (p) => { await seleziona(p); await v(p, /^Altro$/).click(); await p.getByRole("menuitem", { name: "Raggruppa" }).click(); await conferma(p); }],
  ["messages", "tavolo-pubblicati", async (p) => { await v(p, "Cosa leggere").click(); await p.getByRole("menuitemradio", { name: /^Pubblicati/ }).click(); }],
  ["messages", "tavolo-tutti", async (p) => { await v(p, "Cosa leggere").click(); await p.getByRole("menuitemradio", { name: /^Tutti/ }).click(); }],
  ["messages", "tavolo-cerca", async (p) => { await v(p, "Cerca").click(); await p.getByLabel("Cerca in tutti i messaggi").fill("ragazza"); }],
  ["messages", "tavolo-niente", async (p) => { await v(p, "Cerca").click(); await p.getByLabel("Cerca in tutti i messaggi").fill("zzz"); }],
  ["studio/carosello/POLIMI", "palco", async () => {}, "?molti"],
  ["studio/carosello/POLIMI", "palco-slide", async (p) => p.locator("[data-slide]").nth(2).getByRole("button").click(), "?molti"],
  ["studio/carosello/POLIMI", "palco-nuovo", async (p) => v(p, "Nuovo").click(), "?molti"],
  ["studio/carosello/POLIMI", "palco-scrive", async (p) => p.locator("[data-tocca=messaggio]").first().click(), "?molti"],
  ["studio/carosello/POLIMI", "palco-scaricato", async (p) => { await v(p, /^Scarica/).click(); await v(p, /^Segna pubblicat/).waitFor(); }],
  ["studio/carosello/POLIMI", "palco-link", async (p) => { await v(p, /^Scarica/).click(); await v(p, "Link Instagram").click(); await conferma(p); }],
  ["studio/storia/m1", "palco-storia", async () => {}],
  ["studio/risultati/p1", "palco-risultati", async () => {}],
  ["studio/risultati/m5", "palco-sondaggio", async () => {}],
  ["studio/nuovo/divulgativo", "palco-divulgativo", async () => {}],
  ["profiles", "profili", async () => {}],
  ["profiles", "profili-tutti", tutti],
  ["profiles", "profili-aperto", persona()],
  ["profiles", "profili-dispositivi", persona("Dispositivi")],
  ["profiles", "profili-tecnici", persona("Dati tecnici")],
  ["profiles", "profili-perche", persona("Perché sono uniti", "Sara M.")],
  ["profiles", "profili-niente", async (p) => { await tutti(p); await p.getByLabel("Cerca nome").fill("zzz"); }],
  ["profiles", "profili-unisci", async (p) => { await persona()(p); await v(p, "Unisci con…").click(); await conferma(p); }],
  ["profiles", "profili-modifica", async (p) => { await persona()(p); await v(p, /^(Modifica|Dai un nome)$/).click(); await conferma(p); }],
  ["carousel", "archivio-carosello", async () => {}],
  ["carousel", "archivio-scarica", async (p) => { await v(p, /^Scarica \d/).click(); await conferma(p); }],
  ["story_template", "archivio-template", async () => {}],
  ["story_template", "archivio-riepilogo", async (p) => v(p, "Riepilogo").click()],
  ["analytics", "statistiche", async () => {}],
  ["analytics", "statistiche-sempre", async (p) => { await v(p, "Sempre").click(); await p.waitForTimeout(200); await p.getByText("Con quali dispositivi").click(); }],
  ["settings", "impostazioni", async () => {}],
  ["settings/loghi", "impostazioni-loghi", async () => {}],
  ["settings/eventi", "impostazioni-eventi", async (p) => v(p, "Aggiungi evento").click()],
  ["settings/whatsapp", "impostazioni-whatsapp", async (p) => v(p, /^Mostra tutte/).click()],
  ["settings/link", "impostazioni-link", async () => {}],
  ["settings/conteggi", "impostazioni-conteggi", async () => {}],
  ["settings/accessi", "impostazioni-accessi", async () => {}],
  ["settings/link", "impostazioni-uscita", async (p) => { await p.locator("input[type=text]").filter({ visible: true }).first().fill("NUOVO"); await v(p, "Torna ai messaggi").click(); await conferma(p); }],
];
