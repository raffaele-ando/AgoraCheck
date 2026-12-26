/* Un messaggio in un elenco: chi, cosa, quando e dove, e le due decisioni. */
import { memo } from "react";
import { Check, X } from "lucide-react";
import { Bottone, Segno } from "../../componenti";
import { statoDi } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import { useDati } from "../comune/contesto";
import { statoVisto } from "../comune/parole";
import { ChiScrive, Dettagli, Dove } from "../comune/DelMessaggio";

export const Carta = memo(function Carta({
  m,
  scelto,
  onScegli,
  conStato,
}: {
  m: Messaggio;
  /** `undefined` quando non si sta selezionando. */ scelto?: boolean;
  onScegli?: (id: string) => void;
  /** Dice lo stato: serve dove ce ne sono di diversi. */ conStato?: boolean;
}) {
  const { apri, passa, completo } = useDati();
  const seleziona = scelto !== undefined;
  const nuovo = statoDi(m) === "nuovo";
  const tocca = () => (seleziona ? onScegli?.(m.id) : apri({ m: m.id }));
  return (
    <article className={`scheda carta ${scelto ? "presa" : ""}`} data-carta={m.id} onClick={tocca}>
      <div className="testa">
        {seleziona && (
          <span
            role="checkbox"
            tabIndex={0}
            aria-checked={scelto}
            aria-label="Seleziona"
            className="spunta"
            onKeyDown={(e) => {
              if (e.key === " " || e.key === "Enter") {
                e.preventDefault();
                tocca();
              }
            }}
          >
            {scelto && <Check size={16} strokeWidth={3} aria-hidden />}
          </span>
        )}
        <ChiScrive m={m} />
        <Dove m={m} />
      </div>
      <button
        type="button"
        className="testo a-capo"
        aria-label={seleziona ? undefined : `Apri: ${m.lookingFor ?? ""}`}
        onClick={(e) => {
          e.stopPropagation();
          tocca();
        }}
      >
        {m.lookingFor}
      </button>
      <Dettagli m={m} />
      {m.resolution && (
        <p className="nota bene">
          <Check size={20} aria-hidden />
          <span>{m.resolution}</span>
        </p>
      )}
      {!seleziona && nuovo ? (
        <div className="fondo" onClick={(e) => e.stopPropagation()}>
          <Bottone icona={X} largo onClick={() => void passa([m], "archivia")}>
            Scarta
          </Bottone>
          {completo && (
            <Bottone icona={Check} tipo="lieve" largo onClick={() => void passa([m], "scegli")}>
              Tieni
            </Bottone>
          )}
        </div>
      ) : (
        conStato && (
          <div className="fondo">
            <Segno stato={statoVisto(m)} />
          </div>
        )
      )}
    </article>
  );
});
