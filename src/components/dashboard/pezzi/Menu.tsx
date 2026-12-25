/*
 * Un menu che si apre da un pulsante: per cio' che si usa di rado. Si percorre
 * con le frecce, si lascia con Esc, e il fuoco torna al pulsante.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ENTRA, ESCE } from "./Finestra";
import { IcSpunta } from "../../ui/AcIcons";

export interface Voce {
  testo: string;
  Icona?: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  /** Distrugge: rossa, staccata dalle altre. */
  pericolo?: boolean;
  /** Una scelta fra piu' d'una: quella di adesso ha il segno. */
  scelta?: boolean;
  /** Comincia un gruppo. */
  stacca?: boolean;
  /** A destra, in piccolo: un numero, un tasto. */
  coda?: string;
}

const LARGO = 240;

export default function Menu({
  nome,
  voci,
  className,
  verso = "su",
  testa,
  children,
}: {
  nome: string;
  voci: Voce[];
  /** L'aspetto del pulsante. */
  className: string;
  verso?: "su" | "giu";
  /** Sopra alle voci: di chi e', o di cosa. */
  testa?: React.ReactNode;
  children: React.ReactNode;
}) {
  const [aperto, setAperto] = useState(false);
  const radice = useRef<HTMLDivElement>(null);
  const bottone = useRef<HTMLButtonElement>(null);
  // Vicino al bordo si sposta quanto basta a stare dentro lo schermo.
  const [rientro, setRientro] = useState(0);
  useLayoutEffect(() => {
    if (!aperto || !bottone.current) return;
    const x = bottone.current.getBoundingClientRect().left;
    setRientro(Math.min(0, document.documentElement.clientWidth - LARGO - 8 - x));
  }, [aperto]);
  useEffect(() => {
    if (!aperto) return;
    const elenco = () => [...(radice.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
    const tasto = (e: KeyboardEvent) => {
      const v = elenco();
      const qui = v.indexOf(document.activeElement as HTMLElement);
      if (e.key === "Escape") {
        setAperto(false);
        bottone.current?.focus();
      } else if (e.key === "ArrowDown") v[(qui + 1) % v.length]?.focus();
      else if (e.key === "ArrowUp") v[(qui <= 0 ? v.length : qui) - 1]?.focus();
      else if (e.key === "Tab") return setAperto(false);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener("keydown", tasto, true);
    return () => window.removeEventListener("keydown", tasto, true);
  }, [aperto]);
  if (voci.length === 0) return null;
  return (
    <div ref={radice} className="relative shrink-0">
      <button
        ref={bottone}
        type="button"
        onClick={() => setAperto((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={aperto}
        aria-label={nome}
        title={nome}
        className={className}
      >
        {children}
      </button>
      {aperto && <div className="fixed inset-0 z-[70]" onClick={() => setAperto(false)} />}
      <AnimatePresence>
        {aperto && (
          <motion.div
            role="menu"
            aria-label={nome}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1, transition: ENTRA }}
            exit={{ opacity: 0, scale: 0.96, pointerEvents: "none", transition: ESCE }}
            style={{ left: rientro }}
            className={`absolute z-[80] w-60 max-h-[70dvh] overflow-y-auto p-1 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-xl ${
              verso === "su" ? "bottom-full mb-2 origin-bottom-left" : "top-full mt-2 origin-top-left"
            }`}
          >
            {testa}
            {voci.map(({ testo, Icona, onClick, pericolo, scelta, stacca, coda }) => (
              <button
                key={testo}
                type="button"
                role={scelta === undefined ? "menuitem" : "menuitemradio"}
                aria-checked={scelta}
                onClick={() => {
                  setAperto(false);
                  onClick();
                }}
                className={`w-full min-h-11 md:min-h-10 px-3 rounded-lg flex items-center gap-3 text-left text-[15px] ${stacca ? "mt-3 before:absolute before:-top-1.5 before:inset-x-3 before:h-px before:bg-gray-200 dark:before:bg-gray-700 relative" : ""} ${
                  pericolo
                    ? "mt-1 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30"
                    : "text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                }`}
              >
                {Icona && <Icona className="w-4 h-4 shrink-0" />}
                <span className="min-w-0 flex-1">{testo}</span>
                {coda && <span className="text-[13px] tabular-nums text-gray-600 dark:text-gray-400">{coda}</span>}
                {scelta && <IcSpunta className="w-4 h-4 shrink-0" />}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
