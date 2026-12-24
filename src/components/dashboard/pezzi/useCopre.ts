import { useEffect, type RefObject } from "react";

/**
 * Cio' che copre tutto lo schermo copre anche per chi usa la tastiera o un
 * lettore: quello che sta sotto esce dal giro finche' non torna visibile. Gli
 * avvisi no, quelli stanno sopra.
 */
export function useCopre(ref: RefObject<HTMLElement | null>, attivo: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!attivo || !el) return;
    const da = document.activeElement as HTMLElement | null;
    const spenti: HTMLElement[] = [];
    for (let n: HTMLElement = el; n.parentElement && !n.matches(".ac-next"); n = n.parentElement)
      for (const f of n.parentElement.children)
        if (f !== n && f instanceof HTMLElement && !f.inert && !f.matches("[role=status], [data-sopra]") && !f.querySelector("[role=dialog]")) {
          f.inert = true;
          spenti.push(f);
        }
    // Il fuoco entra col foglio, e quando si chiude torna alla riga di prima.
    if (!el.contains(da)) {
      el.tabIndex = -1;
      el.style.outline = "none";
      el.focus({ preventScroll: true });
    }
    return () => {
      spenti.forEach((f) => (f.inert = false));
      if (da?.isConnected) da.focus({ preventScroll: true });
    };
  }, [ref, attivo]);
}
