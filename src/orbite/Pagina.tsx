/*
 * La pagina di Agorà Orbite.
 *
 * E' React solo mentre si compila: `vite.config.ts` la trasforma in HTML e chi
 * la apre riceve quello, senza scaricare React. La scena la muovono
 * src/orbite/apertura.ts e src/orbite/scena.ts, che cercano gli `id`
 * scritti qui sotto.
 */
import { ATENEI, BANDIERE, MARCHIO, type Immagine } from "./loghi";

const INCHIOSTRO = "#111111";
const CARTA = "#F4F1EA";
const ICONA =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%23F4F1EA'/%3E%3Cpath d='M7 25V16a9 9 0 0 1 18 0v9' fill='none' stroke='%23111' stroke-width='3'/%3E%3Cpath d='M13 25v-9a3 3 0 0 1 6 0v9' fill='none' stroke='%23111' stroke-width='3'/%3E%3C/svg%3E";

/**
 * Il velo d'apertura c'e' solo con JavaScript e se il movimento e' consentito.
 * Sta gia' nella pagina, non lo scrive lo script: cosi' non esiste un istante
 * in cui e' scoperta, e senza JavaScript non c'e' niente da chiudere.
 */
const ACCENDI_VELO = `if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.documentElement.className += ' has-portal';
}`;

/** Le immagini in orbita non servono per disegnare la copertura: si mettono in coda. */
const Chip = ({ i, tipo, alto }: { i: Immagine; tipo: "logo" | "flag"; alto?: number }) => (
  <div className={`token token--${tipo}`} data-kind={tipo} data-h={alto?.toFixed(2)}>
    <img src={i.src} alt={i.nome} width={i.w} height={i.h} decoding="async" fetchPriority="low" />
  </div>
);

export default function Pagina({
  stile,
  apertura,
}: {
  /** Lo stile e l'apertura da scrivere dentro la pagina; senza, si caricano come file. */
  stile?: string;
  apertura?: string;
}) {
  return (
    <html lang="it">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <title>Agorà</title>
        <meta name="description" content="Agorà — la rete degli atenei italiani." />
        <meta name="theme-color" content={CARTA} />
        <link rel="icon" href={ICONA} />
        {/* Il marchio lo precarica React, perche' la sua immagine ha la priorita' alta.
            orbits.js decide dove vanno i loghi e l'apertura lo aspetta: senza
            questa riga si metteva in coda dietro venti immagini (1349 ms). */}
        <link rel="preload" as="script" href="assets/js/orbits.js" fetchPriority="high" />
        <script dangerouslySetInnerHTML={{ __html: ACCENDI_VELO }} />
        {stile ? (
          <style dangerouslySetInnerHTML={{ __html: stile }} />
        ) : (
          <link rel="stylesheet" href="assets/css/style.css" />
        )}
      </head>
      <body>
        {/* L'apertura: la porta del marchio si allarga e scopre il sito. */}
        <div className="portal" id="portal" aria-hidden="true">
          <svg className="portal__svg" id="portal-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path className="portal__veil" id="portal-veil" fill={INCHIOSTRO} fillRule="evenodd" />
            {/* Il tappo tiene chiuso il vano finche' la porta non si apre: durante
                la posa il marchio si legge come nel logo. Il contorno dello
                stesso colore copre la cucitura col bordo del velo. */}
            <path className="portal__plug" id="portal-plug" fill={INCHIOSTRO} stroke={INCHIOSTRO} strokeWidth="2" />
            <g id="portal-bars" fill={CARTA}>
              {[0, 1, 2, 3, 4].map((i) => (
                <path key={i} className="portal__bar" opacity="0" />
              ))}
            </g>
          </svg>
        </div>
        <main className="scene" id="scene">
          {/* Un SVG solo per tutte le orbite: quattro bordi grandi come lo
              schermo si ridisegnerebbero a ogni fotogramma. */}
          <svg className="orbits" id="orbits" aria-hidden="true" focusable="false">
            <g id="orbits-g" fill="none" stroke={INCHIOSTRO} strokeDasharray="6 7">
              {[0, 1, 2, 3].map((i) => (
                <ellipse key={i} className="orbit" cx="0" cy="0" />
              ))}
            </g>
          </svg>
          <div className="field" id="field">
            {ATENEI.map((l) => (
              <Chip key={l.src} i={l} tipo="logo" alto={l.alto} />
            ))}
            {BANDIERE.map((b) => (
              <Chip key={b.src} i={b} tipo="flag" />
            ))}
          </div>
          {/* Nasconde cio' che passa dietro al marchio: niente lo attraversa davanti. */}
          <div className="veil" id="veil" aria-hidden="true" />
          <h1 className="brand" id="brand">
            <img
              src={MARCHIO.src}
              alt={MARCHIO.nome}
              width={MARCHIO.w}
              height={MARCHIO.h}
              fetchPriority="high"
              decoding="async"
            />
          </h1>
        </main>
        {apertura ? (
          <script dangerouslySetInnerHTML={{ __html: apertura }} />
        ) : (
          <script src="assets/js/intro.js" defer />
        )}
        <script src="assets/js/orbits.js" defer />
      </body>
    </html>
  );
}
