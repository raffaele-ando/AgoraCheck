/*
 * I dati finti del banco di prova. Somigliano ai veri: messaggi lunghi e
 * corti, profili con e senza nome, alias incerti, zone diverse, qualcuno
 * archiviato, qualcuno gia' nel carosello.
 */
const ora = new Date("2026-09-18T21:00:00");
const fa = (ore: number) => {
  const d = new Date(ora.getTime() - ore * 3600_000);
  return { toDate: () => d, toMillis: () => d.getTime(), seconds: Math.floor(d.getTime() / 1000) };
};

const UA_IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Instagram 320.0.0.0";
const UA_MAC =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36";

const dispositivo = (ua: string, risoluzione: string, citta: string) => ({
  userAgent: ua,
  language: "it-IT",
  platform: ua.includes("iPhone") ? "iPhone" : "MacIntel",
  screenResolution: risoluzione,
  timezone: "Europe/Rome",
  location: { city: citta, country: "IT" },
});

export const MESSAGGI = [
  {
    id: "m1",
    lookingFor:
      "Ragazza con la felpa gialla che studiava in Biblioteca Centrale giovedì pomeriggio, ci siamo guardati per mezz'ora e non ho avuto il coraggio di dirti niente",
    where: "Biblioteca Centrale",
    when: "giovedì pomeriggio",
    city: "MILANO",
    area: "POLIMI",
    instagram: "marco.bnc",
    resolution: "Trovata, si sono scritti",
    createdAt: fa(2),
    isValidatedForCarousel: true,
    isArchived: false,
    deviceInfo: dispositivo(UA_IPHONE, "390x844", "Milano"),
    advancedInfo: JSON.stringify({
      ip: "93.44.21.7",
      isp: "Vodafone Italia",
      city: "Milano",
      batteryLevel: 0.42,
      deviceMemory: 4,
      hardwareConcurrency: 6,
    }),
  },
  {
    id: "m2",
    type: "ricerca",
    lookingFor: "Qualcuno sa se la mensa di via Golgi è aperta sabato?",
    createdAt: fa(5),
    isValidatedForCarousel: false,
    isArchived: false,
    deviceInfo: dispositivo(UA_MAC, "1512x982", "Milano"),
    advancedInfo: JSON.stringify({ ip: "151.29.8.114", isp: "TIM", city: "Milano" }),
  },
  {
    id: "m3",
    lookingFor: "Tipo alto con lo zaino Eastpak rosso alla fermata del 90, scendevi a Lambrate",
    area: "BICOCCA",
    city: "MILANO",
    when: "martedì",
    instagram: "luchi.p",
    createdAt: fa(26),
    isValidatedForCarousel: true,
    isArchived: false,
    deviceInfo: dispositivo(UA_IPHONE, "393x852", "Milano"),
    advancedInfo: JSON.stringify({ ip: "93.44.21.7", isp: "Vodafone Italia", city: "Milano" }),
  },
  {
    id: "m4",
    lookingFor: "Chi era che suonava il piano in aula magna venerdì?",
    where: "Aula magna",
    city: "MILANO",
    area: "MILANO",
    instagram: "sara.mrt",
    resolution: "Trovata",
    createdAt: fa(34),
    isValidatedForCarousel: true,
    isArchived: false,
    deviceInfo: dispositivo(UA_MAC, "1728x1117", "Milano"),
    advancedInfo: JSON.stringify({ ip: "5.90.140.2", isp: "Wind Tre", city: "Sesto San Giovanni" }),
  },
  {
    id: "m5",
    type: "sondaggio",
    lookingFor: "Meglio studiare in Bovisa o in Città Studi?",
    pollOptions: ["Bovisa", "Città Studi", "Da casa"],
    city: "MILANO",
    createdAt: fa(50),
    isValidatedForCarousel: false,
    isArchived: false,
    deviceInfo: dispositivo(UA_IPHONE, "390x844", "Milano"),
  },
  {
    id: "m6",
    lookingFor: "Ci siamo incrociati in coda al bar di Architettura, tu avevi un quaderno pieno di schizzi",
    where: "Bar Architettura",
    city: "MILANO",
    area: "POLIMI",
    when: "lunedì mattina",
    createdAt: fa(72),
    isValidatedForCarousel: false,
    isArchived: true,
    deviceInfo: dispositivo(UA_IPHONE, "414x896", "Milano"),
  },
];

