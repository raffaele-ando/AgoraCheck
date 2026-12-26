/*
 * Il sondaggio, e poi i suoi risultati. Storie, 1080x1920.
 *
 * Non c'erano nel file di Canva: sono fatti con le regole di SISTEMA.md e
 * niente di nuovo. La domanda non ha un'icona sua, quindi prende tutta la
 * larghezza (80%); le risposte stanno nella colonna di destra col numero al
 * posto dell'icona. Nei risultati torna il bersaglio, che vuol dire «com'e'
 * finita», e la barra e' lunga quanto la percentuale: la piu' votata e' piena.
 */
import type { Campo, Elemento, Modello, Valori } from "../tipi";
import {
  ARANCIO,
  ARANCIO_SPENTO,
  CARATTERE_ETICHETTA,
  CARATTERE_TESTO,
  COLONNA_ICONE,
  CORPO_TESTO,
  CREMA,
  INCHIOSTRO,
  MARCHIO_CHIARO,
  PIENO_LARGHEZZA,
  PIENO_X,
  RIQUADRI_LARGHEZZA,
  RIQUADRI_X,
  RIQUADRO,
  SPAZIO,
  arcoSopra,
  campoAteneo,
  etichetta,
  firmaStoria,
  testata,
} from "../marchio";

const N = [1, 2, 3, 4];
const pieno = (v: Valori, c: string) => String(v[c] ?? "").trim() !== "";
/** Le risposte scritte; finche' non ce n'e' nessuna si vedono le prime due. */
const risposte = (v: Valori) => {
  const s = N.filter((n) => pieno(v, `opzione${n}`));
  return s.length ? s : [1, 2];
};
const domanda = (y: number, altezza: number): Elemento[] => [
  {
    id: "riq0",
    tipo: "forma",
    riquadro: { x: PIENO_X, y, larghezza: PIENO_LARGHEZZA, altezza },
    colore: RIQUADRO,
    raggio: 2.7,
  },
  {
    id: "messaggio",
    tipo: "testo",
    campo: "messaggio",
    riquadro: { x: PIENO_X + 5, y: y + 4, larghezza: PIENO_LARGHEZZA - 10, altezza: altezza - 8 },
    corpo: 5.4,
    peso: 700,
    colore: INCHIOSTRO,
    famiglia: CARATTERE_TESTO,
    interlinea: 1.3,
    verticale: "center",
    allineamento: "center",
  },
];
const riquadroRisposta = (n: number, y: number, altezza: number): Elemento => ({
  id: `riq${n}`,
  tipo: "forma",
  riquadro: { x: RIQUADRI_X, y, larghezza: RIQUADRI_LARGHEZZA, altezza },
  colore: RIQUADRO,
  raggio: 2.7,
});
const testoRisposta = (n: number, y: number, altezza: number, larghezza: number): Elemento => ({
  id: `opzione${n}`,
  tipo: "testo",
  campo: `opzione${n}`,
  riquadro: { x: RIQUADRI_X + 3, y: y + 2, larghezza, altezza: altezza - 4 },
  corpo: CORPO_TESTO,
  peso: 700,
  colore: INCHIOSTRO,
  famiglia: CARATTERE_TESTO,
  interlinea: 1.25,
  verticale: "center",
});

const inDomanda = (v: Valori): Elemento[] => {
  const r = risposte(v);
  const alta = r.length > 2 ? 15.95 : 22.7;
  const q = 40;
  return [
    ...testata({ ateneo: 9.19, spotted: 16.94 }),
    ...domanda(30.22, q),
    ...r.flatMap((n, i): Elemento[] => {
      const y = 30.22 + q + SPAZIO + i * (alta + SPAZIO);
      return [
        {
          id: `num${n}`,
          tipo: "testo",
          fisso: String(i + 1),
          riquadro: { x: COLONNA_ICONE, y, larghezza: 9, altezza: alta },
          corpo: 8.6,
          peso: 400,
          colore: ARANCIO,
          famiglia: CARATTERE_ETICHETTA,
          interlinea: 1,
          verticale: "center",
          allineamento: "center",
          adatta: false,
        },
        riquadroRisposta(n, y, alta),
        testoRisposta(n, y, alta, RIQUADRI_LARGHEZZA - 6),
      ];
    }),
    ...firmaStoria(),
  ];
};

