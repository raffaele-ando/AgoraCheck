/* Le bozze dei post scritti a mano: una per modello, in questo browser. */
import type { Modello, Valori } from "../../studio/tipi";

export interface Bozza {
  variante: string;
  schede: Valori[];
  progetto: Valori;
}
const CHIAVE = "ac-studio-bozze";
export const leggi = (): { modello?: string; bozze: Record<string, Bozza> } => {
  try {
    const b = JSON.parse(localStorage.getItem(CHIAVE) || "null");
    if (b?.bozze) return b;
  } catch {
    /* archiviazione bloccata: si riparte da capo */
  }
  return { bozze: {} };
};
export const scrivi = (id: string, b: Bozza) => {
  const tutte = leggi();
  const senza = (v: Valori): Valori =>
    Object.fromEntries(Object.entries(v).filter(([, x]) => !(typeof x === "string" && x.startsWith("data:"))));
  try {
    localStorage.setItem(CHIAVE, JSON.stringify({ modello: id, bozze: { ...tutte.bozze, [id]: b } }));
  } catch {
    try {
      localStorage.setItem(
        CHIAVE,
        JSON.stringify({
          modello: id,
          bozze: { ...tutte.bozze, [id]: { ...b, schede: b.schede.map(senza), progetto: senza(b.progetto) } },
        }),
      );
    } catch {
      /* niente bozze: il resto funziona */
    }
  }
};
export const iniziali = (m: Modello, ambito: "progetto" | "scheda"): Valori =>
  Object.fromEntries(
    m.campi
      .filter((c) => (c.ambito ?? "scheda") === ambito && c.predefinito !== undefined)
      .map((c) => [c.id, c.predefinito!]),
  );

/** Le bozze con qualcosa dentro: il menu «Nuovo» le fa ritrovare. */
export const modelliConBozza = (modelli: Modello[]): Set<string> => {
  const { bozze } = leggi();
  return new Set(
    modelli
      .filter((m) => {
        const b = bozze[m.id];
        const vuota = iniziali(m, "scheda");
        return (
          !!b && (b.schede.length > 1 || b.schede.some((v) => Object.entries(v).some(([k, x]) => x && x !== vuota[k])))
        );
      })
      .map((m) => m.id),
  );
};
