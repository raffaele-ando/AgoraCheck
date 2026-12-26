/* Una slide vera, larga quanto lo spazio che trova. */
import { useEffect, useRef, useState } from "react";
import "../../studio/caratteri.css";
import { spottedCarosello } from "../../studio/modelli/spotted-carosello";
import Tela from "../../studio/Tela";
import { FORMATI, type Modello, type Valori } from "../../studio/tipi";
import type { Messaggio } from "../../messaggi/persone";
import { ateneoDi, tipoDi } from "../../messaggi/messaggi";
import { valoriDi } from "../../messaggi/slide";
import { sondaggio } from "../../studio/modelli/sondaggio";
import { useDati } from "./contesto";

export function useLarghezza<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [larga, setLarga] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const o = new ResizeObserver(([e]) => setLarga(Math.round(e!.contentRect.width)));
    o.observe(ref.current);
    return () => o.disconnect();
  }, []);
  return [ref, larga] as const;
}
export const proporzione = (m: Modello) => {
  const f = FORMATI[m.formato] ?? FORMATI.storia;
  return `${f.larghezza} / ${f.altezza}`;
};
export function Slide({
  modello,
  valori,
  variante,
  indice = 0,
}: {
  modello: Modello;
  valori: Valori;
  variante: string;
  indice?: number;
}) {
  const [ref, larga] = useLarghezza<HTMLSpanElement>();
  return (
    <span ref={ref} aria-hidden className="slide" style={{ aspectRatio: proporzione(modello) }}>
      {larga > 0 && (
        <Tela modello={modello} valori={valori} variante={variante} larghezza={larga} indice={Math.min(indice, 19)} />
      )}
    </span>
  );
}
/** Un messaggio com'e' sulla sua slide. */
export function SlideDi({ m, indice }: { m: Messaggio; indice?: number }) {
  const { colori } = useDati();
  return (
    <Slide
      modello={tipoDi(m) === "sondaggio" ? sondaggio : spottedCarosello}
      valori={valoriDi(m)}
      variante={colori.coloreDi(ateneoDi(m))}
      indice={indice}
    />
  );
}
