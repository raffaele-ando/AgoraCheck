/*
 * Secondo passo: dagli indizi ai legami. Ogni indizio che due dispositivi hanno
 * in comune e' una prova, le prove si sommano, e solo sopra una soglia i due
 * diventano la stessa persona. Sotto, si propone e decide chi guarda.
 */
import { areDeviceTraitsCompatible, hasGeographicConflict } from "../../dispositivi/impronta";
import type { Indizi } from "./indizi";
import type { Profili } from "./tipi";

const CONF = {
  TOKEN_UNION:  1.00,  // token persistente condiviso: deterministico
  MANUAL:       1.00,  // merge manuale: definitivo
  CLIENT_MARK:  0.98,  // stesso session token: quasi definitivo
  IG_TAG:       0.88,  // stesso handle Instagram: forte
  // --- segnali CORROBORANTI: non collegano mai da soli (vedi sotto) ---
  HW_ANDROID:   0.45,
  IG_TAIL:      0.35,
  HW_IOS:       0.20,
  IP_PUBLIC:    0.12,
} as const;

const LINK_THRESHOLD = 0.55;
// Una coppia sostenuta SOLO da segnali corroboranti non viene mai unita in
// automatico: viene proposta all'operatore (vedi mergeSuggestions).
const SUGGEST_THRESHOLD = 0.40;
const CONTESTED_HANDLE_MAX = 3; // handle claimed by >3 devices => contested

/** `linking`: puo' unire da sola. */
interface Prova { conf: number; label: string; linking: boolean }
type Aggiungi = (u: string, v: string, reasonKey: string, label: string, confidence: number, opts: { linking: boolean; deviceLevel: boolean }) => void;

/** Due dispositivi che forse sono di una persona sola, ma le prove non bastano. */
export interface CoppiaProposta { a: string; b: string; confidence: number; reasons: string[] }
export interface Legami {
  /** Per ogni dispositivo, quelli a cui e' legato. */
  adj: Map<string, Set<string>>;
  /** Perche': la chiave sono i due codici in ordine, uniti da «|». */
  edgeReasons: Map<string, string[]>;
  suggestedPairs: CoppiaProposta[];
}

/**
 * Combinazione noisy-OR di prove indipendenti:  P = 1 - Π(1 - pᵢ)
 *
 * Sostituisce il precedente `max`, che buttava via ogni prova successiva
 * alla più forte: due indizi da 0.45 restavano 0.45 invece di valere 0.70.
 */
const combineConfidence = (sigs: Map<string, Prova>) => {
  let inverse = 1;
  for (const s of sigs.values()) inverse *= 1 - s.conf;
  return 1 - inverse;
};

/**
 * Registra una prova su una coppia di profili.
 *
 * `linking`  : la prova può, da sola, giustificare l'unione (token, merge
 *              manuale, handle Instagram).
 * `deviceLevel`: la prova afferma «stesso dispositivo fisico», quindi è
 *              soggetta al VINCOLO NEGATIVO — viene scartata se i due
 *              profili hanno tratti hardware incompatibili (un iPhone14,5
 *              non può essere anche un SM-G991B). Le prove a livello di
 *              PERSONA (handle, merge manuale) non lo applicano: una persona
 *              possiede legittimamente sia un iPhone sia un Android.
 */
function registroProve(nodi: Set<string>, profiles: Profili, indizi: Indizi) {
  // key -> (reasonKey -> confidence). Un Map interno perché lo stesso segnale
  // osservato N volte è UNA sola prova, non N prove indipendenti.
  const edgeSignals = new Map<string, Map<string, Prova>>();
  const addSignal: Aggiungi = (u, v, reasonKey, label, confidence, opts) => {
    if (u === v) return;
    if (profiles[u]?.excludeFromAutoGrouping || profiles[v]?.excludeFromAutoGrouping) return;
    if (!nodi.has(u) || !nodi.has(v)) return;
    if (confidence <= 0) return;

    if (opts.deviceLevel) {
      const ta = indizi.traitsByPid.get(u);
      const tb = indizi.traitsByPid.get(v);
      if (ta && tb && !areDeviceTraitsCompatible(ta, tb)) return;

      // Impossibilità temporale: due paesi diversi a poca distanza di tempo.
      // Applicata SOLO alle prove deboli — una VPN può spostare il paese
      // apparente, quindi al massimo si perde un suggerimento, mai un
      // collegamento certo come quello dato da un token condiviso.
      if (!opts.linking) {
        const ga = indizi.geoEventsByPid.get(u);
        const gb = indizi.geoEventsByPid.get(v);
        if (ga && gb && hasGeographicConflict(ga, gb)) return;
      }
    }

    const key = [u, v].sort().join("|");
    if (!edgeSignals.has(key)) edgeSignals.set(key, new Map());
    const sigs = edgeSignals.get(key)!;
    const prev = sigs.get(reasonKey);
    if (!prev || confidence > prev.conf) {
      sigs.set(reasonKey, {
        conf: confidence,
        label,
        linking: opts.linking,
      });
    }
  };
  return { addSignal, edgeSignals };
}

