/*
 * I testi di una slide che viene da un messaggio.
 *
 * Correggere un refuso cambia la slide e non il messaggio: la correzione sta in
 * `slideTesti`, e se torna uguale all'originale sparisce. L'esito e' un'altra
 * cosa — l'abbiamo scritto noi, e sta sul messaggio.
 */
import { useState } from "react";
import type { Valori } from "../../../studio/tipi";
import { TOGLI } from "../../../flusso/messaggi";
import { valoriDi, type ConSlide } from "../../../flusso/slide";
import { scriviRitocchi } from "../../../flusso/scrivi";
import { useSalvaDopo, useStrumenti } from "../pezzi/strumenti";

type Testi = Record<string, string | number>;

export function useTestiSlide(messaggi: ConSlide[]) {
  const { avvisa } = useStrumenti();
  // Cio' che si sta scrivendo: si vede subito, e al database arriva dopo.
  const [bozze, setBozze] = useState<Record<string, { testi: Testi; esito?: string }>>({});
  const salva = useSalvaDopo<{ testi: Testi; esito?: string }>(async (d, id) => {
    const dati: Record<string, unknown> = { slideTesti: Object.keys(d.testi).length ? d.testi : TOGLI };
    if (d.esito !== undefined) dati.resolution = d.esito.trim() || TOGLI;
    const { falliti } = await scriviRitocchi([{ id, dati }]);
    if (falliti) avvisa("Non sono riuscito a salvare il testo. Riprova.", "error", undefined, "slide");
  }, 700);

  const con = (m: ConSlide): ConSlide => {
    const b = bozze[m.id];
    return b ? { ...m, slideTesti: b.testi, ...(b.esito !== undefined ? { resolution: b.esito } : {}) } : m;
  };
  const valori = (m: ConSlide): Valori => valoriDi(con(m));
  const cambia = (id: string, campo: string, v: string | number | boolean) => {
    const m = messaggi.find((x) => x.id === id);
    if (!m) return;
    const adesso = con(m);
    const testi: Testi = { ...adesso.slideTesti };
    let esito = bozze[id]?.esito;
    if (campo === "esito1") esito = String(v);
    else {
      const originale = valoriDi({ ...m, slideTesti: undefined })[campo] ?? "";
      if (v === originale) delete testi[campo];
      else testi[campo] = typeof v === "number" ? v : String(v);
    }
    const b = { testi, esito };
    setBozze((x) => ({ ...x, [id]: b }));
    salva(b, id);
  };
  const corretto = (m: ConSlide) => ["quando", "dove", "messaggio"].some((c) => con(m).slideTesti?.[c] !== undefined);
  const ripristina = (m: ConSlide) => {
    const testi = Object.fromEntries(Object.entries(con(m).slideTesti ?? {}).filter(([c]) => !["quando", "dove", "messaggio"].includes(c)));
    const b = { testi, esito: bozze[m.id]?.esito };
    setBozze((x) => ({ ...x, [m.id]: b }));
    salva(b, m.id);
  };
  return { valori, cambia, corretto, ripristina };
}
