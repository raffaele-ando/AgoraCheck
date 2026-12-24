/*
 * Le parole della dashboard, in un posto solo.
 *
 * Prima ogni pannello scriveva le sue, e la stessa cosa aveva piu' nomi: il
 * menu diceva «Configurazione» e apriva «Impostazioni Dashboard», una scheda
 * contava «Totale Avvistamenti» e la sua finestra si chiamava «Messaggi in
 * tutto». Qui il menu, il titolo e la finestra leggono la stessa costante:
 * per farli divergere bisogna volerlo.
 *
 * Le regole, per chi aggiunge un testo:
 * - maiuscola solo all'inizio: «Salva link», non «Salva Link»;
 * - «Rimuovi» toglie da qui e basta, «Elimina» cancella per sempre;
 * - «Scarica» quando ne esce un file, «Unisci» per i profili, «Raggruppa»
 *   per i messaggi;
 * - citazioni fra «», puntini con …, vuoto con —;
 * - un errore dice cos'e' successo e cosa fare; il testo tecnico va in console.
 *
 * `scripts/banco/prove/coerenza.mjs` controlla che valgano su ogni schermata.
 */
import { createContext, useContext } from "react";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { LOCATIONS, formatArea } from "../../../data/locations";

/** Il nome di ogni pagina: menu, barra del telefono, titolo, avvisi. */
export const PAGINE = {
  messages: "Messaggi",
  profiles: "Profili",
  analytics: "Statistiche",
  studio: "Studio",
  settings: "Impostazioni",
} as const;

/** I due strumenti in archivio dentro lo Studio. */
export const STRUMENTI_STUDIO = {
  carousel: "Carosello coi tuoi sfondi",
  story_template: "Storie coi tuoi sfondi",
} as const;

/** I modelli di un messaggio, coi nomi del menu e non con la chiave. */
export const TIPI = {
  spotted: "Spotted",
  ricerca: "Ricerca",
  sondaggio: "Sondaggio",
  risultati: "Risultati spotted",
  risultati_sondaggio: "Risultati sondaggio",
} as const;

/** Lo stato di un messaggio: la parola che si legge ovunque. */
export const STATI = {
  nuovo: "Nuovo",
  scelto: "Scelto",
  pubblicato: "Pubblicato",
  archiviato: "Archiviato",
} as const;
/** Gli stessi, da elenco: sono le schede dei Messaggi. */
export const SCHEDE_MESSAGGI = {
  nuovo: "Nuovi",
  scelto: "Scelti",
  pubblicato: "Pubblicati",
  archiviato: "Archiviati",
  tutti: "Tutti",
} as const;

/** Chi non ha un nome. La persona e il dispositivo sono due cose diverse. */
export const NON_IDENTIFICATO = "Non identificato";
export const SENZA_NOME = "Senza nome";

/** Il dato che non c'e', sempre lo stesso segno. */
export const VUOTO = "—";

/* ── Date e numeri ───────────────────────────────────────────────────── */

const data = (d: any): Date | null => {
  if (!d) return null;
  const x = d.toDate ? d.toDate() : new Date(d);
  return isNaN(x.getTime()) ? null : x;
};
const scrivi = (modello: string) => (d: any) => {
  const x = data(d);
  return x ? format(x, modello, { locale: it }) : VUOTO;
};
/** «18 set, 19:00» — negli elenchi, dove l'anno si sa. */
export const dataBreve = scrivi("d MMM, HH:mm");
/** «18 set 2026, 19:00» — nelle tabelle e nei dettagli. */
export const dataPiena = scrivi("d MMM yyyy, HH:mm");
/** «18 set» — sull'asse di un grafico. */
export const giorno = scrivi("d MMM");

export const numero = (n: number) => n.toLocaleString("it-IT");
/** «1 messaggio», «39 messaggi». */
export const quanti = (n: number, uno: string, molti: string) => `${numero(n)} ${n === 1 ? uno : molti}`;

/* ── Zone ────────────────────────────────────────────────────────────── */

const SIGLE: Record<string, string> = { IULM: "IULM" };
/**
 * La zona come si legge, non come sta nel database. `DEFAULT` e' la chiave
 * di cio' che vale dove non c'e' niente di specifico, e si dice cosi'.
 */
export function nomeZona(z: string | null | undefined): string {
  if (!z) return VUOTO;
  if (z.toLowerCase() === "default") return "Tutte le altre zone";
  const chiave = z.toUpperCase();
  return SIGLE[chiave] ?? formatArea(chiave, "");
}
/** L'ateneo in una riga: «Milano» per la citta' intera, «PoliMi» per la zona. */
export const nomeAteneo = (a: string) => (a ? nomeZona(a) : "Senza ateneo");
/** Tutte le zone, ognuna una volta, nell'ordine di `LOCATIONS`. */
export const ZONE = Object.entries(LOCATIONS).flatMap(([citta, aree]) => [citta, ...aree.filter((a) => a !== citta)]);

/* ── I pannelli condivisi ────────────────────────────────────────────── */

const Nuova = createContext(false);
/** Lo mette solo la dashboard nuova, intorno a tutto. */
export const DashboardNuova = ({ children }: { children: React.ReactNode }) => (
  <Nuova.Provider value={true}>{children}</Nuova.Provider>
);
/**
 * Alcuni pannelli servono anche alla dashboard Classica, che deve restare
 * com'e' parola per parola. `t("di prima", "di adesso")` sceglie da solo.
 */
export function useParole() {
  const nuova = useContext(Nuova);
  return <T,>(classica: T, adesso: T): T => (nuova ? adesso : classica);
}

/** Il browser come lo chiama chi lo usa. */
export const nomeBrowser = (b: string | undefined) => (b === "Instagram In-App" ? "Instagram" : !b || /sconosciut/i.test(b) ? "" : b);
