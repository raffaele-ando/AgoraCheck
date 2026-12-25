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
 */
import { MESSAGGI, PROFILI, TESTI, USCITI, VISITE } from "./dati";
const TOGLI = Symbol("togli");
const con = (k: string) => typeof location !== "undefined" && location.search.includes(k);
const M: Record<string, Map<string, any>> = { messages: new Map(), visits: new Map(), profiles: new Map() };
if (!con("vuoto")) [...MESSAGGI, ...USCITI].forEach((m: any) => M.messages.set(m.id, { ...m }));
const base = new Date("2026-09-14T21:00:00").getTime();
for (let i = 0; i < (con("vuoto") ? 0 : 59); i++) { const d = new Date(base - i * 5400_000); M.messages.set("x" + i, { id: "x" + i, lookingFor: TESTI[i % TESTI.length], ...(i % 4 === 3 ? {} : { when: ["lunedì", "ieri sera", "martedì mattina"][i % 3], where: ["Mensa", "Aula studio", "Fermata del tram"][(i * 2) % 3] }), ...(i % 9 === 8 ? {} : (i % 3 === 0 ? { city: "GENOVA", area: "UNIGE" } : { city: "MILANO", area: ["POLIMI", "BOCCONI", "POLIMI", "UNIMI"][i % 4] })), isArchived: false, isValidatedForCarousel: false, createdAt: { toDate: () => d, toMillis: () => d.getTime(), seconds: d.getTime() / 1000 }, deviceInfo: (MESSAGGI[i % 5] as any).deviceInfo }); }
if (con("molti")) { let n = 0; for (const [id, m] of M.messages) if (!m.isArchived && !m.type && (m.isValidatedForCarousel || n < 22)) { n++; M.messages.set(id, { ...m, city: "MILANO", area: "POLIMI", isValidatedForCarousel: true }); } }
if (con("lunghi")) { let n = 0; for (const [id, m] of M.messages) { n++; if (n < 9 || n % 7 === 0) M.messages.set(id, { ...m, lookingFor: `${m.lookingFor}. `.repeat(n === 2 ? 9 : 4) + "https://www.instagram.com/un_nome_lunghissimo_senza_spazi_che_non_va_a_capo_mai/", when: "giovedì pomeriggio, subito dopo la lezione di analisi", where: "Biblioteca Centrale, secondo piano, vicino alla finestra", resolution: m.publishedAt ? "Si sono trovati, si sono scritti per una settimana e poi sono andati a prendere un caffè in centro" : m.resolution }); } PROFILI["dev-g7h8i9"].name = "Quella ragazza simpatica del terzo anno di Architettura che studia sempre in Trifoglio"; }
M.analytics_visits = M.visits; if (!con("vuoto")) VISITE.forEach((v: any) => M.visits.set(v.id, v)); if (!con("vuoto")) Object.entries(PROFILI).forEach(([k, v]) => M.profiles.set(k, v));
const col = (n: string) => (M[n] ??= new Map());
const ds = (id: string, data: any, nome = "") => ({ id, ref: { __nome: nome, id }, exists: () => data !== undefined, data: () => data, get: (k: string) => data?.[k] });
const passa = (d: any, f: any[] = []) => f.every(([k, op, v]) => (op === "==" ? d?.[k] === v : op === "!=" ? d?.[k] !== v : op === "in" ? v.includes(d?.[k]) : op === ">" ? d?.[k] !== undefined : true));
const qs = (rif: any) => { const nome = rif.__nome; const r = [...col(nome)].filter(([, d]) => passa(d, rif.f)).map(([id, d]) => ds(id, d, nome)); if (nome === "messages") r.sort((a, b) => b.data().createdAt.toMillis() - a.data().createdAt.toMillis()); return { docs: r, size: r.length, empty: !r.length, forEach: (f: any) => r.forEach(f), docChanges: () => [], metadata: { fromCache: false } } as any; };
const L = new Set<{ rif: any; cb: any }>();
const uno = (rif: any) => { const d = col(rif.__nome).get(rif.id); if (d === undefined && rif.__nome === "config") return ds(rif.id, { tagline: "Scrivi il tuo spotted", admins: [] }, "config"); return ds(rif.id, d, rif.__nome); };
const avvisa = (n: string) => setTimeout(() => L.forEach((l) => l.rif.__nome === n && l.cb(l.rif.id ? uno(l.rif) : qs(l.rif))), 0);
const W = ((globalThis as any).__scritture = [] as any[]);
const scrivi = (op: string, rif: any, dati?: any, unisci = true) => { W.push([op, rif.__nome, rif.id, dati && JSON.parse(JSON.stringify(dati, (_k, v) => (v === TOGLI ? "«togli»" : v)))]);
  if (typeof dati === "object") for (const k in dati) if (dati[k] === undefined) throw new Error(`Function ${op}() called with invalid data. Unsupported field value: undefined (${k})`);
  const c = col(rif.__nome); if (op === "delete") c.delete(rif.id); else { if (op === "update" && !c.has(rif.id) && rif.__nome === "messages") throw new Error("No document to update"); const o = unisci ? { ...(c.get(rif.id) || {}) } : {}; for (const [k, v] of Object.entries(dati || {})) v === TOGLI ? delete (o as any)[k] : ((o as any)[k] = (v as any)?.__unione ? [...new Set([...((o as any)[k] || []), ...(v as any).__unione])] : v); c.set(rif.id, o); } avvisa(rif.__nome); };
