/*
 * Il messaggio aperto: tutto quello che serve a decidere, e in fondo, sempre
 * nello stesso punto, le azioni. La piena e' quella che porta avanti il
 * messaggio dallo stato in cui e'; le altre stanno accanto, le rare in «Altro».
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { ateneoDi, statoDi, tipoDi, type Passaggio } from "../../../flusso/messaggi";
import type { ConSlide } from "../../../flusso/slide";
import DatiTecnici from "../pezzi/DatiTecnici";
import Menu, { type Voce } from "../pezzi/Menu";
import SceltaAteneo from "../pezzi/SceltaAteneo";
import SegnoStato from "../pezzi/SegnoStato";
import { dataPiena, giorno, NON_IDENTIFICATO, quanti, TIPI, VUOTO } from "../pezzi/parole";
import { BORDATO, PIENO, SOLO_ICONA } from "../pezzi/stili";
import { useCopia, useSalvaDopo } from "../pezzi/strumenti";
import {
  IcAltro, IcApri, IcArchivia, IcCarosello, IcCopia, IcElimina, IcFreccia, IcImpronta, IcInstagram,
  IcMessaggi, IcProfilo, IcPubblicato, IcScelto, IcScollega, IcStoria, IcTrovata,
} from "../../ui/AcIcons";

const AnteprimaSlide = lazy(() => import("../pezzi/AnteprimaSlide"));

export interface ChiE {
  nome: string | null;
  profilo: string;
  instagram: string[];
  alias: string[];
}

export interface DettaglioProps {
  m: ConSlide & { parsedAdvanced?: any; profileGroupId?: string };
  chi: ChiE;
  /** Vede profili, dati tecnici e carosello. */
  completo: boolean;
  /** A tutto schermo, sul telefono. */
  pieno: boolean;
  posizione: number;
  totale: number;
  onVai: (passo: 1 | -1) => void;
  onChiudi: () => void;
  onPassa: (p: Passaggio) => void;
  onAteneo: (a: string) => void;
  onEsito: (id: string, testo: string) => void;
  onProfilo: (pid: string) => void;
  onStoria: () => void;
  onCarosello: () => void;
  onElimina: () => void;
  onLibera: () => void;
}

const USCITO = { carosello: "nel carosello", storia: "in una storia", altro: "" } as const;

