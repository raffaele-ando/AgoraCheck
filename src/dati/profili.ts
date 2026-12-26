/*
 * Cio' che si scrive sui profili. Ogni funzione rida' come rimettere le cose
 * com'erano, dove si puo'.
 */
import { arrayUnion, deleteField, doc, setDoc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { senzaNomiVecchi } from "./nomiVecchi";
import { profiloDi, pulisciTag, type Messaggio, type Persona, type Profili } from "../messaggi/persone";

const rif = (id: string) => doc(db, "profiles", id);
/** Aggiunge al profilo, e lascia stare il resto. */
const aggiungi = (id: string, dati: Record<string, unknown>) =>
  setDoc(rif(id), senzaNomiVecchi(dati, deleteField()), { merge: true });
const suTutti = async (ids: string[], dati: (id: string) => Record<string, unknown>) => {
  const b = writeBatch(db);
  for (const id of ids) b.set(rif(id), senzaNomiVecchi(dati(id), deleteField()), { merge: true });
  await b.commit();
};

/** I legami di questi dispositivi, com'erano. */
const legamiDi = (ids: string[], profili: Profili) => () =>
  suTutti(ids, (id) => ({
    linkedToProfileId: profili[id]?.linkedToProfileId ?? deleteField(),
    excludeFromAutoGrouping: profili[id]?.excludeFromAutoGrouping ?? deleteField(),
  }));

/** Tutti i dispositivi di `altre` diventano della prima persona. */
export async function unisci(resta: Persona, altre: Persona[], profili: Profili) {
  const ids = altre.flatMap((p) => p.profileIds);
  await suTutti(ids, () => ({ linkedToProfileId: resta.profileIds[0], excludeFromAutoGrouping: false }));
  return legamiDi(ids, profili);
}
export const nonSonoLaStessa = (p: Persona, chiave: string) =>
  setDoc(rif(p.profileIds[0]!), { dismissedMatches: arrayUnion(chiave) }, { merge: true });
export async function scollega(id: string, profili: Profili) {
  await aggiungi(id, { excludeFromAutoGrouping: true, linkedToProfileId: deleteField() });
  return legamiDi([id], profili);
}
export const riunisci = (id: string) => aggiungi(id, { excludeFromAutoGrouping: false });
export const escludi = (ids: string[], fuori: boolean) => suTutti(ids, () => ({ ignoredFromAnalytics: fuori }));

const elenco = (t: string) =>
  t
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
/** Il nome utente, anche se si incolla l'indirizzo intero della pagina. */
const soloTag = (t: string) => pulisciTag(t.toLowerCase().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//, ""));

export async function salvaProfilo(
  id: string,
  testi: { nome: string; alias: string; instagram: string },
  profili: Profili,
  messaggi: Messaggio[],
) {
  const p = profili[id];
  const tag = elenco(testi.instagram).map(soloTag).filter(Boolean);
  const prima = new Set([...(p?.customInstagrams ?? []), ...(p?.instagram ? [pulisciTag(p.instagram)] : [])]);
  await aggiungi(id, {
    name: testi.nome.trim(),
    possibleAliases: elenco(testi.alias),
    customInstagrams: tag,
    // I tolti si ricordano, o tornerebbero dai messaggi alla lettura dopo.
    removedInstagrams: [...new Set([...(p?.removedInstagrams ?? []), ...[...prima].filter((t) => !tag.includes(t))])],
    instagram: deleteField(),
  });
  const daPulire = messaggi.filter((m) => m.instagram && profiloDi(m) === id && !tag.includes(pulisciTag(m.instagram)));
  for (let i = 0; i < daPulire.length; i += 500) {
    const b = writeBatch(db);
    for (const m of daPulire.slice(i, i + 500)) b.update(doc(db, "messages", m.id), { instagram: deleteField() });
    await b.commit().catch((e) => console.error("Instagram non tolto dai messaggi", e));
  }
}
