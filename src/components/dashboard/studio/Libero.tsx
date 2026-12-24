/*
 * Un post scritto a mano: invito, gruppo, divulgativo, o un carosello che non
 * nasce dai messaggi.
 *
 * Una bozza per modello, in questo browser. Cambiare pagina o ricaricare non
 * cancella cio' che si e' scritto. Le immagini si tengono finche' c'e' posto:
 * se non ci stanno si salva il testo, che e' la parte che costa rifare.
 */
import { useEffect, useRef, useState } from "react";
import type { Modello, Valori } from "../../../studio/tipi";
import { MASSIMO_SLIDE } from "../../../flusso/messaggi";
import { useSalvaDopo, useStrumenti } from "../pezzi/strumenti";
import { IcRicarica } from "../../ui/AcIcons";
import Editor from "./Editor";

interface Bozza {
  variante: string;
  schede: Valori[];
  progetto: Valori;
}
const CHIAVE = "ac-studio-bozze";
const leggi = (): { modello?: string; bozze: Record<string, Bozza> } => {
  try {
    const b = JSON.parse(localStorage.getItem(CHIAVE) || "null");
    if (b?.bozze) return b;
  } catch {
    /* archiviazione bloccata: si riparte da capo */
  }
  return { bozze: {} };
};
const scrivi = (id: string, b: Bozza) => {
  const tutte = leggi();
  const senza = (v: Valori): Valori => Object.fromEntries(Object.entries(v).filter(([, x]) => !(typeof x === "string" && x.startsWith("data:"))));
  try {
    localStorage.setItem(CHIAVE, JSON.stringify({ modello: id, bozze: { ...tutte.bozze, [id]: b } }));
  } catch {
    try {
      localStorage.setItem(
        CHIAVE,
        JSON.stringify({ modello: id, bozze: { ...tutte.bozze, [id]: { ...b, schede: b.schede.map(senza), progetto: senza(b.progetto) } } }),
      );
    } catch {
      /* niente bozze: il resto funziona */
    }
  }
};
const iniziali = (m: Modello, ambito: "progetto" | "scheda"): Valori =>
  Object.fromEntries(m.campi.filter((c) => (c.ambito ?? "scheda") === ambito && c.predefinito !== undefined).map((c) => [c.id, c.predefinito!]));

/** Le bozze con qualcosa dentro: la prima pagina dello Studio le fa ritrovare. */
export const modelliConBozza = (modelli: Modello[]): Set<string> => {
  const { bozze } = leggi();
  return new Set(
    modelli
      .filter((m) => {
        const b = bozze[m.id];
        const vuota = iniziali(m, "scheda");
        return !!b && (b.schede.length > 1 || b.schede.some((v) => Object.entries(v).some(([k, x]) => x && x !== vuota[k])));
      })
      .map((m) => m.id),
  );
};

let contatore = 0;
const nuovaChiave = () => `s${++contatore}`;

export default function Libero({ modello, onIndietro }: { modello: Modello; onIndietro: () => void }) {
  const { avvisa } = useStrumenti();
  const [b, setB] = useState<Bozza>(() => {
    const x = leggi().bozze[modello.id];
    return {
      variante: modello.varianti?.some((v) => v.id === x?.variante) ? x.variante : modello.varianti?.[0]?.id ?? "",
      schede: x?.schede?.length ? x.schede.map((s) => ({ ...iniziali(modello, "scheda"), ...s })) : [iniziali(modello, "scheda")],
      progetto: { ...iniziali(modello, "progetto"), ...x?.progetto },
    };
  });
  // Le slide si spostano: la chiave le segue, la posizione no.
  const [chiavi, setChiavi] = useState(() => b.schede.map(nuovaChiave));
  const salva = useSalvaDopo<Bozza>((d, id) => scrivi(id, d));
  const prima = useRef(true);
  useEffect(() => {
    if (prima.current) prima.current = false;
    else salva(b, modello.id);
  }, [b, modello.id, salva]);

  const metti = (schede: Valori[], k: string[]) => {
    setB((x) => ({ ...x, schede }));
    setChiavi(k);
  };
  const conRitorno = (testo: string) => {
    const [s, k] = [b.schede, chiavi];
    avvisa(testo, "ok", { label: "Annulla", run: () => metti(s, k) });
  };

  return (
    <Editor
      titolo={modello.nome}
      base={`${b.progetto.ateneo ?? ""} ${modello.id}`}
      onIndietro={onIndietro}
      modello={modello}
      variante={b.variante}
      onVariante={(variante) => setB((x) => ({ ...x, variante }))}
      slide={b.schede.map((v, i) => ({ chiave: chiavi[i], valori: { ...b.progetto, ...v } }))}
      onProgetto={(c, v) => setB((x) => ({ ...x, progetto: { ...x.progetto, [c]: v } }))}
      onCampo={(k, c, v) => setB((x) => ({ ...x, schede: x.schede.map((s, i) => (chiavi[i] === k ? { ...s, [c]: v } : s)) }))}
      onOrdine={(o) => metti(o.map((k) => b.schede[chiavi.indexOf(k)]), o)}
      onRimuovi={(k) => {
        const i = chiavi.indexOf(k);
        metti(b.schede.filter((_, j) => j !== i), chiavi.filter((_, j) => j !== i));
        conRitorno(`Slide ${i + 1} rimossa`);
      }}
      onAggiungi={
        modello.multiplo && b.schede.length < MASSIMO_SLIDE
          ? { testo: "Aggiungi slide", fai: () => {
                const k = nuovaChiave();
                metti([...b.schede, iniziali(modello, "scheda")], [...chiavi, k]);
                return k;
              } }
          : undefined
      }
      altro={[
        {
          testo: "Ricomincia da capo",
          Icona: IcRicarica,
          onClick: () => {
            metti([iniziali(modello, "scheda")], [nuovaChiave()]);
            conRitorno("Bozza svuotata");
          },
        },
      ]}
    />
  );
}
