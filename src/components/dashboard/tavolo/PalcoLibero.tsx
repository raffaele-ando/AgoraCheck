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
import Palco, { type PalcoProps } from "./Palco";
import { NomePalco } from "./NomePalco";
import { iniziali, leggi, scrivi, type Bozza } from "./bozze";

let contatore = 0;
const nuovaChiave = () => `s${++contatore}`;

export default function PalcoLibero({ modello, ...p }: Pick<PalcoProps, "pieno"> & { modello: Modello; onChiudi: () => void }) {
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

  const scritto = b.schede.length > 1 || JSON.stringify(b.schede[0]) !== JSON.stringify(iniziali(modello, "scheda"));
  return (
    <Palco
      {...p}
      titolo={<NomePalco nome={modello.nome} />}
      chiudi="Torna al carosello"
      base={`${b.progetto.ateneo ?? ""} ${modello.id}`}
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
          ? () => {
              const k = nuovaChiave();
              metti([...b.schede, iniziali(modello, "scheda")], [...chiavi, k]);
              return k;
            }
          : undefined
      }
      parole={() =>
        scritto
          ? [
              {
                testo: "Ricomincia",
                fai: () => {
                  metti([iniziali(modello, "scheda")], [nuovaChiave()]);
                  conRitorno("Bozza svuotata");
                },
              },
            ]
          : []
      }
    />
  );
}
