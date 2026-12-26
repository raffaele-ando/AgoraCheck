/* Una copia di sicurezza vecchia si legge come una di oggi. */
import test from "node:test";
import assert from "node:assert/strict";
import { profiloDi, raggruppa, type Profili } from "../messaggi/persone";
import { calcola, type Visita } from "../messaggi/statistiche";
import { leggiMessaggio } from "./leggi";
import {
  ADV_MAPS,
  IG_CONTEXT_MAP,
  leggiProfilo,
  leggiVisita,
  PROFILE_MAP,
  senzaNomiVecchi,
  VISIT_MAP,
  type Dati,
} from "./nomiVecchi";

/** Lo stesso oggetto, coi nomi che aveva prima. */
const invecchia = (d: Dati, mappa: Record<string, string> = {}): Dati => {
  const aRitroso = Object.fromEntries(Object.entries(mappa).map(([v, n]) => [n, v]));
  return Object.fromEntries(Object.entries(d).map(([k, v]) => [aRitroso[k] ?? k, v]));
};
const ORA = new Date("2026-09-18T12:00:00").getTime();
const quando = (n: number) => ({
  toDate: () => new Date(ORA - n * 3600_000),
  toMillis: () => ORA - n * 3600_000,
  seconds: (ORA - n * 3600_000) / 1000,
});
const avanzati = (token: string) => ({
  n: { ip: "1.2.3.4", netHint: "192.168.1.7", netProvider: "Vodafone", city: "Milano" },
  h: {
    gpu: "Adreno",
    screen: "412x915",
    cores: 8,
    mediaDeviceCount: 3,
    extraSensors: "Giroscopio",
    igContext: { deviceModel: "SM-G991B", physicalRes: "1080x2400", igTailId: "590530890" },
  },
  s: {
    canvasSample: "abc",
    audioSample: "124.04",
    mathSample: { pi: 3.14 },
    webglSceneSample: "w",
    fontMetricsSample: "f",
    clockResolution: "0.1",
    layoutRectsSample: "r",
    automationSignal: "Umano",
    fontsDetected: ["Arial"],
  },
  b: {
    keyEvents: 42,
    corrections: 3,
    repeatClicks: 1,
    pointerDistance: 900,
    fieldDurations: { lookingFor: 5000 },
    fieldAutoFilled: false,
    cmk: token,
  },
  ids: { cacheTag: `${token}-tag` },
});
const vecchiAvanzati = (token: string) => {
  const a = avanzati(token) as Record<string, Dati>;
  const h = { ...a.h, igContext: invecchia(a.h!.igContext as Dati, IG_CONTEXT_MAP) };
  return Object.fromEntries(Object.entries({ ...a, h }).map(([k, v]) => [k, invecchia(v as Dati, ADV_MAPS[k])]));
};
const doc = (id: string, dati: Dati) => ({ id, data: () => dati });
const TOKEN = ["aaaaaaaa11", "bbbbbbbb22", "aaaaaaaa11", "cccccccc33"];
const base = (i: number) => ({
  lookingFor: `messaggio ${i}`,
  createdAt: quando(i),
  area: "POLIMI",
  deviceInfo: { userAgent: "Mozilla/5.0 (Linux; Android 14; SM-G991B)" },
});
const inBase64 = (t: string) => btoa(encodeURIComponent(t));

const nuovi = TOKEN.map((t, i) =>
  leggiMessaggio(doc(`m${i}`, { ...base(i), advancedInfo: JSON.stringify(avanzati(t)) })),
);
const vecchi = TOKEN.map((t, i) =>
  leggiMessaggio(doc(`m${i}`, { ...base(i), advancedInfo: JSON.stringify(vecchiAvanzati(t)) })),
);
const codificati = TOKEN.map((t, i) =>
  leggiMessaggio(doc(`m${i}`, { ...base(i), advancedInfo: inBase64(JSON.stringify(vecchiAvanzati(t))) })),
);
/** Il testo grezzo resta com'e' salvato: si confronta tutto il resto. */
const senzaGrezzi = (x: unknown) => JSON.parse(JSON.stringify(x, (k, v) => (k === "advancedInfo" ? undefined : v)));

test("i messaggi: stessi dati tecnici, aperti o codificati", () => {
  assert.notDeepEqual(vecchiAvanzati("x"), avanzati("x"));
  assert.deepEqual(
    vecchi.map((m) => m.parsedAdvanced),
    nuovi.map((m) => m.parsedAdvanced),
  );
  assert.deepEqual(
    codificati.map((m) => m.parsedAdvanced),
    nuovi.map((m) => m.parsedAdvanced),
  );
});
test("le persone: stessi gruppi, con le unioni fatte a mano", () => {
  const [a, , , c] = nuovi.map(profiloDi);
  const oggi: Dati = { linkedToProfileId: a, name: "Luca", possibleAliases: ["L."], excludeFromAutoGrouping: false };
  const profili = { [c!]: leggiProfilo(oggi) } as Profili;
  const prima = { [c!]: leggiProfilo(invecchia(oggi, PROFILE_MAP)) } as Profili;
  assert.deepEqual(prima, profili);
  const attese = raggruppa(nuovi, profili);
  assert.equal(attese.length, 2);
  assert.deepEqual(senzaGrezzi(raggruppa(vecchi, prima)), senzaGrezzi(attese));
});
test("le visite: stesse statistiche", () => {
  const v = [
    { createdAt: quando(1), hasSubmitted: false, exitField: "fieldTimeWhere", fieldTimeWhen: 4, fieldTimeWhere: 9 },
    { createdAt: quando(2), hasSubmitted: true, fieldTimeLookingFor: 20 },
  ];
  const prima = v.map((x) => {
    const y = invecchia(x, VISIT_MAP);
    if (y.abandonedAfter) y.abandonedAfter = String(y.abandonedAfter).replace("fieldTime", "timeSpent");
    return y;
  });
  assert.ok("timeSpentWhen" in prima[0]!);
  const conti = (l: Dati[]) => calcola(nuovi, l.map(leggiVisita) as Visita[], 7, ORA, profiloDi);
  assert.deepEqual(conti(prima), conti(v));
});
test("migrato a meta': vince il nome di oggi", () => {
  assert.deepEqual(leggiProfilo({ manualMergeProfileId: "vecchio", linkedToProfileId: "nuovo", suspects: ["x"] }), {
    linkedToProfileId: "nuovo",
    possibleAliases: ["x"],
  });
});
test("chi e' gia' a posto non cambia", () => {
  const p = { name: "Sara", linkedToProfileId: "x" };
  assert.equal(leggiProfilo(p), p);
});
test("separare una persona vecchia: il legame di prima non torna", () => {
  const salvato: Dati = { manualMergeProfileId: "altro" };
  const TOLTO = Symbol("tolto");
  const scritto: Dati = {
    ...salvato,
    ...senzaNomiVecchi({ excludeFromAutoGrouping: true, linkedToProfileId: TOLTO }, TOLTO),
  };
  const resta = Object.fromEntries(Object.entries(scritto).filter(([, v]) => v !== TOLTO));
  assert.deepEqual(leggiProfilo(resta), { excludeFromAutoGrouping: true });
});
