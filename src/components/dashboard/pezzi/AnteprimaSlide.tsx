/*
 * Come viene un messaggio sulla slide, prima di sceglierlo: se ci sta, e che
 * effetto fa. E' la stessa tela che poi si scarica.
 */
import { useCallback, useEffect, useState } from "react";
import "../../../studio/caratteri.css";
import Tela from "../../../studio/Tela";
import { spottedCarosello } from "../../../studio/modelli/spotted-carosello";
import { valoriDi, type ConSlide } from "../../../flusso/slide";

export default function AnteprimaSlide({ m, larghezza }: { m: ConSlide; larghezza: number }) {
  const [stretto, setStretto] = useState(false);
  useEffect(() => setStretto(false), [m.id]);
  const segnala = useCallback((campo: string, entra: boolean) => {
    if (campo === "messaggio") setStretto(!entra);
  }, []);
  return (
    <figure style={{ width: larghezza }}>
      <div className="rounded-lg overflow-hidden border border-gray-200 dark:border-gray-700">
        <Tela key={m.id} modello={spottedCarosello} valori={valoriDi(m)} variante="crema" larghezza={larghezza} onNonEntra={segnala} />
      </div>
      <figcaption className="mt-2 text-[12px] text-gray-600 dark:text-gray-400">
        {stretto ? (
          <span className="font-semibold text-amber-800 dark:text-amber-300">Il testo non ci sta: si accorcia nello Studio.</span>
        ) : (
          "Come viene la slide"
        )}
      </figcaption>
    </figure>
  );
}
