/*
 * Ritoccare: la slide grande, e accanto cio' che ci si puo' cambiare.
 *
 * Toccando una scritta sulla slide ci si trova gia' nel campo giusto. Col dito
 * il campo sale sopra la tastiera, cosi' la slide resta in vista mentre si
 * scrive; col mouse sta accanto.
 */
import { useCallback, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  ImagePlus,
  MapPin,
  MessageCircle,
  Palette,
  Pointer,
  School,
  Trash2,
  Type,
  type LucideIcon,
} from "lucide-react";
import { Bottone, Nota, Radice, Tondo } from "../../componenti";
import Tela, { elementiDi, posizione, visibile } from "../../studio/Tela";
import { FORMATI, type Campo as CampoModello, type Elemento, type Modello, type Valori } from "../../studio/tipi";
import { proporzione, useLarghezza } from "../comune/Slide";

interface SlideDaRitoccare {
  chiave: string;
  valori: Valori;
}
const nomeCorto = (c: CampoModello) => c.nome.replace(/ \(.*\)$/, "");
const campoDi = (e: Elemento) =>
  e.tipo === "testo" ? (e.campo ?? e.scrive) : e.tipo === "immagine" ? e.campo : undefined;
const ICONE: Record<string, LucideIcon> = {
  quando: CalendarDays,
  dove: MapPin,
  messaggio: MessageCircle,
  ateneo: School,
};
const daDito = () => window.matchMedia("(pointer: coarse)").matches;

