/*
 * Una riga dell'elenco: il testo, perche' e' su quello che si decide, e sotto
 * cio' che serve a riconoscerlo. Il nome c'e' solo quando c'e': «Non
 * identificato» ripetuto su quasi tutte le righe non diceva niente.
 */
import { memo } from "react";
import { statoDi, tipoDi, ateneoDi, type MessaggioFlusso } from "../../../flusso/messaggi";
import SegnoStato from "../pezzi/SegnoStato";
import { dataBreve, nomeAteneo, TIPI } from "../pezzi/parole";
import { IcTrovata } from "../../ui/AcIcons";

interface Props {
  m: MessaggioFlusso;
  nome: string | null;
  aperto: boolean;
  /** Si dice lo stato solo dove l'elenco ne mescola piu' d'uno. */
  conStato: boolean;
  /** `null` fuori dalla selezione. */
  spuntato: boolean | null;
  onApri: (id: string) => void;
}

function RigaMessaggio({ m, nome, aperto, conStato, spuntato, onApri }: Props) {
  const tipo = tipoDi(m);
  const ateneo = ateneoDi(m);
  const chi = [ateneo && nomeAteneo(ateneo), tipo !== "spotted" && TIPI[tipo], nome].filter(Boolean).join(" · ");
  const acceso = spuntato === null ? aperto : spuntato;
  return (
    <button
      type="button"
      id={`ac-msg-${m.id}`}
      data-riga=""
      onClick={() => onApri(m.id)}
      aria-current={spuntato === null && aperto ? "true" : undefined}
      role={spuntato === null ? undefined : "checkbox"}
      aria-checked={spuntato === null ? undefined : spuntato}
      className={`relative w-full flex gap-3 text-left px-4 py-3 border-b border-gray-200 dark:border-gray-700 ${
        acceso
          ? "bg-white dark:bg-gray-800 before:absolute before:left-0 before:inset-y-0 before:w-[3px] before:bg-indigo-600"
          : "hover:bg-white/60 dark:hover:bg-gray-800/60"
      }`}
    >
      {spuntato !== null && (
        <span
          aria-hidden="true"
          className={`mt-0.5 shrink-0 w-5 h-5 rounded border flex items-center justify-center ${
            spuntato ? "bg-indigo-600 border-indigo-600 text-su-accento" : "bg-white dark:bg-gray-800 border-gray-400 dark:border-gray-500"
          }`}
        >
          {spuntato && (
            <svg viewBox="0 0 12 12" className="w-3 h-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2.5 6.5l2.3 2.3 4.7-5.3" />
            </svg>
          )}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span data-testo="" className="line-clamp-2 break-words text-[15px] leading-snug text-gray-900 dark:text-gray-100">
          {m.lookingFor}
        </span>
        <span className="mt-1 flex items-center gap-3 text-[12px] text-gray-600 dark:text-gray-400">
          <span className="min-w-0 truncate">{chi || nomeAteneo("")}</span>
          {conStato && <SegnoStato stato={statoDi(m)} />}
          {m.resolution && (
            <span className="shrink-0 text-emerald-800 dark:text-emerald-300">
              <IcTrovata className="w-4 h-4" />
              <span className="sr-only">Con esito</span>
            </span>
          )}
          <span className="ml-auto shrink-0 tabular-nums">{dataBreve(m.createdAt)}</span>
        </span>
      </span>
    </button>
  );
}

export default memo(RigaMessaggio);
