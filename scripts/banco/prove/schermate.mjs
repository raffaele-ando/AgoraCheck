/*
 * Ogni schermata, finestra e menu della dashboard, col modo di arrivarci.
 * Le usa `coerenza.mjs` per leggere i testi e per fare le foto: una
 * schermata nuova si aggiunge qui, e da quel momento e' controllata.
 */
const v = (p, name) => p.getByRole("button", { name }).filter({ visible: true }).first();
const R = (p, i) => p.locator("[data-riga]").nth(i);
const tutti = async (p) => { await v(p, /^Tutti/).click(); await p.waitForTimeout(200); };
const persona = (vista, nome = "Non identificato") => async (p) => { await tutti(p); await p.locator("[data-persona]", { hasText: nome }).first().click(); await p.waitForTimeout(500); if (vista) await v(p, vista).click(); };
const conferma = (p) => p.getByRole("dialog").waitFor();

export const SCHERMATE = [
  ["messages", "messaggi", async () => {}],
  ["messages", "messaggi-aperto", (p) => R(p, 0).click()],
  ["messages", "messaggi-tecnici", async (p) => { await R(p, 0).click(); await p.getByText("Dati tecnici").click(); }],
  ["messages", "messaggi-altro", async (p) => { await R(p, 1).click(); await p.waitForTimeout(300); await v(p, "Altro").click(); }],
  ["messages", "messaggi-ateneo", async (p) => { await R(p, 0).click(); await p.waitForTimeout(400); await v(p, /^Scegli$/).click(); await conferma(p); }],
  ["messages", "messaggi-elimina", async (p) => { await R(p, 1).click(); await p.waitForTimeout(300); await v(p, "Altro").click(); await p.getByRole("menuitem", { name: "Elimina" }).click(); await conferma(p); }],
  ["messages", "messaggi-selezione", async (p) => { await v(p, "Seleziona").click(); await R(p, 0).click(); await R(p, 1).click(); }],
  ["messages", "messaggi-raggruppa", async (p) => { await v(p, "Seleziona").click(); await R(p, 0).click(); await R(p, 1).click(); await v(p, "Altro").click(); await p.getByRole("menuitem", { name: "Raggruppa" }).click(); await conferma(p); }],
  ["messages", "messaggi-scelti", async (p) => { await v(p, /^Scelti/).click(); await p.waitForTimeout(200); await R(p, 0).click(); }],
  ["messages", "messaggi-pubblicati", async (p) => { await v(p, /^Pubblicati/).click(); await p.waitForTimeout(200); await R(p, 0).click(); }],
  ["messages", "messaggi-archiviati", async (p) => v(p, /^Archiviati/).click()],
  ["messages", "messaggi-cerca", async (p) => p.getByLabel("Cerca in tutti i messaggi").fill("ragazza")],
  ["messages", "messaggi-niente", async (p) => p.getByLabel("Cerca in tutti i messaggi").fill("zzz")],
  ["profiles", "profili", async () => {}],
  ["profiles", "profili-tutti", tutti],
  ["profiles", "profili-aperto", persona()],
  ["profiles", "profili-dispositivi", persona("Dispositivi")],
  ["profiles", "profili-tecnici", persona("Dati tecnici")],
  ["profiles", "profili-perche", persona("Perché sono uniti", "Sara M.")],
  ["profiles", "profili-niente", async (p) => { await tutti(p); await p.getByLabel("Cerca nome").fill("zzz"); }],
  ["profiles", "profili-unisci", async (p) => { await persona()(p); await v(p, "Unisci con…").click(); await conferma(p); }],
  ["profiles", "profili-modifica", async (p) => { await persona()(p); await v(p, /^(Modifica|Dai un nome)$/).click(); await conferma(p); }],
  ["studio", "studio", async () => {}],
  ["studio", "studio-link", async (p) => { await v(p, "Link Instagram").click(); await conferma(p); }],
  ["studio/carosello/POLIMI", "studio-carosello", async () => {}, "?molti"],
  ["studio/carosello/POLIMI", "studio-scaricato", async (p) => { await v(p, /^Scarica/).click(); await v(p, /^Segna pubblicat/).waitFor(); }],
  ["studio/storia/m1", "studio-storia", async () => {}],
  ["studio/risultati/p1", "studio-risultati", async () => {}],
  ["studio/storia/m5", "studio-sondaggio", async () => {}],
  ["studio/risultati/m5", "studio-sondaggio-risultati", async () => {}],
  ["studio/nuovo/divulgativo", "studio-divulgativo", async () => {}],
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
  ["settings/link", "impostazioni-uscita", async (p) => { await p.locator("input[type=text]").filter({ visible: true }).first().fill("NUOVO"); await v(p, "Profili").click(); await conferma(p); }],
];