const prova = async () => { await new Promise((r) => setTimeout(r, con("lento") ? 1500 : 60)); if (con("guasto")) { const e: any = new Error("Missing or insufficient permissions."); e.code = "permission-denied"; throw e; } };
export const collection = (_: any, n: string) => ({ __nome: n });
let k = 0; export const doc = (a: any, n?: string, id?: string) => n === undefined ? { __nome: a.__nome, id: "nuovo" + ++k } : { __nome: n, id: id ?? "nuovo" + ++k };
export const query = (r: any, ...v: any[]) => ({ ...r, f: [...(r.f || []), ...v.filter((x) => x?.w).map((x) => x.w)] }); export const orderBy = () => ({}); export const where = (...w: any[]) => ({ w }); export const limit = () => ({}); export const startAfter = () => ({});
export const onSnapshot = (rif: any, a: any, b?: any) => { const cb = typeof a === "function" ? a : b; if (con("bloccato")) return () => {}; const l = { rif, cb }; L.add(l); setTimeout(() => cb(rif.id ? uno(rif) : qs(rif)), 0); return () => L.delete(l); };
export const getDocs = async (r: any) => qs(r); export const getDoc = async (r: any) => uno(r); export const getDocFromCache = getDoc; export const getDocsFromCache = getDocs;
export const getCountFromServer = async (r: any) => ({ data: () => ({ count: col(r.__nome).size }) });
export const updateDoc = async (r: any, d: any) => { await prova(); scrivi("update", r, d); };
export const setDoc = async (r: any, d: any, o?: any) => { await prova(); scrivi("set", r, d, !!o?.merge); };
export const addDoc = async (r: any, d: any) => { await prova(); const x = doc(r); scrivi("set", x, d, false); return x; };
export const deleteDoc = async (r: any) => { await prova(); scrivi("delete", r); };
export const deleteField = () => TOGLI; export const arrayUnion = (...v: any[]) => ({ __unione: v }); export const arrayRemove = arrayUnion; export const increment = (n: number) => n; export const serverTimestamp = () => new Date();
export const writeBatch = () => { const q: any[] = []; return { update: (r: any, d: any) => q.push(["update", r, d]), set: (r: any, d: any, o?: any) => q.push(["set", r, d, !!o?.merge]), delete: (r: any) => q.push(["delete", r]), commit: async () => { await prova(); q.forEach(([o, r, d, u]) => scrivi(o, r, d, u ?? true)); } }; };
export class Timestamp { static fromDate(d: Date) { return { toDate: () => d, toMillis: () => d.getTime() }; } static now() { return Timestamp.fromDate(new Date()); } }
export const initializeFirestore = () => ({}); export const persistentLocalCache = () => ({}); export const persistentMultipleTabManager = () => ({});
