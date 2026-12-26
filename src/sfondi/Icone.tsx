/*
 * Il repertorio di segni della dashboard: un'icona, un significato.
 *
 * Non vengono da una libreria di terze parti per una ragione precisa. In
 * `Dashboard.tsx` sei icone di `lucide-react` portavano insieme 22
 * significati: il segnaposto geografico indicava la zona, il luogo
 * dell'incontro E l'indirizzo IP; lo scudo d'allarme segnalava insieme
 * «non riesco a caricare i dati» e «questa identita' e' incerta», cioe' un
 * guasto e un'ipotesi statistica con lo stesso segno.
 *
 * Un'icona funziona solo se significa sempre la stessa cosa. Qui ogni
 * segno ha un compito e uno solo, ed e' scritto accanto.
 *
 * Tutte condividono lo stesso tratto (1.6) e la stessa griglia 24x24, cosi'
 * hanno lo stesso peso ottico quando stanno in riga.
 */
import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { className?: string };

const Svg = ({ children, className = "w-4 h-4", ...rest }: IconProps & { children: React.ReactNode }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

/** Elimina — irreversibile: vive solo nel menu */
export const IcElimina = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6.5h16" />
    <path d="M9.5 6.5V4h5v2.5" />
    <path d="M6.5 6.5l.9 13.5h9.2l.9-13.5" />
  </Svg>
);

/** Zona — il quartiere scelto dall'operatore */
export const IcZona = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 21.5S19 14.8 19 10a7 7 0 10-14 0c0 4.8 7 11.5 7 11.5z" />
    <circle cx="12" cy="10" r="2.4" />
  </Svg>
);

/** Dove — il luogo dell'incontro, scritto da chi invia */
export const IcDove = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.5 21V5a2 2 0 012-2h9a2 2 0 012 2v16" />
    <path d="M3 21h18" />
    <circle cx="15" cy="12.5" r="1" />
  </Svg>
);

/** Quando — il giorno indicato */
export const IcQuando = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
    <path d="M8 2.5v5M16 2.5v5M3.5 10.5h17" />
  </Svg>
);

/** Messaggi */
export const IcMessaggi = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 5.5h16a1 1 0 011 1v9a1 1 0 01-1 1H9l-4 3.5v-3.5H4a1 1 0 01-1-1v-9a1 1 0 011-1z" />
  </Svg>
);

/** Configurazione */
export const IcConfigurazione = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2.2" />
    <circle cx="8" cy="17" r="2.2" />
  </Svg>
);

/* --- Secondo gruppo: i segni che servivano fuori dalla lista messaggi.
 * Prima li coprivano ancora icone lucide, con gli stessi doppioni di
 * significato: lo scudo d'allarme faceva insieme "accesso negato" e
 * "identita' incerta", il chip faceva insieme "dati tecnici" e "questo
 * dispositivo". --- */

/** Spunta: questa cosa e' scelta, o questa regola e' scattata. */
export const IcSpunta = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4.5 12.5l5 5 10-11" />
  </Svg>
);

/** Copia negli appunti */
export const IcCopia = (p: IconProps) => (
  <Svg {...p}>
    <rect x="9" y="9" width="11" height="11" rx="2" />
    <path d="M15 5.5a2 2 0 00-2-2H6a2 2 0 00-2 2v7a2 2 0 002 2" />
  </Svg>
);

/** Scarica un file */
export const IcScarica = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.5v12M7.5 11l4.5 4.5 4.5-4.5M4 20.5h16" />
  </Svg>
);

/** Accesso negato: un guasto o un permesso mancante, non un'incertezza. */
export const IcBloccato = (p: IconProps) => (
  <Svg {...p}>
    <rect x="5" y="10.5" width="14" height="9.5" rx="2" />
    <path d="M8.5 10.5V7.5a3.5 3.5 0 017 0v3" />
  </Svg>
);

/** Chiudi questo pannello */
export const IcChiudi = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);

/** Risoluzione dello schermo */
export const IcSchermo = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3" y="4.5" width="18" height="12" rx="1.5" />
    <path d="M9 20h6M12 16.5V20" />
  </Svg>
);

/** Apri o chiudi un pannello (ruota di 180 gradi da aperto) */
export const IcManiglia = (p: IconProps) => (
  <Svg {...p}>
    <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" strokeWidth="2.6" />
  </Svg>
);

export const IcApri = (p: IconProps) => (
  <Svg {...p}>
    <path d="M6 9.5l6 6 6-6" />
  </Svg>
);

/* --- Terzo gruppo: i segni dei pannelli di configurazione.
 * Erano gli ultimi rimasti a `lucide-react`, con lo stesso vizio di
 * prima: il quadrato con la montagna faceva insieme "carica un file",
 * "questa e' un'immagine" e "sfondo", e il cestino conviveva con un
 * secondo cestino di disegno diverso a due centimetri di distanza.
 * Qui i pannelli usano lo stesso tratto e la stessa griglia del resto. --- */

