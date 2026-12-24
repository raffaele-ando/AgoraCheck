/*
 * Ogni schermata, finestra e menu della dashboard, col modo di arrivarci.
 * Le usa `coerenza.mjs` per leggere i testi e per fare le foto: una
 * schermata nuova si aggiunge qui, e da quel momento e' controllata.
 */
const v = (p, name) => p.getByRole("button", { name }).filter({ visible: true }).first();
const R = (p, i) => p.locator("[data-riga]").nth(i);
const sara = (p) => p.locator("h3", { hasText: "Sara M." }).click();
const vista = (nome) => async (p) => { await sara(p); await v(p, nome).click(); };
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
  ["profiles", "profili-dispositivi", async (p) => p.locator("summary", { hasText: /dispositiv/ }).last().click()],
  ["profiles", "profili-unisci", async (p) => { await v(p, "Unisci…").click(); await conferma(p); }],
  ["profiles", "profili-modifica", async (p) => { await p.locator("summary", { hasText: /dispositiv/ }).last().click(); await v(p, "Modifica").click(); await conferma(p); }],
  ["profiles", "scheda-cronologia", sara],
  ["profiles", "scheda-dispositivi", vista(/^Dispositivi/)],
  ["profiles", "scheda-tecnici", vista("Dati tecnici")],
  ["profiles", "scheda-perche", vista("Perché sono uniti")],
  ["analytics", "statistiche", async () => {}],
  ["analytics", "statistiche-messaggi", async (p) => { await v(p, /^Messaggi\s*67/).click(); await conferma(p); }],
  ["analytics", "statistiche-profili", async (p) => { await v(p, /^Profili\s*\d/).click(); await conferma(p); }],
  ["analytics", "statistiche-dispositivi", async (p) => { await v(p, /^Dispositivi\s*\d/).click(); await conferma(p); }],
  ["analytics", "statistiche-visite", async (p) => { await v(p, /^Visite\s*\d/).click(); await conferma(p); }],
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
  ["settings", "impostazioni", async (p) => { for (const t of ["Link Instagram", "Loghi", "Gruppi WhatsApp", "Eventi multisala", "Accessi"]) { const n = p.locator('button[aria-expanded="false"]', { hasText: t }).filter({ visible: true }); if (await n.count()) await n.click(); } await p.evaluate(() => scrollTo(0, 0)); }],
  ["settings", "impostazioni-evento", async (p) => { const s = p.locator("button[aria-expanded]", { hasText: "Eventi" }); if (await s.count() && (await s.getAttribute("aria-expanded")) === "false") await s.click(); await v(p, "Aggiungi evento").click(); }],
  ["settings", "impostazioni-uscita", async (p) => { await p.locator("input").first().fill("NUOVO"); await v(p, "Profili").click(); await conferma(p); }],
];