export default function DettaglioMessaggio(p: DettaglioProps) {
  const { m, chi, completo, pieno } = p;
  const copia = useCopia();
  const stato = statoDi(m);
  const tipo = tipoDi(m);
  const ateneo = ateneoDi(m);

  const azione = {
    scegli: { testo: "Scegli", Icona: IcScelto, onClick: () => p.onPassa("scegli") },
    archivia: { testo: "Archivia", Icona: IcArchivia, onClick: () => p.onPassa("archivia") },
    nuovo: { testo: "Rimetti fra i nuovi", Icona: IcMessaggi, onClick: () => p.onPassa("nuovo") },
    pubblica: { testo: "Segna pubblicato", Icona: IcPubblicato, onClick: () => p.onPassa("pubblica") },
    carosello:
      tipo === "sondaggio"
        ? { testo: "Crea storia", Icona: IcStoria, onClick: p.onStoria }
        : { testo: "Apri nel carosello", Icona: IcCarosello, onClick: p.onCarosello },
    storia: { testo: stato === "pubblicato" ? "Storia dei risultati" : "Crea storia", Icona: IcStoria, onClick: p.onStoria },
  } satisfies Record<string, Voce>;

  // La prima e' quella piena, la seconda le sta accanto, il resto e' in «Altro».
  const ordine: Voce[] = !completo
    ? stato === "archiviato"
      ? [azione.nuovo]
      : stato === "nuovo"
        ? [azione.archivia]
        : []
    : stato === "nuovo"
      ? [azione.scegli, azione.archivia, azione.storia, azione.pubblica]
      : stato === "scelto"
        ? [azione.carosello, azione.pubblica, azione.nuovo, ...(tipo === "sondaggio" ? [] : [azione.storia]), azione.archivia]
        : stato === "pubblicato"
          ? m.resolution || tipo === "sondaggio"
            ? [azione.storia, azione.nuovo, azione.scegli, azione.archivia]
            : [azione.nuovo, azione.scegli, azione.archivia]
          : [azione.scegli, azione.nuovo, azione.pubblica, azione.storia];
  // Un pubblicato senza esito non ha un passo da fare qui: si scrive com'e' finita.
  const piena = stato === "pubblicato" && !m.resolution && tipo !== "sondaggio" ? null : ordine[0];
  const accanto = ordine[piena ? 1 : 0];
  const altre: Voce[] = [
    ...ordine.slice(piena ? 2 : 1),
    { testo: "Copia il testo", Icona: IcCopia, onClick: () => copia(m.lookingFor ?? "", "Testo copiato") },
    ...(completo && m.profileGroupId ? [{ testo: "Rimuovi dal gruppo", Icona: IcScollega, onClick: p.onLibera }] : []),
    { testo: "Elimina", Icona: IcElimina, onClick: p.onElimina, pericolo: true },
  ];

  return (
    <div className="h-full flex flex-col">
      <div data-testata="" className={`shrink-0 flex items-center gap-1 border-b border-gray-200 dark:border-gray-700 ${pieno ? "h-14 px-1" : "h-14 pl-6 pr-2"}`}>
        {pieno && (
          <button type="button" onClick={p.onChiudi} aria-label="Torna all'elenco" className={SOLO_ICONA}>
            <IcFreccia className="w-5 h-5 rotate-180" />
          </button>
        )}
        <SegnoStato
          stato={stato}
          coda={stato === "pubblicato" && !pieno ? `il ${giorno(m.publishedAt)}${m.publishedAs && USCITO[m.publishedAs] ? ` ${USCITO[m.publishedAs]}` : ""}` : undefined}
        />
        <span className="ml-auto mr-1 text-[12px] tabular-nums whitespace-nowrap text-gray-600 dark:text-gray-400">
          {p.posizione} di {p.totale}
        </span>
        <button type="button" onClick={() => p.onVai(-1)} disabled={p.posizione <= 1} aria-label="Messaggio precedente" title="Precedente" className={SOLO_ICONA}>
          <IcApri className="w-5 h-5 rotate-180" />
        </button>
        <button type="button" onClick={() => p.onVai(1)} disabled={p.posizione >= p.totale} aria-label="Messaggio successivo" title="Successivo" className={SOLO_ICONA}>
          <IcApri className="w-5 h-5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-scorre="">
        <div key={m.id} className={`ac-entra @container ${pieno ? "px-4 py-6" : "p-6 xl:p-8"}`}>
          <div className="grid gap-8 @[640px]:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p data-testo="" className="max-w-[60ch] whitespace-pre-wrap break-words text-[19px] leading-relaxed text-gray-900 dark:text-gray-50">
                {m.lookingFor}
              </p>
              {tipo === "sondaggio" && !!m.pollOptions?.length && (
                <ol className="mt-4 max-w-[60ch] divide-y divide-gray-200 dark:divide-gray-700 border-y border-gray-200 dark:border-gray-700">
                  {m.pollOptions.map((o, i) => (
                    <li key={i} className="py-2 flex gap-3 text-[15px] text-gray-900 dark:text-gray-100">
                      <span className="w-4 shrink-0 tabular-nums text-gray-600 dark:text-gray-400">{i + 1}</span>
                      <span className="min-w-0 break-words">{o}</span>
                    </li>
                  ))}
                </ol>
              )}

              <dl className="mt-8 grid grid-cols-[72px_minmax(0,1fr)] gap-x-4 gap-y-3 text-[13px] [&>dt]:text-gray-600 dark:[&>dt]:text-gray-400 [&>dd]:min-w-0 [&>dd]:break-words [&>dd]:text-gray-900 dark:[&>dd]:text-gray-100">
                <dt>Tipo</dt>
                <dd>{TIPI[tipo]}</dd>
                {tipo === "spotted" && (
                  <>
                    <dt>Quando</dt>
                    <dd>{m.when || VUOTO}</dd>
                    <dt>Dove</dt>
                    <dd>{m.where || VUOTO}</dd>
                  </>
                )}
                <dt className="self-center">Ateneo</dt>
                <dd>
                  <SceltaAteneo valore={ateneo} onCambia={p.onAteneo} className="w-full max-w-60" />
                </dd>
                <dt>Arrivato</dt>
                <dd className="tabular-nums">{dataPiena(m.createdAt)}</dd>
                {stato === "pubblicato" && pieno && (
                  <>
                    <dt>Uscito</dt>
                    <dd>{`${giorno(m.publishedAt)}${m.publishedAs && USCITO[m.publishedAs] ? `, ${USCITO[m.publishedAs]}` : ""}`}</dd>
                  </>
                )}
                {(completo || chi.instagram.length > 0) && (
                  <>
                    <dt className="pt-3 md:pt-1.5">Da</dt>
                    <dd className="flex flex-wrap items-center gap-x-4 gap-y-1">
                      {completo && (
                        <button type="button" onClick={() => p.onProfilo(chi.profilo)} className="min-h-11 md:min-h-8 pointer-coarse:min-h-11 inline-flex items-center gap-2 font-semibold underline decoration-gray-400 underline-offset-4 hover:decoration-current">
                          <IcProfilo className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                          {chi.nome ?? NON_IDENTIFICATO}
                        </button>
                      )}
                      {chi.instagram.map((t) => (
                        <a key={t} href={`https://instagram.com/${t}`} target="_blank" rel="noopener noreferrer" className="min-h-11 md:min-h-8 pointer-coarse:min-h-11 max-w-full inline-flex items-center gap-1 font-semibold text-purple-700 dark:text-purple-300 hover:underline">
                          <IcInstagram className="w-4 h-4 shrink-0" />
                          <span className="min-w-0 break-all">@{t}</span>
                        </a>
                      ))}
                      {completo && chi.alias.length > 0 && (
                        <span title={chi.alias.join(" · ")} className="text-gray-600 dark:text-gray-400">
                          {quanti(chi.alias.length, "possibile alias", "possibili alias")}
                        </span>
                      )}
                    </dd>
                  </>
                )}
              </dl>

              {tipo !== "sondaggio" && <Esito key={m.id} m={m} subito={stato === "pubblicato"} onEsito={p.onEsito} />}
            </div>

            {completo && tipo !== "sondaggio" && (
              <Suspense fallback={<div className="ac-skeleton w-[240px] h-[320px] rounded-lg" />}>
                <AnteprimaSlide m={m} larghezza={240} />
              </Suspense>
            )}
          </div>

          {completo && (
            <details className="group mt-8 border-t border-gray-200 dark:border-gray-700">
              <summary className="flex items-center gap-2 min-h-11 text-[13px] font-semibold text-gray-600 dark:text-gray-400 cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                <IcImpronta className="w-4 h-4" />
                Dati tecnici
                <IcApri className="w-4 h-4 ml-auto group-open:rotate-180" />
              </summary>
              <div className="pb-2 space-y-4">
                <button type="button" onClick={() => copia(m.id, "Identificativo copiato")} title="Copia l'identificativo del messaggio" className="min-h-11 md:min-h-8 pointer-coarse:min-h-11 text-[12px] font-mono text-gray-600 dark:text-gray-400 hover:underline">
                  Codice {m.id}
                </button>
                <DatiTecnici msg={m as any} avanzati={m.parsedAdvanced ?? null} />
              </div>
            </details>
          )}
        </div>
      </div>

      <footer className={`shrink-0 flex items-center justify-end gap-2 border-t border-gray-200 dark:border-gray-700 ${pieno ? "px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]" : "px-4 py-3"}`}>
        <Menu nome="Altro" voci={altre} className={SOLO_ICONA}>
          <IcAltro className="w-5 h-5" />
        </Menu>
        <div className={`flex gap-2 ${pieno ? "flex-1 [&>button]:flex-1 [&>button]:px-2" : "[&>button]:min-w-36"}`}>
          {accanto && <Tasto v={accanto} classe={BORDATO} />}
          {piena && <Tasto v={piena} classe={PIENO} />}
        </div>
      </footer>
    </div>
  );
}

