/*
 * Elenco e dettaglio: la struttura di Messaggi e di Profili.
 *
 * Affiancati dove ci stanno, ognuno col suo scorrimento. Sul telefono il
 * dettaglio copre tutto, arriva da destra e se ne va col gesto Indietro.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ENTRA, ESCE } from "./Finestra";
import { useCopre } from "./useCopre";

/** Cio' che e' aperto sta nell'indirizzo: `#messages/<id>`, `#profiles/<id>`. */
export function useAperto(pagina: string, largo: boolean) {
  const indirizzo = useCallback(
    (id: string | null) => `${window.location.pathname}${window.location.search}#${pagina}${id ? `/${encodeURIComponent(id)}` : ""}`,
    [pagina],
  );
  const leggi = useCallback(() => {
    const [p, id] = window.location.hash.replace(/^#/, "").split("/");
    return p === pagina && id ? decodeURIComponent(id) : null;
  }, [pagina]);
  const [aperto, setAperto] = useState<string | null>(leggi);
  /** Vero se per aprire il dettaglio abbiamo aggiunto un passo alla cronologia. */
  const spinto = useRef(false);
  const apri = useCallback(
    (id: string) => {
      setAperto(id);
      if (largo) window.history.replaceState(null, "", indirizzo(id));
      else {
        window.history[spinto.current ? "replaceState" : "pushState"](null, "", indirizzo(id));
        spinto.current = true;
      }
    },
    [largo, indirizzo],
  );
  const chiudi = useCallback(() => {
    if (spinto.current) window.history.back();
    else {
      setAperto(null);
      window.history.replaceState(null, "", indirizzo(null));
    }
  }, [indirizzo]);
  useEffect(() => {
    const torna = () => {
      if (window.location.hash.replace(/^#/, "").split("/")[0] !== pagina) {
        spinto.current = false;
        return;
      }
      const id = leggi();
      if (!id) spinto.current = false;
      setAperto(id);
    };
    window.addEventListener("popstate", torna);
    window.addEventListener("hashchange", torna);
    return () => {
      window.removeEventListener("popstate", torna);
      window.removeEventListener("hashchange", torna);
    };
  }, [pagina, leggi]);
  return { aperto, apri, chiudi, spinto };
}

export default function ListaDettaglio({
  largo,
  testata,
  elenco,
  dettaglio,
  coperto,
  refElenco,
}: {
  largo: boolean;
  /** Ricerca e filtri: restano fermi sopra l'elenco. */
  testata: React.ReactNode;
  elenco: React.ReactNode;
  dettaglio: React.ReactNode;
  /** Sul telefono: il dettaglio e' aperto. */
  coperto: boolean;
  refElenco?: React.Ref<HTMLDivElement>;
}) {
  const foglio = useRef<HTMLDivElement>(null);
  useCopre(foglio, coperto && !largo);
  // La pagina coperta sotto non deve scorrere.
  useEffect(() => {
    if (!coperto || largo) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [coperto, largo]);
  if (largo)
    return (
      <div className="min-h-0 flex-1 grid grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)] rounded-xl border border-gray-200 dark:border-gray-700">
        <div className="min-h-0 flex flex-col border-r border-gray-200 dark:border-gray-700">
          <div className="shrink-0 p-3 border-b border-gray-200 dark:border-gray-700">{testata}</div>
          <div ref={refElenco} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {elenco}
          </div>
        </div>
        <div className="min-h-0 min-w-0 bg-white dark:bg-gray-800 rounded-r-xl">{dettaglio}</div>
      </div>
    );
  return (
    <>
      {testata}
      <div className="-mx-4 mt-3 border-t border-gray-200 dark:border-gray-700">{elenco}</div>
      <AnimatePresence>
        {coperto && (
          <motion.div
            ref={foglio}
            initial={{ x: "100%" }}
            animate={{ x: 0, transition: ENTRA }}
            exit={{ x: "100%", transition: ESCE }}
            className="fixed inset-0 z-[60] bg-white dark:bg-gray-800"
          >
            {dettaglio}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
/** Alta quanto la finestra, dove elenco e dettaglio scorrono ciascuno per se'. */
export const ALTA = "h-[calc(100dvh-80px)] -mb-12 pb-6 flex flex-col";
