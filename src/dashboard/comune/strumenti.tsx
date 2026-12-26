/*
 * Gli strumenti con cui ogni parte parla con chi usa la dashboard: un avviso,
 * una domanda, e «qui c'e' qualcosa di non salvato».
 *
 * Li usano anche i pannelli della Classica, dove il fornitore non c'e': li' si
 * ricade sulle finestre del browser, com'era.
 */
import { createContext, useContext, useEffect, useMemo, useRef } from "react";

export type TipoAvviso = "ok" | "error" | "info";
export interface Annullamento {
  label: string;
  run: () => void;
}
export interface DomandaFatta {
  kind: "neutro" | "attenzione" | "distruttivo";
  title: string;
  consequence: string;
  note?: string;
  /** Su cosa si sta agendo: le prime voci si vedono. */
  preview?: string[];
  confirmLabel: string;
  /** Il testo per il `confirm` del browser, dove la finestra non c'e'. */
  classico: string;
}
export interface Strumenti {
  /** Con una `chiave`, l'avviso nuovo prende il posto di quello uguale. */
  avvisa: (testo: string, tipo?: TipoAvviso, annulla?: Annullamento, chiave?: string) => void;
  chiedi: (d: DomandaFatta) => Promise<boolean>;
  /** Dichiara (o ritira, con null) una modifica in sospeso. */
  sospeso: (id: string, salva: (() => Promise<boolean>) | null) => void;
}
const Contesto = createContext<Strumenti | null>(null);
export const FornitoreStrumenti = Contesto.Provider;
const SENZA: Strumenti = {
  avvisa: (testo, tipo) => {
    if (tipo === "error") alert(testo);
  },
  chiedi: async (d) => window.confirm(d.classico),
  sospeso: () => {},
};
export const useStrumenti = (): Strumenti => useContext(Contesto) ?? SENZA;

/** Copia, e dice com'e' andata davvero: il browser puo' rifiutare. */
export function useCopia() {
  const { avvisa } = useStrumenti();
  return async (testo: string, detto?: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(testo);
      if (detto) avvisa(detto, "ok", undefined, "copia");
      return true;
    } catch (e) {
      console.warn("Copia non riuscita", e);
      avvisa("Il browser ha bloccato la copia. Seleziona il testo e copialo.", "error");
      return false;
    }
  };
}

/** Avvisa chi chiude la pagina con qualcosa di non salvato, e chi cambia posto dentro. */
export function useNonSalvato(id: string, sporco: boolean, salva: () => Promise<boolean>) {
  const { sospeso } = useStrumenti();
  const ultimo = useRef(salva);
  ultimo.current = salva;
  useEffect(() => {
    if (!sporco) return;
    const prima = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", prima);
    sospeso(id, () => ultimo.current());
    return () => {
      window.removeEventListener("beforeunload", prima);
      sospeso(id, null);
    };
  }, [id, sporco, sospeso]);
}

/**
 * Salva dopo una pausa, e non perde l'ultima modifica: cio' che e' in attesa
 * parte subito quando si lascia la pagina o si passa a un'altra cosa (`chiave`).
 */
export function useSalvaDopo<T>(salva: (dato: T, chiave: string) => void, attesa = 400) {
  const ultimo = useRef(salva);
  ultimo.current = salva;
  const stato = useRef<{ timer: ReturnType<typeof setTimeout>; dato: T; chiave: string } | null>(null);
  const api = useMemo(() => {
    const subito = () => {
      const s = stato.current;
      if (!s) return;
      clearTimeout(s.timer);
      stato.current = null;
      ultimo.current(s.dato, s.chiave);
    };
    const dopo = (dato: T, chiave: string) => {
      if (stato.current && stato.current.chiave !== chiave) subito();
      if (stato.current) clearTimeout(stato.current.timer);
      stato.current = { dato, chiave, timer: setTimeout(subito, attesa) };
    };
    return { subito, dopo };
  }, [attesa]);
  useEffect(() => {
    window.addEventListener("pagehide", api.subito);
    return () => {
      window.removeEventListener("pagehide", api.subito);
      api.subito();
    };
  }, [api]);
  return api.dopo;
}
