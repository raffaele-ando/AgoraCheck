/*
 * Un finto firebase/firestore che si RICORDA cio' che gli scrivi.
 *
 * Quello di prima ingoiava le scritture: la dashboard si poteva fotografare
 * ma non provare, perche' archiviando un messaggio non succedeva niente.
 * Qui le scritture cambiano i dati, avvisano chi ascolta, e restano in
 * `globalThis.__scritture` cosi' una prova puo' controllarle.
 *
 *   ?guasto    ogni scrittura viene rifiutata, come con permessi mancanti
 *   ?bloccato  il database non risponde mai
 *   ?molti     ventitre' scelti per PoliMi: un carosello pieno e tre che aspettano
 *   ?vuoto     nessun messaggio, nessun profilo
 *   ?lento     ogni scrittura impiega un secondo e mezzo
 *   ?vecchi    una copia di sicurezza vecchia: stessi dati, coi nomi di campo di una volta
 */
import { ADV_MAPS, PROFILE_MAP, VISIT_MAP } from "../../src/dati/nomiVecchi";
import { MESSAGGI, PROFILI, TESTI, USCITI, VISITE } from "./dati";
/** Un documento: cio' che c'e' dentro lo sa chi lo legge. */
type Dati = Record<string, unknown>;
type Filtro = [campo: string, op: string, valore: unknown];
interface Dove {
  __nome: string;
  id?: string;
  f?: Filtro[];
}
interface Documento {
  __nome: string;
  id: string;
}
interface Letto {
  id: string;
  ref: Documento;
  exists: () => boolean;
  data: () => Dati | undefined;
  get: (k: string) => unknown;
}
type Ascolto = (x: Letto | ReturnType<typeof qs>) => void;
type Scrittura = [op: string, dove: Documento, dati?: Dati, unisci?: boolean];
interface Quando {
  toMillis: () => number;
}
const TOGLI = Symbol("togli");
const con = (k: string) => typeof location !== "undefined" && location.search.includes(k);
const M: Record<string, Map<string, Dati>> = { messages: new Map(), visits: new Map(), profiles: new Map() };
if (!con("vuoto")) [...MESSAGGI, ...USCITI].forEach((m) => M.messages.set(m.id, { ...m }));
const base = new Date("2026-09-14T21:00:00").getTime();
for (let i = 0; i < (con("vuoto") ? 0 : 59); i++) {
  const d = new Date(base - i * 5400_000);
  M.messages.set("x" + i, {
    id: "x" + i,
    lookingFor: TESTI[i % TESTI.length],
    ...(i % 4 === 3
      ? {}
      : {
          when: ["lunedì", "ieri sera", "martedì mattina"][i % 3],
          where: ["Mensa", "Aula studio", "Fermata del tram"][(i * 2) % 3],
        }),
    ...(i % 9 === 8
      ? {}
      : i % 3 === 0
        ? { city: "GENOVA", area: "UNIGE" }
        : { city: "MILANO", area: ["POLIMI", "BOCCONI", "POLIMI", "UNIMI"][i % 4] }),
    isArchived: false,
    isValidatedForCarousel: false,
    createdAt: { toDate: () => d, toMillis: () => d.getTime(), seconds: d.getTime() / 1000 },
    deviceInfo: (MESSAGGI[i % 5] as { deviceInfo?: unknown }).deviceInfo,
  });
}
if (con("molti")) {
  let n = 0;
  for (const [id, m] of M.messages)
    if (!m.isArchived && !m.type && (m.isValidatedForCarousel || n < 22)) {
      n++;
      M.messages.set(id, { ...m, city: "MILANO", area: "POLIMI", isValidatedForCarousel: true });
    }
}
if (con("lunghi")) {
  let n = 0;
  for (const [id, m] of M.messages) {
    n++;
    if (n < 9 || n % 7 === 0)
      M.messages.set(id, {
        ...m,
        lookingFor:
          `${m.lookingFor}. `.repeat(n === 2 ? 9 : 4) +
          "https://www.instagram.com/un_nome_lunghissimo_senza_spazi_che_non_va_a_capo_mai/",
        when: "giovedì pomeriggio, subito dopo la lezione di analisi",
        where: "Biblioteca Centrale, secondo piano, vicino alla finestra",
        resolution: m.publishedAt
          ? "Si sono trovati, si sono scritti per una settimana e poi sono andati a prendere un caffè in centro"
          : m.resolution,
      });
  }
  PROFILI["dev-g7h8i9"].name = "Quella ragazza simpatica del terzo anno di Architettura che studia sempre in Trifoglio";
}
M.analytics_visits = M.visits;
if (!con("vuoto")) VISITE.forEach((v) => M.visits.set(v.id, v));
if (!con("vuoto")) Object.entries(PROFILI).forEach(([k, v]) => M.profiles.set(k, v));
if (con("tecnici") || con("vecchi")) {
  let n = 0;
  for (const [id, m] of M.messages) {
    n++;
    M.messages.set(id, {
      ...m,
      advancedInfo: JSON.stringify({
        n: { ip: "93.44.21.7", netHint: "192.168.1.7", netProvider: "Vodafone" },
        h: { gpu: "Adreno", screen: "412x915", cores: 8, mediaDeviceCount: 3 },
        s: { canvasSample: "abcdef123456", automationSignal: "Umano/Manuale" },
        b: { cmk: `dispositivo-${n % 7}`, keyEvents: 42, corrections: 3 },
      }),
    });
  }
  const p = [...M.profiles.keys()];
  M.profiles.set(p[0]!, { ...M.profiles.get(p[0]!), linkedToProfileId: p[1]! });
}
if (con("vecchi")) {
  const prima = (d: Dati, mappa: Record<string, string>): Dati => {
    const r = Object.fromEntries(Object.entries(mappa).map(([v, x]) => [x, v]));
    return Object.fromEntries(Object.entries(d).map(([k, v]) => [r[k] ?? k, v]));
  };
  for (const [id, m] of M.messages) {
    const a = JSON.parse(m.advancedInfo as string) as Record<string, Dati>;
    const t = JSON.stringify(Object.fromEntries(Object.entries(a).map(([k, v]) => [k, prima(v, ADV_MAPS[k] ?? {})])));
    M.messages.set(id, { ...m, advancedInfo: id.endsWith("1") ? btoa(encodeURIComponent(t)) : t });
  }
  for (const [id, d] of M.profiles) M.profiles.set(id, prima(d, PROFILE_MAP));
  for (const [id, d] of M.visits)
    M.visits.set(
      id,
      prima(
        { ...d, ...(d.exitField ? { exitField: String(d.exitField).replace("fieldTime", "timeSpent") } : {}) },
        VISIT_MAP,
      ),
    );
}
const col = (n: string) => (M[n] ??= new Map());
const ds = (id: string, data: Dati | undefined, nome = ""): Letto => ({
  id,
  ref: { __nome: nome, id },
  exists: () => data !== undefined,
  data: () => data,
  get: (k: string) => data?.[k],
});
const passa = (d: Dati, f: Filtro[] = []) =>
  f.every(([k, op, v]) =>
    op === "=="
      ? d?.[k] === v
      : op === "!="
        ? d?.[k] !== v
        : op === "in"
          ? (v as unknown[]).includes(d?.[k])
          : op === ">"
            ? d?.[k] !== undefined
            : true,
  );
