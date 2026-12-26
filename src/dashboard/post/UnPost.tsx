/* Un post, in tre tappe: le slide in ordine, i testi, l'uscita. */
import { useEffect, useMemo, useState } from "react";
import { closestCenter, DndContext, KeyboardSensor, MouseSensor, TouchSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, Check, CircleCheck, Download, Images, LayoutGrid, Link2, Plus, RotateCcw, Send, Star, Type, Undo2, UserRound, type LucideIcon } from "lucide-react";
import { Attesa, Bottone, Nota, Tondo, Vuoto } from "../../ds";
import { ateneoDi, comEra, MASSIMO_SLIDE, posizioni } from "../../flusso/messaggi";
import type { Messaggio } from "../../flusso/persone";
import { scriviRitocchi } from "../../flusso/scrivi";
import { spottedCarosello } from "../../studio/modelli/spotted-carosello";
import type { Valori } from "../../studio/tipi";
import { useDati } from "../comune/contesto";
import { nomeAteneo, quando, quanti } from "../comune/parole";
import { Testata } from "../comune/Pezzi";
import { Slide } from "../comune/Slide";
import { useStrumenti } from "../comune/strumenti";
import LinkInstagram from "./LinkInstagram";
import Ritocca from "./Ritocca";
import { usePostFatti } from "./usePostFatti";
import { useTestiSlide } from "./useTestiSlide";

export type Passo = "slide" | "ritocca" | "pubblica";
export const TAPPE: { id: Passo; nome: string; icona: LucideIcon }[] = [
  { id: "slide", nome: "Slide", icona: LayoutGrid },
  { id: "ritocca", nome: "Ritocca", icona: Type },
  { id: "pubblica", nome: "Pubblica", icona: Send },
];

