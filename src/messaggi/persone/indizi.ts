/*
 * Primo passo: leggere i messaggi e mettere da parte gli indizi. Qui non si
 * decide chi e' chi: si raccoglie e basta.
 */
import {
  extractAllDeviceTokens,
  extractDeviceTraits,
  type DeviceTraits,
  type GeoEvent,
} from "../../dispositivi/impronta";
import { profiloDi } from "./dispositivo";
import type { Avanzati, Contesto, Impronta, Messaggio, Profili } from "./tipi";

const GEO_EVENTS_PER_PROFILE = 40;

/** Tutto cio' che i messaggi dicono dei dispositivi, senza ancora decidere niente. */
export interface Indizi {
  // Tracking device footprints for debugging
  deviceFootprints: Map<string, Impronta>;
  // We group by identical hardware footprints that provide high confidence:
  hwGroups: Map<string, Set<string>>;
  clientMarkGroups: Map<string, Set<string>>;
  hwGroupsiOS: Map<string, Set<string>>;
  igTailIdGroups: Map<string, Set<string>>;
  ipGroups: Map<string, Set<string>>;
  // Every persistent token ever co-observed on a message, per profile. Two
  // profiles sharing one of these are the same device with certainty.
  tokenGroups: Map<string, Set<string>>;
  // Immutable physical traits per profile — used as a NEGATIVE constraint.
  traitsByPid: Map<string, DeviceTraits>;
  // Quante volte ciascun profilo ha dichiarato ciascun handle, e quanti
  // messaggi con handle ha inviato in tutto. Serve a misurare quanto un
  // dispositivo "possiede" davvero un handle (vedi handleOwnership).
  handleCountsByPid: Map<string, Map<string, number>>;
  handleTotalByPid: Map<string, number>;
  // Dove e quando ciascun profilo si è manifestato — usato come vincolo
  // negativo temporale (vedi hasGeographicConflict).
  geoEventsByPid: Map<string, GeoEvent[]>;
}
const vuoti = (): Indizi => ({
  deviceFootprints: new Map(),
  hwGroups: new Map(),
  clientMarkGroups: new Map(),
  hwGroupsiOS: new Map(),
  igTailIdGroups: new Map(),
  ipGroups: new Map(),
  tokenGroups: new Map(),
  traitsByPid: new Map(),
  handleCountsByPid: new Map(),
  handleTotalByPid: new Map(),
  geoEventsByPid: new Map(),
});

/** Mette un dispositivo fra quelli che hanno in comune questo valore. */
const insieme = (gruppi: Map<string, Set<string>>, valore: string, pid: string) => {
  if (!gruppi.has(valore)) gruppi.set(valore, new Set());
  gruppi.get(valore)!.add(pid);
};

/** Prove certe: i codici salvati nel dispositivo, visti insieme sullo stesso messaggio. */
function segnaCodici(indizi: Indizi, pid: string, adv: Avanzati | null) {
  for (const tok of extractAllDeviceTokens(adv)) {
    insieme(indizi.tokenGroups, tok, pid);
  }
}

/** Quanto questo dispositivo usa davvero il nome che dichiara. */
function segnaNomeInstagram(indizi: Indizi, pid: string, m: Messaggio) {
  if (m.instagram) {
    const cleanTag = m.instagram.toLowerCase().replace(/[^a-z0-9._]/g, "");
    if (cleanTag) {
      if (!indizi.handleCountsByPid.has(pid)) indizi.handleCountsByPid.set(pid, new Map());
      const perTag = indizi.handleCountsByPid.get(pid)!;
      perTag.set(cleanTag, (perTag.get(cleanTag) ?? 0) + 1);
      indizi.handleTotalByPid.set(pid, (indizi.handleTotalByPid.get(pid) ?? 0) + 1);
    }
  }
}

