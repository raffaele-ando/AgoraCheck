/*
 * Chi ha scritto: dai dispositivi alle persone.
 *
 * Ogni messaggio porta le tracce del dispositivo da cui arriva. Qui le tracce
 * diventano archi fra dispositivi, gli archi diventano gruppi, e i gruppi sono
 * le persone che si vedono nella dashboard. Cio' che non basta per unire da
 * solo diventa una proposta, e decide chi guarda.
 *
 * E' una funzione pura: stava dentro la pagina, e non si poteva provare.
 */
import {
  areDeviceTraitsCompatible,
  computeDeviceProfileId,
  extractAllDeviceTokens,
  extractDeviceTraits,
  getProfileIdConfidence,
  hasGeographicConflict,
  type DeviceTraits,
  type GeoEvent,
} from "../dispositivi/profiling";
import type { ConSlide } from "./slide";

/** Come comincia, fra i segnali, la riga del browser: chi la mostra la riconosce da qui. */
export const INIZIO_DISPOSITIVO = "Browser e dispositivo: ";

/** Chi non ha un nome. La persona e il dispositivo sono due cose diverse. */
export const NON_IDENTIFICATO = "Non identificato";

type Testo = string | number;
/* I messaggi vecchi hanno le chiavi corte, quelli nuovi le chiavi intere. */
export interface Contesto { deviceModel?: string; physicalRes?: string; igTailId?: string }
export interface Hardware {
  gpu?: string; g?: string; screen?: string; s?: string; cores?: Testo; c?: Testo; memory?: Testo; m?: Testo; ram?: Testo;
  pixelRatio?: Testo; colorDepth?: Testo; maxTouchPoints?: Testo; mediaDeviceCount?: Testo; extraSensors?: string;
  inputDeviceCount?: number; inputDeviceIds?: string[]; battery?: { level?: Testo; charging?: boolean };
  detailedWebGL?: { vendor?: string; renderer?: string; maxTextureSize?: Testo; extensionsCount?: Testo }; igContext?: Contesto;
}
export interface Software {
  canvasSample?: string; c?: string; audioSample?: string; a?: string; mathSample?: { pi?: unknown }; webglSceneSample?: string;
  fontMetricsSample?: string; clockResolution?: Testo; layoutRectsSample?: string; userAgent?: string; platform?: string; historyLength?: number;
  automationSignal?: string; incognito?: string | boolean; storage?: string; plugins?: string; fontsDetected?: string[]; pdfViewerEnabled?: boolean; doNotTrack?: Testo;
  permissions?: Record<string, string>; performanceMemory?: string | { usedJSHeapSize?: Testo; totalJSHeapSize?: Testo; jsHeapSizeLimit?: Testo };
  advancedMedia?: { darkMode?: boolean; highContrast?: boolean; reducedMotion?: boolean; colorGamut?: string };
}
export interface Rete {
  ip?: string; country?: string; city?: string; region?: string; userAgent?: string; ua?: string; netHint?: string; netProvider?: string;
  referer?: string; connectionType?: string; downlink?: Testo; rtt?: Testo; saveData?: boolean;
}
export interface Comportamento {
  cmk?: string; clientMark?: string; sessionTimeSeconds?: number; maxScrollDepth?: number; clicks?: number; repeatClicks?: number;
  pointerDistance?: number; keyEvents?: number; keyPaceMs?: number; corrections?: number; blurCount?: number; pastes?: number; copies?: number; cuts?: number;
  fieldAutoFilled?: boolean; fieldDurations?: Record<string, number>; orientationSample?: { alpha?: number; beta?: number; gamma?: number };
}
export interface Avanzati {
  hardware?: Hardware; h?: Hardware; software?: Software; s?: Software; network?: Rete; n?: Rete;
  behavior?: Comportamento; b?: Comportamento; browser?: { userAgent?: string };
}
export interface Dispositivo {
  userAgent?: string; language?: string; platform?: string; screenResolution?: string; timezone?: string;
  location?: { city?: string; country?: string };
}
/** L'ora come la da' il database. */
export interface Istante { toDate: () => Date; toMillis: () => number; seconds: number }

/** Un messaggio letto dal database, coi dati tecnici gia' aperti. */
export interface Messaggio extends ConSlide {
  createdAt?: Istante | null;
  deviceInfo?: Dispositivo;
  parsedAdvanced?: Avanzati | null;
  /** Messo a mano in un gruppo. */
  profileGroupId?: string;
}
/** Cio' che si sa di un dispositivo, scritto da chi usa la dashboard. */
export interface Profilo {
  name?: string; possibleAliases?: string[]; instagram?: string; customInstagrams?: string[]; removedInstagrams?: string[];
  excludeFromAutoGrouping?: boolean; linkedToProfileId?: string; ignoredFromAnalytics?: boolean;
  /** Le proposte di unione respinte: il primo dispositivo del gruppo proposto. */
  dismissedMatches?: string[];
}
export type Profili = Record<string, Profilo>;

