/*
 * Tutto cio' che di un messaggio serve ogni tanto: chi l'ha mandato, com'e'
 * finita, l'ateneo, la storia, i dati tecnici. Arriva di lato e se ne va, senza
 * lasciare il tavolo. Stava sempre in vista accanto al testo, e pesava uguale.
 */
import { useState } from "react";
import { ateneoDi, statoDi, tipoDi, type Passaggio } from "../../../flusso/messaggi";
import type { ConSlide } from "../../../flusso/slide";
import DatiTecnici from "../pezzi/DatiTecnici";
import Finestra from "../pezzi/Finestra";
import { dataPiena, NON_IDENTIFICATO, quanti, TIPI } from "../pezzi/parole";
import SceltaAteneo from "../pezzi/SceltaAteneo";
import { SOLO_ICONA } from "../pezzi/stili";
import { useCopia, useSalvaDopo } from "../pezzi/strumenti";
import { IcApri, IcArchivia, IcChiudi, IcCopia, IcElimina, IcFreccia, IcInstagram, IcMessaggi, IcPubblicato, IcScelto, IcScollega, IcStoria } from "../../ui/AcIcons";

export interface ChiE {
  nome: string | null;
  profilo: string;
  instagram: string[];
  alias: string[];
}

const RIGA_AZIONE =
  "w-full min-h-12 -mx-3 px-3 box-content rounded-lg flex items-center gap-3 text-left text-[15px] text-gray-900 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700";
const TITOLETTO = "mb-1 text-[13px] text-gray-600 dark:text-gray-400";