/** Due gia' usciti: uno raccontato, uno ancora da raccontare. */
export const USCITI = [
  {
    id: "p1",
    lookingFor: "Ragazzo che leggeva Calvino sulla scalinata, mi hai prestato una penna blu e ce l'ho ancora io",
    where: "Scalinata del Trifoglio",
    when: "mercoledì mattina",
    city: "MILANO",
    area: "POLIMI",
    resolution: "Si sono trovati il giorno dopo",
    createdAt: fa(24 * 40),
    isArchived: true,
    isValidatedForCarousel: false,
    publishedAt: fa(24 * 38),
    publishedAs: "carosello",
    deviceInfo: dispositivo(UA_IPHONE, "430x932", "Torino"),
  },
  {
    id: "p2",
    lookingFor: "Cerco la ragazza del corso di statistica che ha riso alla mia battuta sulla varianza",
    where: "Aula N03",
    when: "venerdì",
    city: "MILANO",
    area: "BOCCONI",
    createdAt: fa(24 * 12),
    isArchived: true,
    isValidatedForCarousel: false,
    publishedAt: fa(24 * 10),
    publishedAs: "storia",
    deviceInfo: dispositivo(UA_MAC, "1280x800", "Pavia"),
  },
];

/** Testi per i messaggi di riempimento: come arrivano davvero, corti e lunghi. */
export const TESTI = [
  "Ragazza con i capelli ricci e il cappotto verde, hai fatto cadere il caffè e abbiamo riso tutti e due",
  "Tu con la chitarra fuori dalla mensa. Suoni sempre alle due?",
  "Cercavo un tavolo e me l'hai lasciato tu, grazie",
  "Al laboratorio di chimica avevi il camice con una toppa di Topolino. Io ero al banco davanti, ti ho chiesto due volte la pipetta anche se ne avevo già una, spero si sia capito",
  "Qualcuno ha trovato un portachiavi a forma di gatto?",
  "Occhi chiari, zaino di tela, scendevi sempre alla mia fermata",
  "Mi hai spiegato gli integrali in venti minuti meglio di un semestre intero",
];

export const PROFILI: Record<string, any> = {
  "dev-a1b2c3": {
    name: "Marco B.",
    possibleAliases: ["Marco Bianchi", "M.B."],
    customInstagrams: ["marco.bnc", "mrcb_99"],
  },
  "dev-d4e5f6": { name: "Luca P.", customInstagrams: ["luchi.p"] },
  "dev-g7h8i9": { name: "Sara M.", customInstagrams: ["sara.mrt"] },
};

export const VISITE = Array.from({ length: 180 }, (_, i) => ({
  id: `v${i}`,
  createdAt: fa(i * 2),
  deviceInfo: dispositivo(i % 3 === 0 ? UA_MAC : UA_IPHONE, "390x844", "Milano"),
  // Uno su cinque manda, due su cinque aprono e basta, gli altri si fermano a meta'.
  hasSubmitted: i % 5 === 0,
  ...(i % 5 === 0
    ? { fieldTimeWhen: 4 + (i % 3), fieldTimeWhere: 6, fieldTimeLookingFor: 24 + (i % 9), exitField: "none" }
    : i % 5 < 3
      ? { exitField: "none" }
      : { fieldTimeWhen: 5, exitField: i % 3 ? "fieldTimeLookingFor" : "fieldTimeWhere" }),
  advancedInfo: JSON.stringify({ ip: `93.44.21.${i % 200}`, isp: i % 2 ? "TIM" : "Vodafone Italia", city: "Milano" }),
}));
