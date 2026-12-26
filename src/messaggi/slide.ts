/*
 * Da un messaggio a cio' che si scrive sulla slide.
 *
 * I testi non si riscrivono piu' a mano. Una correzione fatta sulla slide sta
 * in `slideTesti`, accanto al messaggio, e non tocca quello che la persona ha
 * mandato davvero.
 */
import type { Valori } from "../studio/tipi";
import { ateneoDi, type MessaggioFlusso } from "./messaggi";

export type ConSlide = MessaggioFlusso & { slideTesti?: Record<string, string | number> };

export function valoriDi(m: ConSlide): Valori {
  const opzioni = Object.fromEntries((m.pollOptions ?? []).map((o, i) => [`opzione${i + 1}`, o]));
  return {
    ateneo: ateneoDi(m),
    quando: m.when?.trim() ?? "",
    dove: m.where?.trim() ?? "",
    messaggio: m.lookingFor?.trim() ?? "",
    esito1: m.resolution?.trim() ?? "",
    ...opzioni,
    ...m.slideTesti,
  };
}