const quanto = (v: Valori, n: number) => Math.max(0, Math.min(100, Number(v[`voti${n}`] ?? 0) || 0));
const inRisultati = (v: Valori): Elemento[] => {
  const r = risposte(v);
  const massimo = Math.max(...r.map((n) => quanto(v, n)));
  const alta = 15.95;
  return [
    arcoSopra,
    ...testata({ ateneo: 9.19, spotted: 16.94 }),
    ...domanda(30.22, 32),
    ...etichetta("risultati-et", 67.8, "bersaglio", { fisso: "Risultati" }),
    ...r.flatMap((n, i): Elemento[] => {
      const y = 75 + i * (alta + 4);
      const p = quanto(v, n);
      return [
        riquadroRisposta(n, y, alta),
        ...(p > 0
          ? [
              {
                id: `barra${n}`,
                tipo: "forma" as const,
                colore: p === massimo ? ARANCIO : ARANCIO_SPENTO,
                raggio: 2.7,
                riquadro: { x: RIQUADRI_X, y, larghezza: Math.max(5.4, (RIQUADRI_LARGHEZZA * p) / 100), altezza: alta },
              },
            ]
          : []),
        testoRisposta(n, y, alta, RIQUADRI_LARGHEZZA - 22),
        {
          id: `perc${n}`,
          tipo: "testo",
          fisso: `${p}%`,
          scrive: `voti${n}`,
          riquadro: { x: RIQUADRI_X + RIQUADRI_LARGHEZZA - 19, y, larghezza: 16, altezza: alta },
          corpo: 5.4,
          peso: 700,
          colore: INCHIOSTRO,
          famiglia: CARATTERE_TESTO,
          verticale: "center",
          allineamento: "right",
          adatta: false,
        },
      ];
    }),
    ...firmaStoria({ marchio: false, pallini: "destra" }),
  ];
};

const campoDomanda: Campo = {
  id: "messaggio",
  nome: "Domanda",
  tipo: "paragrafo",
  esempio: "Meglio studiare in Bovisa o in Città Studi?",
  gruppo: "Sondaggio",
};
const campoOpzione = (n: number): Campo => ({
  id: `opzione${n}`,
  nome: n > 2 ? `Risposta ${n} (facoltativa)` : `Risposta ${n}`,
  tipo: "testo",
  gruppo: "Risposte",
});

const scuro = {
  ...MARCHIO_CHIARO,
  ...Object.fromEntries(
    ["ateneo", "messaggio", ...N.map((n) => `opzione${n}`), ...N.map((n) => `perc${n}`)].map((id) => [
      id,
      { colore: CREMA },
    ]),
  ),
  ...Object.fromEntries([0, ...N].map((n) => [`riq${n}`, { colore: "#2b2927" }])),
};
const varianti = (altro = {}) => [
  { id: "crema", nome: "Crema" },
  { id: "inchiostro", nome: "Inchiostro", fondo: INCHIOSTRO, ritocchi: { ...scuro, ...altro } },
];

export const sondaggio: Modello = {
  id: "sondaggio",
  nome: "Sondaggio",
  descrizione: "Una domanda e fino a quattro risposte.",
  formato: "storia",
  fondo: CREMA,
  campi: [campoAteneo, campoDomanda, ...N.map(campoOpzione)],
  elementi: inDomanda({}),
  disponi: inDomanda,
  varianti: varianti(),
};

export const risultatiSondaggio: Modello = {
  id: "risultati-sondaggio",
  nome: "Risultati sondaggio",
  descrizione: "Le stesse risposte, con la loro percentuale.",
  formato: "storia",
  fondo: CREMA,
  campi: [
    campoAteneo,
    campoDomanda,
    ...N.flatMap((n): Campo[] => [
      campoOpzione(n),
      {
        id: `voti${n}`,
        nome: `Percentuale ${n}`,
        tipo: "numero",
        min: 0,
        max: 100,
        predefinito: 0,
        gruppo: "Risposte",
      },
    ]),
  ],
  elementi: inRisultati({}),
  disponi: inRisultati,
  // Le barre piene restano arancioni, e sopra ci va il testo scuro.
  varianti: varianti(Object.fromEntries(N.map((n) => [`barra${n}`, { colore: "#8a3f08" }]))),
};
