/*
 * Spotted — la storia, 1080x1920.
 *
 * Lo stesso spotted del carosello, in verticale pieno: la storia dura
 * ventiquattro ore e serve a portare la gente al carosello, quindi porta
 * anche il link. Non ha la barra — in una storia non c'e' una fila.
 *
 * Il riquadro del link e' facoltativo: senza indirizzo sparisce insieme
 * alla sua graffetta, invece di restare li' vuoto come nel file
 * originale.
 */
import type { Modello, Valori } from "../tipi";
import { CREMA, INCHIOSTRO, campoAteneo, firmaStoria, riga, righeSpotted, testata, MARCHIO_CHIARO } from "../marchio";

const righe = righeSpotted(
  [
    { y: 30.22, altezza: 16, icona: "calendario", campo: "quando" },
    { y: 51.56, altezza: 16, icona: "puntina", campo: "dove" },
    { y: 72.89, altezza: 53.33, icona: "lente", campo: "messaggio" },
  ],
  4.32,
);
const elementi = (v: Valori) => [
  ...testata({ ateneo: 9.19, spotted: 16.94 }),
  ...righe(v),
  ...riga(4, 131.56, 13.33, "graffetta", "link", 4.32, true),
  ...firmaStoria(),
];

export const spottedStoria: Modello = {
  id: "spotted-storia",
  nome: "Spotted — storia",
  descrizione: "Lo spotted a tutta altezza, con il link al post.",
  formato: "storia",
  fondo: CREMA,

  campi: [
    campoAteneo,
    { id: "quando", nome: "Quando", tipo: "testo", esempio: "30 maggio", gruppo: "Spotted" },
    { id: "dove", nome: "Dove", tipo: "testo", esempio: "Pegli", gruppo: "Spotted" },
    {
      id: "messaggio",
      nome: "Messaggio",
      tipo: "paragrafo",
      esempio: "Gruppo di ragazzi in panda bianca",
      gruppo: "Spotted",
    },
    { id: "link", nome: "Link (facoltativo)", tipo: "testo", esempio: "agora.theproject.world", gruppo: "Spotted" },
  ],

  elementi: elementi({}),
  disponi: elementi,

  varianti: [
    { id: "crema", nome: "Crema" },
    {
      id: "inchiostro",
      nome: "Inchiostro",
      fondo: INCHIOSTRO,
      ritocchi: {
        ...MARCHIO_CHIARO,
        ateneo: { colore: "#f2ecdf" },
        quando: { colore: "#f2ecdf" },
        dove: { colore: "#f2ecdf" },
        messaggio: { colore: "#f2ecdf" },
        link: { colore: "#f2ecdf" },
        riq1: { colore: "#2b2927" },
        riq2: { colore: "#2b2927" },
        riq3: { colore: "#2b2927" },
        riq4: { colore: "#2b2927" },
      },
    },
  ],
};
