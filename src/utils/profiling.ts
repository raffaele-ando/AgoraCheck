import { shortHash } from "./identity";

// ===========================================================================
// computeDeviceProfileId — the micro-profile (L1 DEVICE) identifier.
//
// Priority:
//   1. Persistent device token (cookie/browser storage/server/anon uid).
//      This is deterministic device identity — a device is its token. Same token
//      => same profile, always. No device signal guessing, no probability.
//   2. Fallback for LEGACY messages with no token: a STABLE hardware seed.
//      Deliberately excludes volatile signals (canvas/audio/webgl/math/rects):
//      inside a single browser engine those are identical per model (0 bits per
//      device) and, worse, unstable across sends (async races) — which used to
//      fragment one device into several profiles.
//
// The Instagram handle is NEVER part of the key. It is an attribute of the
// device/person (handled at the person layer). Keying by handle let anyone be
// merged into a victim's identity just by typing their username.
// ===========================================================================

const SENTINELS = new Set([
  "",
  "unknown",
  "error",
  "n/a",
  "na",
  "blocked/timeout",
  "suspended",
  "not supported",
  "nascosto",
  "sconosciuto",
]);

/**
 * Quello che serve qui dei dati tecnici di un messaggio. I messaggi vecchi
 * hanno le chiavi corte, quelli nuovi le chiavi intere, e nessun valore e'
 * garantito: per questo sono `unknown` e passano tutti da `clean`.
 */
interface Contesto { deviceModel?: unknown; physicalRes?: unknown; platform?: unknown }
interface HardwareGrezzo { igContext?: Contesto; uaDeviceModel?: unknown; deviceModel?: unknown; gpu?: unknown; g?: unknown; screen?: unknown; s?: unknown; physicalRes?: unknown; cores?: unknown; c?: unknown; pixelRatio?: unknown; colorDepth?: unknown }
interface Codici { srv?: unknown; ho?: unknown; ls?: unknown; idb?: unknown; ck?: unknown; anon?: unknown; cacheTag?: unknown; prov?: unknown }
interface Segni { cmk?: unknown; clientMark?: unknown }
interface SoftwareGrezzo { userAgent?: unknown; canvasSample?: unknown; audioSample?: unknown }
export interface DatiGrezzi {
  behavior?: Segni; b?: Segni;
  ids?: Codici; i?: Codici;
  hardware?: HardwareGrezzo; h?: HardwareGrezzo;
  software?: SoftwareGrezzo; s?: SoftwareGrezzo;
  igx?: Contesto;
}
type Dispositivo = { userAgent?: unknown } | null;

const clean = (v: unknown): string => {
  const s = String(v ?? "").trim();
  return SENTINELS.has(s.toLowerCase()) ? "" : s;
};

/** Extract every persistent token we might have stored on a message payload. */
export const extractDeviceToken = (parsedAdv: DatiGrezzi | null | undefined): string => {
  if (!parsedAdv) return "";
  const b: Segni = parsedAdv.behavior || parsedAdv.b || {};
  const ids: Codici = parsedAdv.ids || parsedAdv.i || {};
  return (
    clean(ids.srv) ||
    clean(ids.ho) ||
    clean(ids.ls) ||
    clean(ids.idb) ||
    clean(ids.ck) ||
    clean(ids.anon) ||
    clean(b.cmk) ||
    clean(b.clientMark) ||
    ""
  );
};

/**
 * Every persistent token CO-OBSERVED on a single message.
 *
 * `resolveIdentity` snapshots each backend BEFORE re-seeding them all with the
 * primary, so a message sent during a transition (server cookie appears while
 * a local store still holds an older id, a partial storage clear, a cross-browser
 * relay) carries BOTH the old and the new value. Two device profiles that
 * share any one of these values are therefore the same physical device with
 * certainty — this is the deterministic evidence the L1 layer is built on, and
 * what lets the dashboard re-unite a device that would otherwise split when its
 * primary token changes.
 *
 * Order is irrelevant here: the caller unions, it does not pick a winner.
 * `extractDeviceToken` above remains the (unchanged) priority-based selector
 * used to mint the profile id.
 */
export const extractAllDeviceTokens = (parsedAdv: DatiGrezzi | null | undefined): string[] => {
  if (!parsedAdv) return [];
  const b: Segni = parsedAdv.behavior || parsedAdv.b || {};
  const ids: Codici = parsedAdv.ids || parsedAdv.i || {};
  const out = new Set<string>();
  for (const raw of [
    ids.srv,
    ids.ho,
    ids.ls,
    ids.idb,
    ids.ck,
    // Identificativo conservato nella cache HTTP (validatore) e id provvisorio
    // coniato dal percorso sincrono prima che la risoluzione fosse completa:
    // entrambi appartengono a QUESTO dispositivo, quindi valgono come prova.
    ids.cacheTag,
    ids.prov,
    ids.anon,
    b.cmk,
    b.clientMark,
  ]) {
    const v = clean(raw);
    // Guard against degenerate values that would union unrelated devices.
    if (v && v.length >= 8) out.add(v);
  }
  return Array.from(out);
};

