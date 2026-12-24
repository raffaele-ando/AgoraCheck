/*
 * Gli strumenti che ogni pannello della dashboard usa per parlare con chi
 * la usa: un avviso, una domanda, e la dichiarazione «qui c'e' qualcosa di
 * non salvato».
 *
 * Prima ognuno si arrangiava: chi con le finestre grigie del browser, chi
 * con un `console.error`, che per chi guarda lo schermo e' il silenzio.
 *
 * I pannelli condivisi con la dashboard Classica usano le stesse funzioni:
 * li' il fornitore non c'e', e si ricade su cio' che facevano prima.
 */
import { createContext, useContext, useEffect, useMemo, useRef } from "react";
import type { ConfirmKind } from "../ConfirmDialog";

export type TipoAvviso = "ok" | "error" | "info";
export interface Annullamento {
  label: string;
  run: () => void;
}
export interface Domanda {
  kind: ConfirmKind;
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
  chiedi: (d: Domanda) => Promise<boolean>;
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

/**
 * Copia negli appunti, e dice com'e' andata davvero. Il browser puo'
 * rifiutare (pagina non a fuoco, permesso negato): prima il segno di spunta
 * compariva lo stesso, e ci si accorgeva incollando.
 */
export function useCopia() {
  const { avvisa } = useStrumenti();
  return async (testo: string, detto?: string): Promise<boolean> => {
    try {
      await navigator.clipboard.writeText(testo);
      if (detto) avvisa(detto, "ok");
      return true;
    } catch (e) {
      console.warn("Copia non riuscita", e);
      avvisa("Il browser non mi lascia copiare. Selezionalo a mano.", "error");
      return false;
    }
  };
}

/**
 * Tiene il conto di una modifica non salvata: avvisa chi chiude la pagina, e
 * dentro la dashboard chi cambia scheda.
 */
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
 * Salva dopo una pausa, e NON perde l'ultima modifica.
 *
 * Il ritardo serve: trascinando un cursore si scriverebbe decine di volte.
 * Ma chi cambiava scheda prima che scadesse perdeva la modifica, perche'
 * smontando il pannello il timer veniva solo cancellato. Ora cio' che e' in
 * attesa parte subito quando si lascia il pannello, quando si chiude la
 * pagina e quando si passa a modificare un'altra cosa (`chiave`).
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
