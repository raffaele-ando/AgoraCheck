/*
 * Cio' che gira attorno al marchio in Agorà Orbite: gli atenei e le bandiere.
 *
 * Una voce per riga: scripts/immagini/loghi-orbite.ts riscrive da qui i file e
 * le misure quando un logo cambia.
 */
export interface Immagine {
  src: string;
  w: number;
  h: number;
  nome: string;
}
/** `alto` e' quanto del chip occupa il logo: ognuno ha un peso ottico suo. */
export interface Logo extends Immagine {
  alto: number;
}

export const MARCHIO: Immagine = { src: "assets/img/agora-logo.webp", w: 990, h: 366, nome: "Agorà" };

export const ATENEI: Logo[] = [
  { src: "assets/loghi/min/Polimi.webp", w: 131, h: 43, nome: "Politecnico di Milano", alto: 0.5 },
  { src: "assets/loghi/Bocconi.svg", w: 188, h: 40, nome: "Università Bocconi", alto: 0.4 },
  {
    src: "assets/loghi/min/Unimi-positivo.webp",
    w: 193,
    h: 113,
    nome: "Università degli Studi di Milano — La Statale",
    alto: 0.62,
  },
  { src: "assets/loghi/min/Cattolica.webp", w: 189, h: 77, nome: "Università Cattolica del Sacro Cuore", alto: 0.52 },
  { src: "assets/loghi/LUISS-ufficiale.svg", w: 348, h: 64, nome: "LUISS Guido Carli", alto: 0.34 },
  { src: "assets/loghi/min/Polito.webp", w: 248, h: 109, nome: "Politecnico di Torino", alto: 0.56 },
  { src: "assets/loghi/Unito-nuovo.svg", w: 1335, h: 543, nome: "Università di Torino", alto: 0.52 },
  { src: "assets/loghi/min/Unige-colore.webp", w: 300, h: 76, nome: "Università di Genova", alto: 0.44 },
  { src: "assets/loghi/min/Unimib.webp", w: 159, h: 171, nome: "Università degli Studi di Milano-Bicocca", alto: 0.68 },
  { src: "assets/loghi/min/IULM-positivo.webp", w: 456, h: 70, nome: "Università IULM", alto: 0.3 },
  { src: "assets/loghi/La_Sapienza.svg", w: 201, h: 60, nome: "Sapienza Università di Roma", alto: 0.46 },
  { src: "assets/loghi/min/UniSR.webp", w: 210, h: 80, nome: "Università Vita-Salute San Raffaele", alto: 0.54 },
  { src: "assets/loghi/Hunimed.svg", w: 192, h: 40, nome: "Humanitas University", alto: 0.4 },
];

/*
 * Solo i luoghi dove stanno questi atenei. Manca Genova perche' la sua
 * bandiera e' la stessa di Milano, la croce di San Giorgio: di due uguali se ne
 * tiene una. La Liguria resta, perche' la sua ha le bande e la caravella.
 */
export const BANDIERE: Immagine[] = [
  { src: "assets/bandiere/Flag_of_Lombardy.png", w: 120, h: 80, nome: "Lombardia" },
  { src: "assets/bandiere/Flag_of_Lazio.png", w: 120, h: 81, nome: "Lazio" },
  { src: "assets/bandiere/Flag_of_Piedmont.png", w: 120, h: 80, nome: "Piemonte" },
  { src: "assets/bandiere/Flag_of_Liguria.png", w: 120, h: 80, nome: "Liguria" },
  { src: "assets/bandiere/Flag_of_Milan.png", w: 120, h: 60, nome: "Milano" },
  { src: "assets/bandiere/Flag_of_Rome.png", w: 120, h: 80, nome: "Roma" },
  { src: "assets/bandiere/Flag_of_Turin.png", w: 120, h: 80, nome: "Torino" },
];