/** Dove e quando si e' manifestato. */
function segnaLuogo(indizi: Indizi, pid: string, m: Messaggio, adv: Avanzati | null) {
  const eventCountry = String(adv?.network?.country || adv?.n?.country || "");
  const eventTime = m.createdAt?.toMillis?.();
  if (eventCountry && typeof eventTime === "number") {
    if (!indizi.geoEventsByPid.has(pid)) indizi.geoEventsByPid.set(pid, []);
    const list = indizi.geoEventsByPid.get(pid)!;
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
}

/** Marca e modello: si sanno anche senza dati tecnici. */
function segnaModello(indizi: Indizi, pid: string, m: Messaggio, adv: Avanzati | null) {
  const traits = extractDeviceTraits(adv, m.deviceInfo);
  const knownTraits = indizi.traitsByPid.get(pid);
  if (!knownTraits) {
    indizi.traitsByPid.set(pid, traits);
  } else {
    // Keep the most specific view we have seen for this profile.
    indizi.traitsByPid.set(pid, {
      platform: knownTraits.platform !== "unknown" ? knownTraits.platform : traits.platform,
      model: knownTraits.model || traits.model,
    });
  }
}

/** Le caratteristiche del dispositivo, come le racconta un messaggio. */
function leggiImpronta(m: Messaggio, adv: Avanzati, tt: string | undefined): Impronta {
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

  // Nuovi segnali — già raccolti dalla bacheca, ora estratti per il seed
  const pixelRatio = String(adv.h?.pixelRatio || adv.hardware?.pixelRatio || "");
  const colorDepth = String(adv.h?.colorDepth || adv.hardware?.colorDepth || "");
  const webglVendor = String(adv.h?.detailedWebGL?.vendor || adv.hardware?.detailedWebGL?.vendor || "");
  const maxTexture = String(adv.h?.detailedWebGL?.maxTextureSize || adv.hardware?.detailedWebGL?.maxTextureSize || "");
  const webglScene = String(adv.s?.webglSceneSample || adv.software?.webglSceneSample || "");
  const fontMetrics = String(adv.s?.fontMetricsSample || adv.software?.fontMetricsSample || "");
  const timerRes = String(adv.s?.clockResolution || adv.software?.clockResolution || "");
  const igContextRaw = adv.h?.igContext || adv.hardware?.igContext || null;
  const ua =
    adv.browser?.userAgent || adv.network?.userAgent || adv.n?.ua || adv.s?.userAgent || m.deviceInfo?.userAgent || "";

  // SEED stabile: solo segnali hardware puri (rects rimosso — è DOM-volatile)
  const hwSeed = [canvas, audio, gpu, screen, cores, math, pixelRatio, colorDepth].join("-");

  // SEED esteso: aggiunge rendering GPU (più discriminativo, immune a omogenizzazione iOS)
  const webglSceneOk = webglScene && webglScene !== "Error" && webglScene !== "N/A" && webglScene !== "ShaderErr";
  const hwSeedExtended = webglSceneOk
    ? hwSeed + "-" + webglScene
    : webglVendor || maxTexture
      ? hwSeed + "-" + webglVendor + "-" + maxTexture
      : hwSeed;

  // rects mantenuto come variabile separata (usato come segnale di sessione)
  const rects = adv.software?.layoutRectsSample || adv.s?.layoutRectsSample || "";

  // Only group by hardware seed if it's NOT an Apple device.
  // Apple devices heavily restrict device signal collection and return identical seeds
  // for thousands of users with the same model, causing massive false positives.
  // iOS tracking will instead heavily rely on clientMark (local-store CMK) and Instagram Tags.
  const isAppleDevice =
    gpu.toLowerCase().includes("apple") || ua.includes("iPhone") || ua.includes("iPad") || ua.includes("Mac OS");

  // Footprint of the profile. Messages arrive newest-first, so the first
  // one seen wins; later (older) messages only FILL IN fields the newer
  // ones left empty, instead of being discarded outright as before —
  // otherwise one message with a blocked signal hid data we do have.
  return {
    canvas,
    audio,
    gpu,
    screen,
    cores,
    rects,
    math,
    hwSeed,
    hwSeedExtended,
    // `seed` is the field the report/UI reads (previously undefined).
    seed: tt || hwSeedExtended || "-",
    token: tt || "",
    pixelRatio,
    colorDepth,
    webglVendor,
    maxTexture,
    webglScene,
    fontMetrics,
    timerRes,
    igContext: igContextRaw,
    userAgent: ua,
    clientMark: tt || "",
    isApple: isAppleDevice,
  };
}

/**
 * I messaggi arrivano dal piu' recente: vale il primo, e i piu' vecchi
 * riempiono solo i campi rimasti vuoti.
 */
function completaImpronta(indizi: Indizi, pid: string, incomingFootprint: Impronta) {
  const existingFootprint = indizi.deviceFootprints.get(pid) as unknown as Record<string, unknown> | undefined;
  if (!existingFootprint) {
    indizi.deviceFootprints.set(pid, incomingFootprint);
  } else {
    for (const [k, v] of Object.entries(incomingFootprint)) {
      const cur = existingFootprint[k];
      const curEmpty = cur === undefined || cur === null || cur === "" || cur === "-";
      if (curEmpty && v !== undefined && v !== null && v !== "") {
        existingFootprint[k] = v;
      }
    }
  }
}

/** Android e computer: le caratteristiche insieme distinguono abbastanza. */
function segnaHardware(indizi: Indizi, pid: string, hwSeedExtended: string) {
  // Android / Desktop: seed hardware completo
  const blankCheck = hwSeedExtended.replace(/-/g, "");
  if (blankCheck.length > 0) {
    insieme(indizi.hwGroups, hwSeedExtended, pid);
  }
}

/** iPhone e Mac: `gpu`, `ua` e contesto di Instagram, perche' il resto e' uguale per tutti. */
function segnaApple(
  indizi: Indizi,
  pid: string,
  gpu: string,
  ua: string,
  pixelRatio: string,
  igContextRaw: Contesto | null,
) {
  // iOS / macOS: Apple omogenizza canvas e audio,
  // ma device model + physical resolution + GPU chip rimangono discriminativi
  const igDeviceModel =
    igContextRaw?.deviceModel ||
    (() => {
      const mm = ua.match(/\(([A-Za-z]+\d+(?:,\d+)?);/);
      return mm?.[1] ?? "";
    })();
  const igPhysRes =
    igContextRaw?.physicalRes ||
    (() => {
      const matches = ua.match(/(\d{3,4}x\d{3,4})/g);
      return matches ? matches[matches.length - 1] : "";
    })();
  // GPU chip: "Apple A17 Pro GPU" è discriminativo, "Apple GPU" non lo è
  const gpuChip = gpu.match(/Apple A\d+/)?.[0] ?? "";

  if (igDeviceModel && igPhysRes) {
    const iosSeed = [igDeviceModel, igPhysRes, gpuChip, pixelRatio].join("-");
    insieme(indizi.hwGroupsiOS, iosSeed, pid);
  }

  // Campo numerico finale dell'UA Instagram: potrebbe essere specifico
  // per installazione (cambia solo se l'utente disinstalla/reinstalla),
  // ma non è accertato — potrebbe anche essere un id di build condiviso.
  const igTailId = igContextRaw?.igTailId || "";
  if (igTailId && igTailId.length >= 6) {
    insieme(indizi.igTailIdGroups, igTailId, pid);
  }
}

function segnaIp(indizi: Indizi, pid: string, adv: Avanzati) {
  // IP pubblico come segnale soft (evita IP privati e NAT aziendali)
  const publicIp = adv.n?.ip || adv.network?.ip || "";
  const isPrivateIp =
    !publicIp ||
    publicIp === "Unknown" ||
    publicIp.startsWith("10.") ||
    publicIp.startsWith("192.168.") ||
    publicIp.startsWith("172.16.") ||
    publicIp.startsWith("127.") ||
    publicIp.startsWith("::1");
  if (!isPrivateIp) {
    insieme(indizi.ipGroups, publicIp, pid);
  }
}

export function raccogliIndizi(messages: Messaggio[], profiles: Profili): Indizi {
  const indizi = vuoti();
  for (const m of messages) {
    const pid = profiloDi(m);
    if (profiles[pid]?.excludeFromAutoGrouping) continue;
    const adv = m.parsedAdvanced || null;
    segnaCodici(indizi, pid, adv);
    segnaNomeInstagram(indizi, pid, m);
    segnaLuogo(indizi, pid, m, adv);
    segnaModello(indizi, pid, m, adv);
    if (!adv) continue;

    const tt = adv.behavior?.cmk || adv.b?.cmk || adv.b?.clientMark;
    if (tt) insieme(indizi.clientMarkGroups, tt, pid);
    const impronta = leggiImpronta(m, adv, tt);
    completaImpronta(indizi, pid, impronta);
    if (impronta.isApple)
      segnaApple(indizi, pid, impronta.gpu, impronta.userAgent, impronta.pixelRatio, impronta.igContext);
    else segnaHardware(indizi, pid, impronta.hwSeedExtended);
    segnaIp(indizi, pid, adv);
  }
  return indizi;
}
