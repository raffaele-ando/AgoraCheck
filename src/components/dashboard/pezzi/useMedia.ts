import { useEffect, useState } from "react";

/** Vero finche' lo schermo e' fatto cosi'. */
export function useMedia(domanda: string): boolean {
  const [si, setSi] = useState(() => {
    try {
      return window.matchMedia(domanda).matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const m = window.matchMedia(domanda);
    const f = () => setSi(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, [domanda]);
  return si;
}

/**
 * Ci stanno elenco e dettaglio affiancati. Un telefono di traverso e' largo
 * quanto un tablet ma alto un terzo: li' due riquadri che scorrono sarebbero
 * due feritoie.
 */
export const AFFIANCATI = "(min-width: 768px) and (min-height: 560px)";
