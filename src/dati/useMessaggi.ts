/*
 * I messaggi, letti dal database e tenuti aggiornati.
 *
 * Tre letture: i piu' recenti, i tenuti e i pubblicati di qualunque eta'. Senza
 * le ultime due un pubblicato di un anno fa sparirebbe, perche' dei recenti se
 * ne leggono pochi e solo quando serve si va indietro.
 */
import { useCallback, useEffect, useMemo, useState } from "react";
import { collection, doc, getDoc, limit, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { db } from "../firebase";
import type { Messaggio } from "../messaggi/persone";
import { confrontaSlide } from "../messaggi/ordineCarosello";
import { leggiMessaggio } from "./leggi";

/** Quanti se ne leggono all'apertura. */
const POCHI = 120;
/** Oltre questi non si va: chi analizza tutto lo storico si ferma qui. */
const TETTO = 2500;

export function useMessaggi(completo: boolean, tuttaLaStoria: boolean) {
  const [recenti, setRecenti] = useState<Messaggio[]>([]);
  const [tenuti, setTenuti] = useState<Messaggio[]>([]);
  const [pubblicati, setPubblicati] = useState<Messaggio[]>([]);
  /** Aperti da un collegamento, fuori da quelli letti. */
  const [extra, setExtra] = useState<Messaggio[]>([]);
  const [caricamento, setCaricamento] = useState(true);
  const [errore, setErrore] = useState(false);
  const [quanti, setQuanti] = useState(POCHI);

  useEffect(() => {
    if (tuttaLaStoria) setQuanti(TETTO);
  }, [tuttaLaStoria]);

  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "messages"), orderBy("createdAt", "desc"), limit(quanti)),
        (s) => {
          setRecenti(s.docs.map(leggiMessaggio));
          setCaricamento(false);
          setErrore(false);
        },
        (e) => {
          console.error("Messaggi non letti", e);
          setErrore(true);
          setCaricamento(false);
        },
      ),
    [quanti],
  );
  useEffect(
    () =>
      onSnapshot(
        query(collection(db, "messages"), where("isValidatedForCarousel", "==", true), limit(200)),
        (s) => setTenuti(s.docs.map(leggiMessaggio).sort(confrontaSlide)),
        (e) => console.error("Tenuti non letti", e),
      ),
    [],
  );
  useEffect(() => {
    // Chi ha l'accesso limitato non li vede.
    if (!completo) return;
    return onSnapshot(
      query(
        collection(db, "messages"),
        where("publishedAt", ">", new Date(0)),
        orderBy("publishedAt", "desc"),
        limit(300),
      ),
      (s) => setPubblicati(s.docs.map(leggiMessaggio)),
      (e) => console.error("Pubblicati non letti", e),
    );
  }, [completo]);

  const tutti = useMemo(() => {
    const per = new Map<string, Messaggio>();
    for (const m of [...extra, ...pubblicati, ...tenuti, ...recenti]) per.set(m.id, m);
    return [...per.values()];
  }, [extra, pubblicati, tenuti, recenti]);

  /** Un messaggio preciso, anche se e' troppo vecchio per essere gia' qui. */
  const cerca = useCallback(async (id: string): Promise<boolean> => {
    try {
      const d = await getDoc(doc(db, "messages", id));
      if (!d.exists()) return false;
      setExtra((e) => [...e, leggiMessaggio(d)]);
      return true;
    } catch (e) {
      console.error("Messaggio non letto", e);
      return false;
    }
  }, []);

  const altri = recenti.length >= quanti && quanti < TETTO;
  return {
    recenti,
    tenuti,
    tutti,
    caricamento,
    errore,
    cerca,
    /** Ce ne sono di piu' vecchi. */ altri,
    leggiAltri: () => setQuanti((n) => Math.min(TETTO, n * 4)),
  };
}
