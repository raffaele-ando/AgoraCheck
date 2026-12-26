/*
 * Spotted — la scheda del carosello, 1080x1350.
 *
 * E' il pezzo che pubblichi piu' spesso: uno spotted per scheda, fino a
 * venti in un carosello solo.
 *
 * Tutto misurato dal PDF di Canva. Due cose che il file originale non
 * poteva fare e qui si fanno da sole:
 *
 * - l'ateneo si scrive UNA volta e vale per tutte le schede (nel file
 *   originale sta in testa a ognuna, ed e' sempre lo stesso);
 * - la barra in cima segna la posizione nella fila, contata in
 *   automatico. Nei tuoi file sono venti rettangoli disegnati a mano, e
 *   ogni scheda ne ha uno acceso in piu': 9, 10, 11, 15, 16 nelle pagine
 *   che mi hai mandato. Contarli a mano e' l'unico modo per far uscire un
 *   carosello con due schede numero 7.
 */
import type { Modello, Valori } from "../tipi";
import {
  CREMA,
  INCHIOSTRO,
  barraCarosello,
  campoAteneo,
  firma,
  righeSpotted,
  testata,
  MARCHIO_CHIARO,
} from "../marchio";

const righe = righeSpotted(
  [
    { y: 24.09, altezza: 15.95, icona: "calendario", campo: "quando" },
    { y: 45.59, altezza: 15.95, icona: "puntina", campo: "dove" },
    // Il riquadro del messaggio arriva fino alla firma: e' lui a prendersi
    // i 90 pixel che il formato 3:4 aggiunge, invece di lasciarli come
    // buco in fondo. E' il campo che piu' spesso non ci sta.
    { y: 67.09, altezza: 56.2, icona: "lente", campo: "messaggio" },
  ],
  3.04,
);
const elementi = (v: Valori) => [barraCarosello, ...testata({ ateneo: 1.59, spotted: 9.34 }), ...righe(v), ...firma()];

export const spottedCarosello: Modello = {
  id: "spotted-carosello",
  nome: "Spotted — post",
  descrizione: "Uno spotted per slide: quando, dove e il messaggio. La barra si numera da sola.",
  formato: "post",
  fondo: CREMA,
  multiplo: true,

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
        // Sullo scuro «spento» vuol dire piu' buio, non piu' chiaro.
        barra: { spento: { larghezza: 4.17, altezza: 40, colore: "#6b3510" } },
        ateneo: { colore: "#f2ecdf" },
        quando: { colore: "#f2ecdf" },
        dove: { colore: "#f2ecdf" },
        messaggio: { colore: "#f2ecdf" },
        riq1: { colore: "#2b2927" },
        riq2: { colore: "#2b2927" },
        riq3: { colore: "#2b2927" },
      },
    },
  ],
};
