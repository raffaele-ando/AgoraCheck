/* Tutti i messaggi: cercare, confrontare, decidere su molti insieme. */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  Check,
  CircleCheck,
  CopyCheck,
  EllipsisVertical,
  Inbox,
  Plus,
  Shapes,
  Trash2,
  Undo2,
  Users,
  X,
} from "lucide-react";
import {
  Attesa,
  Avanza,
  Bottone,
  Campo,
  Cerca,
  Domanda,
  Filtri,
  Menu,
  STATI,
  Tendina,
  Tondo,
  Viste,
  Vuoto,
  type StatoVisto,
} from "../../componenti";
import { ateneoDi, corrisponde, ordina, statoDi, tipoDi, type Tipo } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import { useDati } from "../comune/contesto";
import { nomeAteneo, numero, quanti, statoVisto, TIPI } from "../comune/parole";
import { SlideDi } from "../comune/Slide";
import { Carta } from "./Carta";

const A_VOLTA = 48;
const STATO_DI = {
  nuovo: "nuovo",
  tenuto: "scelto",
  pronto: "scelto",
  pubblicato: "pubblicato",
  scartato: "archiviato",
} as const;

export default function Elenco({ ateneo, onAteneo }: { ateneo: string; onAteneo: (a: string) => void }) {
  const d = useDati();
  const { tutti, completo, caricamento, passa, altri, leggiAltri, chiE } = d;
  const [stato, setStato] = useState<StatoVisto>("nuovo");
  const [cerca, setCerca] = useState("");
  const [tipo, setTipo] = useState<Tipo | "">("");
  const [prese, setPrese] = useState<string[] | null>(null);
  const [quante, setQuante] = useState(A_VOLTA);
  const [gruppo, setGruppo] = useState<string | null>(null);
  const cercando = !!cerca.trim();
  const pagina = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setQuante(A_VOLTA);
    pagina.current?.scrollTo(0, 0);
  }, [stato, cerca, tipo, ateneo]);

  const perStato = useMemo(() => {
    const per: Record<StatoVisto, Messaggio[]> = { nuovo: [], tenuto: [], pronto: [], pubblicato: [], scartato: [] };
    for (const m of tutti) per[statoVisto(m)].push(m);
    return per;
  }, [tutti]);
  const senzaAteneo = useMemo(() => {
    const q = cerca.trim().toLowerCase();
    // Anche per nome: «Sara» trova i suoi messaggi, non solo quelli che la nominano.
    const base = cercando
      ? tutti.filter((m) => corrisponde(m, cerca) || !!chiE(m).nome?.toLowerCase().includes(q))
      : perStato[stato];
    return ordina(
      base.filter((m) => !tipo || tipoDi(m) === tipo),
      cercando ? "tutti" : STATO_DI[stato],
    );
  }, [cercando, cerca, tutti, perStato, stato, tipo, chiE]);
  const lista = ateneo ? senzaAteneo.filter((m) => ateneoDi(m) === ateneo) : senzaAteneo;
  const atenei = useMemo(() => [...new Set(tutti.map(ateneoDi).filter(Boolean))].sort(), [tutti]);

  const scelti = prese ? lista.filter((m) => prese.includes(m.id)) : [];
  const [scegliUno] = useState(
    () => (id: string) => setPrese((l) => (l?.includes(id) ? l.filter((x) => x !== id) : [...(l ?? []), id])),
  );
  const insieme = async (fai: () => Promise<boolean>) => {
    if (scelti.length && (await fai())) setPrese(null);
  };

  const sensori = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 8 } }));
  const [porto, setPorto] = useState<Messaggio | null>(null);
  const stati = (
    completo ? ["nuovo", "tenuto", "pronto", "pubblicato", "scartato"] : ["nuovo", "scartato"]
  ) as StatoVisto[];

  return (
    <DndContext
      sensors={sensori}
      collisionDetection={pointerWithin}
      onDragStart={(e) => setPorto(tutti.find((m) => m.id === e.active.id) ?? null)}
      onDragCancel={() => setPorto(null)}
      onDragEnd={(e) => {
        const m = porto;
        setPorto(null);
        const su = e.over?.id;
        if (m && typeof su === "string")
          void passa([m], "scegli", su === ateneoDi(m) || su === "-" ? {} : { ateneo: su });
      }}
    >
      <div className="elenco">
        <div className="pagina" ref={pagina}>
          <div className="cima">
            <Cerca valore={cerca} onCambia={setCerca} testo="Cerca nei messaggi" />
            <Bottone
              tipo={prese ? "nudo" : "tenue"}
              icona={prese ? X : CopyCheck}
              onClick={() => setPrese(prese ? null : [])}
            >
              {prese ? "Annulla" : "Seleziona"}
            </Bottone>
          </div>
          {!cercando && (
            <Viste
              stile="linguette"
              nome="Stato"
              qui={stato}
              onScegli={setStato}
              voci={stati.map((id) => ({
                id,
                nome: STATI[id].piu,
                icona: STATI[id].icona,
                quanti: perStato[id].length,
                tinta: id,
              }))}
            />
          )}
          <Filtri
            nome="Ateneo"
            qui={ateneo}
            onScegli={onAteneo}
            voci={
              atenei.length > 1
                ? [{ id: "", nome: "Tutti gli atenei" }, ...atenei.map((a) => ({ id: a, nome: nomeAteneo(a) }))]
                : []
            }
          >
            <Tendina
              icona={Shapes}
              nome="Tipo di messaggio"
              valore={tipo}
              onCambia={(v) => setTipo(v as Tipo | "")}
              detto={tipo ? TIPI[tipo] : "Tutti i tipi"}
            >
              <option value="">Tutti i tipi</option>
              {Object.entries(TIPI).map(([id, n]) => (
                <option key={id} value={id}>
                  {n}
                </option>
              ))}
            </Tendina>
          </Filtri>
          {cercando && (
            <p role="status" className="trovati">
              {lista.length ? quanti(lista.length, "messaggio trovato", "messaggi trovati") : ""}
            </p>
          )}
          {caricamento ? (
            <div className="carte">
              <Attesa righe={6} alta={208} dice="Caricamento dei messaggi…" />
            </div>
          ) : lista.length ? (
            <div className="carte">
              {lista.slice(0, quante).map((m) => (
                <Trascinabile key={m.id} m={m} ferma={!completo || !!prese || statoDi(m) !== "nuovo"}>
                  <Carta
                    m={m}
                    scelto={prese ? prese.includes(m.id) : undefined}
                    onScegli={scegliUno}
                    conStato={cercando}
                  />
                </Trascinabile>
              ))}
            </div>
          ) : (
            <Vuoto
              icona={cercando ? Inbox : CircleCheck}
              titolo={
                cercando
                  ? "Nessun risultato"
                  : stato === "nuovo" && !ateneo && !tipo
                    ? "Hai letto tutto"
                    : "Nessun messaggio in questo stato"
              }
              azioni={
                cercando || ateneo || tipo ? (
                  <Bottone
                    onClick={() => {
                      setCerca("");
                      setTipo("");
                      onAteneo("");
                    }}
                  >
                    Togli i filtri
                  </Bottone>
                ) : undefined
              }
            >
              {cercando
                ? `Nessun messaggio contiene «${cerca.trim()}».`
                : stato === "nuovo"
                  ? "Quando arriva un messaggio lo trovi qui."
                  : "Prova un altro stato o un altro ateneo."}
            </Vuoto>
          )}
          <div className="ancora">
            {lista.length > quante && (
              <Bottone icona={Plus} onClick={() => setQuante((n) => n + A_VOLTA)}>
                Mostra altri {numero(Math.min(A_VOLTA, lista.length - quante))}
              </Bottone>
            )}
            {altri && lista.length <= quante && !caricamento && (
              <Bottone icona={Plus} onClick={leggiAltri}>
                Carica i messaggi più vecchi
              </Bottone>
            )}
          </div>
        </div>
        {completo && <PostDoveMettere acceso={!!porto} />}
      </div>
      {prese && (
        <div className="scelti" role="toolbar" aria-label="Messaggi selezionati">
          <span role="status">
            {numero(scelti.length)}
            <span> {scelti.length === 1 ? "scelto" : "scelti"}</span>
          </span>
          <Bottone tipo="nudo" onClick={() => setPrese(scelti.length === lista.length ? [] : lista.map((m) => m.id))}>
            <span className="esteso">{scelti.length === lista.length ? "Deseleziona tutti" : "Seleziona tutti"}</span>
            <span className="breve" aria-hidden>
              {scelti.length === lista.length ? "Nessuno" : "Tutti"}
            </span>
          </Bottone>
          <Menu
            voci={[
              ...(completo
                ? [
                    {
                      nome: "Segna come pubblicati",
                      icona: CircleCheck,
                      fai: () => void insieme(() => passa(scelti, "pubblica")),
                    },
                  ]
                : []),
              { nome: "Rimetti fra i nuovi", icona: Undo2, fai: () => void insieme(() => passa(scelti, "nuovo")) },
              ...(completo && scelti.length > 1
                ? [{ nome: "Unisci in una persona", icona: Users, fai: () => setGruppo("") }]
                : []),
              {
                nome: "Elimina",
                icona: Trash2,
                pericolo: true,
                stacca: true,
                fai: () => void insieme(() => d.elimina(scelti)),
              },
            ]}
          >
            <Tondo icona={EllipsisVertical} nome="Altro" disabled={!scelti.length} />
          </Menu>
          <Bottone icona={X} disabled={!scelti.length} onClick={() => void insieme(() => passa(scelti, "archivia"))}>
            Scarta
          </Bottone>
          {completo && (
            <Bottone
              tipo="pieno"
              icona={Check}
              disabled={!scelti.length}
              onClick={() => void insieme(() => passa(scelti, "scegli"))}
            >
              Tieni
            </Bottone>
          )}
        </div>
      )}
      <DragOverlay dropAnimation={null}>
        {porto && (
          <div className="scheda portata">
            <p className="a-capo">{porto.lookingFor}</p>
          </div>
        )}
      </DragOverlay>
      {gruppo !== null && (
        <Domanda
          titolo={`Unire ${quanti(scelti.length, "messaggio", "messaggi")}?`}
          dice="Risultano scritti da una sola persona, anche se arrivano da dispositivi diversi."
          onChiudi={() => setGruppo(null)}
          piede={
            <>
              <Bottone tipo="nudo" onClick={() => setGruppo(null)}>
                Annulla
              </Bottone>
              <Bottone
                tipo="pieno"
                icona={Users}
                onClick={() => {
                  const nome = gruppo;
                  setGruppo(null);
                  void insieme(() => d.raggruppa(scelti, nome));
                }}
              >
                Unisci
              </Bottone>
            </>
          }
        >
          <Campo
            nome="Nome della persona"
            valore={gruppo}
            onCambia={setGruppo}
            placeholder="Sconosciuta del treno"
            aiuto="Se lo lasci vuoto, il nome viene scelto in automatico."
          />
        </Domanda>
      )}
    </DndContext>
  );
}
function Trascinabile({ m, ferma, children }: { m: Messaggio; ferma: boolean; children: React.ReactNode }) {
  const { setNodeRef, listeners, isDragging } = useDraggable({ id: m.id, disabled: ferma });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      className={`posto ${ferma ? "" : "si-porta"} ${isDragging ? "in-viaggio" : ""}`}
    >
      {children}
    </div>
  );
}
/** I post accanto all'elenco: ci si trascina sopra un messaggio, o si aprono. */
function PostDoveMettere({ acceso }: { acceso: boolean }) {
  const { post, nuovi } = useDati();
  const caroselli = post.filter((p) => p.tipo === "carosello");
  const vuoti = [...new Set(nuovi.map(ateneoDi).filter((a) => a && !caroselli.some((p) => p.ateneo === a)))].sort();
  return (
    <aside className={`dove-mettere ${acceso ? "acceso" : ""}`}>
      <h2>I tuoi post</h2>
      <p>Trascina qui un messaggio</p>
      {caroselli.map((p) => (
        <PostoPost key={p.id} ateneo={p.ateneo} prima={p.slide[0]} quante={p.slide.length} />
      ))}
      {vuoti.map((a) => (
        <PostoPost key={a} ateneo={a} quante={0} />
      ))}
    </aside>
  );
}
function PostoPost({ ateneo, prima, quante }: { ateneo: string; prima?: Messaggio; quante: number }) {
  const { vai } = useDati();
  const { setNodeRef, isOver } = useDroppable({ id: ateneo || "-" });
  return (
    <button
      ref={setNodeRef}
      type="button"
      className={isOver ? "sopra" : ""}
      onClick={() => vai({ posto: "post", resto: [ateneo || "-"] })}
    >
      <span className="mini">{prima ? <SlideDi m={prima} /> : <Plus size={20} aria-hidden />}</span>
      <span>
        <b>{nomeAteneo(ateneo)}</b>
        <small>{quante ? `${quante} di 20` : "vuoto"}</small>
        <Avanza fatte={quante} su={20} />
      </span>
    </button>
  );
}
