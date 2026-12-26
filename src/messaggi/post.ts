/*
 * I post, visti come post: a che punto e' ognuno, e quelli gia' usciti.
 *
 * Nel database ci sono solo messaggi. Un post e' l'insieme dei tenuti di un
 * ateneo; uno uscito, i messaggi segnati pubblicati nello stesso momento.
 */
import { ateneoDi, caroselli, MASSIMO_SLIDE, statoDi, tipoDi, type MessaggioFlusso, type Uscita } from "./messaggi";

/** In lavorazione, finche' c'e' da scaricare; poi manca solo pubblicarlo. */
type Tappa = "lavoro" | "pronto";
export interface Post<T> {
  /** `POLIMI`, o l'identificativo del messaggio per un sondaggio. */
  id: string;
  tipo: "carosello" | "sondaggio";
  ateneo: string;
  /** Quelle di questo post, al massimo venti. */
  slide: T[];
  /** Le altre aspettano il post dopo. */
  attesa: T[];
  daScaricare: number;
  tappa: Tappa;
}

const fai = <T extends MessaggioFlusso>(tipo: Post<T>["tipo"], id: string, ateneo: string, tutte: T[]): Post<T> => {
  const slide = tutte.slice(0, MASSIMO_SLIDE);
  const daScaricare = slide.filter((m) => !m.downloadedAt).length;
  return {
    id,
    tipo,
    ateneo,
    slide,
    attesa: tutte.slice(MASSIMO_SLIDE),
    daScaricare,
    tappa: daScaricare ? "lavoro" : "pronto",
  };
};

export function postDi<T extends MessaggioFlusso>(messaggi: T[]): Post<T>[] {
  return [
    ...caroselli(messaggi).map((c) => fai("carosello", c.ateneo || "-", c.ateneo, c.slide)),
    ...messaggi
      .filter((m) => statoDi(m) === "scelto" && tipoDi(m) === "sondaggio")
      .map((m) => fai("sondaggio", m.id, ateneoDi(m), [m])),
  ];
}

const millis = (d: unknown): number => {
  if (!d) return 0;
  if (d instanceof Date) return d.getTime();
  const x = d as { toMillis?: () => number; seconds?: number };
  return x.toMillis?.() ?? (x.seconds ?? 0) * 1000;
};
interface PostUscito<T> {
  id: string;
  ateneo: string;
  come: Uscita;
  quando: number;
  slide: T[];
}

/** I pubblicati insieme: stesso ateneo, stesso modo, stesso minuto. */
export function uscitiDi<T extends MessaggioFlusso>(messaggi: T[]): PostUscito<T>[] {
  const usciti: PostUscito<T>[] = [];
  const presi = messaggi
    .filter((m) => statoDi(m) === "pubblicato")
    .map((m) => ({ m, t: millis(m.publishedAt) }))
    .sort((a, b) => b.t - a.t);
  for (const { m, t } of presi) {
    const come = m.publishedAs ?? "altro";
    const ateneo = ateneoDi(m);
    const suo =
      come === "carosello"
        ? usciti.find((u) => u.come === come && u.ateneo === ateneo && Math.abs(u.quando - t) < 60_000)
        : undefined;
    if (suo) suo.slide.push(m);
    else usciti.push({ id: m.id, ateneo, come, quando: t, slide: [m] });
  }
  for (const u of usciti) u.slide.sort((a, b) => (a.carouselOrder ?? 99) - (b.carouselOrder ?? 99));
  return usciti;
}
