/* Dal documento del database al messaggio come lo usa la dashboard. */
import { migrateAdvancedInfo } from "./nomiVecchi";
import type { Avanzati, Messaggio } from "../messaggi/persone";

/** I dati tecnici arrivano come testo: aperto, o in base64 nei messaggi di prima. */
export function apriAvanzati(grezzi: unknown, id: string): Avanzati | null {
  if (!grezzi) return null;
  try {
    let testo = typeof grezzi === "string" ? grezzi : JSON.stringify(grezzi);
    if (typeof grezzi === "string" && !grezzi.startsWith("{")) {
      try {
        testo = decodeURIComponent(atob(grezzi));
      } catch (e) {
        console.error(`Dati tecnici non decodificati, messaggio ${id}`, e);
      }
    }
    const dati: unknown = JSON.parse(testo);
    migrateAdvancedInfo(dati);
    return dati as Avanzati;
  } catch (e) {
    console.error(`Dati tecnici illeggibili, messaggio ${id}`, e);
    return null;
  }
}

export function leggiMessaggio(d: { id: string; data: () => unknown }): Messaggio {
  const dati = d.data() as Omit<Messaggio, "id" | "parsedAdvanced"> & { advancedInfo?: unknown };
  return { ...dati, id: d.id, parsedAdvanced: apriAvanzati(dati.advancedInfo, d.id) };
}
