/*
 * Il percorso di un messaggio, in un posto solo.
 *
 *            ┌─ scegli ───► SCELTO ── pubblica ─► PUBBLICATO
 *   NUOVO ───┤
 *            └─ archivia ─► ARCHIVIATO       (da ognuno si torna indietro)
 *
 * Funzioni pure: dato un messaggio e chi agisce dicono cosa scrivere. Non
 * sanno niente di schermate ne' di Firebase, cosi' un pulsante, una scorciatoia
 * o domani un agente passano tutti di qui e fanno la stessa cosa.
 *
 * Lo stato non e' un campo nuovo: si legge da quelli che c'erano gia', cosi' la
 * dashboard Classica continua a capirci. Un pubblicato li' sta fra gli
 * archiviati; e se la' lo si ripristina, qui torna fra i nuovi.
 */
import { LOCATIONS } from "../dati/atenei";
import { confrontaSlide } from "./ordineCarosello";

type Stato = "nuovo" | "scelto" | "pubblicato" | "archiviato";
export type Tipo = "spotted" | "ricerca" | "sondaggio";
/** Dove e' uscito. */
export type Uscita = "carosello" | "storia" | "altro";

/** «Togli questo campo»: chi scrive lo traduce per il suo database. */
export const TOGLI = "«togli»" as const;
export type Ritocco = Record<string, unknown>;

/** Un momento: come lo da' Firestore, come lo salvava la bacheca di una volta, o gia' una data. */
export interface Istante {
  toDate?: () => Date;
  seconds?: number;
}
export type Momento = Date | Istante | number | string | null;

export interface MessaggioFlusso {
  id: string;
  lookingFor?: string;
  when?: string;
  where?: string;
  city?: string;
  area?: string;
  type?: string;
  instagram?: string;
  resolution?: string;
  pollOptions?: string[];
  createdAt?: Momento;
  isArchived?: boolean;
  isValidatedForCarousel?: boolean;
  isFirstSlideOfCarousel?: boolean;
  carouselOrder?: number;
  chosenAt?: Momento;
  chosenBy?: string;
  /** Quando la sua immagine e' stata scaricata: esce dai conti quando il messaggio cambia stato. */
  downloadedAt?: Momento;
  publishedAt?: Momento;
  publishedBy?: string;
  publishedAs?: Uscita;
}

/**
 * Chi e' nel carosello e' scelto anche se risulta archiviato: nella Classica
 * si archiviava dopo aver aggiunto, e quelle slide aspettano ancora di uscire.
 */
export function statoDi(m: MessaggioFlusso): Stato {
  if (m.isValidatedForCarousel) return "scelto";
  if (!m.isArchived) return "nuovo";
  return m.publishedAt ? "pubblicato" : "archiviato";
}

/** Senza quando ne' dove non e' un avvistamento: e' una domanda agli altri. */
export function tipoDi(m: MessaggioFlusso): Tipo {
  if (m.type === "sondaggio") return "sondaggio";
  if (m.type === "ricerca" || (!m.when?.trim() && !m.where?.trim())) return "ricerca";
  return "spotted";
}

/* ── Ateneo ──────────────────────────────────────────────────────────── */

/**
 * L'ateneo di un messaggio: la zona, o la citta' se la zona non c'e'. E' la
 * chiave dei caroselli, che sono uno per ateneo.
 */
export const ateneoDi = (m: { city?: string; area?: string }): string => (m.area || m.city || "").trim().toUpperCase();

/** Citta' e zona da scrivere quando si sceglie un ateneo da un elenco. */
export function luogoDi(ateneo: string): { city: string; area: string } {
  const citta = Object.keys(LOCATIONS).find((c) => LOCATIONS[c].includes(ateneo));
  return { city: citta ?? ateneo, area: ateneo };
}

/* ── I passaggi ──────────────────────────────────────────────────────── */

const SENZA_USCITA = { publishedAt: TOGLI, publishedBy: TOGLI, publishedAs: TOGLI, downloadedAt: TOGLI };
const SENZA_SCELTA = { isValidatedForCarousel: false, isFirstSlideOfCarousel: false, chosenAt: TOGLI, chosenBy: TOGLI };

/** Va in fondo alla fila: il posto che aveva un tempo ormai e' di un altro. */
export const scegli = (chi: string, quando: Date = new Date()): Ritocco => ({
  isArchived: false,
  isValidatedForCarousel: true,
  isFirstSlideOfCarousel: false,
  carouselOrder: TOGLI,
  chosenAt: quando,
  chosenBy: chi,
  ...SENZA_USCITA,
});

