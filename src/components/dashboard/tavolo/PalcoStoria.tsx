/*
 * Una storia fatta da un messaggio: lo spotted, il sondaggio, o com'e' finita.
 * Sta sullo stesso palco del carosello, gia' compilata.
 */
import type { ConSlide } from "../../../flusso/slide";
import { ateneoDi, comEra, pubblica, scaricato, statoDi, tipoDi } from "../../../flusso/messaggi";
import { scriviRitocchi } from "../../../flusso/scrivi";
import { modelloPerId } from "../../../studio/modelli";
import { dataBreve, nomeAteneo } from "../pezzi/parole";
import LinkInstagram from "../pezzi/LinkInstagram";
import { useStrumenti } from "../pezzi/strumenti";
import { useTestiSlide } from "../studio/useTestiSlide";
import Palco, { type PalcoProps } from "./Palco";
import { NomePalco } from "./NomePalco";

export default function PalcoStoria({
  m,
  risultati,
  chiSono,
  onCambia,
  ...p
}: Pick<PalcoProps, "pieno" | "variante" | "onVariante"> & {
  m: ConSlide;
  /** Com'e' finita, invece di com'e' cominciata. */
  risultati: boolean;
  chiSono: string;
  onChiudi: () => void;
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
    p.onChiudi();
  };
  return (
    <Palco
      key={modello.id}
      {...p}
      titolo={<NomePalco nome={sondaggio ? (risultati ? "Risultati del sondaggio" : "Storia sondaggio") : risultati ? "Storia dei risultati" : "Storia spotted"} />}
      chiudi="Torna al carosello"
      base={`${nomeAteneo(ateneoDi(m))} ${modello.id}`}
      modello={modello}
      slide={[{ chiave: m.id, valori: testi.valori(m) }]}
      onCampo={testi.cambia}
      parole={() => [
        ...(testi.corretto(m) ? [{ testo: "Ripristina il testo", fai: () => testi.ripristina(m) }] : []),
        { testo: risultati ? (sondaggio ? "Fai la storia del sondaggio" : "Fai la storia dello spotted") : "Fai la storia dei risultati", fai: onCambia },
      ]}
      onScaricate={siSegna ? () => void scriviRitocchi([{ id: m.id, dati: scaricato() }]) : undefined}
      pronte={siSegna && m.downloadedAt ? { testo: `Scaricata il ${dataBreve(m.downloadedAt)}`, gesto: "Segna pubblicato", fai: segna, link: <LinkInstagram zona={m} /> } : null}
    />
  );
}
