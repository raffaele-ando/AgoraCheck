/*
 * Le parole e i formati, in un posto solo: la stessa cosa si chiama uguale
 * nel menu, nel titolo, nel pulsante e nell'avviso.
 *
 * - maiuscola solo all'inizio; citazioni fra «»; puntini con …; vuoto con —
 * - «Tieni» e «Scarta» per i messaggi, «Togli» toglie da qui e basta,
 *   «Elimina» cancella per sempre
 * - un messaggio finisce su Instagram, come post o come storia
 * - il sito non parla di se': «Impossibile salvare», non «Non sono riuscito»
 * - un errore dice cos'e' successo e cosa fare; il testo tecnico va in console
 * - il pulsante dice cosa succede quando lo premi
 * Le controlla scripts/banco/prove/parole.ts.
 */
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { formatArea, LOCATIONS } from "../../dati/atenei";
import { statoDi, tipoDi, type MessaggioFlusso, type Uscita } from "../../messaggi/messaggi";
import type { StatoVisto } from "../../componenti";

export const PAGINE = {
  home: "Home",
  messages: "Messaggi",
  post: "Post",
  profiles: "Persone",
  analytics: "Statistiche",
  settings: "Impostazioni",
  carousel: "Post con i tuoi sfondi",
  story_template: "Storie con i tuoi sfondi",
} as const;
export const TIPI = { spotted: "Spotted", ricerca: "Ricerca", sondaggio: "Sondaggio" } as const;
export const USCITE: Record<Uscita, string> = { carosello: "Post", storia: "Storia", altro: "Pubblicato" };
export const VUOTO = "—";
export const SENZA_NOME = "Senza nome";

type Data = Date | number | { toDate: () => Date } | null | undefined;
const data = (d: Data): Date | null => {
  if (!d) return null;
  const x = typeof d === "object" && "toDate" in d ? d.toDate() : new Date(d);
  return Number.isNaN(x.getTime()) ? null : x;
};
const scrivi = (modello: string) => (d: Data) => {
  const x = data(d);
  return x ? format(x, modello, { locale: it }) : VUOTO;
};
/** «18 set 2026, 19:00» */
export const dataPiena = scrivi("d MMM yyyy, HH:mm");
/** «18 set» */
export const giorno = scrivi("d MMM");
const oraDi = scrivi("HH:mm");
/** «oggi, 19:00», «ieri, 19:00», «12 set, 19:00», «12 set 2025»: vicino serve l'ora, lontano l'anno. */
export function quando(d: Data): string {
  const x = data(d);
  if (!x) return VUOTO;
  const mezzanotte = new Date();
  mezzanotte.setHours(0, 0, 0, 0);
  const giorni = Math.floor((mezzanotte.getTime() - x.getTime()) / 86_400_000) + 1;
  if (giorni <= 0) return `oggi, ${oraDi(x)}`;
  if (giorni === 1) return `ieri, ${oraDi(x)}`;
  return x.getFullYear() === mezzanotte.getFullYear() ? `${giorno(x)}, ${oraDi(x)}` : scrivi("d MMM yyyy")(x);
}
export const numero = (n: number) => n.toLocaleString("it-IT");
export const quanti = (n: number, uno: string, molti: string) => `${numero(n)} ${n === 1 ? uno : molti}`;

export function nomeZona(z: string | null | undefined): string {
  if (!z) return VUOTO;
  if (z.toLowerCase() === "default") return "Tutte le altre zone";
  const chiave = z.toUpperCase();
  return chiave === "IULM" ? chiave : formatArea(chiave, "");
}
export const nomeAteneo = (a: string) => (a && a !== "-" ? nomeZona(a) : "Senza ateneo");
export const ZONE = Object.entries(LOCATIONS).flatMap(([citta, aree]) => [citta, ...aree.filter((a) => a !== citta)]);

/** Lo stato che si vede: chi e' tenuto e gia' scaricato aspetta solo di uscire. */
export function statoVisto(m: MessaggioFlusso): StatoVisto {
  const s = statoDi(m);
  if (s === "scelto") return m.downloadedAt ? "pronto" : "tenuto";
  return s === "archiviato" ? "scartato" : s;
}
/** Senza un ateneo non si sa in quale post metterlo. */
export const mancaAteneo = (m: MessaggioFlusso) => !(m.area || m.city) && tipoDi(m) !== "sondaggio";
