/*
 * Si scrive sulla slide, non in un modulo a lato.
 *
 * Prima ogni testo stava in due posti: grande sulla slide e di nuovo in una
 * casella accanto, e l'occhio faceva avanti e indietro. Qui si tocca il testo e
 * lo si cambia dov'e'. Col mouse la casella sta esattamente sopra la scritta e
 * ne copia le misure; col dito, dove la slide e' piccola e la tastiera grande,
 * il campo sale sopra la tastiera e la slide si aggiorna mentre si scrive.
 *
 * Cio' che manca — un dove, una fonte, una foto — non ha una scritta da
 * toccare: chi chiama lo mostra come «+ Dove».
 */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { elementiDi, posizione, visibile } from "../../../studio/Tela";
import { FORMATI, type Campo, type Elemento, type Modello, type Valori } from "../../../studio/tipi";
import { INCHIOSTRO } from "../pezzi/stili";
import { useMedia } from "../pezzi/useMedia";

/** Un carattere che non si vede e non e' vuoto: fa comparire la riga su cui si sta per scrivere. */
const INVISIBILE = "\u200b";
const nomeCorto = (c: Campo) => c.nome.replace(/ \(.*\)$/, "");
const campoDi = (e: Elemento) => (e.tipo === "testo" ? e.campo ?? e.scrive : e.tipo === "immagine" ? e.campo : undefined);

export function useScrittura({
  modello,
  valori,
  variante,
  chiave,
  onCampo,
  campi,
}: {
  modello: Modello;
  valori: Valori;
  variante: string;
  /** Cambia slide, e la scrittura si chiude. */
  chiave: string;
  onCampo: (campo: string, v: string | number | boolean) => void;
  /** I campi che si possono toccare. */
  campi: Campo[];
}) {
  const [attivo, setAttivo] = useState<string | null>(null);
  const dito = useMedia("(pointer: coarse)");
  const file = useRef<HTMLInputElement>(null);
  const perFoto = useRef<string | null>(null);
  useEffect(() => setAttivo(null), [chiave, modello.id]);

  const vuoto = (id: string) => String(valori[id] ?? "").trim() === "";
  const visti: Valori = attivo && vuoto(attivo) ? { ...valori, [attivo]: INVISIBILE } : valori;
  const per = new Map(campi.map((c) => [c.id, c]));
  const elementi = elementiDi(modello, visti, variante).filter((e) => {
    const c = campoDi(e);
    return c && per.has(c) && visibile(e, visti) && (e.tipo !== "immagine" || !vuoto(c));
  });
  const inVista = new Set(elementi.map((e) => campoDi(e)!));

  const tocca = (id: string) => {
    if (per.get(id)?.tipo === "immagine") {
      perFoto.current = id;
      file.current?.click();
    } else setAttivo(id);
  };
  const scrivibili = campi.filter((c) => c.tipo === "testo" || c.tipo === "paragrafo" || c.tipo === "immagine");
  const mancanti = scrivibili.filter((c) => !inVista.has(c.id)).map((c) => ({ id: c.id, nome: nomeCorto(c), fai: () => tocca(c.id) }));
  const prossimo = (passo: 1 | -1) => {
    const ordine = campi.filter((c) => c.tipo !== "immagine" && inVista.has(c.id)).map((c) => c.id);
    const i = ordine.indexOf(attivo!);
    return ordine[i + passo] ?? null;
  };

  const campoAttivo = attivo ? per.get(attivo) : undefined;
  const cambia = (testo: string) => {
    if (!campoAttivo) return;
    if (campoAttivo.tipo === "numero") {
      const n = parseInt(testo.replace(/\D/g, "") || "0", 10);
      onCampo(campoAttivo.id, Math.max(campoAttivo.min ?? 0, Math.min(campoAttivo.max ?? 100, n)));
    } else onCampo(campoAttivo.id, testo.replace(/\u200b/g, ""));
  };
  const testoAttivo = campoAttivo ? String(valori[campoAttivo.id] ?? "") : "";

  /** Cio' che sta sopra alla tela: va dentro lo stesso riquadro, in posizione relativa. */
  const sopra = (larghezza: number) => {
    const f = FORMATI[modello.formato] ?? FORMATI.storia;
    const altezza = (larghezza / f.larghezza) * f.altezza;
    return (
      <>
        {elementi.map((e) => {
          const id = campoDi(e)!;
          if (id === attivo && !dito) return <Casella key={id} elemento={e} campo={campoAttivo!} testo={testoAttivo} larghezza={larghezza} altezza={altezza} dipende={visti} onCambia={cambia} onFine={() => setAttivo(null)} onVai={(p) => setAttivo(prossimo(p))} />;
          return (
            <button
              key={id}
              type="button"
              data-tocca={id}
              onClick={() => tocca(id)}
              aria-label={`Modifica ${nomeCorto(per.get(id)!).toLowerCase()}`}
              title="Modifica"
              style={{ ...posizione(e, larghezza, altezza), zIndex: 5 }}
              className={`rounded cursor-text pointer-coarse:after:absolute pointer-coarse:after:-inset-3 ${id === attivo ? "outline outline-2 outline-[#a84600]" : "hover:outline hover:outline-1 hover:outline-dashed hover:outline-[#a84600]"}`}
            />
          );
        })}
        <input
          ref={file}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const x = e.target.files?.[0];
            const id = perFoto.current;
            e.target.value = "";
            if (!x || !id) return;
            const r = new FileReader();
            r.onload = () => onCampo(id, String(r.result || ""));
            r.readAsDataURL(x);
          }}
        />
        {campoAttivo && dito && <InBasso campo={campoAttivo} testo={testoAttivo} onCambia={cambia} onFine={() => setAttivo(null)} />}
      </>
    );
  };
  return { sopra, visti, mancanti, attivo, nascosto: dito ? null : attivo, scriveColDito: !!attivo && dito, togliFoto: campi.filter((c) => c.tipo === "immagine" && !vuoto(c.id)).map((c) => ({ id: c.id, nome: nomeCorto(c), fai: () => onCampo(c.id, "") })) };
}