export interface Impronta {
  canvas: string; audio: string; gpu: string; screen: string; cores: Testo; rects: string; math: string;
  hwSeed: string; hwSeedExtended: string; seed: string; token: string; pixelRatio: string; colorDepth: string; webglVendor: string;
  maxTexture: string; webglScene: string; fontMetrics: string; timerRes: string; igContext: Contesto | null; userAgent: string; clientMark: string; isApple: boolean;
}
export interface Proposta { macroId: string; dismissKey: string; confidence: number; reasons: string[] }
export interface Persona {
  id: string; profileIds: string[]; name: string; possibleAliases: string[]; instagrams: string[]; msgCount: number; totalTime: number;
  lastIp: string; mostRecentMsg?: Messaggio; linkReasons: Record<string, string[]>; compFootprints: Record<string, Impronta>;
  suggestions: Proposta[]; isLegacyIdentity: boolean;
}

/** `Marco_B` e `@marco_b` sono lo stesso nome. */
export const pulisciTag = (t: string) => t.toLowerCase().replace(/[^a-z0-9._]/g, "");

const calcolati = new WeakMap<Messaggio, string>();
/** Il dispositivo di un messaggio, o il gruppo in cui e' stato messo a mano. */
export function profiloDi(m: Messaggio): string {
  if (m.profileGroupId) return m.profileGroupId;
  let id = calcolati.get(m);
  if (id === undefined) {
    id = computeDeviceProfileId(m.parsedAdvanced, m.deviceInfo, m.instagram);
    calcolati.set(m, id);
  }
  return id;
}

/** I nomi Instagram di ogni dispositivo: scritti nei messaggi, o aggiunti a mano. */
export function instagramPerProfilo(messages: Messaggio[], profiles: Profili): Map<string, { tags: string[]; hasMultiple: boolean }> {
  const tagsByProfile = new Map<string, string[]>();
  for (const m of messages) {
    if (m.instagram) {
      const pId = profiloDi(m);
      const cleanInsta = m.instagram
        .toLowerCase()
        .replace(/[^a-z0-9._]/g, "");
      if (!tagsByProfile.has(pId)) tagsByProfile.set(pId, []);
      tagsByProfile.get(pId)!.push(cleanInsta);
    }
  }
  const result = new Map<string, { tags: string[]; hasMultiple: boolean }>();
  const allProfileIds = new Set([
    ...Object.keys(profiles),
    ...Array.from(tagsByProfile.keys()),
  ]);
  for (const profileId of allProfileIds) {
    const msgTags = tagsByProfile.get(profileId) || [];
    const profile = profiles[profileId];
    const profileTags = [];
    if (profile?.instagram)
      profileTags.push(
        profile.instagram.toLowerCase().replace(/[^a-z0-9._]/g, ""),
      );
    if (profile?.customInstagrams)
      profileTags.push(
        ...profile.customInstagrams.map((t) =>
          t.toLowerCase().replace(/[^a-z0-9._]/g, ""),
        ),
      );
    const uniqueTags = Array.from(new Set([...msgTags, ...profileTags]));
    result.set(profileId, {
      tags: uniqueTags,
      hasMultiple: uniqueTags.length > 1,
    });
  }
  return result;
}

