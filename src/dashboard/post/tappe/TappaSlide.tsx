/* Prima tappa: quali slide, e in che ordine. */
import { arrayMove } from "@dnd-kit/sortable";
import { ArrowLeft, ArrowRight, Plus, Star, Type } from "lucide-react";
import { Avanti, Bottone, CartaVuota, Tondo } from "../../../componenti";
import { MASSIMO_SLIDE } from "../../../messaggi/messaggi";
import type { Messaggio } from "../../../messaggi/persone";
import { spottedCarosello } from "../../../studio/modelli/spotted-carosello";
import type { Valori } from "../../../studio/tipi";
import { Slide } from "../../comune/Slide";
import { Ordinabile, Ordinabili } from "./Ordinabili";

export default function TappaSlide({
  slide,
  valori,
  variante,
  onOrdine,
  onRitocca,
  onAggiungi,
}: {
  slide: Messaggio[];
  valori: (m: Messaggio) => Valori;
  variante: string;
  onOrdine: (ids: string[]) => void;
  /** Con una slide apre quella, senza la prima. */
  onRitocca: (m?: Messaggio) => void;
  onAggiungi: () => void;
}) {
  const ids = slide.map((m) => m.id);
  const sposta = (i: number, j: number) => onOrdine(arrayMove(ids, i, j));
  return (
    <>
      <Ordinabili ids={ids} onOrdine={onOrdine}>
        <div className="griglia-slide">
          {slide.map((m, i) => (
            <Ordinabile
              key={m.id}
              id={m.id}
              className={i >= MASSIMO_SLIDE ? "dopo" : ""}
              nome={`Ritocca la slide ${i + 1}`}
              onTocca={() => onRitocca(m)}
              slide={<Slide modello={spottedCarosello} valori={valori(m)} variante={variante} indice={i} />}
            >
              {i === 0 ? (
                <span className="copertina-segno">
                  <Star size={16} fill="currentColor" aria-hidden />
                  Copertina
                </span>
              ) : i >= MASSIMO_SLIDE ? (
                <small>Prossimo post</small>
              ) : (
                <b>{i + 1}</b>
              )}
              <span>
                <Tondo
                  icona={ArrowLeft}
                  nome={`Sposta prima la slide ${i + 1}`}
                  disabled={i === 0}
                  onClick={() => sposta(i, i - 1)}
                />
                <Tondo
                  icona={ArrowRight}
                  nome={`Sposta dopo la slide ${i + 1}`}
                  disabled={i === slide.length - 1}
                  onClick={() => sposta(i, i + 1)}
                />
              </span>
            </Ordinabile>
          ))}
          <CartaVuota icona={Plus} titolo="Aggiungi" dice="dai messaggi nuovi" onClick={onAggiungi} />
        </div>
      </Ordinabili>
      <Avanti>
        <Bottone tipo="pieno" grande icona={Type} onClick={() => onRitocca()}>
          Ritocca i testi
        </Bottone>
      </Avanti>
    </>
  );
}