/**
 * How much the profile id can be trusted.
 *  - "token"  : minted from a persistent device token — deterministic.
 *  - "legacy" : minted from a hardware seed or the user agent (messages sent
 *               before tokens existed). On homogenised platforms these seeds are
 *               identical across every unit of the same model, so such a profile
 *               may well aggregate several different people. Surfaced in the UI
 *               so an operator never mistakes it for a confirmed identity.
 */
export const getProfileIdConfidence = (
  profileId: string,
): "token" | "legacy" | "unknown" => {
  if (!profileId || profileId === "UNKNOWN") return "unknown";
  if (profileId.startsWith("DEV-")) return "token";
  if (profileId.startsWith("HW-") || profileId.startsWith("UA-")) return "legacy";
  // Manual group ids (assigned by an operator) are as trustworthy as a token.
  return "token";
};

/**
 * Un evento localizzato nel tempo: quando un profilo si è manifestato e da
 * quale paese, secondo la geolocalizzazione dell'IP.
 */
export interface GeoEvent {
  t: number; // epoch ms
  country: string;
  city: string;
}

/** Finestra entro cui due paesi diversi sono fisicamente incompatibili. */
export const GEO_CONFLICT_WINDOW_MS = 60 * 60 * 1000;

/**
 * VINCOLO NEGATIVO TEMPORALE — due profili possono essere lo stesso dispositivo?
 *
 * Se il profilo A si è manifestato in Italia e il profilo B in Brasile a
 * cinquanta minuti di distanza, nessun apparecchio fisico può essere stato
 * entrambi. È una prova di impossibilità, non di somiglianza: elimina falsi
 * positivi senza generarne di nuovi.
 *
 * Volutamente CONSERVATIVO:
 *  - confronta solo il PAESE, mai la città. La geolocalizzazione da IP sulle
 *    reti mobili salta abitualmente fra città vicine e a volte fra regioni,
 *    quindi una regola più fine bloccherebbe collegamenti legittimi.
 *  - un paese sconosciuto non blocca nulla: un dato mancante non è una prova.
 *  - la finestra è ampia (un'ora), così un volo o uno spostamento reale non
 *    viene mai scambiato per una contraddizione.
 *
 * Resta un caso di falso blocco: una VPN che sposta il paese apparente. Per
 * questo il vincolo viene applicato solo alle prove DEBOLI (segnali
 * hardware, IP, install id), mai a quelle deterministiche come i token: al
 * massimo si perde un suggerimento, mai un collegamento certo.
 */
export const hasGeographicConflict = (
  eventsA: GeoEvent[],
  eventsB: GeoEvent[],
  windowMs: number = GEO_CONFLICT_WINDOW_MS,
): boolean => {
  const a = eventsA
    .filter((e) => !!clean(e.country) && Number.isFinite(e.t))
    .sort((x, y) => x.t - y.t);
  const b = eventsB
    .filter((e) => !!clean(e.country) && Number.isFinite(e.t))
    .sort((x, y) => x.t - y.t);
  if (!a.length || !b.length) return false;

  // Finestra scorrevole: `lo` avanza soltanto, quindi si attraversa `b` una
  // volta sola invece di confrontare tutte le coppie.
  let lo = 0;
  for (const ea of a) {
    while (lo < b.length && b[lo].t < ea.t - windowMs) lo++;
    for (let i = lo; i < b.length && b[i].t <= ea.t + windowMs; i++) {
      if (b[i].country !== ea.country) return true;
    }
  }
  return false;
};

/**
 * Deterministic colour for a profile id.
 *
 * Lives here (rather than inside the dashboard page) so every view that shows a
 * profile avatar derives the same colour from the same id. The analytics tables
 * used to read a `color` field that no profile document has ever carried, so
 * every avatar there rendered the same grey.
 */
/**
 * Gli otto colori usati per gli avatar dei profili.
 *
 * `computeProfileColor` qui sopra costruisce invece un colore dai 24 bit
 * grezzi dell'hash: senza controllo su luminosità o saturazione, e sul
 * fondo ci vanno le iniziali in BIANCO. Su dieci identificativi reali,
 * quattro risultavano sotto 4,5:1 di contrasto — «profile_marco_b» esce
 * #B4EB17 (verde lime) e si legge 1,42:1, cioè non si legge.
 *
 * Questi otto sono scelti invece che generati. L'ordine non è estetico: è
 * ciò che tiene distinguibili due colori vicini, ed è stato verificato con
 * il validatore (banda di luminosità, saturazione minima, separazione per
 * daltonismo, contrasto sul fondo) in tema chiaro e scuro. Il contrasto
 * peggiore con le iniziali bianche è 5,44:1.
 */
export const PROFILE_COLOR_SLOTS = [
  "#B4471A", // arancio bruciato
  "#047857", // verde acqua
  "#4A3AA7", // violetto
  "#166534", // verde bosco
  "#B33270", // magenta
  "#8A6100", // ocra
  "#1C5CAB", // blu
  "#B42318", // rosso mattone
] as const;

/**
 * Lo stesso profilo riceve sempre lo stesso colore, come prima: cambia solo
 * che l'hash sceglie una posizione fra otto invece di generare una tinta.
 */
