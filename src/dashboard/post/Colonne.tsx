import { useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  pointerWithin,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  Archive,
  ArrowRight,
  ChartNoAxesColumn,
  ChartPie,
  CircleCheck,
  Lightbulb,
  Images,
  Megaphone,
  MessagesSquare,
  PartyPopper,
  Smartphone,
  Download,
  Hammer,
  Link2,
  Plus,
  Send,
  type LucideIcon,
} from "lucide-react";
import { Attesa, Avanza, Bottone, Menu } from "../../componenti";
import { MASSIMO_SLIDE } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import type { Post as UnoDeiPost } from "../../messaggi/post";
import { MODELLI } from "../../studio/modelli";
import { useDati } from "../comune/contesto";
import { giorno, nomeAteneo, PAGINE, quanti, USCITE } from "../comune/parole";
import { Testata } from "../comune/Testata";
import { SlideDi } from "../comune/Slide";
import { modelliConBozza } from "./bozze";
import LinkInstagram from "./LinkInstagram";
import { usePostFatti } from "./usePostFatti";

type P = UnoDeiPost<Messaggio>;
type Colonna = "lavoro" | "pronto" | "uscito";
const COLONNE: { id: Colonna; nome: string; dice: string; icona: LucideIcon; tinta: string; vuota: string }[] = [
  {
    id: "lavoro",
    nome: "In lavorazione",
    dice: "Aggiungi, ordina e ritocca",
    icona: Hammer,
    tinta: "tenuto",
    vuota: "Tieni un messaggio per iniziare un post",
  },
  {
    id: "pronto",
    nome: "Da pubblicare",
    dice: "Scaricati, da caricare su Instagram",
    icona: Send,
    tinta: "pronto",
    vuota: "I post che scarichi compaiono qui",
  },
  {
    id: "uscito",
    nome: "Pubblicati",
    dice: "Già su Instagram",
    icona: CircleCheck,
    tinta: "pubblicato",
    vuota: "I post che segni come pubblicati compaiono qui",
  },
];
const ICONE: Record<string, LucideIcon> = {
  "spotted-carosello": Images,
  "spotted-storia": Smartphone,
  risultati: PartyPopper,
  sondaggio: ChartNoAxesColumn,
  "risultati-sondaggio": ChartPie,
  invito: Megaphone,
  gruppo: MessagesSquare,
  divulgativo: Lightbulb,
};
const A_VOLTA = 12;

