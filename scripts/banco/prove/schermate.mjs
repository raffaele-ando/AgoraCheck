/*
 * Ogni schermata, finestra e menu della dashboard, col modo di arrivarci.
 * Le usa `coerenza.mjs` per leggere i testi e per fare le foto: una
 * schermata nuova si aggiunge qui, e da quel momento e' controllata.
 */
const v = (p, name) => p.getByRole("button", { name }).filter({ visible: true }).first();
const A = (p, i) => p.locator("article").nth(i);
const riga = (p) => A(p, 1).locator("p").first().click();
const sara = (p) => p.locator("h3", { hasText: "Sara M." }).click();
const vista = (nome) => async (p) => { await sara(p); await v(p, nome).click(); };
const conferma = (p) => p.getByRole("dialog").waitFor();

export const SCHERMATE = [
  ["messages", "messaggi", async () => {}],
  ["messages", "messaggi-riga", riga],
  ["messages", "messaggi-tecnici", async (p) => { await riga(p); await A(p, 1).getByText("Dati tecnici").click(); }],
  ["messages", "messaggi-zona", async (p) => { await riga(p); await A(p, 1).getByText("Aggiungi zona").click(); }],
  ["messages", "messaggi-esito", async (p) => { await riga(p); await A(p, 1).getByText("Aggiungi esito").click(); }],
  ["messages", "messaggi-storia", async (p) => { await riga(p); await A(p, 1).getByLabel("Scarica storia").filter({ visible: true }).click(); await conferma(p); }],
  ["messages", "messaggi-elimina", async (p) => { await riga(p); await A(p, 1).getByLabel("Elimina messaggio").filter({ visible: true }).click(); await conferma(p); }],
  ["messages", "messaggi-selezione", async (p) => { await v(p, /^Seleziona/).click(); await A(p, 0).locator("p").first().click(); await A(p, 1).locator("p").first().click(); }],
  ["messages", "messaggi-raggruppa", async (p) => { await v(p, /^Seleziona/).click(); await A(p, 0).locator("p").first().click(); await A(p, 1).locator("p").first().click(); await v(p, "Raggruppa").click(); await conferma(p); }],
  ["messages", "messaggi-archiviati", async (p) => v(p, "Archiviati").click()],
  ["messages", "messaggi-avviso", async (p) => { await riga(p); await v(p, /^Archivia$/).click(); }],
  ["messages", "messaggi-vuoto", async (p) => p.getByPlaceholder(/Cerca/).first().fill("zzzz")],
  ["messages", "messaggi-link", async (p) => { const s = p.locator("summary", { hasText: "Link Instagram" }).filter({ visible: true }); if (await s.count()) await s.click(); else await v(p, "Link Instagram").click(); }],
  ["messages", "messaggi-fondo", async (p) => p.evaluate(() => scrollTo(0, 99999))],
  ["messages", "account", async (p) => v(p, "Il tuo account").click()],
  ["profiles", "profili", async () => {}],
  ["profiles", "profili-dispositivi", async (p) => p.locator("summary", { hasText: /dispositiv/ }).last().click()],
  ["profiles", "profili-unisci", async (p) => { await v(p, "Unisci…").click(); await conferma(p); }],
  ["profiles", "profili-modifica", async (p) => { await p.locator("summary", { hasText: /dispositiv/ }).last().click(); await v(p, "Modifica").click(); await conferma(p); }],
  ["profiles", "scheda-cronologia", sara],
  ["profiles", "scheda-dispositivi", vista(/^Dispositivi/)],
  ["profiles", "scheda-tecnici", vista("Dati tecnici")],
  ["profiles", "scheda-perche", vista("Perché sono uniti")],
  ["analytics", "statistiche", async () => {}],
  ["analytics", "statistiche-messaggi", async (p) => { await v(p, /^Messaggi\s*65/).click(); await conferma(p); }],
  ["analytics", "statistiche-profili", async (p) => { await v(p, /^Profili\s*\d/).click(); await conferma(p); }],
  ["analytics", "statistiche-dispositivi", async (p) => { await v(p, /^Dispositivi\s*\d/).click(); await conferma(p); }],
  ["analytics", "statistiche-visite", async (p) => { await v(p, /^Visite\s*\d/).click(); await conferma(p); }],
  ["studio", "studio", async () => {}],
  ["studio", "studio-slide", async (p) => { await v(p, "Aggiungi slide").click(); await v(p, "Aggiungi slide").click(); }],
  ["carousel", "carosello", async () => {}],
  ["carousel", "carosello-scarica", async (p) => { await v(p, /^Scarica \d/).click(); await conferma(p); }],
  ["story_template", "template", async () => {}],
  ["story_template", "template-riepilogo", async (p) => v(p, "Riepilogo").click()],
  ["settings", "impostazioni", async (p) => { for (const t of ["Link Instagram", "Loghi", "Gruppi WhatsApp", "Eventi multisala", "Accessi"]) { const n = p.locator('button[aria-expanded="false"]', { hasText: t }).filter({ visible: true }); if (await n.count()) await n.click(); } await p.evaluate(() => scrollTo(0, 0)); }],
  ["settings", "impostazioni-evento", async (p) => { const s = p.locator("button[aria-expanded]", { hasText: "Eventi" }); if (await s.count() && (await s.getAttribute("aria-expanded")) === "false") await s.click(); await v(p, "Aggiungi evento").click(); }],
  ["settings", "impostazioni-uscita", async (p) => { await p.locator("input").first().fill("NUOVO"); await v(p, "Profili").click(); await conferma(p); }],
];