/** La casella sopra la scritta: stesso carattere, stesso corpo, stesso posto. */
function Casella({ elemento, campo, testo, larghezza, altezza, dipende, onCambia, onFine, onVai }: {
  elemento: Elemento;
  campo: Campo;
  testo: string;
  larghezza: number;
  altezza: number;
  dipende: unknown;
  onCambia: (t: string) => void;
  onFine: () => void;
  onVai: (p: 1 | -1) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [stile, setStile] = useState<React.CSSProperties>({});
  useLayoutEffect(() => {
    const s = ref.current?.closest("[data-palco]")?.querySelector<HTMLElement>(`[data-scritta="${campo.id}"]`);
    if (!s) return;
    const c = getComputedStyle(s);
    setStile({ fontFamily: c.fontFamily, fontSize: c.fontSize, fontWeight: c.fontWeight, fontStyle: c.fontStyle, lineHeight: c.lineHeight, letterSpacing: c.letterSpacing, textAlign: c.textAlign as React.CSSProperties["textAlign"], textTransform: c.textTransform as React.CSSProperties["textTransform"], color: c.color });
  }, [campo.id, dipende, larghezza]);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const verticale = elemento.tipo === "testo" ? elemento.verticale ?? "flex-start" : "flex-start";
  return (
    <div style={{ ...posizione(elemento, larghezza, altezza), zIndex: 6, display: "flex", flexDirection: "column", justifyContent: verticale }} className="rounded outline outline-2 outline-offset-4 outline-[#a84600]">
      <textarea
        ref={ref}
        data-nuda=""
        value={testo}
        rows={1}
        aria-label={nomeCorto(campo)}
        onChange={(e) => onCambia(e.target.value)}
        onBlur={onFine}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Escape" || (e.key === "Enter" && campo.tipo !== "paragrafo")) {
            e.preventDefault();
            onFine();
          } else if (e.key === "Tab") {
            e.preventDefault();
            onVai(e.shiftKey ? -1 : 1);
          }
        }}
        style={{ ...stile, background: "transparent", border: 0, padding: 0, width: "100%", maxHeight: "100%", overflowWrap: "anywhere" }}
        className="block resize-none outline-none [field-sizing:content]"
      />
    </div>
  );
}

/** Quanto schermo resta sopra la tastiera. */
export function useVisibile(attivo: boolean) {
  const [v, setV] = useState<{ alto: number; sopra: number } | null>(null);
  useEffect(() => {
    const w = window.visualViewport;
    if (!attivo || !w) return setV(null);
    const f = () => setV({ alto: w.height, sopra: w.offsetTop });
    f();
    w.addEventListener("resize", f);
    w.addEventListener("scroll", f);
    return () => {
      w.removeEventListener("resize", f);
      w.removeEventListener("scroll", f);
    };
  }, [attivo]);
  return v;
}

/** Il campo sopra la tastiera, grande abbastanza da leggerci. */
function InBasso({ campo, testo, onCambia, onFine }: { campo: Campo; testo: string; onCambia: (t: string) => void; onFine: () => void }) {
  const v = useVisibile(true);
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const e = ref.current;
    e?.focus();
    e?.setSelectionRange(e.value.length, e.value.length);
  }, [campo.id]);
  const giu = v ? Math.max(0, window.innerHeight - v.alto - v.sopra) : 0;
  return createPortal(
    <div className="ac-next">
      <div data-sopra="" style={{ bottom: giu }} className="fixed inset-x-0 z-[90] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] bg-gray-50 dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
        <label className="block text-[13px] text-gray-600 dark:text-gray-400">
          {nomeCorto(campo)}
          <span className="mt-1 flex items-end gap-3">
            <textarea
              ref={ref}
              value={testo}
              rows={1}
              inputMode={campo.tipo === "numero" ? "numeric" : undefined}
              placeholder={campo.esempio}
              onChange={(e) => onCambia(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" || (e.key === "Enter" && campo.tipo !== "paragrafo")) {
                  e.preventDefault();
                  onFine();
                }
              }}
              className="min-w-0 flex-1 min-h-11 max-h-[30dvh] px-3 py-2.5 rounded-lg border text-[16px] leading-snug text-gray-900 dark:text-gray-100 outline-none focus:border-indigo-600 resize-none [field-sizing:content]"
            />
            <button type="button" onClick={onFine} className={INCHIOSTRO}>
              Fatto
            </button>
          </span>
        </label>
      </div>
    </div>,
    document.body,
  );
}