const Tasto = ({ v, classe }: { v: Voce; classe: string }) => (
  <button type="button" onClick={v.onClick} className={classe}>
    {v.Icona && <v.Icona className="w-4 h-4 shrink-0" />}
    {v.testo}
  </button>
);

/**
 * Com'e' finita. Si salva mentre si scrive: un pulsante «Salva» si dimentica, e
 * il messaggio dopo e' a un tocco di distanza. Dove non serve ancora sta chiuso.
 */
function Esito({ m, subito, onEsito }: { m: ConSlide; subito: boolean; onEsito: (id: string, testo: string) => void }) {
  const [aperto, setAperto] = useState(subito || !!m.resolution);
  const [testo, setTesto] = useState(m.resolution ?? "");
  useEffect(() => {
    if (subito) setAperto(true);
  }, [subito]);
  const salva = useSalvaDopo<string>((t) => onEsito(m.id, t), 700);
  if (!aperto)
    return (
      <button type="button" onClick={() => setAperto(true)} className="mt-4 min-h-11 md:min-h-8 pointer-coarse:min-h-11 inline-flex items-center gap-2 text-[13px] font-semibold text-gray-700 dark:text-gray-300 hover:underline">
        <IcTrovata className="w-4 h-4" />
        Aggiungi esito
      </button>
    );
  return (
    <label className="mt-6 block max-w-[60ch]">
      <span className="mb-2 flex items-center gap-2 text-[13px] font-semibold text-gray-900 dark:text-gray-100">
        <IcTrovata className="w-4 h-4 text-emerald-800 dark:text-emerald-300" />
        Com'è finita?
      </span>
      <textarea
        autoFocus={!subito && !m.resolution}
        value={testo}
        onChange={(e) => {
          setTesto(e.target.value);
          salva(e.target.value.trim(), m.id);
        }}
        rows={2}
        placeholder="Per esempio: si sono trovati"
        className="w-full p-3 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-[15px] leading-snug text-gray-900 dark:text-gray-100 outline-none focus:border-indigo-600 resize-y"
      />
    </label>
  );
}