export default function Ritocca({
  modello,
  variante,
  onVariante,
  slide,
  qui,
  onQui,
  onCampo,
  solo,
  children,
}: {
  modello: Modello;
  variante: string;
  onVariante: (v: string) => void;
  slide: SlideDaRitoccare[];
  qui: number;
  onQui: (i: number) => void;
  onCampo: (chiave: string, campo: string, v: string | number) => void;
  /** I campi che si possono cambiare; senza, tutti. */
  solo?: string[];
  /** Altri comandi, per la slide che si guarda. */
  children?: (i: number) => ReactNode;
}) {
  const s = slide[qui];
  const campi = modello.campi.filter((c) => !solo || solo.includes(c.id));
  const [stretto, setStretto] = useState(false);
  const chiave = s?.chiave ?? "";
  const misura = JSON.stringify(s?.valori ?? null).length;
  useEffect(() => setStretto(false), [chiave, misura]);
  const segnala = useCallback((_: string, entra: boolean) => !entra && setStretto(true), []);

  const [aperto, setAperto] = useState<string | null>(null);
  useEffect(() => setAperto(null), [chiave]);
  const [dito] = useState(daDito);
  const attrezzi = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const perFoto = useRef("");
  const tocca = (c: CampoModello) => {
    if (c.tipo === "immagine") {
      perFoto.current = c.id;
      file.current?.click();
    } else if (dito) setAperto(c.id);
    else {
      const e = attrezzi.current?.querySelector<HTMLInputElement>(`[data-campo="${c.id}"]`);
      e?.focus();
      e?.select();
    }
  };
  if (!s) return null;
  const scrivi = (c: CampoModello, testo: string) => {
    if (c.tipo !== "numero") return onCampo(chiave, c.id, testo);
    const n = parseInt(testo.replace(/\D/g, "") || "0", 10);
    onCampo(chiave, c.id, Math.max(c.min ?? 0, Math.min(c.max ?? 100, n)));
  };
  const valore = (c: CampoModello) => String(s.valori[c.id] ?? "");
  const attivo = campi.find((c) => c.id === aperto);
  const varianti = modello.varianti ?? [];
  return (
    <div className="ritocca">
      <div
        className="vista"
        style={
          {
            "--r":
              (FORMATI[modello.formato] ?? FORMATI.storia!).larghezza /
              (FORMATI[modello.formato] ?? FORMATI.storia!).altezza,
            "--giu": slide.length > 1 ? "52px" : "0px",
          } as CSSProperties
        }
      >
        <Nastro
          modello={modello}
          variante={variante}
          slide={slide}
          qui={qui}
          onQui={onQui}
          campi={campi}
          onTocca={tocca}
          onNonEntra={segnala}
          attivo={aperto}
        />
        <p className="tocca">
          <Pointer size={16} aria-hidden />
          Tocca un testo per cambiarlo
        </p>
        {slide.length > 1 && (
          <div className="gira-slide">
            <Tondo
              rialzato
              icona={ArrowLeft}
              nome="Slide precedente"
              disabled={qui === 0}
              onClick={() => onQui(qui - 1)}
            />
            <span role="status">
              <b>{qui + 1}</b> di {slide.length}
            </span>
            <Tondo
              rialzato
              icona={ArrowRight}
              nome="Slide successiva"
              disabled={qui === slide.length - 1}
              onClick={() => onQui(qui + 1)}
            />
          </div>
        )}
      </div>
      <div className={`attrezzi ${campi.some((c) => c.tipo === "numero") ? "a-coppie" : ""}`} ref={attrezzi}>
        <h2>
          <Type size={20} aria-hidden />
          Testi
        </h2>
        {stretto && <Nota>Il testo è lungo, quindi sulla slide appare più piccolo.</Nota>}
        {campi.map((c, i) => {
          // Un testo seguito dalla sua percentuale le sta accanto.
          const lato = c.tipo === "numero" ? "stretto" : campi[i + 1]?.tipo === "numero" ? "largo" : "";
          const I = ICONE[c.id];
          const etichetta = (
            <span>
              {I && <I size={16} aria-hidden />}
              {nomeCorto(c)}
            </span>
          );
          if (c.tipo === "immagine")
            return (
              <div key={c.id} className="campo">
                {etichetta}
                <div className="due-bottoni">
                  <Bottone icona={ImagePlus} onClick={() => tocca(c)}>
                    {valore(c) ? "Cambia immagine" : "Scegli un'immagine"}
                  </Bottone>
                  {valore(c) && (
                    <Bottone tipo="nudo" icona={Trash2} onClick={() => onCampo(chiave, c.id, "")}>
                      Togli
                    </Bottone>
                  )}
                </div>
              </div>
            );
          if (dito)
            return (
              <button
                key={c.id}
                type="button"
                className={`campo ${lato}`}
                onClick={() => tocca(c)}
                aria-label={`Cambia ${nomeCorto(c).toLowerCase()}`}
              >
                {etichetta}
                <span className={`casella a-capo ${valore(c) ? "" : "vuota"}`}>
                  {valore(c) || c.esempio || "Vuoto"}
                </span>
              </button>
            );
          const p = {
            "data-campo": c.id,
            "aria-label": nomeCorto(c),
            value: valore(c),
            placeholder: c.esempio,
            className: "casella",
          };
          return (
            <label key={c.id} className={`campo ${lato}`}>
              {etichetta}
              {c.tipo === "paragrafo" ? (
                <textarea {...p} rows={3} onChange={(e) => scrivi(c, e.target.value)} />
              ) : (
                <input
                  {...p}
                  inputMode={c.tipo === "numero" ? "numeric" : undefined}
                  onChange={(e) => scrivi(c, e.target.value)}
                />
              )}
            </label>
          );
        })}
        {varianti.length > 1 && (
          <>
            <h2>
              <Palette size={20} aria-hidden />
              {slide.length > 1 ? "Colore di tutto il post" : "Colore"}
            </h2>
            <div className="colori" role="radiogroup" aria-label="Colore">
              {varianti.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  aria-checked={variante === v.id}
                  onClick={() => onVariante(v.id)}
                >
                  <i style={{ background: v.fondo ?? modello.fondo }} />
                  {v.nome}
                </button>
              ))}
            </div>
          </>
        )}
        {children && <div className="altro-slide">{children(qui)}</div>}
      </div>
      <input
        ref={file}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          const id = perFoto.current;
          e.target.value = "";
          if (!f || !id) return;
          const r = new FileReader();
          r.onload = () => onCampo(chiave, id, String(r.result || ""));
          r.readAsDataURL(f);
        }}
      />
      {attivo && (
        <SopraLaTastiera
          campo={attivo}
          testo={valore(attivo)}
          onCambia={(t) => scrivi(attivo, t)}
          onFine={() => setAperto(null)}
          slide={
            <SlideViva
              modello={modello}
              variante={variante}
              valori={s.valori}
              indice={qui}
              campi={campi}
              onTocca={tocca}
              attivo={aperto}
            />
          }
        />
      )}
    </div>
  );
}

