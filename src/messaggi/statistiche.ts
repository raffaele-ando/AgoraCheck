/*
 * I conti delle Statistiche, divisi per le tre domande a cui rispondono:
 * arrivano messaggi, cosa ne facciamo, dove si ferma chi non li manda.
 *
 * Funzioni pure: ricevono i dati e il momento, e non sanno niente di schermate.
 */
import { ateneoDi, statoDi, tipoDi, type Istante, type MessaggioFlusso, type Momento, type Tipo } from "./messaggi";
import type { Hardware } from "./persone";

export type Periodo = 7 | 30 | 90 | "sempre";
const GIORNO = 86_400_000;

const quando = (d: Momento | undefined): number => {
  if (!d) return NaN;
  if ((d as Istante).toDate) return (d as Required<Istante>).toDate().getTime();
  if (typeof (d as Istante).seconds === "number") return (d as Required<Istante>).seconds * 1000;
  return new Date(d as Date).getTime();
};
const mezzanotte = (t: number) => new Date(t).setHours(0, 0, 0, 0);
/** Un giorno in piu' sul calendario: a fine ottobre un giorno dura 25 ore. */
const piuGiorni = (t: number, n: number) => {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
};

export interface Visita {
  createdAt?: Momento;
  hasSubmitted?: boolean;
  exitField?: string;
  fieldTimeWhen?: number;
  fieldTimeWhere?: number;
  fieldTimeLookingFor?: number;
  fieldTimeInstagram?: number;
}

/** Da quando a quando, e il tratto uguale subito prima per confrontare. */
export function finestra(periodo: Periodo, adesso: number, primo: number) {
  if (periodo === "sempre") return { da: mezzanotte(Number.isFinite(primo) ? primo : adesso), a: adesso, prima: null };
  const da = piuGiorni(mezzanotte(adesso), 1 - periodo);
  return { da, a: adesso, prima: { da: piuGiorni(da, -periodo), a: piuGiorni(adesso, -periodo) } };
}

const CAMPI = [
  ["Quando", "fieldTimeWhen", "when"],
  ["Dove", "fieldTimeWhere", "where"],
  ["Messaggio", "fieldTimeLookingFor", "lookingFor"],
  ["Instagram", "fieldTimeInstagram", "instagram"],
] as const;
const FASCE = [
  ["Notte", 0, 6],
  ["Mattina", 6, 12],
  ["Pomeriggio", 12, 18],
  ["Sera", 18, 24],
] as const;
export const NOMI_FASCE = FASCE.map((f) => f[0]);
export const GIORNI = ["Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato", "Domenica"];

