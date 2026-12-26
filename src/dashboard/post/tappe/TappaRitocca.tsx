/* Seconda tappa: i testi e il colore, una slide per volta. */
import { RotateCcw, Send, Star, Undo2, UserRound } from "lucide-react";
import { Avanti, Bottone, Nota } from "../../../componenti";
import type { Messaggio } from "../../../messaggi/persone";
import { spottedCarosello } from "../../../studio/modelli/spotted-carosello";
import { useDati } from "../../comune/contesto";
import Ritocca from "../Ritocca";
import type { useTestiSlide } from "../useTestiSlide";

export default function TappaRitocca({
  ateneo,
  slide,
  testi,
  quale,
  onQuale,
  onCopertina,
  onAvanti,
}: {
  ateneo: string;
  slide: Messaggio[];
  testi: ReturnType<typeof useTestiSlide>;
  /** La slide aperta; senza, la prima. */
  quale: string | null;
  onQuale: (id: string | null) => void;
  onCopertina: (m: Messaggio) => void;
  onAvanti: () => void;
}) {
  const { colori, apri, passa } = useDati();
  const qui = Math.max(
    0,
    slide.findIndex((m) => m.id === quale),
  );
  return (
    <>
      <Ritocca
        modello={spottedCarosello}
        variante={colori.coloreDi(ateneo)}
        onVariante={(v) => colori.cambia(ateneo, v)}
        slide={slide.map((m) => ({ chiave: m.id, valori: testi.valori(m) }))}
        qui={qui}
        onQui={(i) => onQuale(slide[i]?.id ?? null)}
        onCampo={(k, c, v) => testi.cambia(k, c, v)}
        solo={["quando", "dove", "messaggio"]}
      >
        {(i) => {
          const m = slide[i]!;
          return (
            <>
              {testi.corretto(m) && (
                <>
                  <Nota>Cambia solo la slide: il messaggio ricevuto resta com'è.</Nota>
                  <Bottone icona={RotateCcw} onClick={() => testi.ripristina(m)}>
                    Ripristina il testo originale
                  </Bottone>
                </>
              )}
              {i > 0 && (
                <Bottone icona={Star} onClick={() => onCopertina(m)}>
                  Usa come copertina
                </Bottone>
              )}
              <Bottone icona={UserRound} onClick={() => apri({ m: m.id })}>
                Vedi il messaggio
              </Bottone>
              <Bottone
                icona={Undo2}
                onClick={() => void passa([m], "nuovo", { detto: "Slide tolta. Il messaggio torna fra i nuovi." })}
              >
                Togli dal post
              </Bottone>
            </>
          );
        }}
      </Ritocca>
      <Avanti>
        <Bottone tipo="pieno" grande icona={Send} onClick={onAvanti}>
          Scarica e pubblica
        </Bottone>
      </Avanti>
    </>
  );
}