export const archivia = (): Ritocco => ({ isArchived: true, ...SENZA_SCELTA, ...SENZA_USCITA });

export const rimettiFraINuovi = (): Ritocco => ({ isArchived: false, ...SENZA_SCELTA, ...SENZA_USCITA });

/** Chi l'aveva scelto resta scritto: serve alle statistiche. */
export const pubblica = (chi: string, come: Uscita = "altro", quando: Date = new Date()): Ritocco => ({
  isArchived: true,
  isValidatedForCarousel: false,
  isFirstSlideOfCarousel: false,
  publishedAt: quando,
  publishedBy: chi,
  publishedAs: come,
  downloadedAt: TOGLI,
});

/** L'immagine c'e': manca solo che vada online. */
export const scaricato = (quando: Date = new Date()): Ritocco => ({ downloadedAt: quando });

export type Passaggio = "scegli" | "archivia" | "nuovo" | "pubblica";
export function ritoccoPer(p: Passaggio, chi: string, come?: Uscita): Ritocco {
  if (p === "scegli") return scegli(chi);
  if (p === "archivia") return archivia();
  if (p === "pubblica") return pubblica(chi, come);
  return rimettiFraINuovi();
}

const DEL_FLUSSO = [
  "isArchived",
  "isValidatedForCarousel",
  "isFirstSlideOfCarousel",
  "carouselOrder",
  "chosenAt",
  "chosenBy",
  "downloadedAt",
  "publishedAt",
  "publishedBy",
  "publishedAs",
] as const;

/** Cio' che rimette un messaggio esattamente com'era: e' «Annulla». */
export function comEra(m: MessaggioFlusso): Ritocco {
  return Object.fromEntries(DEL_FLUSSO.map((k) => [k, m[k] ?? TOGLI]));
}

/* ── I caroselli ─────────────────────────────────────────────────────── */

/** Instagram ne accetta venti; le altre aspettano il post dopo. */
export const MASSIMO_SLIDE = 20;

/**
 * I caroselli da pubblicare: gli scelti, divisi per ateneo e in ordine di
 * uscita. I sondaggi no: quelli escono in una storia.
 */
export function caroselli<T extends MessaggioFlusso>(messaggi: T[]): { ateneo: string; slide: T[] }[] {
  const per = new Map<string, T[]>();
  for (const m of messaggi)
    if (statoDi(m) === "scelto" && tipoDi(m) !== "sondaggio")
      per.set(ateneoDi(m), [...(per.get(ateneoDi(m)) ?? []), m]);
  return [...per]
    .map(([ateneo, slide]) => ({ ateneo, slide: slide.sort(confrontaSlide) }))
    .sort((a, b) => b.slide.length - a.slide.length || a.ateneo.localeCompare(b.ateneo));
}

/** Le posizioni da scrivere per avere quest'ordine; la prima e' la copertina. */
export function posizioni<T extends MessaggioFlusso>(slide: T[], ordine: string[]): { id: string; dati: Ritocco }[] {
  const per = new Map(slide.map((m) => [m.id, m]));
  return ordine.flatMap((id, i) => {
    const m = per.get(id);
    if (!m || (m.carouselOrder === i && !!m.isFirstSlideOfCarousel === (i === 0))) return [];
    return [{ id, dati: { carouselOrder: i, isFirstSlideOfCarousel: i === 0 } }];
  });
}

/* ── Cercare ─────────────────────────────────────────────────────────── */

export function corrisponde(m: MessaggioFlusso, cerca: string): boolean {
  const q = cerca.trim().toLowerCase().replace(/^@/, "");
  if (!q) return true;
  return [m.lookingFor, m.instagram, m.resolution, m.city, m.area, m.where, m.when, ...(m.pollOptions ?? [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
    .includes(q);
}

const secondi = (d: Momento | undefined): number =>
  !d
    ? 0
    : typeof (d as Istante).seconds === "number"
      ? (d as Required<Istante>).seconds
      : new Date((d as Istante).toDate ? (d as Required<Istante>).toDate() : (d as Date)).getTime() / 1000 || 0;

/** I pubblicati dall'ultimo uscito, gli altri dall'ultimo arrivato. */
export function ordina<T extends MessaggioFlusso>(lista: T[], stato: Stato | "tutti"): T[] {
  const chiave = (m: T) => (stato === "pubblicato" ? secondi(m.publishedAt) : secondi(m.createdAt));
  return [...lista].sort((a, b) => chiave(b) - chiave(a));
}