export default function UnPost({ ateneo, passo: chiesto }: { ateneo: string; passo: Passo | null }) {
  const { post, caricamento, vai, passa, colori, apri } = useDati();
  const { avvisa } = useStrumenti();
  const fatti = usePostFatti();
  const p = post.find((x) => x.tipo === "carosello" && x.ateneo === ateneo);
  const tutte = useMemo(() => (p ? [...p.slide, ...p.attesa] : []), [p]);
  // L'ordine appena cambiato si vede subito; il database arriva dopo.
  const [ordine, setOrdine] = useState<string[] | null>(null);
  const firma = tutte.map((m) => m.id).join();
  useEffect(() => setOrdine(null), [firma]);
  const slide = useMemo(() => (ordine ? ordine.flatMap((id) => tutte.find((m) => m.id === id) ?? []) : tutte), [ordine, tutte]);
  const testi = useTestiSlide(slide);
  const [quale, setQuale] = useState<string | null>(null);
  const [link, setLink] = useState(false);

  const passo = chiesto ?? (p?.tappa === "pronto" ? "pubblica" : "slide");
  const id = ateneo || "-";
  const al = (x: Passo) => vai({ posto: "post", resto: [id, x] }, true);
  const indietro = { nome: "Torna ai post", fai: () => vai({ posto: "post" }) };
  const aggiungi = () => vai({ posto: "messages", resto: ["uno"] });

  if (caricamento) return <div className="pagina"><Testata titolo={nomeAteneo(ateneo)} indietro={indietro} /><Attesa righe={2} alta={240} dice="Caricamento del post…" /></div>;
  if (!p)
    return (
      <div className="pagina">
        <Testata titolo={nomeAteneo(ateneo)} indietro={indietro} />
        <Vuoto icona={Images} titolo="Il post è vuoto" azioni={<Bottone icona={Plus} tipo="pieno" onClick={aggiungi}>Scegli i messaggi</Bottone>}>I messaggi che tieni compaiono qui.</Vuoto>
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
  const ids = slide.map((m) => m.id);
  const sposta = (i: number, j: number) => void scriviOrdine(arrayMove(ids, i, j));
  const inCopertina = async (m: Messaggio) => {
    const prima = slide.map((x) => ({ id: x.id, dati: comEra(x) }));
    if (await scriviOrdine([m.id, ...ids.filter((x) => x !== m.id)])) avvisa("È la nuova copertina", "ok", { label: "Annulla", run: () => void scriviRitocchi(prima) }, "ordine");
  };
  const valori = (m: Messaggio): Valori => testi.valori(m);
  const variante = colori.coloreDi(ateneo);
  const scaricate = p.slide.length - p.daScaricare;
  const ultimo = p.slide.find((m) => m.downloadedAt)?.downloadedAt as Date | undefined;
  const occupato = fatti.occupato(p.id);
  const qui = Math.max(0, slide.findIndex((m) => m.id === quale));

  return (
    <div className="pagina un-post-pagina">
      <Testata titolo={nomeAteneo(ateneo)} sotto={`${p.slide.length} di ${MASSIMO_SLIDE} slide${p.attesa.length ? `, e ${p.attesa.length} per il prossimo post` : ""}`} indietro={indietro} />
      <ol className="passi">
        {TAPPE.map((t, k) => {
          const ora = TAPPE.findIndex((x) => x.id === passo);
          return (
            <li key={t.id}>
              <button type="button" aria-current={t.id === passo ? "step" : undefined} className={k < ora ? "fatto" : ""} onClick={() => al(t.id)}>
                <span>{k < ora ? <Check size={20} aria-hidden /> : <t.icona size={20} aria-hidden />}</span>{t.nome}
              </button>
            </li>
          );
        })}
      </ol>
      {passo === "slide" && (
        <>
          <Ordinabili ids={ids} onOrdine={(o) => void scriviOrdine(o)}>
            <div className="griglia-slide">
              {slide.map((m, i) => (
                <Ordinabile key={m.id} id={m.id} className={i >= MASSIMO_SLIDE ? "dopo" : ""} nome={`Ritocca la slide ${i + 1}`} onTocca={() => { setQuale(m.id); al("ritocca"); }} slide={<Slide modello={spottedCarosello} valori={valori(m)} variante={variante} indice={i} />}>
                  {i === 0 ? <span className="copertina-segno"><Star size={16} fill="currentColor" aria-hidden />Copertina</span> : i >= MASSIMO_SLIDE ? <small>Prossimo post</small> : <b>{i + 1}</b>}
                  <span>
                    <Tondo icona={ArrowLeft} nome={`Sposta prima la slide ${i + 1}`} disabled={i === 0} onClick={() => sposta(i, i - 1)} />
                    <Tondo icona={ArrowRight} nome={`Sposta dopo la slide ${i + 1}`} disabled={i === slide.length - 1} onClick={() => sposta(i, i + 1)} />
                  </span>
                </Ordinabile>
              ))}
              <button type="button" className="copertina altra" onClick={aggiungi}><span><Plus size={28} aria-hidden /></span><b>Aggiungi</b><small>dai messaggi nuovi</small></button>
            </div>
          </Ordinabili>
          <div className="avanti"><Bottone tipo="pieno" grande icona={Type} onClick={() => al("ritocca")}>Ritocca i testi</Bottone></div>
        </>
      )}
      {passo === "ritocca" && (
        <>
          <Ritocca
            modello={spottedCarosello}
            variante={variante}
            onVariante={(v) => colori.cambia(ateneo, v)}
            slide={slide.map((m) => ({ chiave: m.id, valori: valori(m) }))}
            qui={qui}
            onQui={(i) => setQuale(ids[i] ?? null)}
            onCampo={(k, c, v) => testi.cambia(k, c, v)}
            solo={["quando", "dove", "messaggio"]}
          >
            {(i) => {
              const m = slide[i]!;
              return (
                <>
                  {testi.corretto(m) && (
                    <>
                      <Nota>Cambia solo la slide: il messaggio ricevuto resta com'è.</Nota>
                      <Bottone icona={RotateCcw} onClick={() => testi.ripristina(m)}>Ripristina il testo originale</Bottone>
                    </>
                  )}
                  {i > 0 && <Bottone icona={Star} onClick={() => void inCopertina(m)}>Usa come copertina</Bottone>}
                  <Bottone icona={UserRound} onClick={() => apri({ m: m.id })}>Vedi il messaggio</Bottone>
                  <Bottone icona={Undo2} onClick={() => void passa([m], "nuovo", { detto: "Slide tolta. Il messaggio torna fra i nuovi." })}>Togli dal post</Bottone>
                </>
              );
            }}
          </Ritocca>
          <div className="avanti"><Bottone tipo="pieno" grande icona={Send} onClick={() => al("pubblica")}>Scarica e pubblica</Bottone></div>
        </>
      )}
      {passo === "pubblica" && (
        <div className="pubblica">
          <div className="ventaglio" aria-hidden>{p.slide.slice(0, 3).reverse().map((m) => <div key={m.id}><Slide modello={spottedCarosello} valori={valori(m)} variante={variante} indice={p.slide.indexOf(m)} /></div>)}</div>
          <ol>
            <li className={p.tappa === "pronto" ? "fatto" : ""}>
              <span>{p.tappa === "pronto" ? <Check size={20} aria-hidden /> : 1}</span>
              <div>
                <h3>Scarica le immagini</h3>
                <p>{p.tappa === "pronto" ? `${quanti(p.slide.length, "slide scaricata", "slide scaricate")}, ${quando(ultimo)}.` : scaricate ? `Hai aggiunto ${quanti(p.daScaricare, "slide", "slide")}. Scarica di nuovo tutto il post: la numerazione è cambiata.` : `${quanti(p.slide.length, "slide", "slide")}, già nell'ordine giusto.`}</p>
                <Bottone tipo={p.tappa === "pronto" ? "tenue" : "pieno"} icona={Download} occupato={!!occupato} onClick={() => void fatti.scarica(p, valori)}>{occupato ?? (p.tappa === "pronto" ? "Scarica di nuovo" : p.slide.length === 1 ? "Scarica la slide" : `Scarica ${p.slide.length} slide`)}</Bottone>
              </div>
            </li>
            <li>
              <span>2</span>
              <div>
                <h3>Caricale su Instagram</h3>
                <p>Carica le immagini dall'app di Instagram. Se fai anche una storia, aggiungi questo link.</p>
                <Bottone icona={Link2} onClick={() => setLink(true)}>Link per la storia</Bottone>
              </div>
            </li>
            <li>
              <span>3</span>
              <div>
                <h3>Segna il post come pubblicato</h3>
                <p>Fallo dopo averlo caricato su Instagram: i messaggi passano fra i pubblicati.</p>
                <Bottone tipo={p.tappa === "pronto" ? "pieno" : "tenue"} icona={CircleCheck} disabled={!scaricate} onClick={() => void fatti.pubblica(p).then((si) => si && vai({ posto: "post" }))}>Segna come pubblicato</Bottone>
              </div>
            </li>
          </ol>
        </div>
      )}
      {fatti.fuoriScena}
      {link && <LinkInstagram zona={slide.find((m) => ateneoDi(m))} onChiudi={() => setLink(false)} />}
    </div>
  );
}

/** Una griglia che si riordina col mouse, tenendo premuto, o da tastiera. */
export function Ordinabili({ ids, onOrdine, children }: { ids: string[]; onOrdine: (ids: string[]) => void; children: React.ReactNode }) {
  const sensori = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }), useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  return (
    <DndContext
      sensors={sensori}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => over && active.id !== over.id && onOrdine(arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))))}
      accessibility={{ screenReaderInstructions: { draggable: "Premi Spazio per prendere la slide, le frecce per spostarla, di nuovo Spazio per lasciarla." } }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>{children}</SortableContext>
    </DndContext>
  );
}
export function Ordinabile({ id, nome, onTocca, slide, className = "", children }: { id: string; nome: string; onTocca: () => void; slide: React.ReactNode; className?: string; children?: React.ReactNode }) {
  const { setNodeRef, setActivatorNodeRef, listeners, attributes, transform, transition, isDragging } = useSortable({ id });
  return (
    <figure ref={setNodeRef} data-slide={id} className={`${className} ${isDragging ? "in-viaggio" : ""}`} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button ref={setActivatorNodeRef} type="button" {...listeners} aria-describedby={attributes["aria-describedby"]} aria-roledescription="slide che si può spostare" className="si-porta" aria-label={nome} onClick={onTocca}
        onKeyDown={(e) => { if (e.key !== "Enter") listeners?.onKeyDown?.(e); }}>{slide}</button>
      <figcaption>{children}</figcaption>
    </figure>
  );
}
