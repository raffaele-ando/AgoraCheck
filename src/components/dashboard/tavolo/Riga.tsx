/*
 * Un messaggio da leggere: il testo intero, una riga piccola di contorno, e i
 * due gesti. Niente cornice, niente da aprire per decidere.
 *
 * Il gesto pieno ce l'ha solo il messaggio su cui si e': dieci pulsanti
 * arancioni in colonna si vedevano prima dei messaggi.
 */
import { memo, useRef } from "react";
import { ateneoDi, statoDi, tipoDi, type MessaggioFlusso, type Passaggio } from "../../../flusso/messaggi";
import { dataBreve, giorno, nomeAteneo, TIPI } from "../pezzi/parole";
import { PAROLA, PIENO, SOLO_ICONA, TENUE } from "../pezzi/stili";
import { IcAltro, IcPubblicato, IcScelto, IcTrovata } from "../../ui/AcIcons";

export interface RigaProps {
  m: MessaggioFlusso;
  nome: string | null;
  qui: boolean;
  completo: boolean;
  /** Si dice l'ateneo quando se ne leggono piu' d'uno. */
  conAteneo: boolean;
  /** Si dice lo stato quando l'elenco ne mescola piu' d'uno. */
  conStato: boolean;
  spuntato: boolean | null;
  onQui: (id: string) => void;
  onPassa: (m: MessaggioFlusso, p: Passaggio) => void;
  onApri: (id: string) => void;
  onSlide: (m: MessaggioFlusso) => void;
  onStoria: (m: MessaggioFlusso) => void;
  onSpunta: (id: string) => void;
}