/**
 * Quanto un dispositivo "possiede" un handle: la quota dei suoi messaggi
 * con handle in cui compare proprio quello.
 *
 * L'handle è testo libero, non verificato: chiunque può digitare quello di
 * un altro. Finora l'unica difesa era scartare gli handle rivendicati da
 * più di 3 dispositivi, quindi bastava digitarlo una o due volte per essere
 * fusi nell'identità della vittima.
 *
 * Un dispositivo che dichiara sempre lo stesso handle lo possiede davvero;
 * uno che lo nomina una volta su sei ha molto più probabilmente parlato di
 * qualcun altro. La confidenza dell'arco viene quindi ridotta in proporzione
 * al possesso PIÙ DEBOLE fra i due: un handle diluito non unisce più in
 * automatico, ma può ancora emergere come suggerimento se altri segnali lo
 * corroborano.
 *
 * Un tag che non proviene dai messaggi ma dal documento del profilo è stato
 * inserito da un operatore: vale come possesso pieno.
 */
const handleOwnership = (indizi: Indizi, pid: string, tag: string): number => {
  const total = indizi.handleTotalByPid.get(pid) ?? 0;
  if (total === 0) return 1;
  const used = indizi.handleCountsByPid.get(pid)?.get(tag) ?? 0;
  if (used === 0) return 1;
  return used / total;
};

/** Lo stesso nome utente Instagram. */
function daNomiInstagram(addSignal: Aggiungi, nodi: string[], profiles: Profili, indizi: Indizi, tagsDi: (id: string) => string[]) {
  const tagGroups = new Map<string, string[]>();
  for (const n of nodi) {
    const prof = profiles[n];
    if (prof?.excludeFromAutoGrouping) continue;
    for (const tag of tagsDi(n)) {
      if (!tagGroups.has(tag)) tagGroups.set(tag, []);
      tagGroups.get(tag)!.push(n);
    }
  }
  for (const [tag, pids] of tagGroups.entries()) {
    const distinct = Array.from(new Set(pids));
    // A handle spread across many distinct devices is likely typed by several
    // people (or someone entering another user's username): do NOT auto-merge.
    if (distinct.length > CONTESTED_HANDLE_MAX) continue;
    for (let i = 0; i < distinct.length; i++) {
      for (let j = i + 1; j < distinct.length; j++) {
        const ownership = Math.min(
          handleOwnership(indizi, distinct[i], tag),
          handleOwnership(indizi, distinct[j], tag),
        );
        const confidence = CONF.IG_TAG * ownership;
        const label =
          ownership >= 0.999
            ? "Stesso nome utente Instagram, @" + tag
            : "Stesso nome utente Instagram, @" +
              tag +
              ", nel " +
              Math.round(ownership * 100) +
              "% dei suoi messaggi";
        addSignal(
          distinct[i],
          distinct[j],
          "ig_tag:" + tag,
          label,
          confidence,
          // PERSON-level: nessun vincolo negativo, una persona può usare lo
          // stesso handle da un iPhone e da un Android.
          { linking: true, deviceLevel: false },
        );
      }
    }
  }
}

/**
 * PROVA DETERMINISTICA: token persistenti condivisi.
 *
 * resolveIdentity fotografa OGNI backend prima di riseminarli tutti con il
 * token primario, quindi un messaggio inviato durante una transizione
 * (compare il cookie di server mentre uno storage locale ha ancora il vecchio id,
 * una cancellazione parziale dello storage, un relay fra browser) trasporta sia il
 * valore vecchio sia quello nuovo. Due profili che condividono uno di questi
 * valori sono lo stesso dispositivo: nessuna probabilità, nessun
 * segnale probabilistico. È ciò che ricongiunge un dispositivo che altrimenti si
 * spezzerebbe in due profili quando il suo token primario cambia.
 */
function daCodici(addSignal: Aggiungi, indizi: Indizi) {
  for (const [tok, pidsSet] of indizi.tokenGroups.entries()) {
    const pids = Array.from(pidsSet);
    if (pids.length < 2) continue;
    for (let i = 0; i < pids.length; i++) {
      for (let j = i + 1; j < pids.length; j++) {
        addSignal(
          pids[i],
          pids[j],
          "token:" + tok,
          "Stesso codice di dispositivo, …" + tok.slice(-6),
          CONF.TOKEN_UNION,
          { linking: true, deviceLevel: false },
        );
      }
    }
  }
}

function daSessioni(addSignal: Aggiungi, indizi: Indizi) {
  for (const [, pidsSet] of indizi.clientMarkGroups.entries()) {
    const pids = Array.from(pidsSet);
    for (let i = 0; i < pids.length; i++)
      for (let j = i + 1; j < pids.length; j++)
        addSignal(
          pids[i],
          pids[j],
          "clientmark",
          "Stessa sessione del browser",
          CONF.CLIENT_MARK,
          { linking: true, deviceLevel: true },
        );
  }
}