export function calcola<M extends MessaggioFlusso>(
  messaggi: M[],
  visite: Visita[],
  periodo: Periodo,
  adesso: number,
  personaDi: (m: M) => string,
) {
  const conData = messaggi.map((m) => ({ m, t: quando(m.createdAt) })).filter((x) => Number.isFinite(x.t));
  const visiteData = visite.map((v) => ({ v, t: quando(v.createdAt) })).filter((x) => Number.isFinite(x.t));
  const primoMessaggio = Math.min(...conData.map((x) => x.t));
  const primaVisita = Math.min(...visiteData.map((x) => x.t));
  const f = finestra(periodo, adesso, Math.min(primoMessaggio, primaVisita));
  const dentro = (t: number, q: { da: number; a: number }) => t >= q.da && t <= q.a;
  const qui = conData.filter((x) => dentro(x.t, f));
  const m = qui.map((x) => x.m);

  /* ── Arrivano? ── */
  const quantiGiorni = Math.max(1, Math.round((mezzanotte(f.a) - f.da) / GIORNO) + 1);
  // Oltre due mesi un giorno e' un pelo: si va a settimane, e oltre l'anno a mesi.
  const passo: "giorno" | "settimana" | "mese" =
    quantiGiorni > 400 ? "mese" : quantiGiorni > 62 ? "settimana" : "giorno";
  const colonne: { da: number; a: number; n: number }[] = [];
  for (let d = f.da; d <= f.a;) {
    let dopo: number;
    if (passo === "mese") {
      const x = new Date(d);
      dopo = new Date(x.getFullYear(), x.getMonth() + 1, 1).getTime();
    } else dopo = piuGiorni(d, passo === "settimana" ? 7 : 1);
    colonne.push({ da: d, a: Math.min(dopo - 1, f.a), n: 0 });
    d = dopo;
  }
  for (const x of qui) {
    const c = colonne.find((k) => x.t >= k.da && x.t <= k.a);
    if (c) c.n++;
  }
  const perAteneo = new Map<string, number>();
  const perTipo: Record<Tipo, number> = { spotted: 0, ricerca: 0, sondaggio: 0 };
  // Righe i giorni, colonne le fasce.
  const griglia = GIORNI.map(() => FASCE.map(() => 0));
  for (const x of qui) {
    perAteneo.set(ateneoDi(x.m), (perAteneo.get(ateneoDi(x.m)) ?? 0) + 1);
    perTipo[tipoDi(x.m)]++;
    const d = new Date(x.t);
    griglia[(d.getDay() + 6) % 7][FASCE.findIndex((k) => d.getHours() < k[2])]++;
  }
  let picco: { giorno: string; fascia: string; n: number } | null = null;
  griglia.forEach((r, i) =>
    r.forEach((n, j) => n > (picco?.n ?? 0) && (picco = { giorno: GIORNI[i], fascia: NOMI_FASCE[j], n })),
  );
  // Si dice «soprattutto» solo se stacca le altre: con tre caselle pari e' un caso.
  const altre = griglia.flat().sort((a, b) => b - a)[1] ?? 0;
  if (picco && (picco as { n: number }).n < Math.max(3, altre * 1.3)) picco = null;

  /* ── Cosa ne facciamo? ── */
  const scelti = m.filter((x) => statoDi(x) === "scelto" || x.publishedAt || x.chosenAt).length;
  const pubblicati = m.filter((x) => x.publishedAt).length;
  const conEsito = m.filter((x) => x.publishedAt && x.resolution?.trim()).length;

  /* ── Dove si fermano? ── */
  const v = visiteData.filter((x) => dentro(x.t, f)).map((x) => x.v);
  const uscita = (x: Visita) => {
    const e = (x.exitField ?? "").replace("fieldTime", "");
    return e && e !== "none" ? e.charAt(0).toLowerCase() + e.slice(1) : "";
  };
  const iniziata = (x: Visita) => !!x.hasSubmitted || !!uscita(x) || CAMPI.some(([, k]) => (x[k] ?? 0) > 0);
  const campi = CAMPI.map(([nome, k, chiave]) => {
    const tempi = v.map((x) => x[k] ?? 0).filter((n) => n > 0);
    return {
      nome,
      fermi: v.filter((x) => !x.hasSubmitted && uscita(x) === chiave).length,
      secondi: tempi.length ? tempi.reduce((a, b) => a + b, 0) / tempi.length : null,
    };
  });

  return {
    da: f.da,
    a: f.a,
    messaggi: m,
    ricevuti: m.length,
    prima: f.prima && primoMessaggio <= f.prima.da ? conData.filter((x) => dentro(x.t, f.prima!)).length : null,
    persone: new Set(m.map(personaDi)).size,
    passo,
    colonne,
    perAteneo: [...perAteneo].map(([ateneo, n]) => ({ ateneo, n })).sort((a, b) => b.n - a.n),
    perTipo,
    griglia,
    picco: picco as { giorno: string; fascia: string; n: number } | null,
    scelti,
    pubblicati,
    conEsito,
    visite: v.length,
    iniziate: v.filter(iniziata).length,
    mandate: v.filter((x) => x.hasSubmitted).length,
    campi,
    primaVisita: Number.isFinite(primaVisita) ? primaVisita : null,
  };
}
export type Conti = ReturnType<typeof calcola>;

/** Cio' che serve per dire da dove e' arrivato un messaggio. */
interface ConDispositivo {
  deviceInfo?: { userAgent?: string; platform?: string };
  parsedAdvanced?: { hardware?: Hardware; h?: Hardware } | null;
}

/** Di che sistema e browser e' un messaggio: serve solo in fondo alla pagina. */
export function sistemaDi(m: ConDispositivo): string {
  const ua = (m.deviceInfo?.userAgent || "").toLowerCase();
  const piattaforma = (m.deviceInfo?.platform || "").toLowerCase();
  const h: Hardware & { touchSupport?: boolean } = m.parsedAdvanced?.hardware ?? m.parsedAdvanced?.h ?? {};
  const tocco = h.touchSupport || ((h.maxTouchPoints as number) || 0) > 0;
  // Un iPad si presenta come un Mac, ma si tocca.
  if (piattaforma.includes("ipad") || ua.includes("ipad") || (piattaforma.includes("mac") && tocco)) return "iPadOS";
  if (piattaforma.includes("iphone") || ua.includes("iphone")) return "iOS";
  if (piattaforma.includes("mac") || ua.includes("mac")) return "macOS";
  if (piattaforma.includes("win") || ua.includes("windows")) return "Windows";
  if (piattaforma.includes("android") || ua.includes("android")) return "Android";
  return "Altro";
}
export function browserDi(m: ConDispositivo): string {
  const ua = m.deviceInfo?.userAgent || "";
  return ["Instagram", "Chrome", "Safari", "Firefox"].find((b) => ua.includes(b)) ?? "Altro";
}
export function conta(lista: string[]): { nome: string; n: number }[] {
  const c = new Map<string, number>();
  for (const x of lista) c.set(x, (c.get(x) ?? 0) + 1);
  return [...c].map(([nome, n]) => ({ nome, n })).sort((a, b) => b.n - a.n);
}
