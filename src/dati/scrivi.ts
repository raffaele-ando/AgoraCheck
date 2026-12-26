/*
 * Dal ritocco al database. E' l'unico punto del flusso che conosce Firestore.
 */
import { deleteField, doc, writeBatch } from "firebase/firestore";
import { db } from "../firebase";
import { TOGLI, type Ritocco } from "../messaggi/messaggi";

/** Firestore accetta 500 scritture per volta. */
const PER_VOLTA = 500;

/** Scrive tutti i ritocchi e dice quanti sono andati: in blocco puo' riuscire a meta'. */
export async function scriviRitocchi(
  ritocchi: { id: string; dati: Ritocco | null }[],
): Promise<{ fatti: number; falliti: number }> {
  let fatti = 0;
  let falliti = 0;
  for (let i = 0; i < ritocchi.length; i += PER_VOLTA) {
    const pezzo = ritocchi.slice(i, i + PER_VOLTA);
    const b = writeBatch(db);
    for (const { id, dati } of pezzo) {
      const rif = doc(db, "messages", id);
      if (dati === null) b.delete(rif);
      else
        b.update(
          rif,
          Object.fromEntries(Object.entries(dati).map(([k, v]) => [k, v === TOGLI ? deleteField() : (v as {})])),
        );
    }
    try {
      await b.commit();
      fatti += pezzo.length;
    } catch (e) {
      console.error("Scrittura dei messaggi non riuscita", e);
      falliti += pezzo.length;
    }
  }
  return { fatti, falliti };
}