export default function Foglio({
  m,
  chi,
  completo,
  onChiudi,
  onPassa,
  onAteneo,
  onEsito,
  onProfilo,
  onStoria,
  onElimina,
  onLibera,
}: {
  m: ConSlide & { parsedAdvanced?: any; profileGroupId?: string };
  chi: ChiE;
  completo: boolean;
  onChiudi: () => void;
  onPassa: (p: Passaggio) => void;
  onAteneo: (a: string) => void;
  onEsito: (id: string, testo: string) => void;
  onProfilo: (pid: string) => void;
  onStoria: (risultati: boolean) => void;
  onElimina: () => void;
  onLibera: () => void;
}) {
  const copia = useCopia();
  const stato = statoDi(m);
  const tipo = tipoDi(m);
  const [esito, setEsito] = useState(m.resolution ?? "");
  const salva = useSalvaDopo<string>((t) => onEsito(m.id, t), 700);

  const passi = (
    [
      stato !== "scelto" && completo && ["Scegli", IcScelto, "scegli"],
      stato !== "pubblicato" && completo && ["Segna pubblicato", IcPubblicato, "pubblica"],
      stato !== "nuovo" && ["Rimetti fra i nuovi", IcMessaggi, "nuovo"],
      stato !== "archiviato" && (completo || stato === "nuovo") && ["Archivia", IcArchivia, "archivia"],
    ] as (false | [string, typeof IcScelto, Passaggio])[]
  ).filter(Boolean) as [string, typeof IcScelto, Passaggio][];

  return (
    <Finestra
      nome="Messaggio"
      onChiudi={onChiudi}
      lato
      sfondo="fixed inset-0 z-[70] bg-black/20 flex justify-end"
      className="w-full max-w-[440px] h-full overflow-y-auto overscroll-contain bg-gray-50 dark:bg-gray-800 shadow-2xl"
    >
      <div className="sticky top-0 z-10 h-14 pl-6 pr-2 flex items-center justify-between bg-gray-50 dark:bg-gray-800">
        <h2 className="text-[13px] tabular-nums text-gray-600 dark:text-gray-400">
          {TIPI[tipo]}, arrivato il {dataPiena(m.createdAt)}
        </h2>
        <button type="button" onClick={onChiudi} aria-label="Chiudi" className={SOLO_ICONA}>
          <IcChiudi className="w-5 h-5" />
        </button>
      </div>
      <div className="px-6 pb-8 space-y-8">
        <p data-testo="" className="text-[18px] leading-[1.5] whitespace-pre-wrap break-words text-gray-900 dark:text-gray-50">{m.lookingFor}</p>

        {tipo !== "sondaggio" && (
          <label className="block">
            <span className={`block ${TITOLETTO}`}>Com'è finita?</span>
            <textarea
              value={esito}
              onChange={(e) => {
                setEsito(e.target.value);
                salva(e.target.value.trim(), m.id);
              }}
              rows={1}
              placeholder="Per esempio: si sono trovati"
              className="w-full min-h-11 px-3 py-2.5 rounded-lg border bg-white text-[15px] leading-snug text-gray-900 dark:text-gray-100 outline-none focus:border-indigo-600 resize-none [field-sizing:content]"
            />
          </label>
        )}

        {(completo || chi.instagram.length > 0) && (
          <section>
            <h3 className={TITOLETTO}>Chi l'ha mandato</h3>
            {completo && (
              <button type="button" onClick={() => onProfilo(chi.profilo)} className={`${RIGA_AZIONE} justify-between`}>
                <span className="min-w-0">
                  <span data-testo="" className="block break-words">{chi.nome ?? NON_IDENTIFICATO}</span>
                  {chi.alias.length > 0 && <span className="block text-[13px] text-gray-600 dark:text-gray-400">{quanti(chi.alias.length, "possibile alias", "possibili alias")}</span>}
                </span>
                <IcFreccia className="w-4 h-4 shrink-0 text-gray-600 dark:text-gray-400" />
              </button>
            )}
            {chi.instagram.map((t) => (
              <a key={t} href={`https://instagram.com/${t}`} target="_blank" rel="noopener noreferrer" className={RIGA_AZIONE}>
                <IcInstagram className="w-4 h-4 shrink-0" />
                <span className="min-w-0 break-all">@{t}</span>
              </a>
            ))}
          </section>
        )}

        <label className="block">
          <span className={`block ${TITOLETTO}`}>Ateneo</span>
          <SceltaAteneo valore={ateneoDi(m)} onCambia={onAteneo} className="w-full" />
        </label>

        <section>
          {passi.map(([testo, Icona, passo]) => (
            <button key={passo} type="button" onClick={() => onPassa(passo)} className={RIGA_AZIONE}>
              <Icona className="w-4 h-4 shrink-0" />
              {testo}
            </button>
          ))}
          {completo && (
            <>
              <button type="button" onClick={() => onStoria(false)} className={RIGA_AZIONE}>
                <IcStoria className="w-4 h-4 shrink-0" />
                {tipo === "sondaggio" ? "Storia sondaggio" : "Crea storia"}
              </button>
              {(stato === "pubblicato" || !!m.resolution || tipo === "sondaggio") && (
                <button type="button" onClick={() => onStoria(true)} className={RIGA_AZIONE}>
                  <IcStoria className="w-4 h-4 shrink-0" />
                  Storia dei risultati
                </button>
              )}
            </>
          )}
          <button type="button" onClick={() => copia(m.lookingFor ?? "", "Testo copiato")} className={RIGA_AZIONE}>
            <IcCopia className="w-4 h-4 shrink-0" />
            Copia il testo
          </button>
          {completo && m.profileGroupId && (
            <button type="button" onClick={onLibera} className={RIGA_AZIONE}>
              <IcScollega className="w-4 h-4 shrink-0" />
              Rimuovi dal gruppo
            </button>
          )}
          <button type="button" onClick={onElimina} className={`${RIGA_AZIONE} mt-4 !text-red-700 dark:!text-red-400`}>
            <IcElimina className="w-4 h-4 shrink-0" />
            Elimina
          </button>
        </section>

        {completo && (
          <details className="group">
            <summary className="min-h-11 flex items-center justify-between cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[13px] text-gray-600 dark:text-gray-400">
              Dati tecnici
              <IcApri className="w-4 h-4 group-open:rotate-180" />
            </summary>
            <div className="space-y-4">
              <button type="button" onClick={() => copia(m.id, "Identificativo copiato")} title="Copia l'identificativo del messaggio" className="min-h-11 md:min-h-8 text-[12px] font-mono text-gray-600 dark:text-gray-400 hover:underline">
                Codice {m.id}
              </button>
              <DatiTecnici msg={m as any} avanzati={m.parsedAdvanced ?? null} />
            </div>
          </details>
        )}
      </div>
    </Finestra>
  );
}
