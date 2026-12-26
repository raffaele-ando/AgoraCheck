/*
 * Dove si e', scritto nell'indirizzo: un collegamento apre la cosa giusta, e
 * Indietro torna a quella di prima.
 *
 *   #home  #messages  #post/POLIMI/ritocca  #settings/whatsapp
 *
 * I fogli di lato si aprono sopra a qualunque posto: `?m=` un messaggio, `?p=`
 * una persona. Gli indirizzi di prima (`#messages/<id>`, `#studio/…`) valgono
 * ancora.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

export const POSTI = [
  "home",
  "messages",
  "post",
  "profiles",
  "analytics",
  "settings",
  "carousel",
  "story_template",
] as const;
export type Posto = (typeof POSTI)[number];
interface Luogo {
  posto: Posto;
  resto: string[];
  m: string | null;
  p: string | null;
}

const sciogli = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
function leggiIndirizzo(hash: string, partenza: Posto): Luogo {
  const [strada = "", dopo = ""] = hash.replace(/^#/, "").split("?");
  const [primo = "", ...resto] = strada.split("/").filter(Boolean).map(sciogli);
  const cerca = new URLSearchParams(dopo);
  const l: Luogo = { posto: partenza, resto, m: cerca.get("m"), p: cerca.get("p") };
  if (primo === "studio") {
    const [cosa, ...quale] = resto;
    l.posto = "post";
    l.resto = cosa === "carosello" ? quale : cosa === "storia" || cosa === "risultati" || cosa === "nuovo" ? resto : [];
  } else if ((POSTI as readonly string[]).includes(primo)) l.posto = primo as Posto;
  else l.resto = [];
  if (l.posto === "messages" && l.resto[0]) [l.m, l.resto] = [l.resto[0], []];
  if (l.posto === "profiles" && l.resto[0]) [l.p, l.resto] = [l.resto[0], []];
  return l;
}
function scriviIndirizzo({ posto, resto, m, p }: Luogo): string {
  const q = [m && `m=${encodeURIComponent(m)}`, p && `p=${encodeURIComponent(p)}`].filter(Boolean).join("&");
  return `#${[posto, ...resto.map(encodeURIComponent)].join("/")}${q ? `?${q}` : ""}`;
}

type Vai = (dove: Partial<Luogo> & { posto: Posto }, sostituisci?: boolean) => void;

/** `trattieni` riceve il passaggio quando qualcosa non e' ancora salvato, e lo fa ripartire se si decide di uscire. */
export function useIndirizzo(
  partenza: Posto,
  puo: (p: Posto) => boolean,
  trattieni: (riprendi: () => void) => boolean,
) {
  const leggi = useCallback(() => {
    const l = leggiIndirizzo(window.location.hash, partenza);
    return puo(l.posto) ? l : { posto: partenza, resto: [], m: null, p: null };
  }, [partenza, puo]);
  const [luogo, setLuogo] = useState(leggi);
  const adesso = useRef(luogo);
  adesso.current = luogo;
  const chiude = useRef(false);
  const fermo = useRef(trattieni);
  fermo.current = trattieni;

  const metti = useCallback((l: Luogo, come: "pushState" | "replaceState", sopra = false) => {
    window.history[come]({ sopra }, "", `${window.location.pathname}${window.location.search}${scriviIndirizzo(l)}`);
    setLuogo(l);
  }, []);
  useEffect(() => {
    // Un indirizzo di prima si riscrive com'e' adesso.
    metti(adesso.current, "replaceState");
    const ascolta = () => {
      chiude.current = false;
      const l = leggi();
      const prima = adesso.current;
      if (
        (l.posto !== prima.posto || l.resto.join() !== prima.resto.join()) &&
        fermo.current(() => metti(l, "pushState"))
      )
        // Il browser si e' gia' spostato: lo si rimette dov'era, e si chiede.
        return window.history.pushState(
          {},
          "",
          `${window.location.pathname}${window.location.search}${scriviIndirizzo(prima)}`,
        );
      setLuogo(l);
    };
    window.addEventListener("popstate", ascolta);
    window.addEventListener("hashchange", ascolta);
    return () => {
      window.removeEventListener("popstate", ascolta);
      window.removeEventListener("hashchange", ascolta);
    };
  }, [leggi, metti]);

  return useMemo(() => {
    const vai: Vai = (dove, sostituisci) => {
      const l: Luogo = { resto: [], m: null, p: null, ...dove };
      if (scriviIndirizzo(l) === scriviIndirizzo(adesso.current)) return;
      const parti = () => metti(l, sostituisci ? "replaceState" : "pushState");
      if (!sostituisci && fermo.current(parti)) return;
      parti();
    };
    /** Un foglio sopra a dove si e'. */
    const apri = (cosa: { m?: string | null; p?: string | null }) =>
      metti({ ...adesso.current, ...cosa }, "pushState", true);
    /** Chiude quello piu' in alto. Aperto da qui, e' un Indietro: due strade per lo stesso posto lo farebbero riaprire. */
    const chiudi = () => {
      const l = adesso.current;
      // Un Indietro arriva un attimo dopo: chiesto due volte, uscirebbe dalla pagina.
      if (chiude.current || (!l.m && !l.p)) return;
      if (window.history.state?.sopra) {
        chiude.current = true;
        return window.history.back();
      }
      metti(l.p ? { ...l, p: null } : { ...l, m: null }, "replaceState");
    };
    return { luogo, vai, apri, chiudi };
  }, [luogo, metti]);
}