export default function Colonne() {
  const { post, usciti, vai, caricamento } = useDati();
  const { scarica, pubblica, occupato, fuoriScena } = usePostFatti();
  const [qui, setQui] = useState(0);
  const [porto, setPorto] = useState<P | null>(null);
  const [quanti_, setQuanti] = useState(A_VOLTA);
  const [bozze, setBozze] = useState<Set<string>>(new Set());
  const [link, setLink] = useState(false);
  const fila = useRef<HTMLDivElement>(null);
  const sensori = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const lascia = (e: DragEndEvent) => {
    const p = porto;
    setPorto(null);
    if (!p || !e.over) return;
    if (e.over.id === "pronto" && p.tappa === "lavoro") void scarica(p);
    if (e.over.id === "uscito" && p.tappa === "pronto") void pubblica(p);
  };
  const quantiIn = {
    lavoro: post.filter((p) => p.tappa === "lavoro").length,
    pronto: post.filter((p) => p.tappa === "pronto").length,
    uscito: usciti.length,
  };
  const vaiAColonna = (i: number) =>
    (fila.current?.children[i] as HTMLElement | undefined)?.scrollIntoView({
      behavior: "smooth",
      inline: "start",
      block: "nearest",
    });
  return (
    <div className="colonne-pagina">
      <Testata titolo={PAGINE.post}>
        <Bottone tipo="nudo" icona={Link2} onClick={() => setLink(true)}>
          <span className="esteso">Copia un link</span>
          <span className="breve" aria-hidden>
            Link
          </span>
        </Bottone>
        <Menu
          onApri={() => setBozze(modelliConBozza(MODELLI))}
          voci={[
            ...MODELLI.map((m) => ({
              icona: ICONE[m.id],
              nome: m.nome.replace(" — ", ", "),
              coda: bozze.has(m.id) ? "Bozza" : undefined,
              fai: () => vai({ posto: "post", resto: ["nuovo", m.id] }),
            })),
            {
              nome: PAGINE.carousel,
              icona: Archive,
              coda: "Da finire",
              stacca: true,
              fai: () => vai({ posto: "carousel" }),
            },
            {
              nome: PAGINE.story_template,
              icona: Archive,
              coda: "Da finire",
              fai: () => vai({ posto: "story_template" }),
            },
          ]}
        >
          <Bottone icona={Plus}>Nuovo post</Bottone>
        </Menu>
      </Testata>
      <div className="due tre" role="tablist" aria-label="Stato dei post">
        {COLONNE.map((c, i) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={qui === i}
            className={c.tinta}
            onClick={() => vaiAColonna(i)}
          >
            <span>
              <c.icona size={20} aria-hidden />
              <em>{quantiIn[c.id]}</em>
            </span>
            {c.nome}
          </button>
        ))}
      </div>
      <DndContext
        sensors={sensori}
        collisionDetection={pointerWithin}
        onDragStart={(e) => setPorto(post.find((p) => p.id === e.active.id) ?? null)}
        onDragCancel={() => setPorto(null)}
        onDragEnd={lascia}
      >
        <div
          className="colonne"
          ref={fila}
          onScroll={(e) =>
            setQui(
              Math.round(
                e.currentTarget.scrollLeft /
                  Math.max(1, (e.currentTarget.firstElementChild as HTMLElement).offsetWidth),
              ),
            )
          }
        >
          {COLONNE.map((c) => (
            <Colonna
              key={c.id}
              {...c}
              quanti={quantiIn[c.id]}
              si={
                !!porto &&
                ((c.id === "pronto" && porto.tappa === "lavoro") || (c.id === "uscito" && porto.tappa === "pronto"))
              }
            >
              {caricamento ? (
                <Attesa righe={2} alta={176} dice="Caricamento dei post…" />
              ) : c.id === "uscito" ? (
                <>
                  {usciti.slice(0, quanti_).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      className="scheda un-post solo"
                      onClick={() => vai({ posto: "post", resto: ["uscito", u.id] })}
                    >
                      <span className="mini">
                        <SlideDi m={u.slide[0]!} />
                      </span>
                      <span className="mezzo">
                        <b>{nomeAteneo(u.ateneo)}</b>
                        <small>
                          {USCITE[u.come]}
                          {u.slide.length > 1 ? `, ${u.slide.length} slide` : ""}
                        </small>
                        <small>{giorno(u.quando)}</small>
                      </span>
                      <ArrowRight size={20} aria-hidden />
                    </button>
                  ))}
                  {usciti.length > quanti_ && (
                    <Bottone icona={Plus} onClick={() => setQuanti((n) => n + A_VOLTA)}>
                      Mostra altri
                    </Bottone>
                  )}
                </>
              ) : (
                post
                  .filter((p) => p.tappa === c.id)
                  .map((p) => (
                    <CartaPost
                      key={p.id}
                      p={p}
                      occupato={occupato(p.id)}
                      onScarica={() => void scarica(p)}
                      onPubblica={() => void pubblica(p)}
                    />
                  ))
              )}
              {!caricamento && quantiIn[c.id] === 0 && (
                <div className="qua">
                  <c.icona size={24} aria-hidden />
                  <p>{c.vuota}</p>
                </div>
              )}
            </Colonna>
          ))}
        </div>
        <DragOverlay dropAnimation={null}>
          {porto && (
            <div className="scheda un-post portata">
              <span className="mini">
                <SlideDi m={porto.slide[0]!} />
              </span>
              <span className="mezzo">
                <b>{nomeAteneo(porto.ateneo)}</b>
              </span>
            </div>
          )}
        </DragOverlay>
      </DndContext>
      {fuoriScena}
      {link && <LinkInstagram onChiudi={() => setLink(false)} />}
    </div>
  );
}
function Colonna({
  id,
  nome,
  dice,
  icona: I,
  tinta,
  quanti: n,
  si,
  children,
}: {
  id: Colonna;
  nome: string;
  dice: string;
  icona: LucideIcon;
  tinta: string;
  quanti: number;
  /** Cio' che si sta portando puo' finire qui. */ si: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id, disabled: !si });
  return (
    <section
      ref={setNodeRef}
      data-colonna={id}
      aria-label={nome}
      className={`colonna ${tinta} ${si ? "aperta" : ""} ${isOver ? "sopra" : ""}`}
    >
      <header>
        <span className="bollo">
          <I size={20} aria-hidden />
        </span>
        <div>
          <h2>{nome}</h2>
          <p>{dice}</p>
        </div>
        <em>{n}</em>
      </header>
      <div className="lista">{children}</div>
    </section>
  );
}
function CartaPost({
  p,
  occupato,
  onScarica,
  onPubblica,
}: {
  p: P;
  occupato: string | null;
  onScarica: () => void;
  onPubblica: () => void;
}) {
  const { vai } = useDati();
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({
    id: p.id,
    attributes: { roleDescription: "post da spostare" },
  });
  const sondaggio = p.tipo === "sondaggio";
  const gia = p.slide.length - p.daScaricare;
  return (
    <article
      ref={setNodeRef}
      {...listeners}
      className={`scheda un-post si-porta ${isDragging ? "in-viaggio" : ""}`}
      data-post={p.id}
    >
      <button
        type="button"
        {...attributes}
        role={undefined}
        className="capo"
        onClick={() => vai({ posto: "post", resto: sondaggio ? ["storia", p.id] : [p.id] })}
      >
        <span className="mini">
          <SlideDi m={p.slide[0]!} />
        </span>
        <span className="mezzo">
          <b>{nomeAteneo(p.ateneo)}</b>
          <small>
            {sondaggio
              ? "Sondaggio"
              : p.tappa === "pronto"
                ? quanti(p.slide.length, "slide scaricata", "slide scaricate")
                : `${p.slide.length} di ${MASSIMO_SLIDE} slide`}
          </small>
          {p.tappa === "lavoro" && !sondaggio && <Avanza fatte={p.slide.length} su={MASSIMO_SLIDE} />}
          {p.tappa === "lavoro" && gia > 0 && (
            <small>{quanti(p.daScaricare, "nuova da scaricare", "nuove da scaricare")}</small>
          )}
          {p.attesa.length > 0 && <small>{quanti(p.attesa.length, "aspetta", "aspettano")} il prossimo post</small>}
        </span>
        <ArrowRight size={20} aria-hidden />
      </button>
      {p.tappa === "lavoro" ? (
        <Bottone icona={Download} tipo="lieve" occupato={!!occupato} onClick={onScarica}>
          {occupato ?? (p.slide.length === 1 ? "Scarica la slide" : `Scarica ${p.slide.length} slide`)}
        </Bottone>
      ) : (
        <Bottone icona={CircleCheck} tipo="lieve" onClick={onPubblica}>
          Segna come pubblicato
        </Bottone>
      )}
    </article>
  );
}
