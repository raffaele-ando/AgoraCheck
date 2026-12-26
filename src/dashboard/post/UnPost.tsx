/* Un post, in tre tappe: le slide in ordine, i testi, l'uscita. */
import { useEffect, useMemo, useState } from "react";
import { Check, Images, LayoutGrid, Plus, Send, Type, type LucideIcon } from "lucide-react";
import { Attesa, Bottone, Vuoto } from "../../componenti";
import { comEra, MASSIMO_SLIDE, posizioni } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import { scriviRitocchi } from "../../dati/scrivi";
import { useDati } from "../comune/contesto";
import { nomeAteneo } from "../comune/parole";
import { Testata } from "../comune/Testata";
import { useStrumenti } from "../comune/strumenti";
import TappaPubblica from "./tappe/TappaPubblica";
import TappaRitocca from "./tappe/TappaRitocca";
import TappaSlide from "./tappe/TappaSlide";
import { usePostFatti } from "./usePostFatti";
import { useTestiSlide } from "./useTestiSlide";

export type Passo = "slide" | "ritocca" | "pubblica";
export const TAPPE: { id: Passo; nome: string; icona: LucideIcon }[] = [
  { id: "slide", nome: "Slide", icona: LayoutGrid },
  { id: "ritocca", nome: "Ritocca", icona: Type },
  { id: "pubblica", nome: "Pubblica", icona: Send },
];

export default function UnPost({ ateneo, passo: chiesto }: { ateneo: string; passo: Passo | null }) {
  const { post, caricamento, vai, colori } = useDati();
  const { avvisa } = useStrumenti();
  const fatti = usePostFatti();
  const p = post.find((x) => x.tipo === "carosello" && x.ateneo === ateneo);
  const tutte = useMemo(() => (p ? [...p.slide, ...p.attesa] : []), [p]);
  // L'ordine appena cambiato si vede subito; il database arriva dopo.
  const [ordine, setOrdine] = useState<string[] | null>(null);
  const firma = tutte.map((m) => m.id).join();
  useEffect(() => setOrdine(null), [firma]);
  const slide = useMemo(
    () => (ordine ? ordine.flatMap((id) => tutte.find((m) => m.id === id) ?? []) : tutte),
    [ordine, tutte],
  );
  const testi = useTestiSlide(slide);
  const [quale, setQuale] = useState<string | null>(null);

  const passo = chiesto ?? (p?.tappa === "pronto" ? "pubblica" : "slide");
  const id = ateneo || "-";
  const al = (x: Passo) => vai({ posto: "post", resto: [id, x] }, true);
  const indietro = { nome: "Torna ai post", fai: () => vai({ posto: "post" }) };
  const aggiungi = () => vai({ posto: "messages", resto: ["uno"] });

  if (caricamento)
    return (
      <div className="pagina">
        <Testata titolo={nomeAteneo(ateneo)} indietro={indietro} />
        <Attesa righe={2} alta={240} dice="Caricamento del post…" />
      </div>
    );
  if (!p)
    return (
      <div className="pagina">
        <Testata titolo={nomeAteneo(ateneo)} indietro={indietro} />
        <Vuoto
          icona={Images}
          titolo="Il post è vuoto"
          azioni={
            <Bottone icona={Plus} tipo="pieno" onClick={aggiungi}>
              Scegli i messaggi
            </Bottone>
          }
        >
          I messaggi che tieni compaiono qui.
        </Vuoto>
      </div>
    );

  const scriviOrdine = async (nuovo: string[]) => {
    setOrdine(nuovo);
    if ((await scriviRitocchi(posizioni(slide, nuovo))).falliti) {
      setOrdine(null);
      avvisa("Impossibile salvare l'ordine. Riprova.", "error", undefined, "ordine");
      return false;
    }
    return true;
  };
  const inCopertina = async (m: Messaggio) => {
    const prima = slide.map((x) => ({ id: x.id, dati: comEra(x) }));
    if (await scriviOrdine([m.id, ...slide.map((x) => x.id).filter((x) => x !== m.id)]))
      avvisa("È la nuova copertina", "ok", { label: "Annulla", run: () => void scriviRitocchi(prima) }, "ordine");
  };
  const variante = colori.coloreDi(ateneo);

  return (
    <div className="pagina un-post-pagina">
      <Testata
        titolo={nomeAteneo(ateneo)}
        sotto={`${p.slide.length} di ${MASSIMO_SLIDE} slide${p.attesa.length ? `, e ${p.attesa.length} per il prossimo post` : ""}`}
        indietro={indietro}
      />
      <ol className="passi">
        {TAPPE.map((t, k) => {
          const ora = TAPPE.findIndex((x) => x.id === passo);
          return (
            <li key={t.id}>
              <button
                type="button"
                aria-current={t.id === passo ? "step" : undefined}
                className={k < ora ? "fatto" : ""}
                onClick={() => al(t.id)}
              >
                <span>{k < ora ? <Check size={20} aria-hidden /> : <t.icona size={20} aria-hidden />}</span>
                {t.nome}
              </button>
            </li>
          );
        })}
      </ol>
      {passo === "slide" && (
        <TappaSlide
          slide={slide}
          valori={testi.valori}
          variante={variante}
          onOrdine={(o) => void scriviOrdine(o)}
          onRitocca={(m) => {
            if (m) setQuale(m.id);
            al("ritocca");
          }}
          onAggiungi={aggiungi}
        />
      )}
      {passo === "ritocca" && (
        <TappaRitocca
          ateneo={ateneo}
          slide={slide}
          testi={testi}
          quale={quale}
          onQuale={setQuale}
          onCopertina={(m) => void inCopertina(m)}
          onAvanti={() => al("pubblica")}
        />
      )}
      {passo === "pubblica" && <TappaPubblica p={p} valori={testi.valori} variante={variante} fatti={fatti} />}
      {/* Qui e non nella tappa: cambiando tappa lo scaricamento continua. */}
      {fatti.fuoriScena}
    </div>
  );
}
