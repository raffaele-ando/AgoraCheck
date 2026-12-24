/*
 * Un menu che si apre da un pulsante: per cio' che si usa di rado. Si percorre
 * con le frecce, si lascia con Esc, e il fuoco torna al pulsante.
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ENTRA, ESCE } from "./Finestra";

export interface Voce {
  testo: string;
  Icona?: React.ComponentType<{ className?: string }>;
  onClick: () => void;
  /** Distrugge: rossa, staccata dalle altre. */
  pericolo?: boolean;
}

const LARGO = 240;

export default function Menu({
  nome,
  voci,
  className,
  verso = "su",
  children,
}: {
  nome: string;
  voci: Voce[];
  /** L'aspetto del pulsante. */
  className: string;
  verso?: "su" | "giu";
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
    const elenco = () => [...(radice.current?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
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
            className={`absolute z-[80] w-60 p-1 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 shadow-xl ${
              verso === "su" ? "bottom-full mb-2 origin-bottom-left" : "top-full mt-2 origin-top-left"
            }`}
          >
            {voci.map(({ testo, Icona, onClick, pericolo }) => (
              <button
                key={testo}
                type="button"
                role="menuitem"
                onClick={() => {
                  setAperto(false);
                  onClick();
                }}
                className={`w-full min-h-11 md:min-h-10 px-3 rounded-lg flex items-center gap-3 text-left text-[13px] font-semibold ${
                  pericolo
                    ? "mt-1 text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30"
                    : "text-gray-800 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
                }`}
              >
                {Icona && <Icona className="w-4 h-4 shrink-0" />}
                {testo}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
