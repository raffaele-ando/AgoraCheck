/*
 * Un messaggio grande e due gesti. Accanto, il post in cui andrebbe: si vede
 * riempirsi mentre si legge.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CircleCheck, Images, School, SkipForward, Undo2, X } from "lucide-react";
import { Attesa, Bottone, Tondo, Vuoto } from "../../componenti";
import { ateneoDi, tipoDi } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import { useDati } from "../comune/contesto";
import { mancaAteneo, nomeAteneo, numero, quanti } from "../comune/parole";
import { ChiScrive, Dettagli, Dove, SceltaAteneo } from "../comune/DelMessaggio";
import { SlideDi } from "../comune/Slide";

/** Oltre questi pixel, lasciare la scheda e' una decisione. */
const SOGLIA = 96;
const USCITA = 200;

export default function UnoAllaVolta({ ateneo }: { ateneo: string }) {
  const { nuovi, passa, annulla, puoAnnullare, completo, caricamento, altri, leggiAltri, apri, vai, luogo } = useDati();
  /** Decisi, in attesa che il database lo dica. */
  const [andati, setAndati] = useState<string[]>([]);
  const [saltati, setSaltati] = useState<string[]>([]);
  const suoi = nuovi.filter((m) => (!ateneo || ateneoDi(m) === ateneo) && !andati.includes(m.id));
  const restano = suoi.filter((m) => !saltati.includes(m.id));
  const m = restano[0];

  const [x, setX] = useState(0);
  const [esce, setEsce] = useState(0);
  const da = useRef<number | null>(null);
  const mosso = useRef(false);

  const decidi = useCallback(
    async (verso: 1 | -1) => {
      if (!m || esce) return;
      if (verso === 1 && (!completo || mancaAteneo(m))) {
        setX(0);
        if (completo) void passa([m], "scegli");
        return;
      }
      setEsce(verso);
      await new Promise((r) => setTimeout(r, USCITA));
      setAndati((l) => [...l, m.id]);
      setEsce(0);
      setX(0);
      const fatto = await passa([m], verso === 1 ? "scegli" : "archivia");
      setTimeout(() => setAndati((l) => l.filter((id) => id !== m.id)), fatto ? 300 : 0);
    },
    [m, esce, completo, passa],
  );
  useEffect(() => {
    const tasto = (e: KeyboardEvent) => {
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        luogo.m ||
        luogo.p ||
        (e.target as HTMLElement).closest("input, textarea, select, [role=tablist], [role=dialog], [role=menu]")
      )
        return;
      if (e.key === "ArrowRight") void decidi(1);
      else if (e.key === "ArrowLeft") void decidi(-1);
      else if (e.key === "ArrowDown" && m) setSaltati((l) => [...l, m.id]);
      else if (e.key.toLowerCase() === "u") annulla();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", tasto);
    return () => window.removeEventListener("keydown", tasto);
  }, [decidi, annulla, m, luogo.m, luogo.p]);

  if (caricamento)
    return (
      <div className="mazzo">
        <Attesa righe={1} alta={400} dice="Caricamento dei messaggi…" />
      </div>
    );
  const quanto = esce ? esce * 720 : x;
  const lungo = (m?.lookingFor?.length ?? 0) > 220 ? "lunghissimo" : (m?.lookingFor?.length ?? 0) > 110 ? "lungo" : "";
  return (
    <div className="uno">
      <div className="mazzo">
        {m ? (
          <>
            <p className="restano">
              <b>
                {numero(restano.length)}
                {altri && !ateneo ? "+" : ""}
              </b>{" "}
              da leggere{" "}
              <Bottone tipo="nudo" icona={SkipForward} onClick={() => setSaltati((l) => [...l, m.id])}>
                Salta
              </Bottone>
            </p>
            <div className="pila">
              {restano
                .slice(1, 3)
                .reverse()
                .map((d, i, l) => (
                  <div
                    key={d.id}
                    aria-hidden
                    className="cartona"
                    style={{ transform: `translateY(${(l.length - i) * 12}px) scale(${1 - (l.length - i) * 0.04})` }}
                  />
                ))}
              <article
                key={m.id}
                data-uno={m.id}
                aria-label="Messaggio da decidere"
                className={`cartona qui ${da.current === null ? "molla" : ""}`}
                style={{ transform: `translateX(${quanto}px) rotate(${quanto / 28}deg)` }}
                onPointerDown={(e) => {
                  if (e.button || (e.target as HTMLElement).closest("button")) return;
                  da.current = e.clientX;
                  mosso.current = false;
                  e.currentTarget.setPointerCapture(e.pointerId);
                }}
                onPointerMove={(e) => {
                  if (da.current === null) return;
                  const d = e.clientX - da.current;
                  if (Math.abs(d) > 6) mosso.current = true;
                  setX(!completo && d > 0 ? d / 5 : d);
                }}
                onPointerUp={() => {
                  if (da.current === null) return;
                  da.current = null;
                  if (Math.abs(x) > SOGLIA) void decidi(x > 0 ? 1 : -1);
                  else setX(0);
                  if (!mosso.current) apri({ m: m.id });
                }}
                onPointerCancel={() => {
                  da.current = null;
                  setX(0);
                }}
              >
                <span aria-hidden className="bolla si" style={{ opacity: Math.max(0, quanto / SOGLIA) }}>
                  <Check size={24} />
                  Tieni
                </span>
                <span aria-hidden className="bolla no" style={{ opacity: Math.max(0, -quanto / SOGLIA) }}>
                  <X size={24} />
                  Scarta
                </span>
                <div className="testa">
                  <ChiScrive m={m} />
                  <Dove m={m} />
                </div>
                <div className={`testone ${lungo}`}>
                  <p className="a-capo">{m.lookingFor}</p>
                </div>
                <div className="testa">
                  <Dettagli m={m} />
                  <Bottone tipo="nudo" onClick={() => apri({ m: m.id })}>
                    Dettagli
                  </Bottone>
                </div>
              </article>
            </div>
            <div className="pollici">
              <button type="button" className="no" onClick={() => void decidi(-1)}>
                <span>
                  <X size={28} strokeWidth={2.4} aria-hidden />
                </span>
                Scarta
              </button>
              <button type="button" className="torna" disabled={!puoAnnullare} onClick={annulla}>
                <span>
                  <Undo2 size={20} aria-hidden />
                </span>
                Annulla
              </button>
              {completo && (
                <button type="button" className="si" onClick={() => void decidi(1)}>
                  <span>
                    <Check size={28} strokeWidth={2.4} aria-hidden />
                  </span>
                  Tieni
                </button>
              )}
            </div>
          </>
        ) : (
          <Vuoto
            icona={CircleCheck}
            titolo={suoi.length ? "Hai visto tutto" : "Hai letto tutto"}
            azioni={
              <>
                {suoi.length > 0 && (
                  <Bottone tipo="pieno" icona={SkipForward} onClick={() => setSaltati([])}>
                    {suoi.length === 1 ? "Leggi il messaggio saltato" : `Leggi i ${suoi.length} messaggi saltati`}
                  </Bottone>
                )}
                {altri && <Bottone onClick={leggiAltri}>Carica i messaggi più vecchi</Bottone>}
                {completo && (
                  <Bottone tipo={suoi.length ? "tenue" : "pieno"} icona={Images} onClick={() => vai({ posto: "post" })}>
                    Vai ai post
                  </Bottone>
                )}
                {puoAnnullare && (
                  <Bottone tipo="nudo" icona={Undo2} onClick={annulla}>
                    Annulla l'ultima scelta
                  </Bottone>
                )}
              </>
            }
          >
            {suoi.length
              ? `Ti ${suoi.length === 1 ? "resta" : "restano"} ${quanti(suoi.length, "messaggio saltato", "messaggi saltati")}.`
              : ateneo
                ? `Nessun altro messaggio nuovo da ${nomeAteneo(ateneo)}.`
                : "Quando arriva un messaggio lo trovi qui."}
          </Vuoto>
        )}
      </div>
      {completo && m && <PostAccanto m={m} />}
    </div>
  );
}