/**
 * SEGNALI CORROBORANTI (segnali hardware, IG install id, IP pubblico).
 *
 * Non creano MAI un collegamento da soli: è esattamente ciò che in passato
 * fondeva persone diverse che possiedono lo stesso modello di telefono
 * (canvas/audio identici su iOS, seed hardware identico su Android) o la
 * stessa build dell'app Instagram.
 *
 * Ora vengono registrati come prove deboli: alzano la confidenza di una
 * coppia già sostenuta da una prova vera e, quando da soli non bastano,
 * diventano un SUGGERIMENTO DI UNIONE mostrato all'operatore invece di una
 * fusione silenziosa. Sono inoltre soggetti al vincolo negativo, quindi non
 * possono nemmeno essere proposti fra dispositivi fisicamente incompatibili.
 */
function daIndizioDebole(
  addSignal: Aggiungi,
  groups: Map<string, Set<string>>,
  reasonPrefix: string,
  label: (k: string) => string,
  confidence: number,
) {
  for (const [k, pidsSet] of groups.entries()) {
    const pids = Array.from(pidsSet);
    if (pids.length < 2) continue;
    // Un valore condiviso da moltissimi profili non è un indizio di
    // identità (es. NAT di ateneo, build dell'app diffusa): è rumore.
    if (pids.length > 8) continue;
    for (let i = 0; i < pids.length; i++) {
      for (let j = i + 1; j < pids.length; j++) {
        addSignal(pids[i], pids[j], reasonPrefix, label(k), confidence, {
          linking: false,
          deviceLevel: true,
        });
      }
    }
  }
}

/**
 * Merge manuale — prova a livello di PERSONA: l'operatore ha già deciso,
 * quindi nessun vincolo negativo può annullarla.
 */
function daUnioniAMano(addSignal: Aggiungi, nodi: Set<string>, profiles: Profili) {
  for (const n of nodi) {
    const prof = profiles[n];
    if (prof?.linkedToProfileId && nodi.has(prof.linkedToProfileId)) {
      addSignal(n, prof.linkedToProfileId, "manual", "Uniti a mano", CONF.MANUAL, {
        linking: true,
        deviceLevel: false,
      });
    }
  }
}

/**
 * MATERIALIZZAZIONE: dalle prove agli archi.
 *
 * Una coppia diventa un arco solo se possiede almeno una prova capace di
 * collegare da sola E la confidenza combinata supera la soglia. Le coppie
 * sostenute unicamente da segnali corroboranti non vengono fuse: diventano
 * suggerimenti per l'operatore, che decide con il merge manuale.
 */
function decidi(nodi: string[], edgeSignals: Map<string, Map<string, Prova>>): Legami {
  const adj = new Map(nodi.map((n) => [n, new Set<string>()]));
  const edgeReasons = new Map<string, string[]>();
  const suggestedPairs: CoppiaProposta[] = [];
  for (const [key, sigs] of edgeSignals.entries()) {
    const [u, v] = key.split("|");
    if (!adj.has(u) || !adj.has(v)) continue;
    const combined = combineConfidence(sigs);
    const hasLinkingProof = Array.from(sigs.values()).some((s) => s.linking);
    const reasons = Array.from(sigs.values()).map((s) => s.label);

    if (hasLinkingProof && combined >= LINK_THRESHOLD) {
      edgeReasons.set(key, reasons);
      adj.get(u)!.add(v);
      adj.get(v)!.add(u);
    } else if (combined >= SUGGEST_THRESHOLD) {
      suggestedPairs.push({ a: u, b: v, confidence: combined, reasons });
    }
  }
  return { adj, edgeReasons, suggestedPairs };
}

export function trovaLegami(nodi: string[], profiles: Profili, indizi: Indizi, tagsDi: (id: string) => string[]): Legami {
  const insieme = new Set(nodi);
  const { addSignal, edgeSignals } = registroProve(insieme, profiles, indizi);
  daNomiInstagram(addSignal, nodi, profiles, indizi, tagsDi);
  daCodici(addSignal, indizi);
  daSessioni(addSignal, indizi);
  daIndizioDebole(addSignal, indizi.hwGroups, "hw_android", () => "Stesso modello di telefono Android o computer e stesse caratteristiche", CONF.HW_ANDROID);
  daIndizioDebole(addSignal, indizi.hwGroupsiOS, "hw_ios", () => "Stesso modello di iPhone e stesse caratteristiche", CONF.HW_IOS);
  daIndizioDebole(addSignal, indizi.igTailIdGroups, "ig_tail", () => "Stesso identificativo dell'app di Instagram", CONF.IG_TAIL);
  daIndizioDebole(addSignal, indizi.ipGroups, "ip_public", (ip) => "Stesso indirizzo IP, " + ip, CONF.IP_PUBLIC);
  daUnioniAMano(addSignal, insieme, profiles);
  return decidi(nodi, edgeSignals);
}