const qs = (rif: Dove) => {
  const nome = rif.__nome;
  const r = [...col(nome)].filter(([, d]) => passa(d, rif.f)).map(([id, d]) => ds(id, d, nome));
  if (nome === "messages")
    r.sort((a, b) => (b.data()!.createdAt as Quando).toMillis() - (a.data()!.createdAt as Quando).toMillis());
  return {
    docs: r,
    size: r.length,
    empty: !r.length,
    forEach: (f: (x: Letto) => void) => r.forEach(f),
    docChanges: () => [],
    metadata: { fromCache: false },
  };
};
const L = new Set<{ rif: Dove; cb: Ascolto }>();
const uno = (rif: Documento) => {
  const d = col(rif.__nome).get(rif.id);
  if (d === undefined && rif.__nome === "config")
    return ds(rif.id, { tagline: "Scrivi il tuo spotted", admins: [] }, "config");
  return ds(rif.id, d, rif.__nome);
};
const avvisa = (n: string) =>
  setTimeout(() => L.forEach((l) => l.rif.__nome === n && l.cb(l.rif.id ? uno(l.rif as Documento) : qs(l.rif))), 0);
const W = ((globalThis as { __scritture?: unknown[] }).__scritture = [] as unknown[]);
const scrivi = (op: string, rif: Documento, dati?: Dati, unisci = true) => {
  W.push([op, rif.__nome, rif.id, dati && JSON.parse(JSON.stringify(dati, (_k, v) => (v === TOGLI ? "«togli»" : v)))]);
  if (typeof dati === "object")
    for (const k in dati)
      if (dati[k] === undefined)
        throw new Error(`Function ${op}() called with invalid data. Unsupported field value: undefined (${k})`);
  const c = col(rif.__nome);
  if (op === "delete") c.delete(rif.id);
  else {
    if (op === "update" && !c.has(rif.id) && rif.__nome === "messages") throw new Error("No document to update");
    const o: Dati = unisci ? { ...(c.get(rif.id) || {}) } : {};
    for (const [k, v] of Object.entries(dati || {}))
      v === TOGLI
        ? delete o[k]
        : (o[k] = (v as { __unione?: unknown[] })?.__unione
            ? [...new Set([...((o[k] as unknown[]) || []), ...(v as { __unione: unknown[] }).__unione])]
            : v);
    c.set(rif.id, o);
  }
  avvisa(rif.__nome);
};
const prova = async () => {
  await new Promise((r) => setTimeout(r, con("lento") ? 1500 : 60));
  if (con("guasto")) {
    throw Object.assign(new Error("Missing or insufficient permissions."), { code: "permission-denied" });
  }
};
export const collection = (_: unknown, n: string) => ({ __nome: n });
let k = 0;
export const doc = (a: Partial<Dove>, n?: string, id?: string): Documento =>
  n === undefined ? { __nome: a.__nome!, id: "nuovo" + ++k } : { __nome: n, id: id ?? "nuovo" + ++k };
