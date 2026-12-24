/*
 * L'editor dello Studio: uno solo, per i caroselli, i post e le storie.
 *
 * L'immagine e' la cosa piu' grande e resta in vista mentre si scrive. Attorno:
 * le slide in ordine, e i testi di quella aperta. Non sa da dove vengano i
 * testi — un messaggio scelto, o cio' che si scrive a mano — ne' dove vadano.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { Reorder, useDragControls } from "motion/react";
import "../../../studio/caratteri.css";
import Maschera, { CampoSingolo } from "../../../studio/Maschera";
import Tela from "../../../studio/Tela";
import { FORMATI, type Modello, type Valori } from "../../../studio/tipi";
import { MASSIMO_SLIDE } from "../../../flusso/messaggi";
import Menu, { type Voce } from "../pezzi/Menu";
import { TitoloPagina } from "../pezzi/Titoli";
import { BORDATO, PIENO, SOLO_ICONA } from "../pezzi/stili";
import { useCopre } from "../pezzi/useCopre";
import { AFFIANCATI, useMedia } from "../pezzi/useMedia";
import { IcAggiungi, IcAltro, IcApri, IcAttesa, IcElimina, IcFreccia, IcImmagine, IcManiglia, IcScarica, IcSpunta } from "../../ui/AcIcons";
import { useImmagini } from "./useImmagini";

export interface Slide {
  chiave: string;
  valori: Valori;
  /** Gia' scaricata. */
  scaricata?: boolean;
  /** Qualcosa sotto ai campi: un rimando, il testo originale. */
  nota?: React.ReactNode;
}

export interface EditorProps {
  titolo: string;
  onIndietro: () => void;
  modello: Modello;
  variante: string;
  onVariante: (v: string) => void;
  slide: Slide[];
  onCampo: (chiave: string, campo: string, v: string | number | boolean) => void;
  /** I campi uguali per tutte. Senza, non si mostrano: li decide gia' chi chiama. */
  onProgetto?: (campo: string, v: string | number | boolean) => void;
  onOrdine?: (chiavi: string[]) => void;
  onRimuovi?: (chiave: string) => void;
  /** Se ne nasce una slide, ne rida' la chiave e si apre quella. */
  onAggiungi?: { testo: string; fai: () => string | void };
  /** Il nome dei file. */
  base: string;
  onScaricate?: (chiavi: string[]) => void;
  /** Il passo dopo, quando le immagini ci sono: allora e' questo il pulsante pieno. */
  fascia?: React.ReactNode;
  altro?: Voce[];
}

/** Il testo che distingue una slide dall'altra: il campo scritto piu' lungo. */
const riassunto = (m: Modello, v: Valori) =>
  m.campi
    .filter((c) => c.ambito !== "progetto" && (c.tipo === "testo" || c.tipo === "paragrafo"))
    .map((c) => String(v[c.id] ?? "").trim())
    .reduce((a, b) => (b.length > a.length ? b : a), "")
    .replace(/\s+/g, " ");

