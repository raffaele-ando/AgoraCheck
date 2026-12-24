/*
 * Il carosello di un ateneo: i messaggi scelti, gia' scritti sulle slide.
 *
 * Scaricate le immagini il lavoro non e' finito: manca pubblicarle, e quello si
 * fa altrove e piu' tardi. La fascia resta finche' non lo si dice, su qualunque
 * dispositivo si riapra, perche' il segno sta sui messaggi e non sulla pagina.
 */
import type { ConSlide } from "../../../flusso/slide";
import { comEra, luogoDi, posizioni, pubblica, rimettiFraINuovi, scaricato } from "../../../flusso/messaggi";
import { scriviRitocchi } from "../../../flusso/scrivi";
import { spottedCarosello } from "../../../studio/modelli/spotted-carosello";
import SceltaAteneo from "../pezzi/SceltaAteneo";
import LinkInstagram from "../pezzi/LinkInstagram";
import { dataBreve, nomeAteneo, quanti } from "../pezzi/parole";
import { PIENO } from "../pezzi/stili";
import { useStrumenti } from "../pezzi/strumenti";
import { IcPubblicato } from "../../ui/AcIcons";
import Editor from "./Editor";
import { useTestiSlide } from "./useTestiSlide";

export default function CaroselloAteneo({
  ateneo,
  slide,
  chiSono,
  variante,
  onVariante,
  onIndietro,
  onMessaggi,
  onMessaggio,
}: {
  ateneo: string;
  slide: ConSlide[];
  chiSono: string;
  variante: string;
  onVariante: (v: string) => void;
  onIndietro: () => void;
  onMessaggi: () => void;
  onMessaggio: (id: string) => void;
}) {
  const { avvisa } = useStrumenti();
  const testi = useTestiSlide(slide);
  const pronte = slide.filter((m) => m.downloadedAt);

  const ordina = async (ordine: string[]) => {
    const { falliti } = await scriviRitocchi(posizioni(slide, ordine));
    if (falliti) avvisa("Non sono riuscito a salvare l'ordine. Riprova.", "error");
  };
  const annulla = (presi: ConSlide[]) => ({
    label: "Annulla",
    run: async () => {
      const { falliti } = await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: comEra(m) })));
      if (falliti) avvisa("Non sono riuscito ad annullare.", "error");
    },
  });
  const rimuovi = async (id: string) => {
    const m = slide.find((x) => x.id === id);
    if (!m) return;
    const { falliti } = await scriviRitocchi([{ id, dati: rimettiFraINuovi() }]);
    if (falliti) return avvisa("Non sono riuscito a rimuoverla. Riprova.", "error");
    avvisa("Rimossa: il messaggio è di nuovo fra i nuovi", "ok", annulla([m]));
    if (slide.length === 1) onIndietro();
  };
  const segnaScaricate = async (ids: string[]) => {
    const quando = new Date();
    // Chi era stata scaricata e adesso e' oltre la ventesima non esce piu'.
    const fuori = pronte.filter((m) => !ids.includes(m.id));
    await scriviRitocchi([
      ...ids.map((id) => ({ id, dati: scaricato(quando) })),
      ...fuori.map((m) => ({ id: m.id, dati: { downloadedAt: comEra({ id: "" }).downloadedAt } })),
    ]);
  };
  const segnaPubblicate = async () => {
    const { falliti } = await scriviRitocchi(pronte.map((m) => ({ id: m.id, dati: pubblica(chiSono, "carosello") })));
    if (falliti) return avvisa("Non sono riuscito a salvare. Riprova.", "error");
    avvisa(quanti(pronte.length, "messaggio segnato pubblicato", "messaggi segnati pubblicati"), "ok", annulla(pronte));
    if (pronte.length === slide.length) onIndietro();
  };

  return (
    <Editor
      titolo={ateneo ? `Carosello ${nomeAteneo(ateneo)}` : "Senza ateneo"}
      base={ateneo ? nomeAteneo(ateneo) : "carosello"}
      onIndietro={onIndietro}
      modello={spottedCarosello}
      variante={variante}
      onVariante={onVariante}
      slide={slide.map((m) => ({
        chiave: m.id,
        valori: testi.valori(m),
        scaricata: !!m.downloadedAt,
        nota: (
          <>
            {!ateneo && (
              <label className="block mb-4">
                <span className="block mb-2 text-[12px] font-semibold text-gray-700 dark:text-gray-300">Ateneo</span>
                <SceltaAteneo valore="" onCambia={(a) => a && scriviRitocchi([{ id: m.id, dati: luogoDi(a) }])} className="w-full" />
              </label>
            )}
            <span className="flex flex-wrap gap-x-4">
              <button type="button" onClick={() => onMessaggio(m.id)} className="min-h-11 md:min-h-8 pointer-coarse:min-h-11 font-semibold text-gray-700 dark:text-gray-300 hover:underline">
                Vedi il messaggio
              </button>
              {testi.corretto(m) && (
                <button type="button" onClick={() => testi.ripristina(m)} className="min-h-11 md:min-h-8 pointer-coarse:min-h-11 font-semibold text-gray-700 dark:text-gray-300 hover:underline">
                  Ripristina il testo originale
                </button>
              )}
            </span>
          </>
        ),
      }))}
      onCampo={testi.cambia}
      onOrdine={ordina}
      onRimuovi={rimuovi}
      onAggiungi={{ testo: "Aggiungi dai messaggi", fai: onMessaggi }}
      onScaricate={segnaScaricate}
      fascia={
        pronte.length > 0 && (
          <Fascia
            testo={`${quanti(pronte.length, "slide scaricata", "slide scaricate")} il ${dataBreve(pronte[0].downloadedAt)}.`}
            seguito="Quando il post è online:"
            azione={quanti(pronte.length, "Segna pubblicata", "Segna pubblicate").replace(/^\d+ /, "")}
            onAzione={segnaPubblicate}
            zona={slide[0]}
          />
        )
      }
    />
  );
}

/** Il passo dopo lo scaricamento. */
export function Fascia({ testo, seguito, azione, onAzione, zona }: { testo: string; seguito?: string; azione?: string; onAzione?: () => void; zona?: ConSlide }) {
  return (
    <div role="status" className="shrink-0 md:mb-4 px-4 py-3 md:rounded-xl border-b md:border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="min-w-0 flex-1 basis-52 text-[13px] text-gray-900 dark:text-gray-100">
        <strong className="font-semibold">{testo}</strong> {seguito}
      </p>
      <div className="flex gap-2 max-md:w-full max-md:[&>button]:flex-1 max-md:[&>button]:px-2">
        <LinkInstagram zona={zona} />
        {azione && (
          <button type="button" onClick={onAzione} className={PIENO}>
            <IcPubblicato className="w-4 h-4" />
            {azione}
          </button>
        )}
      </div>
    </div>
  );
}