export const query = (r: Dove, ...v: { w?: Filtro }[]): Dove => ({
  ...r,
  f: [...(r.f || []), ...v.filter((x) => x?.w).map((x) => x.w!)],
});
export const orderBy = () => ({});
export const where = (...w: Filtro) => ({ w });
export const limit = () => ({});
export const startAfter = () => ({});
export const onSnapshot = (rif: Dove, a: Ascolto | object, b?: Ascolto) => {
  const cb = (typeof a === "function" ? a : b) as Ascolto;
  if (con("bloccato")) return () => {};
  const l = { rif, cb };
  L.add(l);
  setTimeout(() => cb(rif.id ? uno(rif as Documento) : qs(rif)), 0);
  return () => L.delete(l);
};
export const getDocs = async (r: Dove) => qs(r);
export const getDoc = async (r: Documento) => uno(r);
export const getDocFromCache = getDoc;
export const getDocsFromCache = getDocs;
export const getCountFromServer = async (r: Dove) => ({ data: () => ({ count: col(r.__nome).size }) });
export const updateDoc = async (r: Documento, d: Dati) => {
  await prova();
  scrivi("update", r, d);
};
export const setDoc = async (r: Documento, d: Dati, o?: { merge?: boolean }) => {
  await prova();
  scrivi("set", r, d, !!o?.merge);
};
export const addDoc = async (r: Dove, d: Dati) => {
  await prova();
  const x = doc(r);
  scrivi("set", x, d, false);
  return x;
};
export const deleteDoc = async (r: Documento) => {
  await prova();
  scrivi("delete", r);
};
export const deleteField = () => TOGLI;
export const arrayUnion = (...v: unknown[]) => ({ __unione: v });
export const arrayRemove = arrayUnion;
export const increment = (n: number) => n;
export const serverTimestamp = () => new Date();
export const writeBatch = () => {
  const q: Scrittura[] = [];
  return {
    update: (r: Documento, d: Dati) => q.push(["update", r, d]),
    set: (r: Documento, d: Dati, o?: { merge?: boolean }) => q.push(["set", r, d, !!o?.merge]),
    delete: (r: Documento) => q.push(["delete", r]),
    commit: async () => {
      await prova();
      q.forEach(([o, r, d, u]) => scrivi(o, r, d, u ?? true));
    },
  };
};
export class Timestamp {
  static fromDate(d: Date) {
    return { toDate: () => d, toMillis: () => d.getTime() };
  }
  static now() {
    return Timestamp.fromDate(new Date());
  }
}
export const initializeFirestore = () => ({});
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});
