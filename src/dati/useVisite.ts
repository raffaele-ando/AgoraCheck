/* Le visite alla bacheca: tante, e servono solo alle Statistiche. */
import { useEffect, useState } from "react";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { leggiVisita } from "./nomiVecchi";
import type { Visita } from "../messaggi/statistiche";

/** `null` finche' non sono arrivate: zero visite e' un'altra cosa. */
export function useVisite(servono: boolean, seFallisce: () => void): Visita[] | null {
  const [visite, setVisite] = useState<Visita[] | null>(null);
  useEffect(() => {
    if (!servono || visite) return;
    getDocs(collection(db, "analytics_visits"))
      .then((s) => setVisite(s.docs.map((d) => ({ ...(leggiVisita(d.data()) as Visita), id: d.id }))))
      .catch((e) => {
        console.error("Visite non lette", e);
        setVisite([]);
        seFallisce();
      });
  }, [servono, visite, seFallisce]);
  return visite;
}
