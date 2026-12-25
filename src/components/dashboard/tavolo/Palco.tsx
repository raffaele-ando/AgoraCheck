/*
 * Il palco: la slide, grande quanto ci sta, e sotto la fila.
 *
 * E' la meta' destra del tavolo, e sul telefono un foglio a tutto schermo. Non
 * ha un modulo: i testi si toccano sulla slide (vedi `useScrittura`). Non sa da
 * dove vengano le slide ne' dove finiscano i cambiamenti.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, Reorder } from "motion/react";
import "../../../studio/caratteri.css";
import { CampoSingolo } from "../../../studio/Maschera";
import Tela from "../../../studio/Tela";
import { FORMATI, type Modello, type Valori } from "../../../studio/tipi";
import { MASSIMO_SLIDE } from "../../../flusso/messaggi";
import { INCHIOSTRO, PAROLA, SOLO_ICONA } from "../pezzi/stili";
import { useCopre } from "../pezzi/useCopre";
import { useImmagini } from "../studio/useImmagini";
import { useScrittura, useVisibile } from "../studio/useScrittura";
import { IcAttesa, IcFreccia, IcPubblicato, IcScarica } from "../../ui/AcIcons";

export interface Slide {
  chiave: string;
  valori: Valori;
  scaricata?: boolean;
}

export interface PalcoProps {
  titolo: React.ReactNode;
  /** Accanto al titolo: «Nuovo». */
  comandi?: React.ReactNode;
  /** Sul telefono il palco copre tutto. */
  pieno: boolean;
  /** Torna a cio' che c'era prima. Sul telefono c'e' sempre. */
  onChiudi?: () => void;
  chiudi?: string;
  modello: Modello;
  variante: string;
  onVariante: (v: string) => void;
  slide: Slide[];
  /** Come sarebbe il messaggio che si sta leggendo: non e' ancora nella fila. */
  anteprima?: Slide | null;
  onCampo: (chiave: string, campo: string, v: string | number | boolean) => void;
  onProgetto?: (campo: string, v: string | number | boolean) => void;
  onOrdine?: (chiavi: string[]) => void;
  onRimuovi?: (chiave: string) => void;
  /** Ne nasce una vuota; rida' la sua chiave. */
  onAggiungi?: () => string;
  /** Altre parole sotto la slide, per quella che si guarda. */
  parole?: (chiave: string) => { testo: string; fai: () => void }[];
  /** In fondo alla fila: i sondaggi scelti. */
  coda?: React.ReactNode;
  base: string;
  onScaricate?: (chiavi: string[]) => void;
  /** Le immagini ci sono: il gesto diventa questo. */
  pronte?: { testo: string; gesto: string; fai: () => void; link?: React.ReactNode } | null;
  vuoto?: React.ReactNode;
}

