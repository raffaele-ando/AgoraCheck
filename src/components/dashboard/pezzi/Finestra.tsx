/*
 * Una finestra sopra la pagina: la cornice, e le cose che ogni finestra deve
 * fare e che ognuna faceva a modo suo o non faceva.
 *
 *   - il fuoco entra all'apertura e torna al pulsante che l'ha aperta;
 *   - Tab gira dentro e non finisce sulla pagina dietro;
 *   - un clic fuori la chiude, ma solo se e' cominciato fuori: selezionare
 *     un testo e rilasciare il mouse sullo sfondo non deve chiuderla;
 *   - ha un nome per chi la ascolta.
 *
 * Con due finestre aperte comanda quella in cima (`pila`).
 */
import { useEffect, useRef } from "react";
import { motion } from "motion/react";

const pila: HTMLElement[] = [];
const FUOCABILI =
  'button:not([disabled]), [href], input:not([disabled]):not([type="file"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

export function useFinestra<T extends HTMLElement>(opzioni: { esc?: () => void } = {}) {
  const ref = useRef<T>(null);
  const esc = useRef(opzioni.esc);
  esc.current = opzioni.esc;
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const prima = document.activeElement as HTMLElement | null;
    pila.push(el);
    if (!el.contains(document.activeElement)) {
      const primo = el.querySelector<HTMLElement>("[data-fuoco], [autofocus]");
      if (primo) primo.focus();
      else {
        el.tabIndex = -1;
        el.focus({ preventScroll: true });
      }
    }
    const tasto = (e: KeyboardEvent) => {
      if (pila[pila.length - 1] !== el) return;
      if (e.key === "Escape" && esc.current) {
        e.stopImmediatePropagation();
        esc.current();
        return;
      }
      if (e.key !== "Tab") return;
      const tutti = [...el.querySelectorAll<HTMLElement>(FUOCABILI)].filter((x) => x.offsetParent !== null);
      if (tutti.length === 0) return e.preventDefault();
      const [primo, ultimo] = [tutti[0], tutti[tutti.length - 1]];
      const qui = document.activeElement;
      if (!el.contains(qui) || (e.shiftKey ? qui === primo || qui === el : qui === ultimo)) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primo).focus();
      }
    };
    // In cattura, cosi' arriva prima dei gestori di pagina.
    window.addEventListener("keydown", tasto, true);
    return () => {
      window.removeEventListener("keydown", tasto, true);
      pila.splice(pila.indexOf(el), 1);
      if (prima?.isConnected) prima.focus({ preventScroll: true });
    };
  }, []);
  return ref;
}

export default function Finestra({
  nome,
  onChiudi,
  sfondo,
  className,
  lato,
  children,
}: {
  nome: string;
  onChiudi: () => void;
  sfondo: string;
  className: string;
  /** Entra dal bordo destro invece che dal basso. */
  lato?: boolean;
  children: React.ReactNode;
}) {
  const ref = useFinestra<HTMLDivElement>({ esc: onChiudi });
  const premutoFuori = useRef(false);
  return (
    <div
      className={sfondo}
      onMouseDown={(e) => {
        premutoFuori.current = e.target === e.currentTarget;
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && premutoFuori.current) onChiudi();
      }}
    >
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={nome}
        initial={lato ? { x: 32, opacity: 0 } : { opacity: 0, y: 12 }}
        animate={lato ? { x: 0, opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className={`outline-none ${className}`}
      >
        {children}
      </motion.div>
    </div>
  );
}
