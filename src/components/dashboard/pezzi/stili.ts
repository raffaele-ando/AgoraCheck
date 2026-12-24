/*
 * I pulsanti, coi loro tre pesi.
 *
 * In una schermata ce n'e' UNO pieno: quello che fa avanzare il lavoro. Gli
 * altri hanno il bordo, e cio' che si usa di rado ha solo la parola.
 */
const BASE =
  "inline-flex items-center justify-center gap-2 h-11 md:h-10 pointer-coarse:h-11 px-4 rounded-lg text-[13px] font-semibold whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed";
export const PIENO = `${BASE} bg-indigo-600 hover:bg-indigo-700 text-su-accento`;
export const BORDATO = `${BASE} border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700`;
export const TENUE = `${BASE} text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700`;
export const SOLO_ICONA =
  "shrink-0 inline-flex items-center justify-center w-11 h-11 md:w-10 md:h-10 pointer-coarse:w-11 pointer-coarse:h-11 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30 disabled:pointer-events-none";
/** Una casella da riempire o un menu a tendina. */
export const CASELLA =
  "h-11 md:h-10 pointer-coarse:h-11 px-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-[13px] text-gray-900 dark:text-gray-100 outline-none focus:border-indigo-600";