/** Il post dell'ateneo di questo messaggio, coi posti ancora liberi. */
function PostAccanto({ m }: { m: Messaggio }) {
  const { post, vai, chiediAteneo } = useDati();
  const ateneo = ateneoDi(m);
  const p = post.find((x) => x.tipo === "carosello" && x.ateneo === ateneo);
  const slide = p?.slide ?? [];
  if (tipoDi(m) === "sondaggio")
    return (
      <aside className="accanto">
        <header>
          <div>
            <b>Diventa una storia</b>
            <small>I sondaggi escono su Instagram come storia, non dentro un post.</small>
          </div>
        </header>
      </aside>
    );
  if (!ateneo)
    return (
      <aside className="accanto">
        <header>
          <div>
            <b>Di quale ateneo?</b>
            <small>Il messaggio non lo indica. Serve per scegliere il post Instagram.</small>
          </div>
          <Bottone icona={School} onClick={() => chiediAteneo(m)}>
            Scegli
          </Bottone>
        </header>
        <div className="subito">
          <SceltaAteneo m={m} />
        </div>
      </aside>
    );
  return (
    <aside className="accanto">
      <header>
        <b>Post {nomeAteneo(ateneo)}</b>
        <small>{slide.length} di 20</small>
        <Tondo
          icona={ArrowRight}
          nome={`Apri il post ${nomeAteneo(ateneo)}`}
          onClick={() => vai({ posto: "post", resto: [ateneo || "-"] })}
        />
      </header>
      <div className="posti" aria-hidden>
        {Array.from({ length: 20 }, (_, i) =>
          slide[i] ? (
            <span key={slide[i].id}>
              <SlideDi m={slide[i]} indice={i} />
            </span>
          ) : (
            <span key={i} className={`libero ${i === slide.length ? "prossimo" : ""}`}>
              {i + 1}
            </span>
          ),
        )}
      </div>
    </aside>
  );
}