export default function Palco(p: PalcoProps) {
  const { modello, slide, anteprima, pieno } = p;
  const multiplo = !!modello.multiplo;
  // Una slide della fila che si e' voluto guardare; senza, quella che si legge.
  const [scelta, setScelta] = useState<string | null>(null);
  useEffect(() => setScelta(null), [anteprima?.chiave]);
  const posto = useRef(0);
  const trovata = scelta ? slide.findIndex((s) => s.chiave === scelta) : -1;
  // Tolta quella che si guardava, si resta allo stesso posto.
  const indice = trovata >= 0 ? trovata : scelta && slide.length ? Math.min(posto.current, slide.length - 1) : anteprima ? -1 : slide.length ? 0 : -1;
  useEffect(() => {
    if (indice >= 0) posto.current = indice;
    if (scelta && trovata < 0) setScelta(slide[indice]?.chiave ?? null);
  });
  const inFila = indice >= 0;
  const s = inFila ? slide[indice] : anteprima ?? null;
  const n = inFila ? indice : slide.length;

  const immagini = useImmagini(modello, p.variante, p.base);
  const escono = slide.slice(0, MASSIMO_SLIDE);
  const oltre = slide.length - escono.length;
  const scarica = () => immagini.crea(escono.map((x, i) => ({ valori: x.valori, indice: i })), () => p.onScaricate?.(escono.map((x) => x.chiave)));

  const [stretto, setStretto] = useState(false);
  const chiave = s?.chiave ?? "";
  useEffect(() => setStretto(false), [chiave]);
  const segnala = useCallback((_: string, entra: boolean) => !entra && setStretto(true), []);
  const valoriOra = JSON.stringify(s?.valori ?? null).length;
  useEffect(() => setStretto(false), [valoriOra]);

  const daProgetto = new Set(modello.campi.filter((c) => c.ambito === "progetto").map((c) => c.id));
  const scrittura = useScrittura({
    modello,
    valori: s?.valori ?? {},
    variante: p.variante,
    chiave,
    campi: modello.campi.filter((c) => !daProgetto.has(c.id) || !!p.onProgetto),
    onCampo: (c, v) => (daProgetto.has(c) ? p.onProgetto?.(c, v) : p.onCampo(chiave, c, v)),
  });
  // Cio' che non e' ne' testo ne' foto non si puo' toccare sulla slide.
  const altri = modello.campi.filter((c) => c.tipo === "colore" || c.tipo === "scelta" || c.tipo === "interruttore");

  const sposta = (a: number) => {
    const o = slide.map((x) => x.chiave).filter((k) => k !== chiave);
    o.splice(a, 0, chiave);
    setScelta(chiave);
    p.onOrdine?.(o);
  };

  const foglio = useRef<HTMLElement>(null);
  useCopre(foglio, pieno);
  const visibile = useVisibile(pieno);
  const scrive = scrittura.scriveColDito;

  const contorno = "text-[13px] text-gray-600 dark:text-gray-400";
  const parole = s ? p.parole?.(chiave) ?? [] : [];
  const didascalia = s && !scrive && (
    <div className={`shrink-0 min-h-11 px-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 ${contorno}`}>
      {multiplo && (!inFila || slide.length > 1) && (
        <span className="tabular-nums" role="status">
          {!inFila
            ? n >= MASSIMO_SLIDE ? "Andrebbe nel prossimo post" : `Così sarebbe la ${n + 1}ª`
            : n >= MASSIMO_SLIDE
              ? "Per il prossimo post"
              : n === 0 && slide.length > 1
                ? "Copertina"
                : `${n + 1} di ${escono.length}`}
        </span>
      )}
      {stretto && <span className="text-amber-800 dark:text-amber-300">Il testo è lungo: esce più piccolo</span>}
      {scrittura.mancanti.map((m) => (
        <button key={m.id} type="button" onClick={m.fai} className={PAROLA}>
          + {m.nome}
        </button>
      ))}
      {scrittura.togliFoto.map((m) => (
        <button key={m.id} type="button" onClick={m.fai} className={PAROLA}>
          Rimuovi {m.nome.toLowerCase()}
        </button>
      ))}
      {parole.map((x) => (
        <button key={x.testo} type="button" onClick={x.fai} className={PAROLA}>
          {x.testo}
        </button>
      ))}
      {inFila && multiplo && slide.length > 1 && (
        <>
          {p.onOrdine && n > 0 && (
            <button type="button" onClick={() => sposta(0)} className={PAROLA}>
              In copertina
            </button>
          )}
          {p.onOrdine && (
            <span className="flex -my-2">
              <button type="button" onClick={() => sposta(n - 1)} disabled={n === 0} aria-label="Sposta prima" title="Sposta prima" className={SOLO_ICONA}>
                <IcFreccia className="w-4 h-4 rotate-180" />
              </button>
              <button type="button" onClick={() => sposta(n + 1)} disabled={n === slide.length - 1} aria-label="Sposta dopo" title="Sposta dopo" className={SOLO_ICONA}>
                <IcFreccia className="w-4 h-4" />
              </button>
            </span>
          )}
        </>
      )}
      {inFila && multiplo && p.onRimuovi && (slide.length > 1 || !p.onAggiungi) && (
        <button type="button" onClick={() => p.onRimuovi!(chiave)} className={PAROLA}>
          Rimuovi
        </button>
      )}
    </div>
  );

  const occupato = immagini.avanzamento;
  const varianti = modello.varianti ?? [];
  const piede = (slide.length > 0 || p.pronte) && !scrive && (
    <footer className={`shrink-0 flex items-center gap-x-4 gap-y-2 ${pieno ? "px-4 pt-2 pb-[max(12px,env(safe-area-inset-bottom))]" : "px-6 pb-6 pt-3"}`}>
      <div className={`min-w-0 flex-1 ${contorno}`}>
        {p.pronte ? (
          <>
            <p role="status">{p.pronte.testo}</p>
            <p className="mt-1 flex flex-wrap gap-x-4">
              <button type="button" onClick={scarica} disabled={!!occupato} className={PAROLA}>
                {occupato ?? "Scarica di nuovo"}
              </button>
              {p.pronte.link}
            </p>
          </>
        ) : multiplo ? (
          <p className="tabular-nums">
            {escono.length} di {MASSIMO_SLIDE}
            {oltre > 0 && `, e ${oltre} per il prossimo post`}
          </p>
        ) : null}
      </div>
      {p.pronte ? (
        <button type="button" onClick={p.pronte.fai} className={INCHIOSTRO}>
          <IcPubblicato className="w-4 h-4" />
          {p.pronte.gesto}
        </button>
      ) : (
        <button type="button" onClick={scarica} disabled={!!occupato} className={INCHIOSTRO}>
          {occupato ? <IcAttesa className="w-4 h-4 animate-spin" /> : <IcScarica className="w-4 h-4" />}
          {occupato ?? (multiplo && escono.length > 1 ? `Scarica ${escono.length}` : "Scarica")}
        </button>
      )}
    </footer>
  );

  const corpo = (
    <>
      <header className={`shrink-0 h-14 flex items-center gap-2 ${pieno ? "pl-1 pr-2" : "pl-6 pr-4"}`}>
        {p.onChiudi && (
          <button type="button" onClick={p.onChiudi} aria-label={p.chiudi ?? "Torna ai messaggi"} title={p.chiudi ?? "Torna ai messaggi"} className={`${SOLO_ICONA} ${pieno ? "" : "-ml-3"}`}>
            <IcFreccia className="w-5 h-5 rotate-180" />
          </button>
        )}
        <div className="min-w-0 flex-1">{p.titolo}</div>
        {s && varianti.length > 1 && !scrive && (
          <div role="radiogroup" aria-label="Colore" className="flex">
            {varianti.map((v) => (
              <button
                key={v.id}
                type="button"
                role="radio"
                aria-checked={p.variante === v.id}
                aria-label={v.nome}
                title={v.nome}
                onClick={() => p.onVariante(v.id)}
                className="w-8 h-11 pointer-coarse:w-11 flex items-center justify-center"
              >
                <span
                  className={`w-4 h-4 rounded-full border border-gray-400 ${p.variante === v.id ? "outline outline-[1.5px] outline-offset-2 outline-gray-900 dark:outline-gray-100" : ""}`}
                  style={{ background: v.fondo ?? modello.fondo }}
                />
              </button>
            ))}
          </div>
        )}
        {p.comandi}
      </header>
      {s ? (
        <Spazio modello={modello} className={pieno ? "min-h-0 flex-1 px-4 pb-1" : "min-h-0 flex-1 px-6 pb-1"}>
          {(larghezza) => (
            <div data-palco="" className="relative shadow-[0_1px_2px_rgb(0_0_0/0.06),0_12px_32px_-12px_rgb(0_0_0/0.22)]">
              <Tela modello={modello} valori={scrittura.visti} variante={p.variante} larghezza={larghezza} indice={Math.min(n, MASSIMO_SLIDE - 1)} nascosto={scrittura.nascosto} onNonEntra={segnala} />
              {scrittura.sopra(larghezza)}
            </div>
          )}
        </Spazio>
      ) : (
        <div className="min-h-0 flex-1 flex items-center justify-center p-6">{p.vuoto}</div>
      )}
      {didascalia}
      {s && altri.length > 0 && !scrive && (
        <div className="shrink-0 mx-auto w-full max-w-sm px-4 pb-2 space-y-2">
          {altri.map((c) => (
            <CampoSingolo key={c.id} campo={c} valori={s.valori} onCambia={(id, v) => p.onCampo(chiave, id, v)} />
          ))}
        </div>
      )}
      {!scrive && multiplo && (slide.length > 0 || !!p.coda || !!p.onAggiungi) && (
        <Fila {...p} qui={inFila ? chiave : null} fantasma={!!anteprima && slide.length < MASSIMO_SLIDE} onGuarda={setScelta} />
      )}
      {!scrive && !multiplo && p.coda}
      {piede}
      {immagini.fuoriScena}
    </>
  );

  if (pieno)
    return (
      <motion.section
        ref={foglio}
        initial={{ y: "100%" }}
        animate={{ y: 0, transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } }}
        exit={{ y: "100%", transition: { duration: 0.18 } }}
        style={visibile && scrive ? { height: visibile.alto - 96, top: visibile.sopra } : undefined}
        className={`fixed inset-x-0 top-0 z-[60] flex flex-col bg-palco ${scrive ? "" : "h-[100dvh]"}`}
        aria-label="Carosello"
      >
        {corpo}
      </motion.section>
    );
  return (
    <section aria-label="Carosello" className="min-h-0 min-w-0 flex flex-col bg-palco">
      {corpo}
    </section>
  );
}