export const computeProfileSlotColor = (profileId: string): string => {
  let hash = 0;
  for (let i = 0; i < profileId.length; i++) {
    hash = profileId.charCodeAt(i) + ((hash << 5) - hash);
  }
  return PROFILE_COLOR_SLOTS[Math.abs(hash) % PROFILE_COLOR_SLOTS.length];
};

export const computeProfileColor = (profileId: string): string => {
  let hash = 0;
  for (let i = 0; i < profileId.length; i++) {
    hash = profileId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const c = (hash & 0x00ffffff).toString(16).toUpperCase();
  return "#" + "00000".substring(0, 6 - c.length) + c;
};

/**
 * The stable, physically-immutable traits of a device.
 *
 * Deliberately EXCLUDES the OS version, the browser version and the Instagram
 * app version: those all change on update, so treating them as identity would
 * make a device stop matching itself. What is left cannot change without the
 * user physically replacing the handset.
 */
export interface DeviceTraits {
  platform: "android" | "ios" | "desktop" | "unknown";
  model: string; // "iPhone14,5" | "SM-G991B" | ""
}

export const extractDeviceTraits = (
  parsedAdv: DatiGrezzi | null | undefined,
  deviceInfo?: Dispositivo,
): DeviceTraits => {
  const h: HardwareGrezzo = parsedAdv?.hardware || parsedAdv?.h || {};
  const igx: Contesto = parsedAdv?.igx || {};
  const igContext: Contesto = h.igContext || {};
  const ua = String(
    parsedAdv?.software?.userAgent ||
      parsedAdv?.s?.userAgent ||
      deviceInfo?.userAgent ||
      "",
  );

  const model = clean(
    igx.deviceModel || igContext.deviceModel || h.uaDeviceModel || h.deviceModel || "",
  );

  let platform: DeviceTraits["platform"] = "unknown";
  const igPlatform = String(igx.platform || "");
  if (igPlatform === "android" || igPlatform === "ios") {
    platform = igPlatform;
  } else if (/Android/i.test(ua)) {
    platform = "android";
  } else if (/iPhone|iPad|iPod/i.test(ua)) {
    platform = "ios";
  } else if (/Windows|Macintosh|Mac OS X|Linux|CrOS/i.test(ua)) {
    platform = "desktop";
  }

  return { platform, model };
};

/**
 * NEGATIVE CONSTRAINT — may two profiles be the same PHYSICAL DEVICE?
 *
 * Returns false only when the traits are mutually exclusive: an iPhone14,5 can
 * never also be an SM-G991B. Anything unknown stays compatible, so missing data
 * never blocks a link.
 *
 * Applies to device-level evidence only (hardware seeds, network). It is NOT
 * applied to person-level evidence: one person legitimately owns an iPhone and
 * an Android, so an Instagram handle or an operator's manual merge may — and
 * should — still join them.
 */
export const areDeviceTraitsCompatible = (
  a: DeviceTraits,
  b: DeviceTraits,
): boolean => {
  if (
    a.platform !== "unknown" &&
    b.platform !== "unknown" &&
    a.platform !== b.platform
  ) {
    return false;
  }
  if (a.model && b.model && a.model !== b.model) return false;
  return true;
};

export const computeDeviceProfileId = (
  parsedAdv: DatiGrezzi | null | undefined,
  deviceInfo: Dispositivo | undefined,
  _instagram: string = "", // kept for signature compatibility; intentionally unused
): string => {
  try {
    // 1. Persistent token wins.
    const token = extractDeviceToken(parsedAdv);
    if (token) return "DEV-" + shortHash(token).slice(0, 12);

    // 2. Legacy fallback: stable hardware seed (no volatile signals, no handle).
    if (parsedAdv) {
      const s = parsedAdv.software || parsedAdv.s || {};
      const h: HardwareGrezzo = parsedAdv.hardware || parsedAdv.h || {};

      const model = clean(
        h.uaDeviceModel ||
          h.deviceModel ||
          (h.igContext && h.igContext.deviceModel) ||
          "",
      );
      const gpu = clean(h.gpu || h.g || "");
      const screen = clean(h.screen || h.s || "");
      const physicalRes = clean(
        (h.igContext && h.igContext.physicalRes) || h.physicalRes || "",
      );
      const cores = clean(h.cores || h.c || "");
      const pixelRatio = clean(h.pixelRatio || "");
      const colorDepth = clean(h.colorDepth || "");

      const parts = [
        model,
        physicalRes || screen,
        gpu,
        cores,
        pixelRatio,
        colorDepth,
      ].filter(Boolean);

      // Require a minimum of real, stable signal before minting an id.
      if (parts.length >= 2) {
        return "HW-" + shortHash(parts.join("-")).slice(0, 12);
      }
    }

    // 3. Last resort: user agent (legacy messages only).
    const ua = clean(deviceInfo?.userAgent || "");
    if (ua) return "UA-" + shortHash(ua).slice(0, 12);

    return "UNKNOWN";
  } catch (e) {
    console.error("Error in computeDeviceProfileId:", e);
    return "UNKNOWN";
  }
};
