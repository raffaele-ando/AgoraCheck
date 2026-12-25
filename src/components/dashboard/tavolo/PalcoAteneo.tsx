/*
 * Il carosello di un ateneo: i messaggi scelti, piu' quello che si sta
 * leggendo, gia' messo sulla slide per vedere come verrebbe.
 *
 * Scaricate le immagini il lavoro non e' finito: manca pubblicarle, altrove e
 * piu' tardi. «Segna pubblicate» resta finche' non lo si fa, su qualunque
 * dispositivo, perche' il segno sta sui messaggi e non sulla pagina.
 */
import type { ConSlide } from "../../../flusso/slide";
import { comEra, posizioni, pubblica, rimettiFraINuovi, scaricato, TOGLI } from "../../../flusso/messaggi";
import { scriviRitocchi } from "../../../flusso/scrivi";
import { spottedCarosello } from "../../../studio/modelli/spotted-carosello";
import { dataBreve, nomeAteneo, quanti } from "../pezzi/parole";
import { useStrumenti } from "../pezzi/strumenti";
import { useTestiSlide } from "../studio/useTestiSlide";
import LinkInstagram from "../pezzi/LinkInstagram";
import Palco, { type PalcoProps } from "./Palco";

type DaFuori = Pick<PalcoProps, "titolo" | "comandi" | "pieno" | "onChiudi" | "variante" | "onVariante" | "vuoto" | "coda">;

export default function PalcoAteneo({
  ateneo,
  slide,
  anteprima,
  chiSono,
  onMessaggio,
  ...p
}: DaFuori & {
  ateneo: string;
  slide: ConSlide[];
  anteprima: ConSlide | null;
  chiSono: string;
  onMessaggio: (id: string) => void;
}) {
  const { avvisa } = useStrumenti();
  const testi = useTestiSlide(anteprima ? [...slide, anteprima] : slide);
  const pronte = slide.filter((m) => m.downloadedAt);
  const trova = (id: string) => slide.find((m) => m.id === id) ?? (anteprima?.id === id ? anteprima : undefined);

  const annulla = (presi: ConSlide[]) => ({
    label: "Annulla",
    run: async () => {
      const { falliti } = await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: comEra(m) })));
      if (falliti) avvisa("Non sono riuscito ad annullare.", "error");
    },
  });
  const segnaPubblicate = async () => {
    const { falliti } = await scriviRitocchi(pronte.map((m) => ({ id: m.id, dati: pubblica(chiSono, "carosello") })));
    if (falliti) return avvisa("Non sono riuscito a salvare. Riprova.", "error");
    avvisa(quanti(pronte.length, "messaggio segnato pubblicato", "messaggi segnati pubblicati"), "ok", annulla(pronte));
  };
  const dopo = slide.length - pronte.length;

  return (
    <Palco
      {...p}
      base={ateneo ? nomeAteneo(ateneo) : "carosello"}
      modello={spottedCarosello}
      slide={slide.map((m) => ({ chiave: m.id, valori: testi.valori(m), scaricata: !!m.downloadedAt }))}
      anteprima={anteprima && { chiave: anteprima.id, valori: testi.valori(anteprima) }}
      onCampo={testi.cambia}
      onOrdine={async (o) => {
        const { falliti } = await scriviRitocchi(posizioni(slide, o));
        if (falliti) avvisa("Non sono riuscito a salvare l'ordine. Riprova.", "error");
      }}
      onRimuovi={async (id) => {
        const m = slide.find((x) => x.id === id);
        if (!m) return;
        const { falliti } = await scriviRitocchi([{ id, dati: rimettiFraINuovi() }]);
        if (falliti) return avvisa("Non sono riuscito a rimuoverla. Riprova.", "error");
        avvisa("Rimossa: il messaggio è di nuovo fra i nuovi", "ok", annulla([m]));
      }}
      parole={(id) => {
        const m = trova(id);
        return m
          ? [
              ...(testi.corretto(m) ? [{ testo: "Ripristina il testo", fai: () => testi.ripristina(m) }] : []),
              ...(m !== anteprima ? [{ testo: "Vedi il messaggio", fai: () => onMessaggio(id) }] : []),
            ]
          : [];
      }}
      onScaricate={(ids) => {
        const quando = new Date();
        // Chi era stata scaricata e adesso e' oltre la ventesima non esce piu'.
        const fuori = pronte.filter((m) => !ids.includes(m.id));
        void scriviRitocchi([...ids.map((id) => ({ id, dati: scaricato(quando) })), ...fuori.map((m) => ({ id: m.id, dati: { downloadedAt: TOGLI } }))]);
      }}
      pronte={
        pronte.length
          ? {
              testo: `${quanti(pronte.length, "scaricata", "scaricate")} il ${dataBreve(pronte[0].downloadedAt)}${dopo > 0 ? `, ${quanti(dopo, "aggiunta", "aggiunte")} dopo` : ""}`,
              gesto: pronte.length === 1 ? "Segna pubblicata" : "Segna pubblicate",
              fai: segnaPubblicate,
              link: <LinkInstagram zona={slide[0]} />,
            }
          : null
      }
    />
  );
}
