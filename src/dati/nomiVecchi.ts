/*
 * I nomi che i campi avevano prima, e quelli di oggi.
 *
 * Servono in due posti: a scripts/migrate-field-names.ts, che riscrive il
 * database, e alla dashboard quando legge. Cosi' una copia di sicurezza vecchia,
 * appena ripristinata, si legge subito e bene anche senza rilanciare la
 * migrazione. Leggere non scrive niente.
 *
 * Funzioni pure, senza Firebase: lo script gira anche fuori dal browser.
 */
export type Dati = Record<string, unknown>;
type Mappa = Record<string, string>;
export const oggetto = (x: unknown): x is Dati => !!x && typeof x === "object" && !Array.isArray(x);

// --- mappature vecchio -> nuovo -------------------------------------------
// Ricavate meccanicamente dal diff del payload fra il commit precedente alla
// campagna di rinomine e quello attuale: una riga per ogni chiave sparita.

/** Sezioni di `advancedInfo`. I documenti usano la forma breve o quella lunga. */
export const SECTION_ALIASES: Record<string, string[]> = {
  n: ["n", "network"],
  h: ["h", "hardware"],
  s: ["s", "software"],
  b: ["b", "behavior"],
  ids: ["ids", "i"],
};

export const ADV_MAPS: Record<string, Mappa> = {
  n: {
    localIp: "netHint",
    isp: "netProvider",
  },
  h: {
    mediaDevicesCount: "mediaDeviceCount",
    gamepadsCount: "inputDeviceCount",
    gamepadsIds: "inputDeviceIds",
    advancedSensors: "extraSensors",
    igMeta: "igContext",
  },
  s: {
    fontsIdentified: "fontsDetected",
    canvasFingerprint: "canvasSample",
    webglSceneFingerprint: "webglSceneSample",
    fontMetricsFingerprint: "fontMetricsSample",
    timerResolution: "clockResolution",
    clientRectsFingerprint: "layoutRectsSample",
    audioFingerprint: "audioSample",
    mathFingerprint: "mathSample",
    botStatus: "automationSignal",
  },
  b: {
    keyStrokes: "keyEvents",
    autofillUsed: "fieldAutoFilled",
    backspaces: "corrections",
    rageClicks: "repeatClicks",
    fieldFocusTimes: "fieldDurations",
    mouseDistance: "pointerDistance",
    typingProfile: "keyPaceProfile",
    typingCadenceMs: "keyPaceMs",
    deviceOrientation: "orientationSample",
    ttv: "cmk",
    vToken: "clientMark",
  },
  ids: {
    etag: "cacheTag",
  },
};

/** Chiavi annidate dentro `h.igContext` (già `h.igMeta`). */
export const IG_CONTEXT_MAP: Mappa = { igInstallId: "igTailId" };

/** Documenti della collezione `profiles`. */
export const PROFILE_MAP: Mappa = {
  suspects: "possibleAliases",
  isolateFromAutoGrouping: "excludeFromAutoGrouping",
  manualMergeProfileId: "linkedToProfileId",
};

/** Documenti della collezione `analytics_visits`. */
export const VISIT_MAP: Mappa = {
  timeSpentWhen: "fieldTimeWhen",
  timeSpentWhere: "fieldTimeWhere",
  timeSpentLookingFor: "fieldTimeLookingFor",
  timeSpentInstagram: "fieldTimeInstagram",
  abandonedAfter: "exitField",
};

// --- trasformazioni pure ---------------------------------------------------

/**
 * Rinomina le chiavi di primo livello di `obj` secondo `map`.
 * Se la chiave nuova è già presente, quella vecchia viene solo rimossa: il
 * valore già migrato vince, così un secondo passaggio non sovrascrive nulla.
 */
function renameKeys(obj: unknown, map: Mappa | undefined): boolean {
  if (!oggetto(obj) || !map) return false;
  let changed = false;
  for (const [oldKey, newKey] of Object.entries(map)) {
    if (!Object.prototype.hasOwnProperty.call(obj, oldKey)) continue;
    if (!Object.prototype.hasOwnProperty.call(obj, newKey)) obj[newKey] = obj[oldKey];
    delete obj[oldKey];
    changed = true;
  }
  return changed;
}

/** Applica tutte le mappature all'oggetto `advancedInfo` già deserializzato. */
export function migrateAdvancedInfo(adv: unknown): boolean {
  if (!oggetto(adv)) return false;
  let changed = false;

  for (const [section, aliases] of Object.entries(SECTION_ALIASES)) {
    for (const alias of aliases) {
      if (renameKeys(adv[alias], ADV_MAPS[section])) changed = true;
      // Il campo numerico finale dell'UA Instagram vive dentro h.igContext.
      const parte = adv[alias];
      if (section === "h" && oggetto(parte)) {
        if (renameKeys(parte.igContext, IG_CONTEXT_MAP)) changed = true;
      }
    }
  }
  return changed;
}

/**
 * Campi di un documento `analytics_visits`. `exitField` conserva il nome del
 * campo su cui l'utente si è fermato, che portava a sua volta il vecchio
 * prefisso: va convertito anche il valore, non solo la chiave.
 */
export function migrateVisit(data: Dati) {
  const updates: Dati = {};
  const deletes: string[] = [];
  for (const [oldKey, newKey] of Object.entries(VISIT_MAP)) {
    if (!Object.prototype.hasOwnProperty.call(data, oldKey)) continue;
    deletes.push(oldKey);
    if (Object.prototype.hasOwnProperty.call(data, newKey)) continue;
    let value = data[oldKey];
    if (newKey === "exitField" && typeof value === "string") {
      value = value.replace(/^timeSpent/, "fieldTime");
    }
    updates[newKey] = value;
  }
  return { updates, deletes };
}

/** Campi di un documento `profiles`. */
export function migrateProfile(data: Dati) {
  const updates: Dati = {};
  const deletes: string[] = [];
  for (const [oldKey, newKey] of Object.entries(PROFILE_MAP)) {
    if (!Object.prototype.hasOwnProperty.call(data, oldKey)) continue;
    deletes.push(oldKey);
    if (Object.prototype.hasOwnProperty.call(data, newKey)) continue;
    updates[newKey] = data[oldKey];
  }
  return { updates, deletes };
}

/* ── leggere e scrivere dalla dashboard ── */

/** Un documento coi nomi di oggi, comunque sia salvato. Se c'e' anche il nome nuovo, vince quello. */
function coiNomiNuovi(dati: Dati, migra: (d: Dati) => { updates: Dati; deletes: string[] }): Dati {
  const { updates, deletes } = migra(dati);
  if (!deletes.length) return dati;
  const senza = Object.fromEntries(Object.entries(dati).filter(([k]) => !deletes.includes(k)));
  return { ...senza, ...updates };
}
export const leggiProfilo = (d: Dati) => coiNomiNuovi(d, migrateProfile);
export const leggiVisita = (d: Dati) => coiNomiNuovi(d, migrateVisit);

/**
 * Chi scrive un campo del profilo toglie anche il suo nome vecchio: altrimenti
 * alla lettura dopo tornerebbe quello, e una persona separata si riunirebbe.
 */
export function senzaNomiVecchi(dati: Dati, togli: unknown): Dati {
  const vecchi = Object.entries(PROFILE_MAP).filter(([, nuovo]) => nuovo in dati);
  return { ...dati, ...Object.fromEntries(vecchi.map(([vecchio]) => [vecchio, togli])) };
}
