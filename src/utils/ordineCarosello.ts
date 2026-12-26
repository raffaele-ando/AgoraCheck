/*
 * L'ordine delle slide del carosello.
 *
 * `carouselOrder` e' la posizione scelta a mano. Chi non ce l'ha — tutti,
 * finche' non si riordina, e poi i messaggi aggiunti dopo — viene in coda, dal
 * piu' recente: cosi' un messaggio nuovo non scalza chi ha gia' il suo posto.
 * La copertina e' sempre prima: anche la dashboard Classica la puo' cambiare,
 * e li' `carouselOrder` non esiste.
 */
import type { Istante, Momento } from "../flusso/messaggi";

export interface InCarosello {
  id: string;
  isFirstSlideOfCarousel?: boolean;
  carouselOrder?: number;
  createdAt?: Momento;
}

export function confrontaSlide(a: InCarosello, b: InCarosello): number {
  if (!!a.isFirstSlideOfCarousel !== !!b.isFirstSlideOfCarousel) return a.isFirstSlideOfCarousel ? -1 : 1;
  const [x, y] = [a.carouselOrder, b.carouselOrder];
  if (typeof x === "number" && typeof y === "number" && x !== y) return x - y;
  if (typeof x === "number" && typeof y !== "number") return -1;
  if (typeof y === "number" && typeof x !== "number") return 1;
  return ((b.createdAt as Istante)?.seconds || 0) - ((a.createdAt as Istante)?.seconds || 0);
}

/**
 * Il nuovo ordine di TUTTI, dato quello dei soli visibili.
 *
 * Con un filtro di zona se ne vedono alcuni: quelli si scambiano i posti che
 * gia' occupavano, gli altri non si spostano.
 */
export function ricomponi(tutti: string[], visibili: string[]): string[] {
  const dentro = new Set(visibili);
  const coda = visibili.filter((id) => tutti.includes(id));
  return tutti.map((id) => (dentro.has(id) ? coda.shift()! : id));
}
