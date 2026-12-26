/*
 * Un post scritto a mano: invito, gruppo, divulgativo, o un carosello che non
 * nasce dai messaggi. Una bozza per modello, in questo browser.
 */
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Download, Plus, RotateCcw, Trash2 } from "lucide-react";
import { Avanti, Bottone } from "../../componenti";
import { MASSIMO_SLIDE } from "../../messaggi/messaggi";
import type { Modello, Valori } from "../../studio/tipi";
import { useDati } from "../comune/contesto";
import { Testata } from "../comune/Testata";
import { useSalvaDopo, useStrumenti } from "../comune/strumenti";
import { iniziali, leggi, scrivi, type Bozza } from "./bozze";
import Ritocca from "./Ritocca";
import { useImmagini } from "./useImmagini";

let contatore = 0;
const nuovaChiave = () => `s${++contatore}`;

export default function DaModello({ modello }: { modello: Modello }) {
  const { vai } = useDati();
  const { avvisa } = useStrumenti();
  const immagini = useImmagini();
  const [b, setB] = useState<Bozza>(() => {
    const x = leggi().bozze[modello.id];
    return {
      variante:
        x && modello.varianti?.some((v) => v.id === x.variante) ? x.variante : (modello.varianti?.[0]?.id ?? ""),
      schede: x?.schede?.length
        ? x.schede.map((s) => ({ ...iniziali(modello, "scheda"), ...s }))
        : [iniziali(modello, "scheda")],
      progetto: { ...iniziali(modello, "progetto"), ...x?.progetto },
    };
  });
  // Le slide si spostano: la chiave le segue, la posizione no.
  const [chiavi, setChiavi] = useState(() => b.schede.map(nuovaChiave));
  const [qui, setQui] = useState(0);
  const salva = useSalvaDopo<Bozza>((d, id) => scrivi(id, d));
  const prima = useRef(true);
  useEffect(() => {
    if (prima.current) prima.current = false;
    else salva(b, modello.id);
  }, [b, modello.id, salva]);

  const metti = (schede: Valori[], k: string[], dove: number) => {
    setB((x) => ({ ...x, schede }));
    setChiavi(k);
    setQui(Math.max(0, Math.min(dove, k.length - 1)));
  };
  const conRitorno = (testo: string) => {
    const [s, k, i] = [b.schede, chiavi, qui];
    avvisa(testo, "ok", { label: "Annulla", run: () => metti(s, k, i) }, "bozza");
  };
  const sposta = (di: number) => {
    const o = chiavi.map((_, i) => i);
    [o[qui], o[qui + di]] = [o[qui + di]!, o[qui]!];
    metti(
      o.map((i) => b.schede[i]!),
      o.map((i) => chiavi[i]!),
      qui + di,
    );
  };
  const daProgetto = new Set(modello.campi.filter((c) => c.ambito === "progetto").map((c) => c.id));
  const slide = b.schede.map((v, i) => ({ chiave: chiavi[i]!, valori: { ...b.progetto, ...v } }));
  const scritto = b.schede.length > 1 || JSON.stringify(b.schede[0]) !== JSON.stringify(iniziali(modello, "scheda"));
  const occupato = immagini.occupato(modello.id);
  return (
    <div className="pagina un-post-pagina">
      <Testata
        titolo={modello.nome.replace(" — ", ", ")}
        sotto={modello.descrizione}
        indietro={{ nome: "Torna ai post", fai: () => vai({ posto: "post" }) }}
      />
      <Ritocca
        modello={modello}
        variante={b.variante}
        onVariante={(variante) => setB((x) => ({ ...x, variante }))}
        slide={slide}
        qui={qui}
        onQui={setQui}
        onCampo={(k, c, v) =>
          setB((x) =>
            daProgetto.has(c)
              ? { ...x, progetto: { ...x.progetto, [c]: v } }
              : { ...x, schede: x.schede.map((s, i) => (chiavi[i] === k ? { ...s, [c]: v } : s)) },
          )
        }
      >
        {(i) => (
          <>
            {modello.multiplo && b.schede.length < MASSIMO_SLIDE && (
              <Bottone
                icona={Plus}
                tipo="lieve"
                onClick={() =>
                  metti([...b.schede, iniziali(modello, "scheda")], [...chiavi, nuovaChiave()], b.schede.length)
                }
              >
                Aggiungi una slide
              </Bottone>
            )}
            {slide.length > 1 && (
              <>
                <Bottone icona={ArrowLeft} disabled={i === 0} onClick={() => sposta(-1)}>
                  Sposta prima
                </Bottone>
                <Bottone icona={ArrowRight} disabled={i === slide.length - 1} onClick={() => sposta(1)}>
                  Sposta dopo
                </Bottone>
                <Bottone
                  icona={Trash2}
                  onClick={() => {
                    metti(
                      b.schede.filter((_, j) => j !== i),
                      chiavi.filter((_, j) => j !== i),
                      i,
                    );
                    conRitorno(`Slide ${i + 1} eliminata`);
                  }}
                >
                  Elimina la slide
                </Bottone>
              </>
            )}
            {scritto && (
              <Bottone
                tipo="nudo"
                icona={RotateCcw}
                onClick={() => {
                  metti([iniziali(modello, "scheda")], [nuovaChiave()], 0);
                  conRitorno("Bozza svuotata");
                }}
              >
                Svuota la bozza
              </Bottone>
            )}
          </>
        )}
      </Ritocca>
      <Avanti>
        <Bottone
          grande
          tipo="pieno"
          icona={Download}
          occupato={!!occupato}
          onClick={() =>
            void immagini.crea(
              {
                chi: modello.id,
                modello,
                variante: b.variante,
                base: `${b.progetto.ateneo ?? ""} ${modello.id}`,
                cose: slide.map((s, indice) => ({ valori: s.valori, indice })),
              },
              () => {},
            )
          }
        >
          {occupato ?? (slide.length > 1 ? `Scarica ${slide.length} slide` : "Scarica")}
        </Bottone>
      </Avanti>
      {immagini.fuoriScena}
    </div>
  );
}
