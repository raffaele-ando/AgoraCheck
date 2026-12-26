/* I profili dal database, e le persone che ne escono. */
import { useEffect, useMemo, useRef, useState } from "react";
import { arrayUnion, collection, doc, onSnapshot, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { leggiProfilo } from "./nomiVecchi";
import {
  coppieDi,
  esclusiDi,
  instagramPerProfilo,
  profiloDi,
  pulisciTag,
  raggruppa,
  type Messaggio,
  type Persona,
  type Profili,
  type Profilo,
} from "../messaggi/persone";

export function usePersone(messaggi: Messaggio[]) {
  const [profili, setProfili] = useState<Profili>({});
  const [letti, setLetti] = useState(false);
  const [errore, setErrore] = useState(false);
  useEffect(
    () =>
      onSnapshot(
        collection(db, "profiles"),
        (s) => {
          setProfili(Object.fromEntries(s.docs.map((d) => [d.id, leggiProfilo(d.data()) as Profilo])));
          setLetti(true);
          setErrore(false);
        },
        (e) => {
          console.error("Profili non letti", e);
          setErrore(true);
          setLetti(true);
        },
      ),
    [],
  );
  useSincronizza(messaggi, profili, letti && !errore);

  const persone = useMemo(() => raggruppa(messaggi, profili), [messaggi, profili]);
  const perProfilo = useMemo(
    () => new Map(persone.flatMap((p) => p.profileIds.map((id): [string, Persona] => [id, p]))),
    [persone],
  );
  const instagram = useMemo(() => instagramPerProfilo(messaggi, profili), [messaggi, profili]);
  const coppie = useMemo(() => coppieDi(persone), [persone]);
  const esclusi = useMemo(() => esclusiDi(persone, profili), [persone, profili]);
  return { profili, persone, perProfilo, instagram, coppie, esclusi, letti, errore };
}

/**
 * I nomi Instagram scritti nei messaggi si copiano sul profilo del dispositivo.
 *
 * Serve sapere quali sono stati tolti a mano, quindi si aspetta di aver letto
 * i profili: senza, rientrerebbero. Una scrittura non riuscita si ritenta alla
 * lettura dopo, perche' si segna fatto solo cio' che e' andato.
 */
function useSincronizza(messaggi: Messaggio[], profili: Profili, pronti: boolean) {
  const fatti = useRef(new Set<string>());
  const ultimi = useRef(profili);
  ultimi.current = profili;
  useEffect(() => {
    if (!pronti) return;
    const t = setTimeout(async () => {
      const daScrivere = new Map<string, Set<string>>();
      const chiavi: string[] = [];
      for (const m of messaggi) {
        if (!m.instagram) continue;
        const tag = pulisciTag(m.instagram);
        const id = profiloDi(m);
        const chiave = `${id}-${tag}`;
        if (id === "UNKNOWN" || fatti.current.has(chiave)) continue;
        const p = ultimi.current[id];
        const noti = [
          ...(p?.customInstagrams ?? []).map(pulisciTag),
          ...(p?.instagram ? [pulisciTag(p.instagram)] : []),
          ...(p?.removedInstagrams ?? []),
        ];
        if (noti.includes(tag)) {
          fatti.current.add(chiave);
          continue;
        }
        chiavi.push(chiave);
        daScrivere.set(id, (daScrivere.get(id) ?? new Set()).add(tag));
      }
      if (!daScrivere.size) return;
      try {
        const b = writeBatch(db);
        for (const [id, tag] of daScrivere)
          b.set(doc(db, "profiles", id), { customInstagrams: arrayUnion(...tag) }, { merge: true });
        await b.commit();
        chiavi.forEach((k) => fatti.current.add(k));
      } catch (e) {
        console.error("Nomi Instagram non copiati", e);
      }
    }, 1000);
    return () => clearTimeout(t);
  }, [messaggi, pronti]);
}
