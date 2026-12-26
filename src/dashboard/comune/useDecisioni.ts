/*
 * Le decisioni sui messaggi. Ognuna si fa subito e si puo' annullare: chiedere
 * il permesso ogni volta costa un gesto in piu' e interrompe la lettura. Si
 * chiede solo prima di cancellare per sempre.
 */
import { useCallback, useRef, useState } from "react";
import {
  ateneoDi,
  comEra,
  luogoDi,
  ritoccoPer,
  TOGLI,
  type Passaggio,
  type Ritocco,
  type Uscita,
} from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import { scriviRitocchi } from "../../dati/scrivi";
import { mancaAteneo, nomeAteneo, numero, quanti } from "./parole";
import { useStrumenti } from "./strumenti";

const FATTO: Record<Passaggio, [string, string]> = {
  scegli: ["Aggiunto al post", "messaggi tenuti"],
  archivia: ["Messaggio scartato", "messaggi scartati"],
  nuovo: ["Rimesso fra i nuovi", "messaggi rimessi fra i nuovi"],
  pubblica: ["Segnato come pubblicato", "messaggi segnati come pubblicati"],
};

export function useDecisioni(chiSono: string) {
  const { avvisa, chiedi } = useStrumenti();
  /** Aspetta di sapere di quale ateneo e'. */
  const [senzaAteneo, setSenzaAteneo] = useState<Messaggio | null>(null);
  const [fatte, setFatte] = useState<{ id: string; dati: Ritocco }[][]>([]);
  const ultime = useRef(fatte);
  ultime.current = fatte;

  const rimetti = useCallback(
    async (prima: { id: string; dati: Ritocco }[]) => {
      setFatte((f) => f.filter((x) => x !== prima));
      if ((await scriviRitocchi(prima)).falliti) avvisa("Impossibile annullare. Riprova.", "error");
      else avvisa("Annullato", "ok", undefined, "decisione");
    },
    [avvisa],
  );

  /** Rida' `true` se la decisione e' presa: `false` se manca l'ateneo, o se non si e' salvata. */
  const passa = useCallback(
    async (
      presi: Messaggio[],
      passo: Passaggio,
      con: { ateneo?: string; come?: Uscita; detto?: string } = {},
    ): Promise<boolean> => {
      const m = presi[0];
      if (!m) return false;
      if (passo === "scegli" && presi.length === 1 && !con.ateneo && mancaAteneo(m)) {
        setSenzaAteneo(m);
        return false;
      }
      setSenzaAteneo(null);
      const luogo = con.ateneo ? luogoDi(con.ateneo) : null;
      const prima = presi.map((x) => ({
        id: x.id,
        dati: { ...comEra(x), ...(luogo ? { city: x.city ?? TOGLI, area: x.area ?? TOGLI } : {}) } as Ritocco,
      }));
      const { fatti, falliti } = await scriviRitocchi(
        presi.map((x) => ({ id: x.id, dati: { ...ritoccoPer(passo, chiSono, con.come), ...luogo } })),
      );
      if (falliti) {
        avvisa(
          fatti
            ? `${quanti(fatti, "messaggio salvato", "messaggi salvati")}, ${numero(falliti)} no. Riprova con quelli ancora selezionati.`
            : "Impossibile salvare. Riprova.",
          "error",
          undefined,
          "decisione",
        );
        return false;
      }
      setFatte((f) => [...f.slice(-19), prima]);
      const ateneo = con.ateneo ?? ateneoDi(m);
      avvisa(
        con.detto ??
          (presi.length > 1
            ? `${numero(presi.length)} ${FATTO[passo][1]}`
            : passo === "scegli" && ateneo
              ? `Aggiunto al post ${nomeAteneo(ateneo)}`
              : FATTO[passo][0]),
        "ok",
        { label: "Annulla", run: () => void rimetti(prima) },
        "decisione",
      );
      return true;
    },
    [avvisa, chiSono, rimetti],
  );
  const annulla = useCallback(() => {
    const u = ultime.current.at(-1);
    if (u) void rimetti(u);
  }, [rimetti]);

  const scriviUno = useCallback(
    async (m: Messaggio, dati: Ritocco, fatto: string | null, no: string) => {
      const { falliti } = await scriviRitocchi([{ id: m.id, dati }]);
      if (falliti) avvisa(no, "error", undefined, "salvato");
      else if (fatto) avvisa(fatto, "ok", undefined, "salvato");
    },
    [avvisa],
  );
  const mettiAteneo = (m: Messaggio, a: string) =>
    scriviUno(
      m,
      a ? luogoDi(a) : { city: TOGLI, area: TOGLI },
      "Ateneo salvato",
      "Impossibile salvare l'ateneo. Riprova.",
    );
  const mettiEsito = (m: Messaggio, t: string) =>
    scriviUno(m, { resolution: t.trim() || TOGLI }, null, "Impossibile salvare «Com'è finita». Riprova.");
  const raggruppa = async (presi: Messaggio[], nome: string) => {
    const gruppo = nome.trim() || `MANUAL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const { falliti } = await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: { profileGroupId: gruppo } })));
    if (falliti) avvisa("Impossibile unire i messaggi. Riprova.", "error");
    else avvisa(`${quanti(presi.length, "messaggio unito", "messaggi uniti")} in «${gruppo}»`, "ok");
    return !falliti;
  };
  const togliDalGruppo = async (m: Messaggio) => {
    const si = await chiedi({
      kind: "attenzione",
      title: "Separare il messaggio da questa persona?",
      consequence: "Torna fra i messaggi del dispositivo da cui è arrivato.",
      confirmLabel: "Separa",
      classico: "Separare il messaggio?",
    });
    if (si)
      await scriviUno(
        m,
        { profileGroupId: TOGLI },
        "Messaggio separato",
        "Impossibile separare il messaggio. Riprova.",
      );
  };
  const elimina = async (presi: Messaggio[]): Promise<boolean> => {
    const n = presi.length;
    const si = await chiedi({
      kind: "distruttivo",
      title: n === 1 ? "Eliminare questo messaggio?" : `Eliminare ${numero(n)} messaggi?`,
      consequence: "Non si può annullare.",
      note: n === 1 ? "Per toglierlo dai nuovi basta scartarlo." : "Per toglierli dai nuovi basta scartarli.",
      preview: presi.map((m) => m.lookingFor || "Senza testo"),
      confirmLabel: n === 1 ? "Elimina" : `Elimina ${numero(n)}`,
      classico: "Eliminare?",
    });
    if (!si) return false;
    if ((await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: null })))).falliti) {
      avvisa("Impossibile eliminare. Riprova.", "error");
      return false;
    }
    avvisa(n === 1 ? "Messaggio eliminato" : `${numero(n)} messaggi eliminati`, "ok");
    return true;
  };
  return {
    passa,
    annulla,
    puoAnnullare: fatte.length > 0,
    senzaAteneo,
    chiediAteneo: setSenzaAteneo,
    chiudiAteneo: () => setSenzaAteneo(null),
    mettiAteneo,
    mettiEsito,
    raggruppa,
    togliDalGruppo,
    elimina,
  };
}
