/*
 * I pulsanti, coi loro pesi. L'importanza si vede dal riempimento, non dal
 * grassetto: prima era tutto in neretto, e quindi niente lo era.
 *
 *   PIENO       il gesto del momento. Uno solo in vista: e' l'unico arancione.
 *   INCHIOSTRO  il gesto che chiude un lavoro (scarica, segna pubblicate).
 *   BORDATO     un'alternativa.
 *   TENUE       c'e', ma non chiama.
 */
const BASE =
  "inline-flex items-center justify-center gap-2 h-11 md:h-10 pointer-coarse:h-11 px-4 rounded-full text-[15px] whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed";
export const PIENO = `${BASE} font-semibold bg-indigo-600 hover:bg-indigo-700 text-su-accento`;
export const INCHIOSTRO = `${BASE} font-semibold bg-gray-900 hover:bg-gray-700 text-white dark:bg-gray-100 dark:hover:bg-gray-300 dark:text-gray-900`;
export const BORDATO = `${BASE} border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700`;
export const TENUE = `${BASE} px-3 text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700`;
export const SOLO_ICONA =
  "shrink-0 inline-flex items-center justify-center w-11 h-11 md:w-10 md:h-10 pointer-coarse:w-11 pointer-coarse:h-11 rounded-full text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-200/60 dark:hover:bg-gray-700 disabled:opacity-30 disabled:pointer-events-none";
/** Una parola che fa qualcosa, dentro una riga di contorno. */
export const PAROLA =
  "relative after:absolute after:-inset-x-1 after:-inset-y-3 text-[13px] text-gray-900 dark:text-gray-100 underline decoration-gray-300 dark:decoration-gray-600 underline-offset-4 hover:decoration-current disabled:opacity-40";
/** Una casella da riempire o un menu a tendina. */
export const CASELLA =
  "h-11 md:h-10 pointer-coarse:h-11 px-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-[15px] text-gray-900 dark:text-gray-100 outline-none focus:border-indigo-600";
