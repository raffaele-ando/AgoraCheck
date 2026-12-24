/*
 * Una storia fatta da un messaggio: lo spotted, il sondaggio, o com'e' finita.
 * Lo stesso editor del carosello, gia' compilato.
 */
import type { ConSlide } from "../../../flusso/slide";
import { comEra, pubblica, scaricato, statoDi, tipoDi } from "../../../flusso/messaggi";
import { scriviRitocchi } from "../../../flusso/scrivi";
import { modelloPerId } from "../../../studio/modelli";
import { dataBreve, nomeAteneo, quanti } from "../pezzi/parole";
import { useStrumenti } from "../pezzi/strumenti";
import { ateneoDi } from "../../../flusso/messaggi";
import { Fascia } from "./CaroselloAteneo";
import Editor from "./Editor";
import { useTestiSlide } from "./useTestiSlide";

export default function StoriaMessaggio({
  m,
  risultati,
  chiSono,
  variante,
  onVariante,
  onIndietro,
  onMessaggio,
  onCambia,
}: {
  m: ConSlide;
  /** Com'e' finita, invece di com'e' cominciata. */
  risultati: boolean;
  chiSono: string;
  variante: string;
  onVariante: (v: string) => void;
  onIndietro: () => void;
  onMessaggio: (id: string) => void;
  onCambia: () => void;
}) {
  const { avvisa } = useStrumenti();
  const testi = useTestiSlide([m]);
  const sondaggio = tipoDi(m) === "sondaggio";
  const modello = modelloPerId(sondaggio ? (risultati ? "risultati-sondaggio" : "sondaggio") : risultati ? "risultati" : "spotted-storia")!;
  const stato = statoDi(m);
  // Uno spotted scelto esce nel carosello: la storia lo annuncia e basta.
  const siSegna = !risultati && (stato === "nuovo" || stato === "archiviato" || (stato === "scelto" && sondaggio));

  const segna = async () => {
    const { falliti } = await scriviRitocchi([{ id: m.id, dati: pubblica(chiSono, "storia") }]);
    if (falliti) return avvisa("Non sono riuscito a salvare. Riprova.", "error");
    avvisa("Segnato pubblicato", "ok", {
      label: "Annulla",
      run: async () => {
        if ((await scriviRitocchi([{ id: m.id, dati: comEra(m) }])).falliti) avvisa("Non sono riuscito ad annullare.", "error");
      },
    });
    onIndietro();
  };

  return (
    <Editor
      key={modello.id}
      titolo={sondaggio ? (risultati ? "Risultati del sondaggio" : "Storia sondaggio") : risultati ? "Storia dei risultati" : "Storia spotted"}
      base={`${nomeAteneo(ateneoDi(m))} ${modello.id}`}
      onIndietro={onIndietro}
      modello={modello}
      variante={variante}
      onVariante={onVariante}
      slide={[
        {
          chiave: m.id,
          valori: testi.valori(m),
          nota: (
            <span className="flex flex-wrap gap-x-4">
              {[
                ["Vedi il messaggio", () => onMessaggio(m.id)] as const,
                ...(testi.corretto(m) ? [["Ripristina il testo originale", () => testi.ripristina(m)] as const] : []),
                [risultati ? (sondaggio ? "Fai la storia del sondaggio" : "Fai la storia dello spotted") : "Fai la storia dei risultati", onCambia] as const,
              ].map(([t, f]) => (
                <button key={t} type="button" onClick={f} className="min-h-11 md:min-h-8 pointer-coarse:min-h-11 font-semibold text-gray-700 dark:text-gray-300 hover:underline">
                  {t}
                </button>
              ))}
            </span>
          ),
        },
      ]}
      onCampo={testi.cambia}
      onScaricate={siSegna ? () => void scriviRitocchi([{ id: m.id, dati: scaricato() }]) : undefined}
      fascia={
        siSegna && m.downloadedAt ? (
          <Fascia testo={`${quanti(1, "storia", "storie").replace(/^\d+ s/, "S")} scaricata il ${dataBreve(m.downloadedAt)}.`} seguito="Quando è online:" azione="Segna pubblicato" onAzione={segna} zona={m} />
        ) : undefined
      }
    />
  );
}