/** Lo spazio della slide: la fa grande quanto ci sta. */
function Spazio({ modello, className, children }: { modello: Modello; className: string; children: (larghezza: number) => React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [q, setQ] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const o = new ResizeObserver(([e]) => setQ({ w: e.contentRect.width, h: e.contentRect.height }));
    o.observe(el);
    return () => o.disconnect();
  }, []);
  const f = FORMATI[modello.formato] ?? FORMATI.storia;
  const larghezza = Math.floor(Math.min(q.w, (q.h * f.larghezza) / f.altezza, 620));
  return (
    <div className={className}>
      <div ref={ref} className="w-full h-full flex items-center justify-center">
        {larghezza > 20 && children(larghezza)}
      </div>
    </div>
  );
}

const PICCOLA = 45;

/** La fila: le slide in ordine, vere e piccole. Si trascinano; la prima e' la copertina. */
function Fila(p: PalcoProps & { qui: string | null; fantasma: boolean; onGuarda: (k: string) => void }) {
  const veri = p.slide.map((s) => s.chiave);
  const firma = veri.join("|");
  const [bozza, setBozza] = useState<string[] | null>(null);
  useEffect(() => setBozza(null), [firma]);
  const ordine = bozza?.length === veri.length ? bozza : veri;
  const per = new Map(p.slide.map((s) => [s.chiave, s]));
  const trascino = useRef(false);
  const ref = useRef<HTMLDivElement>(null);
  const [mouse] = useState(() => window.matchMedia("(pointer: fine)").matches);
  // Quella che si guarda sta in vista; se si legge, si vede dove andrebbe.
  useEffect(() => {
    const f = ref.current;
    const t = f?.querySelector<HTMLElement>('[aria-current="true"], [data-fantasma]');
    if (f && t) f.scrollTo({ left: t.offsetLeft - (f.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
  }, [p.qui, p.fantasma, firma]);
  return (
    <div ref={ref} data-fila="" className="relative shrink-0 overflow-x-auto hide-scrollbar">
      <div className="w-max mx-auto px-6 py-2 flex items-center gap-2">
        <Reorder.Group as="div" axis="x" values={ordine} onReorder={setBozza} role="group" aria-label="Slide, in ordine di uscita" className="flex items-center gap-2">
          <AnimatePresence initial={false}>
            {ordine.map((k, i) => {
              const s = per.get(k);
              if (!s) return null;
              return (
                <Reorder.Item
                  as="div"
                  key={k}
                  value={k}
                  drag={p.onOrdine && mouse ? "x" : false}
                  initial={{ opacity: 0, scale: 0.6 }}
                  animate={{ opacity: i >= MASSIMO_SLIDE ? 0.45 : 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.6 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  onDragStart={() => (trascino.current = true)}
                  onDragEnd={() => {
                    setTimeout(() => (trascino.current = false), 0);
                    if (ordine.join("|") !== firma) p.onOrdine?.(ordine);
                    else setBozza(null);
                  }}
                  data-slide={k}
                  className={i === MASSIMO_SLIDE ? "ml-4" : ""}
                >
                  <button
                    type="button"
                    onClick={() => !trascino.current && p.onGuarda(k)}
                    aria-current={p.qui === k ? "true" : undefined}
                    aria-label={i >= MASSIMO_SLIDE ? `Slide per il prossimo post` : `Slide ${i + 1}${s.scaricata ? ", scaricata" : ""}`}
                    className={`block rounded-[3px] ${p.qui === k ? "outline outline-2 outline-offset-2 outline-gray-900 dark:outline-gray-100" : ""} ${p.onOrdine && mouse ? "cursor-grab active:cursor-grabbing" : ""}`}
                  >
                    <span aria-hidden="true" className="block pointer-events-none rounded-[3px] overflow-hidden ring-1 ring-black/10 dark:ring-0">
                      <Tela modello={p.modello} valori={s.valori} variante={p.variante} larghezza={PICCOLA} indice={Math.min(i, MASSIMO_SLIDE - 1)} />
                    </span>
                  </button>
                </Reorder.Item>
              );
            })}
          </AnimatePresence>
        </Reorder.Group>
        {/* Il posto dove andrebbe il messaggio che si sta leggendo. */}
        {p.fantasma && <span data-fantasma="" aria-hidden="true" className={`block rounded-[3px] border border-dashed ${p.qui ? "border-gray-400" : "border-2 border-indigo-600"}`} style={{ width: PICCOLA, height: PICCOLA * 4 / 3 }} />}
        {p.onAggiungi && p.slide.length < MASSIMO_SLIDE && (
          <button type="button" onClick={() => p.onGuarda(p.onAggiungi!())} aria-label="Aggiungi slide" title="Aggiungi slide" className="rounded-[3px] border border-dashed border-gray-400 text-gray-600 dark:text-gray-400 text-[18px] leading-none" style={{ width: PICCOLA, height: PICCOLA * 4 / 3 }}>
            +
          </button>
        )}
        {p.coda}
      </div>
    </div>
  );
}