/** Tutte le persone, prima quelle su cui c'e' un dubbio. */
export function raggruppa(messages: Messaggio[], profiles: Profili): Persona[] {
  const perProfilo = instagramPerProfilo(messages, profiles);
  const instagramDi = (id: string) => perProfilo.get(id) ?? { tags: [], hasMultiple: false };
  const tuttiGliId = [...new Set([...messages.map(profiloDi), ...perProfilo.keys()])];
  const nodes = tuttiGliId;
  const adj = new Map<string, Set<string>>();
  const edgeReasons = new Map<string, string[]>();
  for (const n of nodes) adj.set(n, new Set());
  const tagGroups = new Map<string, string[]>();
  
  // Tracking device footprints for debugging
  const deviceFootprints = new Map<string, Impronta>();
  
  // We group by identical hardware footprints that provide high confidence:
  const hwGroups = new Map<string, Set<string>>();
  const clientMarkGroups = new Map<string, Set<string>>();
  const hwGroupsiOS = new Map<string, Set<string>>();
  const igTailIdGroups = new Map<string, Set<string>>();
  const ipGroups = new Map<string, Set<string>>();

  // Every persistent token ever co-observed on a message, per profile. Two
  // profiles sharing one of these are the same device with certainty.
  const tokenGroups = new Map<string, Set<string>>();
  // Immutable physical traits per profile — used as a NEGATIVE constraint.
  const traitsByPid = new Map<string, DeviceTraits>();
  // Quante volte ciascun profilo ha dichiarato ciascun handle, e quanti
  // messaggi con handle ha inviato in tutto. Serve a misurare quanto un
  // dispositivo "possiede" davvero un handle (vedi handleOwnership).
  const handleCountsByPid = new Map<string, Map<string, number>>();
  const handleTotalByPid = new Map<string, number>();
  // Dove e quando ciascun profilo si è manifestato — usato come vincolo
  // negativo temporale (vedi hasGeographicConflict).
  const geoEventsByPid = new Map<string, GeoEvent[]>();
  const GEO_EVENTS_PER_PROFILE = 40;

  for (const m of messages) {
     const pid = profiloDi(m);
     if (profiles[pid]?.excludeFromAutoGrouping) continue;
     const adv = m.parsedAdvanced || null;

     // --- deterministic evidence: co-observed persistent tokens ------------
     for (const tok of extractAllDeviceTokens(adv)) {
       if (!tokenGroups.has(tok)) tokenGroups.set(tok, new Set());
       tokenGroups.get(tok)!.add(pid);
     }

     // --- quanto questo profilo usa davvero l'handle che dichiara --------
     if (m.instagram) {
       const cleanTag = m.instagram.toLowerCase().replace(/[^a-z0-9._]/g, "");
       if (cleanTag) {
         if (!handleCountsByPid.has(pid)) handleCountsByPid.set(pid, new Map());
         const perTag = handleCountsByPid.get(pid)!;
         perTag.set(cleanTag, (perTag.get(cleanTag) ?? 0) + 1);
         handleTotalByPid.set(pid, (handleTotalByPid.get(pid) ?? 0) + 1);
       }
     }

     // --- dove e quando il profilo si è manifestato ----------------------
     const eventCountry = String(adv?.network?.country || adv?.n?.country || "");
     const eventTime = m.createdAt?.toMillis?.();
     if (eventCountry && typeof eventTime === "number") {
       if (!geoEventsByPid.has(pid)) geoEventsByPid.set(pid, []);
       const list = geoEventsByPid.get(pid)!;
       // I messaggi arrivano dal più recente: ne bastano pochi per profilo,
       // il vincolo cerca una contraddizione, non una cronologia completa.
       if (list.length < GEO_EVENTS_PER_PROFILE) {
         list.push({
           t: eventTime,
           country: eventCountry,
           city: String(adv?.network?.city || adv?.n?.city || ""),
         });
       }
     }

     // --- immutable traits (also available without advancedInfo) ----------
     const traits = extractDeviceTraits(adv, m.deviceInfo);
     const knownTraits = traitsByPid.get(pid);
     if (!knownTraits) {
       traitsByPid.set(pid, traits);
     } else {
       // Keep the most specific view we have seen for this profile.
       traitsByPid.set(pid, {
         platform:
           knownTraits.platform !== "unknown" ? knownTraits.platform : traits.platform,
         model: knownTraits.model || traits.model,
       });
     }

     if (adv) {
       const tt = adv.behavior?.cmk || adv.b?.cmk || adv.b?.clientMark;
       if (tt) {
         if (!clientMarkGroups.has(tt)) clientMarkGroups.set(tt, new Set());
         clientMarkGroups.get(tt)!.add(pid);
       }

       const canvas = adv.software?.canvasSample || adv.s?.canvasSample || adv.s?.c || "";
       const audio = adv.software?.audioSample || adv.s?.audioSample || adv.s?.a || "";
       const gpu = adv.hardware?.gpu || adv.h?.gpu || adv.h?.g || "";
       const screen = adv.hardware?.screen || adv.h?.screen || adv.h?.s || "";
       const cores = adv.hardware?.cores || adv.h?.cores || adv.h?.c || "";
       // Include math for better precision, especially on Android devices.
       const math = adv.software?.mathSample
         ? JSON.stringify(adv.software.mathSample)
         : adv.s?.mathSample
         ? JSON.stringify(adv.s.mathSample)
         : "";

       // Nuovi segnali — già raccolti in Home.tsx, ora estratti per il seed
       const pixelRatio  = String(adv.h?.pixelRatio   || adv.hardware?.pixelRatio   || "");
       const colorDepth  = String(adv.h?.colorDepth   || adv.hardware?.colorDepth   || "");
       const webglVendor = String(adv.h?.detailedWebGL?.vendor        || adv.hardware?.detailedWebGL?.vendor        || "");
       const maxTexture  = String(adv.h?.detailedWebGL?.maxTextureSize || adv.hardware?.detailedWebGL?.maxTextureSize || "");
       const webglScene  = String(adv.s?.webglSceneSample   || adv.software?.webglSceneSample   || "");
       const fontMetrics = String(adv.s?.fontMetricsSample  || adv.software?.fontMetricsSample  || "");
       const timerRes    = String(adv.s?.clockResolution         || adv.software?.clockResolution         || "");
       const igContextRaw = adv.h?.igContext || adv.hardware?.igContext || null;
       const ua = adv.browser?.userAgent || adv.network?.userAgent || adv.n?.ua || adv.s?.userAgent || m.deviceInfo?.userAgent || "";
       
       // SEED stabile: solo segnali hardware puri (rects rimosso — è DOM-volatile)
       const hwSeed = [canvas, audio, gpu, screen, cores, math, pixelRatio, colorDepth].join("-");

       // SEED esteso: aggiunge rendering GPU (più discriminativo, immune a omogenizzazione iOS)
       const webglSceneOk = webglScene && webglScene !== "Error" && webglScene !== "N/A" && webglScene !== "ShaderErr";
       const hwSeedExtended = webglSceneOk
         ? hwSeed + "-" + webglScene
         : (webglVendor || maxTexture)
         ? hwSeed + "-" + webglVendor + "-" + maxTexture
         : hwSeed;

       // rects mantenuto come variabile separata (usato come segnale di sessione)
       const rects = adv.software?.layoutRectsSample || adv.s?.layoutRectsSample || "";
       
       
       // Only group by hardware seed if it's NOT an Apple device.
       // Apple devices heavily restrict device signal collection and return identical seeds
       // for thousands of users with the same model, causing massive false positives.
       // iOS tracking will instead heavily rely on clientMark (local-store CMK) and Instagram Tags.
       const isAppleDevice = gpu.toLowerCase().includes("apple")
         || ua.includes("iPhone") || ua.includes("iPad") || ua.includes("Mac OS");

       // Footprint of the profile. Messages arrive newest-first, so the first
       // one seen wins; later (older) messages only FILL IN fields the newer
       // ones left empty, instead of being discarded outright as before —
       // otherwise one message with a blocked signal hid data we do have.
       const incomingFootprint: Impronta = {
         canvas, audio, gpu, screen, cores, rects, math,
         hwSeed, hwSeedExtended,
         // `seed` is the field the report/UI reads (previously undefined).
         seed: tt || hwSeedExtended || "-",
         token: tt || "",
         pixelRatio, colorDepth, webglVendor, maxTexture,
         webglScene, fontMetrics, timerRes,
         igContext: igContextRaw,
         userAgent: ua,
         clientMark: tt || "",
         isApple: isAppleDevice,
       };
       const existingFootprint = deviceFootprints.get(pid) as unknown as Record<string, unknown> | undefined;
       if (!existingFootprint) {
         deviceFootprints.set(pid, incomingFootprint);
       } else {
         for (const [k, v] of Object.entries(incomingFootprint)) {
           const cur = existingFootprint[k];
           const curEmpty =
             cur === undefined || cur === null || cur === "" || cur === "-";
           if (curEmpty && v !== undefined && v !== null && v !== "") {
             existingFootprint[k] = v;
           }
         }
       }

       if (!isAppleDevice) {
         // Android / Desktop: seed hardware completo
         const blankCheck = hwSeedExtended.replace(/-/g, "");
         if (blankCheck.length > 0) {
           if (!hwGroups.has(hwSeedExtended)) hwGroups.set(hwSeedExtended, new Set());
           hwGroups.get(hwSeedExtended)!.add(pid);
         }
       } else {
         // iOS / macOS: Apple omogenizza canvas e audio,
         // ma device model + physical resolution + GPU chip rimangono discriminativi
         const igDeviceModel = igContextRaw?.deviceModel || (() => {
           const mm = ua.match(/\(([A-Za-z]+\d+(?:,\d+)?);/);
           return mm?.[1] ?? "";
         })();
         const igPhysRes = igContextRaw?.physicalRes || (() => {
           const matches = ua.match(/(\d{3,4}x\d{3,4})/g);
           return matches ? matches[matches.length - 1] : "";
         })();
         // GPU chip: "Apple A17 Pro GPU" è discriminativo, "Apple GPU" non lo è
         const gpuChip = gpu.match(/Apple A\d+/)?.[0] ?? "";

         if (igDeviceModel && igPhysRes) {
           const iosSeed = [igDeviceModel, igPhysRes, gpuChip, pixelRatio].join("-");
           if (!hwGroupsiOS.has(iosSeed)) hwGroupsiOS.set(iosSeed, new Set());
           hwGroupsiOS.get(iosSeed)!.add(pid);
         }

         // Campo numerico finale dell'UA Instagram: potrebbe essere specifico
         // per installazione (cambia solo se l'utente disinstalla/reinstalla),
         // ma non è accertato — potrebbe anche essere un id di build condiviso.
         const igTailId = igContextRaw?.igTailId || "";
         if (igTailId && igTailId.length >= 6) {
           if (!igTailIdGroups.has(igTailId)) igTailIdGroups.set(igTailId, new Set());
           igTailIdGroups.get(igTailId)!.add(pid);
         }
       }

       // IP pubblico come segnale soft (evita IP privati e NAT aziendali)
       const publicIp = adv.n?.ip || adv.network?.ip || "";
       const isPrivateIp = !publicIp
         || publicIp === "Unknown"
         || publicIp.startsWith("10.")
         || publicIp.startsWith("192.168.")
         || publicIp.startsWith("172.16.")
         || publicIp.startsWith("127.")
         || publicIp.startsWith("::1");
       if (!isPrivateIp) {
         if (!ipGroups.has(publicIp)) ipGroups.set(publicIp, new Set());
         ipGroups.get(publicIp)!.add(pid);
       }
     }
  }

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

  const edgeConfidence = new Map<string, number>();
  // key -> (reasonKey -> confidence). Un Map interno perché lo stesso segnale
  // osservato N volte è UNA sola prova, non N prove indipendenti.
  const edgeSignals = new Map<
    string,
    Map<string, { conf: number; label: string; linking: boolean }>
  >();

  /**
   * Combinazione noisy-OR di prove indipendenti:  P = 1 - Π(1 - pᵢ)
   *
   * Sostituisce il precedente `max`, che buttava via ogni prova successiva
   * alla più forte: due indizi da 0.45 restavano 0.45 invece di valere 0.70.
   */
  const combineConfidence = (
    sigs: Map<string, { conf: number; label: string; linking: boolean }>,
  ) => {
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
  const addSignal = (
    u: string,
    v: string,
    reasonKey: string,
    label: string,
    confidence: number,
    opts: { linking: boolean; deviceLevel: boolean },
  ) => {
    if (u === v) return;
    if (profiles[u]?.excludeFromAutoGrouping || profiles[v]?.excludeFromAutoGrouping) return;
    if (!adj.has(u) || !adj.has(v)) return;
    if (confidence <= 0) return;

    if (opts.deviceLevel) {
      const ta = traitsByPid.get(u);
      const tb = traitsByPid.get(v);
      if (ta && tb && !areDeviceTraitsCompatible(ta, tb)) return;

      // Impossibilità temporale: due paesi diversi a poca distanza di tempo.
      // Applicata SOLO alle prove deboli — una VPN può spostare il paese
      // apparente, quindi al massimo si perde un suggerimento, mai un
      // collegamento certo come quello dato da un token condiviso.
      if (!opts.linking) {
        const ga = geoEventsByPid.get(u);
        const gb = geoEventsByPid.get(v);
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


  for (const n of nodes) {
    const prof = profiles[n];
    if (prof?.excludeFromAutoGrouping) continue;
    const { tags } = instagramDi(n);
    for (const tag of tags) {
      if (!tagGroups.has(tag)) tagGroups.set(tag, []);
      tagGroups.get(tag)!.push(n);
    }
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
  const handleOwnership = (pid: string, tag: string): number => {
    const total = handleTotalByPid.get(pid) ?? 0;
    if (total === 0) return 1;
    const used = handleCountsByPid.get(pid)?.get(tag) ?? 0;
    if (used === 0) return 1;
    return used / total;
  };

  const CONTESTED_HANDLE_MAX = 3; // handle claimed by >3 devices => contested
  for (const [tag, pids] of tagGroups.entries()) {
    const distinct = Array.from(new Set(pids));
    // A handle spread across many distinct devices is likely typed by several
    // people (or someone entering another user's username): do NOT auto-merge.
    if (distinct.length > CONTESTED_HANDLE_MAX) continue;
    for (let i = 0; i < distinct.length; i++) {
      for (let j = i + 1; j < distinct.length; j++) {
        const ownership = Math.min(
          handleOwnership(distinct[i], tag),
          handleOwnership(distinct[j], tag),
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

  // -----------------------------------------------------------------------
  // PROVA DETERMINISTICA: token persistenti condivisi.
  //
  // resolveIdentity fotografa OGNI backend prima di riseminarli tutti con il
  // token primario, quindi un messaggio inviato durante una transizione
  // (compare il cookie di server mentre uno storage locale ha ancora il vecchio id,
  // una cancellazione parziale dello storage, un relay fra browser) trasporta sia il
  // valore vecchio sia quello nuovo. Due profili che condividono uno di questi
  // valori sono lo stesso dispositivo: nessuna probabilità, nessun
  // segnale probabilistico. È ciò che ricongiunge un dispositivo che altrimenti si
  // spezzerebbe in due profili quando il suo token primario cambia.
  // -----------------------------------------------------------------------
  for (const [tok, pidsSet] of tokenGroups.entries()) {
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

  for (const [, pidsSet] of clientMarkGroups.entries()) {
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

  // -----------------------------------------------------------------------
  // SEGNALI CORROBORANTI (segnali hardware, IG install id, IP pubblico).
  //
  // Non creano MAI un collegamento da soli: è esattamente ciò che in passato
  // fondeva persone diverse che possiedono lo stesso modello di telefono
  // (canvas/audio identici su iOS, seed hardware identico su Android) o la
  // stessa build dell'app Instagram.
  //
  // Ora vengono registrati come prove deboli: alzano la confidenza di una
  // coppia già sostenuta da una prova vera e, quando da soli non bastano,
  // diventano un SUGGERIMENTO DI UNIONE mostrato all'operatore invece di una
  // fusione silenziosa. Sono inoltre soggetti al vincolo negativo, quindi non
  // possono nemmeno essere proposti fra dispositivi fisicamente incompatibili.
  // -----------------------------------------------------------------------
  const addCorroborating = (
    groups: Map<string, Set<string>>,
    reasonPrefix: string,
    label: (k: string) => string,
    confidence: number,
  ) => {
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
  };

  addCorroborating(hwGroups, "hw_android", () => "Stesso modello di telefono Android o computer e stesse caratteristiche", CONF.HW_ANDROID);
  addCorroborating(hwGroupsiOS, "hw_ios", () => "Stesso modello di iPhone e stesse caratteristiche", CONF.HW_IOS);
  addCorroborating(igTailIdGroups, "ig_tail", () => "Stesso identificativo dell'app di Instagram", CONF.IG_TAIL);
  addCorroborating(ipGroups, "ip_public", (ip) => "Stesso indirizzo IP, " + ip, CONF.IP_PUBLIC);

  // Merge manuale — prova a livello di PERSONA: l'operatore ha già deciso,
  // quindi nessun vincolo negativo può annullarla.
  for (const n of nodes) {
    const prof = profiles[n];
    if (prof?.linkedToProfileId && adj.has(prof.linkedToProfileId)) {
      addSignal(n, prof.linkedToProfileId, "manual", "Uniti a mano", CONF.MANUAL, {
        linking: true,
        deviceLevel: false,
      });
    }
  }

  // -----------------------------------------------------------------------
  // MATERIALIZZAZIONE: dalle prove agli archi.
  //
  // Una coppia diventa un arco solo se possiede almeno una prova capace di
  // collegare da sola E la confidenza combinata supera la soglia. Le coppie
  // sostenute unicamente da segnali corroboranti non vengono fuse: diventano
  // suggerimenti per l'operatore, che decide con il merge manuale.
  // -----------------------------------------------------------------------
  const suggestedPairs: {
    a: string;
    b: string;
    confidence: number;
    reasons: string[];
  }[] = [];

  for (const [key, sigs] of edgeSignals.entries()) {
    const [u, v] = key.split("|");
    if (!adj.has(u) || !adj.has(v)) continue;
    const combined = combineConfidence(sigs);
    const hasLinkingProof = Array.from(sigs.values()).some((s) => s.linking);
    const reasons = Array.from(sigs.values()).map((s) => s.label);

    if (hasLinkingProof && combined >= LINK_THRESHOLD) {
      edgeConfidence.set(key, combined);
      edgeReasons.set(key, reasons);
      adj.get(u)!.add(v);
      adj.get(v)!.add(u);
    } else if (combined >= SUGGEST_THRESHOLD) {
      suggestedPairs.push({ a: u, b: v, confidence: combined, reasons });
    }
  }

  const visited = new Set<string>();
  const components: string[][] = [];
  for (const n of nodes) {
    if (!visited.has(n)) {
      const comp: string[] = [];
      const q = [n];
      visited.add(n);
      while (q.length > 0) {
        const curr = q.shift()!;
        comp.push(curr);
        const neighbors = adj.get(curr);
        if (neighbors) {
          for (const neighbor of neighbors) {
            if (!visited.has(neighbor)) {
              visited.add(neighbor);
              q.push(neighbor);
            }
          }
        }
      }
      components.push(comp);
    }
  }

  // Suggerimenti di unione, riportati dal livello profilo a quello macro.
  const compIndexByPid = new Map<string, number>();
  components.forEach((comp, idx) =>
    comp.forEach((p) => compIndexByPid.set(p, idx)),
  );
  const macroIdByIndex = components.map((comp) => [...comp].sort().join("_"));
  const suggestionsByComp = new Map<
    number,
    Map<number, { confidence: number; reasons: string[] }>
  >();
  for (const s of suggestedPairs) {
    const ia = compIndexByPid.get(s.a);
    const ib = compIndexByPid.get(s.b);
    // Se sono già finiti nello stesso macro-profilo il suggerimento è inutile.
    if (ia === undefined || ib === undefined || ia === ib) continue;
    const record = (from: number, to: number) => {
      if (!suggestionsByComp.has(from)) suggestionsByComp.set(from, new Map());
      const m = suggestionsByComp.get(from)!;
      const prev = m.get(to);
      if (!prev || s.confidence > prev.confidence) {
        m.set(to, { confidence: s.confidence, reasons: s.reasons });
      }
    };
    record(ia, ib);
    record(ib, ia);
  }

  return components
    .map((comp, compIdx) => {
      comp.sort();
      const id = comp.join("_");
      const compMsgs = messages.filter((m) =>
        comp.includes(profiloDi(m)),
      );
      const names = comp
        .map((p) => profiles[p]?.name)
        .filter(Boolean) as string[];
      let name = NON_IDENTIFICATO;
      if (names.length > 0) {
        name = Array.from(new Set(names)).join(" & ");
      }
      const possibleAliases = new Set<string>();
      comp.forEach((p) => {
        (profiles[p]?.possibleAliases || []).forEach((s) => possibleAliases.add(s));
      });
      const instagrams = new Set<string>();
      comp.forEach((p) => {
        instagramDi(p).tags.forEach((t) => instagrams.add(t));
      });
      const mostRecentMsg = compMsgs.sort(
        (a, b) =>
          (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0),
      )[0];
      const totalTime = compMsgs.reduce((acc, curr) => {
        const s = curr.parsedAdvanced?.behavior?.sessionTimeSeconds;
        return acc + (typeof s === "number" ? s : 0);
      }, 0);
      const lastIp = mostRecentMsg
        ? mostRecentMsg.parsedAdvanced?.network?.ip ||
          mostRecentMsg.parsedAdvanced?.n?.ip ||
          ""
        : "";
      const linkReasons: Record<string, string[]> = {};
      comp.forEach(p1 => {
        comp.forEach(p2 => {
          if (p1 !== p2) {
            const key = [p1, p2].sort().join("|");
            if (edgeReasons.has(key)) {
              linkReasons[key] = edgeReasons.get(key)!;
            }
          }
        });
      });
      
      const compFootprints: Record<string, Impronta> = {};
      comp.forEach(p => {
        if (deviceFootprints.has(p)) {
          compFootprints[p] = deviceFootprints.get(p)!;
        }
      });

      // Suggerimenti verso altri macro-profili, ordinati per confidenza.
      const compSuggestions =
        suggestionsByComp.get(compIdx) ??
        new Map<number, { confidence: number; reasons: string[] }>();
      const dismissed = new Set<string>();
      comp.forEach((p) => {
        (profiles[p]?.dismissedMatches || []).forEach((d: string) =>
          dismissed.add(d),
        );
      });
      const suggestions = Array.from(compSuggestions.entries())
        .map(([otherIdx, info]) => ({
          macroId: macroIdByIndex[otherIdx],
          // Chiave stabile del suggerimento: il primo identificativo del
          // gruppo proposto. L'id del macro-profilo cambia appena la sua
          // composizione cambia, quindi non serve per ricordare un "no".
          dismissKey: [...components[otherIdx]].sort()[0],
          confidence: info.confidence,
          reasons: info.reasons,
        }))
        .filter((s) => !!s.macroId && !dismissed.has(s.dismissKey))
        .sort((a, b) => b.confidence - a.confidence);

      // Un macro-profilo è affidabile solo se OGNI profilo che lo compone
      // deriva da un token. Se anche uno solo proviene da un seed hardware
      // legacy, potrebbe aggregare persone diverse: va segnalato.
      const isLegacyIdentity = comp.some(
        (p) => getProfileIdConfidence(p) === "legacy",
      );

      return {
        id,
        profileIds: comp,
        name,
        possibleAliases: Array.from(possibleAliases),
        instagrams: Array.from(instagrams),
        msgCount: compMsgs.length,
        totalTime,
        lastIp,
        mostRecentMsg,
        linkReasons,
        compFootprints,
        suggestions,
        isLegacyIdentity,
      };
    })
    .sort(
      (a, b) =>
        (b.suggestions.length > 0 ? 1 : 0) - (a.suggestions.length > 0 ? 1 : 0) ||
        b.msgCount - a.msgCount,
    );
}

export interface Coppia { /** Quella che resta: ha piu' messaggi. */ a: Persona; b: Persona; proposta: Proposta }
/*
 * Le coppie che forse sono una persona sola, ognuna una volta. «A potrebbe
 * essere B» arriva da tutti e due i lati: vale solo se c'e' da entrambi — chi
 * ha gia' risposto «non lo sono» ha deciso — e resta chi ha piu' messaggi.
 */
export function coppieDi(persone: Persona[]): Coppia[] {
  const posto = new Map(persone.map((m, i) => [m.id, i]));
  return persone
    .flatMap((m, i) =>
      m.suggestions.flatMap((proposta) => {
        const j = posto.get(proposta.macroId);
        const altro = j === undefined ? undefined : persone[j];
        if (j === undefined || !altro?.suggestions.some((x) => x.macroId === m.id)) return [];
        const qui = m.msgCount !== altro.msgCount ? m.msgCount > altro.msgCount : i < j;
        return qui ? [{ a: m, b: altro, proposta }] : [];
      }),
    )
    .sort((x, y) => y.proposta.confidence - x.proposta.confidence);
}

/** I dispositivi fuori dalle statistiche: se ne esce uno, esce la persona. */
export function esclusiDi(persone: Persona[], profili: Profili): Set<string> {
  const fuori = new Set(Object.entries(profili).flatMap(([id, p]) => (p.ignoredFromAnalytics ? [id] : [])));
  for (const p of persone) if (p.profileIds.some((id) => fuori.has(id))) p.profileIds.forEach((id) => fuori.add(id));
  return fuori;
}

/** I dati tecnici di una persona, messi insieme da tutti i suoi messaggi. */
export function datiDi(persona: Persona, messages: Messaggio[]) {
  const msgs = messages.filter((m) =>
    persona.profileIds.includes(profiloDi(m)),
  );
  const sortedMsgs = [...msgs].sort(
    (a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0),
  );
  const oldest =
    sortedMsgs[sortedMsgs.length - 1]?.createdAt?.toDate() || null;
  const newest = sortedMsgs[0]?.createdAt?.toDate() || null;
  const hardwareSignals = new Set<string>();
  const clientMarks = new Set<string>();
  let totalSessionTime = 0;
  const ipAddresses = new Set<string>();
  const automationSignals = new Set<string>();
  const netHints = new Set<string>();
  const permissionsList = new Set<string>();
  const storageInfo = new Set<string>();
  msgs.forEach((m) => {
    const adv = m.parsedAdvanced || null;
    if (adv) {
      const gpu = adv.hardware?.gpu || adv.h?.gpu || adv.h?.g || "";
      const screen = adv.hardware?.screen || adv.h?.screen || adv.h?.s || "";
      const cpu = adv.hardware?.cores || adv.h?.cores || adv.h?.c || "";
      const mem =
        adv.hardware?.memory ||
        adv.h?.memory ||
        adv.h?.m ||
        adv.hardware?.ram ||
        adv.h?.ram ||
        "";
      const canvas =
        adv.software?.canvasSample ||
        adv.s?.canvasSample ||
        adv.s?.c ||
        "";
      const audio =
        adv.software?.audioSample ||
        adv.s?.audioSample ||
        adv.s?.a ||
        "";
      const mathSampleFlag = adv.software?.mathSample?.pi ? "disponibile" : "";
      const extraSensors =
        adv.hardware?.extraSensors || adv.h?.extraSensors || "";
      const rectsId =
        adv.software?.layoutRectsSample || adv.s?.layoutRectsSample || "";
        
      if (gpu) hardwareSignals.add(`GPU: ${gpu}`);
      if (screen) hardwareSignals.add(`Schermo: ${screen}`);
      if (cpu) hardwareSignals.add(`CPU: ${cpu} core`);
      if (mem) hardwareSignals.add(`RAM: ${mem} GB`);
      if (canvas) hardwareSignals.add(`Impronta grafica: ${canvas}`);
      if (audio) hardwareSignals.add(`Impronta audio: ${audio}`);
      if (mathSampleFlag) hardwareSignals.add(`Impronta di calcolo: ${mathSampleFlag}`);
      if (rectsId) hardwareSignals.add(`Impronta del layout: ${rectsId}`);
      if (extraSensors)
        hardwareSignals.add(`Sensori: ${extraSensors}`);
      const sessionTime =
        adv.behavior?.sessionTimeSeconds ?? adv.b?.sessionTimeSeconds;
      if (typeof sessionTime === "number") totalSessionTime += sessionTime;
      const ip = adv.network?.ip || adv.n?.ip;
      if (ip) ipAddresses.add(ip);
      const netHint = adv.network?.netHint || adv.n?.netHint;
      if (netHint) netHints.add(netHint);
      const automationSignal = adv.software?.automationSignal || adv.s?.automationSignal;
      if (automationSignal) automationSignals.add(automationSignal);
      const incognito = adv.software?.incognito || adv.s?.incognito;
      if (incognito) automationSignals.add(`Navigazione privata: ${incognito}`);
      const perms = adv.software?.permissions || adv.s?.permissions;
      if (perms)
        permissionsList.add(
          `Posizione: ${perms.geolocation}, camera: ${perms.camera}, microfono: ${perms.microphone}`,
        );
      const storage = adv.software?.storage || adv.s?.storage;
      if (storage) storageInfo.add(`Archiviazione: ${storage}`);
      const tt = adv.behavior?.cmk || adv.b?.cmk || adv.b?.clientMark;
      if (tt) clientMarks.add(tt);
    }
    if (m.deviceInfo?.userAgent) {
      hardwareSignals.add(
        `${INIZIO_DISPOSITIVO}${m.deviceInfo.userAgent}`
      );
    }
  });
  return {
    messages: sortedMsgs,
    oldest,
    newest,
    hardwareSignals: Array.from(hardwareSignals),
    clientMarks: Array.from(clientMarks),
    totalSessionTime,
    ipAddresses: Array.from(ipAddresses),
    netHints: Array.from(netHints),
    automationSignals: Array.from(automationSignals),
    permissionsList: Array.from(permissionsList),
    storageInfo: Array.from(storageInfo),
  };
}
export type DatiPersona = ReturnType<typeof datiDi>;

/** Il perche' di un'unione, da copiare o scaricare. */
export function rapporto(macro: Persona, profili: Profili, data: (d: Date) => string): string {
  let report = `Perché sono uniti: ${macro.name}\n`;
  report += `Codice: ${macro.id}\n`;
  report += `Creato il ${data(new Date())}\n`;
  report += `${macro.profileIds.length} ${macro.profileIds.length === 1 ? "dispositivo" : "dispositivi"}\n\n`;

  report += `Motivi\n`;
  const coppie = Object.entries(macro.linkReasons || {});
  if (coppie.length === 0) report += `Nessun dato\n`;
  for (const [edgeKey, reasons] of coppie) {
    const [pid1, pid2] = edgeKey.split("|");
    report += `${profili[pid1]?.name || pid1} e ${profili[pid2]?.name || pid2}\n`;
    reasons.forEach((r) => {
      report += `  - ${r}\n`;
    });
    report += `\n`;
  }

  report += `\nDati dei dispositivi\n`;
  macro.profileIds.forEach((pid) => {
    const fp = macro.compFootprints[pid];
    const pname = profili[pid]?.name || pid;
    report += `Dispositivo: ${pname} (codice: ${pid})\n`;
    if (fp) {
      report += `  Sessione: ${fp.clientMark || "-"}\n`;
      report += `  Impronta grafica: ${fp.canvas || "-"}\n`;
      report += `  Impronta audio: ${fp.audio || "-"}\n`;
      report += `  GPU: ${fp.gpu || "-"}\n`;
      report += `  Schermo: ${fp.screen || "-"}\n`;
      report += `  Core del processore: ${fp.cores || "-"}\n`;
      report += `  Impronta del layout: ${fp.rects || "-"}\n`;
      report += `  Impronta di calcolo: ${fp.math || "-"}\n`;
      report += `  Browser: ${fp.userAgent || "-"}\n`;
      report += `  Impronta completa: ${fp.seed}\n`;
    } else {
      report += `  Nessun dato\n`;
    }
    report += `\n`;
  });

  return report;
}