function Riga({ m, nome, qui, completo, conAteneo, conStato, spuntato, onQui, onPassa, onApri, onSlide, onStoria, onSpunta }: RigaProps) {
  const stato = statoDi(m);
  const tipo = tipoDi(m);
  const ateneo = ateneoDi(m);
  const contorno = [tipo !== "spotted" && TIPI[tipo], m.when, m.where, conAteneo && (ateneo ? nomeAteneo(ateneo) : "Senza ateneo"), nome].filter(Boolean) as string[];

  // Tenere premuto, col dito, comincia a selezionare: come nelle foto.
  const premuto = useRef(0);
  const tenuto = useRef(false);
  const lascia = () => window.clearTimeout(premuto.current);

  const primo = `${qui ? PIENO : `${TENUE} !text-gray-900 dark:!text-gray-100`} min-w-24`;
  const gesti =
    stato === "nuovo" ? (
      <>
        <button type="button" onClick={() => onPassa(m, "archivia")} className={completo ? TENUE : primo}>
          Archivia
        </button>
        {completo && (
          <button type="button" onClick={() => onPassa(m, "scegli")} className={primo}>
            Scegli
          </button>
        )}
      </>
    ) : stato === "archiviato" ? (
      <>
        <button type="button" onClick={() => onPassa(m, "nuovo")} className={completo ? TENUE : primo}>
          Rimetti fra i nuovi
        </button>
        {completo && (
          <button type="button" onClick={() => onPassa(m, "scegli")} className={primo}>
            Scegli
          </button>
        )}
      </>
    ) : !completo ? null : stato === "scelto" ? (
      <button type="button" onClick={() => onSlide(m)} className={primo}>
        {tipo === "sondaggio" ? "Apri la storia" : "Vedi la slide"}
      </button>
    ) : m.resolution || tipo === "sondaggio" ? (
      <button type="button" onClick={() => onStoria(m)} className={primo}>
        Storia dei risultati
      </button>
    ) : (
      <button type="button" onClick={() => onApri(m.id)} className={primo}>
        Com'è finita?
      </button>
    );

  return (
    <article
      id={`ac-msg-${m.id}`}
      data-riga={m.id}
      aria-current={qui ? "true" : undefined}
      onClick={(e) => {
        if (tenuto.current) return void (tenuto.current = false);
        if ((e.target as HTMLElement).closest("button, a, input")) return;
        if (window.getSelection()?.toString()) return;
        if (spuntato !== null) onSpunta(m.id);
        else onQui(m.id);
      }}
      onPointerDown={(e) => {
        tenuto.current = false;
        if (e.pointerType === "mouse" || spuntato !== null) return;
        premuto.current = window.setTimeout(() => {
          tenuto.current = true;
          onSpunta(m.id);
        }, 500);
      }}
      onPointerUp={lascia}
      onPointerMove={(e) => (Math.abs(e.movementY) > 3 ? lascia() : undefined)}
      onPointerCancel={lascia}
      className={`@container relative flex gap-4 py-4 [-webkit-touch-callout:none] ${spuntato !== null ? "cursor-pointer select-none" : ""}`}
    >
      {/* Il segno di dove si e': un filo, non un riquadro. */}
      {qui && spuntato === null && <span aria-hidden="true" className="absolute -left-5 md:-left-7 top-5 bottom-5 w-[3px] rounded-full bg-indigo-600" />}
      {spuntato !== null && (
        <input type="checkbox" checked={spuntato} onChange={() => onSpunta(m.id)} aria-label={`Seleziona «${(m.lookingFor ?? "").slice(0, 60)}»`} className="mt-1.5 !w-5 !h-5" />
      )}
      <div className="min-w-0 flex-1">
        <p data-testo="" className={`max-w-[60ch] whitespace-pre-wrap break-words text-[18px] leading-[1.5] ${qui || spuntato !== null ? "text-gray-900 dark:text-gray-50" : "text-gray-700 dark:text-gray-200"}`}>
          {m.lookingFor}
        </p>
        {tipo === "sondaggio" && !!m.pollOptions?.length && (
          <p data-testo="" className="mt-1 max-w-[60ch] text-[15px] text-gray-700 dark:text-gray-300">{m.pollOptions.join(" / ")}</p>
        )}
        {/* Contorno e gesti sulla stessa riga dove ci stanno: cosi' un messaggio e'
            una cosa sola, e se ne vedono di piu'. */}
        <div className="mt-1.5 max-w-[64ch] flex flex-col @[440px]:flex-row @[440px]:items-center gap-x-4">
          <div className="min-w-0 flex-1">
            <p className="text-[13px] leading-relaxed text-gray-600 dark:text-gray-400 break-words">
              {conStato && stato !== "nuovo" && (
                <span className="mr-2 inline-flex items-center gap-1 text-gray-900 dark:text-gray-100">
                  {stato === "scelto" ? <IcScelto className="w-4 h-4" /> : stato === "pubblicato" ? <IcPubblicato className="w-4 h-4" /> : null}
                  {stato === "scelto" ? "Scelto" : stato === "pubblicato" ? `Pubblicato il ${giorno(m.publishedAt)}` : "Archiviato"}
                </span>
              )}
              {!conStato && stato === "pubblicato" && <span className="mr-2">Uscito il {giorno(m.publishedAt)}</span>}
              <span data-testo="">
                {contorno.map((x, i) => (
                  <span key={i}>
                    <span className={x.length < 24 ? "whitespace-nowrap" : ""}>{x} ·</span>{" "}
                  </span>
                ))}
              </span>
              <span className="tabular-nums whitespace-nowrap">{dataBreve(m.createdAt)}</span>
            </p>
            {m.resolution && stato !== "nuovo" && (
              <p className="mt-1 flex items-start gap-1 text-[13px] text-emerald-800 dark:text-emerald-300">
                <IcTrovata className="w-4 h-4 mt-px shrink-0" />
                <span data-testo="" className="min-w-0 break-words">{m.resolution}</span>
              </p>
            )}
          </div>
          {spuntato === null && (
            <div className="shrink-0 -mr-2  flex items-center justify-end gap-1">
              {completo && stato === "nuovo" && qui && (
                <button type="button" onClick={() => onSlide(m)} className={`${PAROLA} md:hidden max-md:mr-auto`}>
                  Come viene
                </button>
              )}
              <button type="button" onClick={() => onApri(m.id)} aria-label="Altro su questo messaggio" title="Altro" className={SOLO_ICONA}>
                <IcAltro className="w-5 h-5" />
              </button>
              {gesti}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default memo(Riga);
