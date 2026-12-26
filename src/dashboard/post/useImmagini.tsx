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
import { Download, Share } from "lucide-react";
import Tela from "../../studio/Tela";
import { FORMATI, type Modello, type Valori } from "../../studio/tipi";
import { catturaSicura, nomeFile, scarica } from "../../studio/esporta";
import { dataUrlToBlob } from "../../studio/download";
import { Bottone, Domanda } from "../../componenti";
import { quanti } from "../comune/parole";
import { useStrumenti } from "../comune/strumenti";

interface DaFare {
  valori: Valori;
  /** La posizione nel carosello, contando da zero. */
  indice: number;
}

const attendi = async (nodo: HTMLElement) => {
  await document.fonts?.ready;
  await Promise.all(
    [...nodo.querySelectorAll("img")].map((i) =>
      i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))),
    ),
  );
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
};
const daTelefono = () => window.matchMedia("(pointer: coarse)").matches;

interface Lavoro {
  /** Di chi sono: il pulsante che le ha chieste mostra a che punto e'. */
  chi: string;
  modello: Modello;
  variante: string;
  /** L'inizio del nome dei file. */
  base: string;
  cose: DaFare[];
}

export function useImmagini() {
  const { avvisa } = useStrumenti();
  const [disegno, setDisegno] = useState<(DaFare & Pick<Lavoro, "modello" | "variante">) | null>(null);
  const [avanzamento, setAvanzamento] = useState<{ chi: string; testo: string } | null>(null);
  const [pronte, setPronte] = useState<{ file: File[]; fatto: () => void } | null>(null);
  const nodo = useRef<HTMLDivElement>(null);
  const inCorso = useRef(false);

  /** `fatto` parte solo quando i file sono davvero in mano a chi li ha chiesti. */
  const crea = async ({ chi, modello, variante, base, cose }: Lavoro, fatto: () => void) => {
    if (inCorso.current || !cose.length) return;
    inCorso.current = true;
    const file: { url: string; nome: string }[] = [];
    try {
      for (const [i, c] of cose.entries()) {
        flushSync(() => {
          setAvanzamento({
            chi,
            testo: cose.length > 1 ? `Slide ${i + 1} di ${cose.length}…` : "Creazione dell'immagine…",
          });
          setDisegno({ ...c, modello, variante });
        });
        await attendi(nodo.current!);
        file.push({
          url: await catturaSicura(nodo.current!, modello),
          nome: nomeFile(base, modello.multiplo ? c.indice : undefined),
        });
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
      avvisa("Impossibile creare l'immagine. Riprova.", "error");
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
      if ((e as Error).name !== "AbortError")
        avvisa("Il telefono ha bloccato la condivisione. Scarica le immagini come file.", "error");
    }
  };

  const fuoriScena = (
    <>
      {disegno && (
        <div aria-hidden style={{ position: "fixed", left: "-20000px", top: 0, pointerEvents: "none" }}>
          <Tela
            modello={disegno.modello}
            valori={disegno.valori}
            indice={disegno.indice}
            variante={disegno.variante}
            larghezza={(FORMATI[disegno.modello.formato] ?? FORMATI.storia).larghezza}
            tela={nodo}
          />
        </div>
      )}
      {pronte && (
        <Domanda
          titolo={pronte.file.length === 1 ? "Immagine pronta" : `${pronte.file.length} immagini pronte`}
          dice={`Dopo aver premuto, scegli «Salva ${quanti(pronte.file.length, "immagine", "immagini")}» oppure Instagram.`}
          onChiudi={() => setPronte(null)}
          piede={
            <>
              <Bottone
                icona={Download}
                onClick={() => {
                  pronte.file.forEach((f) => scarica(URL.createObjectURL(f), f.name));
                  pronte.fatto();
                  setPronte(null);
                }}
              >
                Scarica come file
              </Bottone>
              <Bottone tipo="pieno" icona={Share} onClick={() => void condividi()}>
                Salva nelle foto
              </Bottone>
            </>
          }
        />
      )}
    </>
  );
  return {
    crea,
    avanzamento,
    occupato: (chi: string) => (avanzamento?.chi === chi ? avanzamento.testo : null),
    fuoriScena,
  };
}