/** Carica un file dal computer */
export const IcCarica = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 20.5v-12M7.5 13L12 8.5 16.5 13M4 3.5h16" />
  </Svg>
);

/** Questa cosa e' un'immagine */
export const IcImmagine = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
    <circle cx="8.8" cy="9.8" r="1.5" />
    <path d="M3.5 16.5l4.8-4.3 4 3.4 3-2.6 5.2 4.2" />
  </Svg>
);

/** Il testo: quello che si scrive dentro il riquadro */
export const IcTesto = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 6.5V4.5h14v2M12 4.5v15M9 19.5h6" />
  </Svg>
);

/** Salva le modifiche */
export const IcSalva = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5.5 3.5h10L20.5 8v11a1.5 1.5 0 01-1.5 1.5H5.5A1.5 1.5 0 014 19V5a1.5 1.5 0 011.5-1.5z" />
    <path d="M8 3.5v5h6v-5M7.5 20.5v-6h9v6" />
  </Svg>
);

/** Un indirizzo web */
export const IcLink = (p: IconProps) => (
  <Svg {...p}>
    <path d="M10 14a4 4 0 006 .5l2.5-2.5a4 4 0 10-5.7-5.7L11.5 7.5" />
    <path d="M14 10a4 4 0 00-6-.5L5.5 12a4 4 0 105.7 5.7l1.3-1.3" />
  </Svg>
);

/** Piu' persone: gli amministratori, un gruppo */
export const IcPersone = (p: IconProps) => (
  <Svg {...p}>
    <circle cx="9.5" cy="8.4" r="3.5" />
    <path d="M3 20c.5-3.4 3.2-5.4 6.5-5.4S15.5 16.6 16 20" />
    <path d="M16 5.3a3.5 3.5 0 010 6.6M18 14.9c2 .8 3.3 2.6 3.6 5.1" />
  </Svg>
);

/** Aggiungi una riga nuova */
export const IcAggiungi = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);

/** Togli */
export const IcMeno = (p: IconProps) => (
  <Svg {...p}>
    <path d="M5 12h14" />
  </Svg>
);

/** Rigenera: rifa' la stessa cosa da capo */
export const IcRicarica = (p: IconProps) => (
  <Svg {...p}>
    <path d="M20 11.5A8 8 0 006 6.2L3.8 8.4" />
    <path d="M4 12.5a8 8 0 0014 5.3l2.2-2.2" />
    <path d="M3.5 4v4.5H8M20.5 20v-4.5H16" />
  </Svg>
);

/** Sto lavorando: gira finche' non ho finito */
export const IcAttesa = (p: IconProps) => (
  <Svg {...p}>
    <path d="M12 3.5a8.5 8.5 0 018.5 8.5" />
    <path d="M20.5 12A8.5 8.5 0 1112 3.5" opacity=".28" />
  </Svg>
);

/** Allinea il testo a sinistra */
export const IcAllineaSinistra = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6h16M4 10.7h9M4 15.3h16M4 20h9" />
  </Svg>
);

/** Allinea il testo al centro */
export const IcAllineaCentro = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6h16M7.5 10.7h9M4 15.3h16M7.5 20h9" />
  </Svg>
);

/** Allinea il testo a destra */
export const IcAllineaDestra = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 6h16M11 10.7h9M4 15.3h16M11 20h9" />
  </Svg>
);

/** Attacca il riquadro al bordo di sopra */
export const IcSuAlBordo = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 3.5h16" />
    <path d="M12 20.5V7.5M7.5 12L12 7.5 16.5 12" />
  </Svg>
);

/** Attacca il riquadro al bordo di sotto */
export const IcGiuAlBordo = (p: IconProps) => (
  <Svg {...p}>
    <path d="M4 20.5h16" />
    <path d="M12 3.5v13M7.5 12l4.5 4.5L16.5 12" />
  </Svg>
);

/** Fatto in automatico dal programma */
export const IcBrillante = (p: IconProps) => (
  <Svg {...p}>
    <path d="M11 3.5l1.7 4.3 4.3 1.7-4.3 1.7L11 15.5l-1.7-4.3L5 9.5l4.3-1.7z" />
    <path d="M18 14.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" />
  </Svg>
);

/** Il modello: la forma fissa su cui si versa il contenuto */
export const IcModello = (p: IconProps) => (
  <Svg {...p}>
    <rect x="3.5" y="4" width="17" height="16" rx="2" />
    <path d="M3.5 9.5h17M9.5 9.5V20" />
  </Svg>
);