export default function Editor(p: EditorProps) {
  const { modello, slide } = p;
  const largo = useMedia(AFFIANCATI);
  const tre = useMedia("(min-width: 1120px)") && largo;
  const [attiva, setAttiva] = useState(slide[0]?.chiave ?? "");
  const n = Math.max(0, slide.findIndex((s) => s.chiave === attiva));
  const s = slide[n];
  // Rimossa quella aperta, si resta allo stesso posto.
  const ultimoPosto = useRef(0);
  useEffect(() => {
    if (slide.some((x) => x.chiave === attiva)) ultimoPosto.current = n;
    else setAttiva(slide[Math.min(ultimoPosto.current, slide.length - 1)]?.chiave ?? "");
  }, [slide, attiva, n]);

  const [stretti, setStretti] = useState<Record<string, string[]>>({});
  const chiave = s?.chiave ?? "";
  const segnala = useCallback(
    (campo: string, entra: boolean) =>
      setStretti((t) => {
        const qui = t[chiave] ?? [];
        if (entra !== qui.includes(campo)) return t;
        return { ...t, [chiave]: entra ? qui.filter((x) => x !== campo) : [...qui, campo] };
      }),
    [chiave],
  );

  const immagini = useImmagini(modello, p.variante, p.base);
  const escono = slide.slice(0, MASSIMO_SLIDE);
  const scaricaTutte = () =>
    immagini.crea(escono.map((x, i) => ({ valori: x.valori, indice: i })), () => p.onScaricate?.(escono.map((x) => x.chiave)));
  const scaricaUna = () => s && immagini.crea([{ valori: s.valori, indice: n }], () => {});

  const piu = !!modello.multiplo;
  const fila = piu && (slide.length > 1 || !!p.onAggiungi);
  const vai = (a: number) => setAttiva(slide[Math.max(0, Math.min(slide.length - 1, a))].chiave);
  const sposta = (a: number) => {
    const o = slide.map((x) => x.chiave).filter((k) => k !== chiave);
    o.splice(a, 0, chiave);
    p.onOrdine?.(o);
  };

  // Scrivendo sul telefono la tastiera prende meta' schermo: l'immagine si
  // stringe, ma resta li'.
  const [scrive, setScrive] = useState(false);
  // Torna grande un attimo dopo: chi lascia il campo toccando un pulsante lo
  // vedrebbe scappare da sotto il dito.
  const fine = useRef(0);
  useEffect(() => () => window.clearTimeout(fine.current), []);

  const foglio = useRef<HTMLDivElement>(null);
  useCopre(foglio, !largo && !!s);
  if (!s) return null;
  const campi = modello.campi.filter((c) => c.ambito !== "progetto");
  const campiProgetto = p.onProgetto ? modello.campi.filter((c) => c.ambito === "progetto") : [];

  const occupato = immagini.avanzamento;
  const tastoScarica = (
    <button type="button" onClick={scaricaTutte} disabled={!!occupato} className={`${p.fascia ? BORDATO : PIENO} ${largo ? "" : "px-3"}`}>
      {occupato ? <IcAttesa className="w-4 h-4 animate-spin" /> : <IcScarica className="w-4 h-4" />}
      {occupato ??
        (piu && escono.length > 1 ? (
          <span>
            Scarica {escono.length}
            <span className={largo ? "" : "sr-only"}> slide</span>
          </span>
        ) : (
          "Scarica"
        ))}
    </button>
  );
  const varianti = modello.varianti && modello.varianti.length > 1 && (
    <div role="group" aria-label="Colore" className="flex p-0.5 rounded-lg bg-gray-200/60 dark:bg-gray-700">
      {modello.varianti.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => p.onVariante(v.id)}
          aria-pressed={p.variante === v.id}
          className={`h-10 md:h-9 pointer-coarse:h-10 px-3 rounded-md text-[13px] font-semibold ${
            p.variante === v.id ? "bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 shadow-sm" : "text-gray-700 dark:text-gray-300"
          }`}
        >
          {v.nome}
        </button>
      ))}
    </div>
  );
  const altro: Voce[] = [
    ...(piu && slide.length > 1 ? [{ testo: `Scarica solo la ${n + 1}`, Icona: IcImmagine, onClick: scaricaUna }] : []),
    ...(p.altro ?? []),
  ];

  const palco = (
    <Palco modello={modello} className={largo ? "min-h-0 flex-1 p-6" : `shrink-0 py-3 ${scrive ? "h-[20dvh]" : "h-[42dvh]"}`}>
      {(larghezza) => (
        <Tela key={modello.id} modello={modello} valori={s.valori} variante={p.variante} larghezza={larghezza} indice={n} onNonEntra={segnala} />
      )}
    </Palco>
  );
  const passi = piu && slide.length > 1 && (
    <div className="shrink-0 flex items-center justify-center gap-1 pb-2 md:pb-4 text-[13px] tabular-nums text-gray-700 dark:text-gray-300">
      <button type="button" onClick={() => vai(n - 1)} disabled={n === 0} aria-label="Slide precedente" className={SOLO_ICONA}>
        <IcApri className="w-5 h-5 rotate-90" />
      </button>
      <span className="min-w-20 text-center">
        {n >= MASSIMO_SLIDE ? "In attesa" : `${n + 1} di ${escono.length}`}
      </span>
      <button type="button" onClick={() => vai(n + 1)} disabled={n === slide.length - 1} aria-label="Slide successiva" className={SOLO_ICONA}>
        <IcApri className="w-5 h-5 -rotate-90" />
      </button>
    </div>
  );

  const pannello = (
    <div
      key={s.chiave}
      className="p-4 md:p-6"
      onFocus={(e) => {
        if (largo || !(e.target as HTMLElement).matches("input:not([type=range]), textarea")) return;
        window.clearTimeout(fine.current);
        setScrive(true);
      }}
      onBlur={() => {
        fine.current = window.setTimeout(() => setScrive(false), 300);
      }}
    >
      {campiProgetto.length > 0 && (
        <div className="mb-6 pb-6 border-b border-gray-200 dark:border-gray-700 space-y-4">
          {campiProgetto.map((c) => (
            <CampoSingolo key={c.id} campo={c} valori={s.valori} onCambia={p.onProgetto!} />
          ))}
        </div>
      )}
      <Maschera campi={campi} valori={s.valori} onCambia={(c, v) => p.onCampo(s.chiave, c, v)} stretti={stretti[s.chiave]} senzaTitoli unaColonna />
      {s.nota && <div className="mt-4 text-[13px] text-gray-600 dark:text-gray-400">{s.nota}</div>}
      {piu && slide.length > 1 && (p.onOrdine || p.onRimuovi) && (
        <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-700 flex flex-wrap items-center gap-2">
          {p.onOrdine && (
            <>
              <button type="button" onClick={() => sposta(0)} disabled={n === 0} className={BORDATO}>
                {n === 0 ? "È la copertina" : "In copertina"}
              </button>
              <span className="flex">
                <button type="button" onClick={() => sposta(n - 1)} disabled={n === 0} aria-label="Sposta prima" title="Sposta prima" className={SOLO_ICONA}>
                  <IcFreccia className={`w-5 h-5 ${tre ? "-rotate-90" : "rotate-180"}`} />
                </button>
                <button type="button" onClick={() => sposta(n + 1)} disabled={n === slide.length - 1} aria-label="Sposta dopo" title="Sposta dopo" className={SOLO_ICONA}>
                  <IcFreccia className={`w-5 h-5 ${tre ? "rotate-90" : ""}`} />
                </button>
              </span>
            </>
          )}
          {p.onRimuovi && (
            <button type="button" onClick={() => p.onRimuovi!(s.chiave)} aria-label="Rimuovi dal carosello" title="Rimuovi dal carosello" className={`${SOLO_ICONA} ml-auto`}>
              <IcElimina className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );

  const piuUna = p.onAggiungi && {
    testo: p.onAggiungi.testo,
    fai: () => {
      const k = p.onAggiungi!.fai();
      if (k) setAttiva(k);
    },
  };
  const aggiungi = piuUna && (
    <button type="button" onClick={piuUna.fai} className={`${BORDATO} w-full`}>
      <IcAggiungi className="w-4 h-4" />
      {piuUna.testo}
    </button>
  );
  const striscia = fila && (
    <Striscia modello={modello} variante={p.variante} slide={slide} attiva={chiave} onScegli={setAttiva} onAggiungi={piuUna || undefined} />
  );

  if (!largo)
    return (
      <div ref={foglio} className="fixed inset-0 z-[60] flex flex-col bg-gray-100 dark:bg-black">
        <header className="shrink-0 h-14 px-1 pr-3 flex items-center gap-1 border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900">
          <button type="button" onClick={p.onIndietro} aria-label="Torna allo Studio" className={SOLO_ICONA}>
            <IcFreccia className="w-5 h-5 rotate-180" />
          </button>
          <h1 className="min-w-0 flex-1 line-clamp-2 leading-tight text-[15px] font-bold text-gray-900 dark:text-gray-100">{p.titolo}</h1>
          {altro.length > 0 && (
            <Menu nome="Altro" voci={altro} verso="giu" className={SOLO_ICONA}>
                <IcAltro className="w-5 h-5" />
              </Menu>
          )}
          {tastoScarica}
        </header>
        {!scrive && p.fascia}
        {palco}
        {!scrive && passi}
        {!scrive && striscia}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 pb-[env(safe-area-inset-bottom)]">
          {pannello}
          {varianti && <div className="px-4 pb-6 flex">{varianti}</div>}
        </div>
        {immagini.fuoriScena}
      </div>
    );

  return (
    <section aria-label={p.titolo} className="h-[calc(100dvh-80px)] -mb-12 pb-6 flex flex-col">
      <div className="shrink-0 mb-4 flex items-center gap-2">
        <button type="button" onClick={p.onIndietro} aria-label="Torna allo Studio" title="Torna allo Studio" className={`${SOLO_ICONA} -ml-2`}>
          <IcFreccia className="w-5 h-5 rotate-180" />
        </button>
        <TitoloPagina className="min-w-0 truncate mr-auto">{p.titolo}</TitoloPagina>
        {varianti}
        {altro.length > 0 && (
          <Menu nome="Altro" voci={altro} verso="giu" className={SOLO_ICONA}>
              <IcAltro className="w-5 h-5" />
            </Menu>
        )}
        {tastoScarica}
      </div>
      {p.fascia}
      <div
        className={`min-h-0 flex-1 grid rounded-xl border border-gray-200 dark:border-gray-700 ${
          fila && tre ? "grid-cols-[300px_minmax(0,1fr)_340px]" : "grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px]"
        }`}
      >
        {fila && tre && (
          <div className="min-h-0 flex flex-col border-r border-gray-200 dark:border-gray-700">
            <Elenco modello={modello} slide={slide} attiva={chiave} onScegli={setAttiva} onOrdine={p.onOrdine} />
            {aggiungi && <div className="shrink-0 p-3 border-t border-gray-200 dark:border-gray-700">{aggiungi}</div>}
          </div>
        )}
        <div className="min-h-0 min-w-0 flex flex-col bg-gray-200/50 dark:bg-black/30">
          {palco}
          {passi}
          {!tre && striscia}
        </div>
        <div className="min-h-0 overflow-y-auto bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 rounded-r-xl">{pannello}</div>
      </div>
      {immagini.fuoriScena}
    </section>
  );
}

/** Lo spazio dell'immagine: la fa grande quanto ci sta, senza misure fisse. */
function Palco({ modello, className, children }: { modello: Modello; className: string; children: (larghezza: number) => React.ReactNode }) {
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
  const larghezza = Math.floor(Math.min(q.w, (q.h * f.larghezza) / f.altezza, 560));
  return (
    <div className={`${className} overflow-hidden`}>
      <div ref={ref} className="w-full h-full flex items-center justify-center">
        {larghezza > 20 && <div className="rounded-lg overflow-hidden shadow-lg">{children(larghezza)}</div>}
      </div>
    </div>
  );
}

/** Le slide in colonna, da trascinare. Dopo la ventesima, quelle del post dopo. */
function Elenco({ modello, slide, attiva, onScegli, onOrdine }: { modello: Modello; slide: Slide[]; attiva: string; onScegli: (k: string) => void; onOrdine?: (k: string[]) => void }) {
  const veri = slide.map((s) => s.chiave);
  const [bozza, setBozza] = useState<string[] | null>(null);
  const firma = veri.join("|");
  useEffect(() => setBozza(null), [firma]);
  const ordine = bozza?.length === veri.length ? bozza : veri;
  const per = new Map(slide.map((s) => [s.chiave, s]));
  const contenitore = useRef<HTMLDivElement>(null);
  useEffect(() => {
    contenitore.current?.querySelector(`[data-slide="${CSS.escape(attiva)}"]`)?.scrollIntoView({ block: "nearest" });
  }, [attiva]);
  return (
    <div ref={contenitore} className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-tl-xl">
      <Reorder.Group axis="y" values={ordine} onReorder={setBozza} aria-label="Slide, in ordine di uscita">
        {ordine.map((k, i) => {
          const s = per.get(k);
          if (!s) return null;
          return (
            <VoceElenco
              key={k}
              s={s}
              i={i}
              testo={riassunto(modello, s.valori)}
              attiva={k === attiva}
              onScegli={() => onScegli(k)}
              trascinabile={!!onOrdine}
              onFine={() => {
                if (ordine.join("|") !== firma) onOrdine?.(ordine);
                else setBozza(null);
              }}
            />
          );
        })}
      </Reorder.Group>
    </div>
  );
}

function VoceElenco({ s, i, testo, attiva, onScegli, trascinabile, onFine }: { s: Slide; i: number; testo: string; attiva: boolean; onScegli: () => void; trascinabile: boolean; onFine: () => void }) {
  const presa = useDragControls();
  const [trascino, setTrascino] = useState(false);
  return (
    <Reorder.Item
      value={s.chiave}
      dragListener={false}
      dragControls={presa}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onDragStart={() => setTrascino(true)}
      onDragEnd={() => {
        setTrascino(false);
        onFine();
      }}
      data-slide={s.chiave}
      className={`relative ${trascino ? "z-20" : ""}`}
    >
      {i === MASSIMO_SLIDE && (
        <p className="px-4 pt-4 pb-2 text-[12px] font-semibold text-gray-700 dark:text-gray-300 border-b border-gray-200 dark:border-gray-700">
          Per il prossimo post: Instagram ne accetta 20
        </p>
      )}
      <div
        className={`relative flex items-stretch border-b border-gray-200 dark:border-gray-700 ${
          trascino
            ? "bg-white dark:bg-gray-700 shadow-xl"
            : attiva
              ? "bg-white dark:bg-gray-800 before:absolute before:left-0 before:inset-y-0 before:w-[3px] before:bg-indigo-600"
              : "hover:bg-white/60 dark:hover:bg-gray-800/60"
        }`}
      >
        <button type="button" onClick={onScegli} aria-current={attiva ? "true" : undefined} className={`min-w-0 flex-1 flex gap-3 pl-4 py-3 text-left ${i >= MASSIMO_SLIDE ? "opacity-70" : ""}`}>
          <span className="w-5 shrink-0 text-[13px] leading-snug font-bold tabular-nums text-gray-700 dark:text-gray-300">{i < MASSIMO_SLIDE ? i + 1 : ""}</span>
          <span className="min-w-0 flex-1">
            <span data-testo="" className={`line-clamp-2 break-words text-[13px] leading-snug ${testo ? "text-gray-900 dark:text-gray-100" : "text-gray-600 dark:text-gray-400"}`}>{testo || "Vuota"}</span>
            {(i === 0 || s.scaricata) && (
              <span className="mt-1 flex items-center gap-2 text-[12px] text-gray-600 dark:text-gray-400">
                {i === 0 && "Copertina"}
                {s.scaricata && (
                  <span className="inline-flex items-center gap-1">
                    <IcSpunta className="w-3.5 h-3.5" />
                    Scaricata
                  </span>
                )}
              </span>
            )}
          </span>
        </button>
        {trascinabile && (
          <button
            type="button"
            tabIndex={-1}
            onPointerDown={(e) => presa.start(e)}
            aria-label="Trascina per spostare"
            title="Trascina per spostare"
            className={`shrink-0 w-10 pointer-coarse:w-11 flex items-center justify-center touch-none text-gray-600 dark:text-gray-400 ${trascino ? "cursor-grabbing" : "cursor-grab"}`}
          >
            <IcManiglia className="w-5 h-5" />
          </button>
        )}
      </div>
    </Reorder.Item>
  );
}

/** Le slide in fila, piccole ma vere: dove non c'e' posto per una colonna. */
function Striscia({ modello, variante, slide, attiva, onScegli, onAggiungi }: { modello: Modello; variante: string; slide: Slide[]; attiva: string; onScegli: (k: string) => void; onAggiungi?: { testo: string; fai: () => void } }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = ref.current;
    const t = f?.querySelector<HTMLElement>('[aria-current="true"]');
    if (f && t) f.scrollTo({ left: t.offsetLeft - (f.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
  }, [attiva, slide]);
  return (
    <div ref={ref} aria-label="Slide" role="group" className="relative shrink-0 flex gap-2 px-4 pb-3 pt-1 overflow-x-auto hide-scrollbar">
      {slide.map((s, i) => (
        <button
          key={s.chiave}
          type="button"
          onClick={() => onScegli(s.chiave)}
          aria-current={s.chiave === attiva ? "true" : undefined}
          aria-label={`Slide ${i + 1}`}
          className={`shrink-0 rounded-md overflow-hidden ${i >= MASSIMO_SLIDE ? "opacity-40" : ""} ${
            s.chiave === attiva ? "outline outline-2 outline-offset-2 outline-indigo-600" : ""
          }`}
        >
          <span aria-hidden="true" className="block pointer-events-none">
            <Tela modello={modello} valori={s.valori} variante={variante} larghezza={44} indice={i} />
          </span>
        </button>
      ))}
      {onAggiungi && (
        <button type="button" onClick={onAggiungi.fai} aria-label={onAggiungi.testo} title={onAggiungi.testo} className="shrink-0 w-11 rounded-md border border-dashed border-gray-400 dark:border-gray-500 flex items-center justify-center text-gray-700 dark:text-gray-300">
          <IcAggiungi className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
