/*
 * Dalla tela al file.
 *
 * La tela grande (1080 di larghezza) si disegna fuori schermo solo quando si
 * scarica, una per volta: prima erano venti, sempre montate, e un telefono le
 * pagava anche mentre si scriveva. Si cattura quando caratteri e immagini sono
 * davvero arrivati, o il file esce coi buchi.
 *
 * Sul telefono venti scaricamenti sono venti domande: li' le immagini si danno
 * tutte insieme al foglio di condivisione, che le mette nelle foto.
 */
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AnimatePresence } from "motion/react";
import Tela from "../../../studio/Tela";
import { FORMATI, type Modello, type Valori } from "../../../studio/tipi";
import { catturaSicura, nomeFile, scarica } from "../../../studio/esporta";
import { dataUrlToBlob } from "../../../utils/download";
import Finestra from "../pezzi/Finestra";
import { quanti } from "../pezzi/parole";
import { BORDATO, PIENO } from "../pezzi/stili";
import { useStrumenti } from "../pezzi/strumenti";

export interface DaFare {
  valori: Valori;
  /** La posizione nel carosello, contando da zero. */
  indice: number;
}

const attendi = async (nodo: HTMLElement) => {
  await document.fonts?.ready;
  await Promise.all(
    [...nodo.querySelectorAll("img")].map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))))),
  );
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
};
const daTelefono = () => window.matchMedia("(pointer: coarse)").matches;

export function useImmagini(modello: Modello, variante: string, base: string) {
  const { avvisa } = useStrumenti();
  const [disegno, setDisegno] = useState<DaFare | null>(null);
  const [avanzamento, setAvanzamento] = useState<string | null>(null);
  const [pronte, setPronte] = useState<{ file: File[]; fatto: () => void } | null>(null);
  const nodo = useRef<HTMLDivElement>(null);
  const inCorso = useRef(false);

  /** `fatto` parte solo quando i file sono davvero in mano a chi li ha chiesti. */
  const crea = async (cose: DaFare[], fatto: () => void) => {
    if (inCorso.current) return;
    inCorso.current = true;
    const file: { url: string; nome: string }[] = [];
    try {
      for (const [i, c] of cose.entries()) {
        flushSync(() => {
          setAvanzamento(cose.length > 1 ? `Slide ${i + 1} di ${cose.length}…` : "Creo l'immagine…");
          setDisegno(c);
        });
        await attendi(nodo.current!);
        file.push({ url: await catturaSicura(nodo.current!, modello), nome: nomeFile(base, modello.multiplo ? c.indice : undefined) });
      }
      const veri = file.map((f) => new File([dataUrlToBlob(f.url)], f.nome, { type: "image/png" }));
      if (daTelefono() && navigator.canShare?.({ files: veri })) setPronte({ file: veri, fatto });
      else {
        for (const f of file) {
          scarica(f.url, f.nome);
          // Il browser scarta gli scaricamenti che partono tutti insieme.
          if (file.length > 1) await new Promise((r) => setTimeout(r, 120));
        }
        avvisa(file.length === 1 ? "Immagine scaricata" : `${file.length} immagini scaricate`, "ok");
        fatto();
      }
    } catch (e) {
      console.error("Immagine non creata", e);
      avvisa("Non sono riuscito a creare l'immagine. Riprova.", "error");
    } finally {
      inCorso.current = false;
      setDisegno(null);
      setAvanzamento(null);
    }
  };

  const condividi = async () => {
    if (!pronte) return;
    try {
      await navigator.share({ files: pronte.file });
      pronte.fatto();
      setPronte(null);
    } catch (e) {
      // Chiudere il foglio non e' un errore: le immagini restano pronte.
      if ((e as Error).name !== "AbortError") avvisa("Il telefono non mi lascia condividere. Scaricale come file.", "error");
    }
  };

  const fuoriScena = (
    <>
      {disegno && (
        <div aria-hidden style={{ position: "fixed", left: "-20000px", top: 0, pointerEvents: "none" }}>
          <Tela modello={modello} valori={disegno.valori} indice={disegno.indice} variante={variante} larghezza={(FORMATI[modello.formato] ?? FORMATI.storia).larghezza} tela={nodo} />
        </div>
      )}
      <AnimatePresence>
        {pronte && (
          <Finestra
            nome="Immagini pronte"
            onChiudi={() => setPronte(null)}
            sfondo="fixed inset-0 z-[999] bg-gray-900/60 flex items-end sm:items-center justify-center sm:p-4"
            className="w-full sm:max-w-md bg-white dark:bg-gray-800 rounded-t-2xl sm:rounded-2xl border border-gray-200 dark:border-gray-700 shadow-xl p-6"
          >
            <h2 className="text-[19px] font-bold text-gray-900 dark:text-gray-50">
              {pronte.file.length === 1 ? "Immagine pronta" : `${pronte.file.length} immagini pronte`}
            </h2>
            <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
              Nel foglio che si apre scegli «Salva {quanti(pronte.file.length, "immagine", "immagini")}» per averle nelle foto, o passale a Instagram.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button type="button" data-fuoco="" onClick={condividi} className={PIENO}>
                {pronte.file.length === 1 ? "Salva o condividi" : "Salvale o condividile"}
              </button>
              <button
                type="button"
                onClick={() => {
                  pronte.file.forEach((f) => scarica(URL.createObjectURL(f), f.name));
                  pronte.fatto();
                  setPronte(null);
                }}
                className={BORDATO}
              >
                Scarica come file
              </button>
            </div>
          </Finestra>
        )}
      </AnimatePresence>
    </>
  );
  return { crea, avanzamento, fuoriScena };
}