/** Le slide in fila, da sfogliare col dito. Si disegnano solo quelle vicine. */
function Nastro({
  modello,
  variante,
  slide,
  qui,
  onQui,
  campi,
  onTocca,
  onNonEntra,
  attivo,
}: {
  modello: Modello;
  variante: string;
  slide: SlideDaRitoccare[];
  qui: number;
  onQui: (i: number) => void;
  campi: CampoModello[];
  onTocca: (c: CampoModello) => void;
  onNonEntra: (campo: string, entra: boolean) => void;
  attivo: string | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const fermo = useRef<ReturnType<typeof setTimeout>>(undefined);
  const primo = useRef(true);
  useEffect(() => {
    const n = ref.current;
    if (!n) return;
    const arrivo = qui * n.clientWidth;
    if (Math.abs(n.scrollLeft - arrivo) > 4)
      n.scrollTo({ left: arrivo, behavior: primo.current ? "instant" : "smooth" });
    primo.current = false;
  }, [qui, slide.length]);
  return (
    <div
      ref={ref}
      className="nastro"
      onScroll={(e) => {
        const n = e.currentTarget;
        clearTimeout(fermo.current);
        fermo.current = setTimeout(() => {
          const i = Math.round(n.scrollLeft / Math.max(1, n.clientWidth));
          if (i !== qui && i < slide.length) onQui(i);
        }, 90);
      }}
    >
      {slide.map((s, i) => (
        <div key={s.chiave} aria-hidden={i !== qui} inert={i !== qui}>
          {Math.abs(i - qui) <= 1 ? (
            <SlideViva
              modello={modello}
              variante={variante}
              valori={s.valori}
              indice={i}
              campi={campi}
              onTocca={onTocca}
              attivo={i === qui ? attivo : null}
              onNonEntra={i === qui ? onNonEntra : undefined}
            />
          ) : (
            <span className="slide" style={{ aspectRatio: proporzione(modello) }} />
          )}
        </div>
      ))}
    </div>
  );
}
/** La slide coi suoi testi da toccare. */
function SlideViva({
  modello,
  variante,
  valori,
  indice,
  campi,
  onTocca,
  attivo,
  onNonEntra,
}: {
  modello: Modello;
  variante: string;
  valori: Valori;
  indice: number;
  campi: CampoModello[];
  onTocca: (c: CampoModello) => void;
  attivo: string | null;
  onNonEntra?: (campo: string, entra: boolean) => void;
}) {
  const [ref, larga] = useLarghezza<HTMLDivElement>();
  const f = FORMATI[modello.formato] ?? FORMATI.storia!;
  const alta = (larga / f.larghezza) * f.altezza;
  const per = new Map(campi.map((c) => [c.id, c]));
  return (
    <div
      ref={ref}
      data-viva=""
      className="slide viva"
      style={{ aspectRatio: proporzione(modello), "--r": f.larghezza / f.altezza } as CSSProperties}
    >
      {larga > 0 && (
        <>
          <Tela
            modello={modello}
            valori={valori}
            variante={variante}
            larghezza={larga}
            indice={Math.min(indice, 19)}
            onNonEntra={onNonEntra}
          />
          {elementiDi(modello, valori, variante).map((e) => {
            const c = per.get(campoDi(e) ?? "");
            if (!c || !visibile(e, valori)) return null;
            return (
              <button
                key={e.id}
                type="button"
                data-tocca={c.id}
                aria-label={`Cambia ${nomeCorto(c).toLowerCase()}`}
                title="Cambia"
                className={attivo === c.id ? "attivo" : ""}
                style={posizione(e, larga, alta)}
                onClick={() => onTocca(c)}
              />
            );
          })}
        </>
      )}
    </div>
  );
}
/** Col dito: la slide sopra, il campo appoggiato alla tastiera. */
function SopraLaTastiera({
  campo,
  testo,
  onCambia,
  onFine,
  slide,
}: {
  campo: CampoModello;
  testo: string;
  onCambia: (t: string) => void;
  onFine: () => void;
  slide: ReactNode;
}) {
  const radice = useContext(Radice);
  const [vista, setVista] = useState(() => ({
    alta: window.visualViewport?.height ?? window.innerHeight,
    sopra: window.visualViewport?.offsetTop ?? 0,
  }));
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const w = window.visualViewport;
    if (!w) return;
    const f = () => setVista({ alta: w.height, sopra: w.offsetTop });
    w.addEventListener("resize", f);
    w.addEventListener("scroll", f);
    return () => {
      w.removeEventListener("resize", f);
      w.removeEventListener("scroll", f);
    };
  }, []);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    ref.current?.setSelectionRange(testo.length, testo.length);
    // Solo quando cambia il campo: mentre si scrive il cursore non si tocca.
  }, [campo.id]);
  if (!radice) return null;
  return createPortal(
    <div
      className="sopra-tastiera"
      role="dialog"
      aria-label={nomeCorto(campo)}
      style={{ height: vista.alta, top: vista.sopra }}
    >
      <div className="scena" onClick={(e) => e.target === e.currentTarget && onFine()}>
        {slide}
      </div>
      <label>
        <span>{nomeCorto(campo)}</span>
        <span>
          <textarea
            ref={ref}
            rows={1}
            className="casella"
            value={testo}
            placeholder={campo.esempio}
            inputMode={campo.tipo === "numero" ? "numeric" : undefined}
            onChange={(e) => onCambia(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" || (e.key === "Enter" && campo.tipo !== "paragrafo")) {
                e.preventDefault();
                onFine();
              }
            }}
          />
          <Bottone tipo="pieno" icona={Check} onClick={onFine}>
            Fatto
          </Bottone>
        </span>
      </label>
    </div>,
    radice,
  );
}
