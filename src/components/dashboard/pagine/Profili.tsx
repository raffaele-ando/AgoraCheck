/*
 * Profili: trovare una persona, e sciogliere un dubbio.
 *
 * Sono due lavori diversi e stanno in due schede. «Da verificare» mette le due
 * persone una accanto all'altra, riga per riga, e chiede una cosa sola; prima
 * la proposta stava su una scheda e per confrontare se ne apriva un'altra.
 * L'altra scheda e' lo stesso elenco con dettaglio dei Messaggi.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { parseUserAgent } from "../../../utils/userAgent";
import { ateneoDi } from "../../../flusso/messaggi";
import Cerca from "../pezzi/Cerca";
import ListaDettaglio, { ALTA, useAperto } from "../pezzi/ListaDettaglio";
import { dataBreve, nomeAteneo, NON_IDENTIFICATO, numero, PAGINE, quanti, VUOTO } from "../pezzi/parole";
import Schede from "../pezzi/Schede";
import StatoVuoto from "../pezzi/StatoVuoto";
import { BORDATO, CASELLA, PIENO, TENUE } from "../pezzi/stili";
import { TestataPagina } from "../pezzi/Titoli";
import { AFFIANCATI, useMedia } from "../pezzi/useMedia";
import { IcUnisci } from "../../ui/AcIcons";
import SchedaProfilo, { type VistaProfilo } from "../SchedaProfilo";

export interface Proposta {
  macroId: string;
  confidence: number;
  reasons: string[];
  dismissKey: string;
}
export interface Coppia {
  /** Quello che resta: ha piu' messaggi. */
  a: any;
  b: any;
  proposta: Proposta;
}

export interface ProfiliProps {
  attiva: boolean;
  persone: any[];
  coppie: Coppia[];
  profili: Record<string, any>;
  /** I messaggi di una persona, dal piu' recente. */
  messaggiDi: (macro: any) => any[];
  dispositivoDelMessaggio: (m: any) => string;
  /** I dati della persona aperta: si calcolano solo per quella. */
  aperta: { macro: any; dati: any } | null;
  onGuarda: (id: string | null) => void;
  caricamento: boolean;
  errore: boolean;
  blocco: React.ReactNode;
  onUnisciCoppia: (a: string, b: string) => void;
  onRifiuta: (a: string, chiave: string) => void;
  onModifica: (pid: string) => void;
  onUnisci: (macroId: string) => void;
  onScollega: (pid: string) => void;
  onRiunisci: (pid: string) => void;
  onEscludi: (macroId: string, pid?: string) => void;
  onCopia: (macro: any) => void;
  onScarica: (macro: any) => void;
  onMessaggio: (id: string) => void;
}

type Ordine = "ultimo" | "tanti" | "nome";
const conNome = (m: any) => !!m.name && m.name !== NON_IDENTIFICATO;
const secondi = (m: any) => m.mostRecentMsg?.createdAt?.seconds ?? 0;
const A_VOLTA = 60;

export default function Profili(p: ProfiliProps) {
  const largo = useMedia(AFFIANCATI);
  const { aperto, apri, chiudi } = useAperto("profiles", largo);
  // Chi arriva da un messaggio vuole quella persona; gli altri, prima i dubbi.
  const [scelta, setScelta] = useState<"dubbi" | "tutti" | null>(aperto ? "tutti" : null);
  useEffect(() => {
    if (aperto) setScelta("tutti");
  }, [aperto]);
  const scheda = scelta ?? (p.coppie.length ? "dubbi" : "tutti");
  const [cerca, setCerca] = useState("");
  const [ordine, setOrdine] = useState<Ordine>("ultimo");
  const [vista, setVista] = useState<VistaProfilo>("timeline");
  const [quante, setQuante] = useState(A_VOLTA);

  const lista = useMemo(() => {
    const q = cerca.trim().toLowerCase().replace(/^@/, "");
    const l = q
      ? p.persone.filter((m) => [m.name, m.id, ...m.instagrams, ...m.possibleAliases, ...m.profileIds].join(" ").toLowerCase().includes(q))
      : p.persone;
    return [...l].sort((a, b) =>
      ordine === "tanti"
        ? b.msgCount - a.msgCount
        : ordine === "nome"
          ? Number(conNome(b)) - Number(conNome(a)) || a.name.localeCompare(b.name, "it")
          : secondi(b) - secondi(a),
    );
  }, [p.persone, cerca, ordine]);
  // L'indirizzo puo' avere il dispositivo: le persone si uniscono e cambiano nome.
  const corrente =
    scheda === "tutti"
      ? lista.find((m) => m.id === aperto) ?? lista.find((m) => m.profileIds.includes(aperto)) ?? (largo ? lista[0] ?? null : null)
      : null;
  const guarda = p.attiva ? corrente?.id ?? null : null;
  const { onGuarda } = p;
  useEffect(() => onGuarda(guarda), [guarda, onGuarda]);

  const elenco = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setQuante(A_VOLTA);
    elenco.current?.scrollTo(0, 0);
  }, [cerca, ordine]);

  const testata = (
    <div className="flex gap-2">
      <Cerca valore={cerca} onCambia={setCerca} testo="Cerca nome o @instagram" />
      <select value={ordine} onChange={(e) => setOrdine(e.target.value as Ordine)} aria-label="Ordina per" className={`${CASELLA} w-28 shrink-0`}>
        <option value="ultimo">Recenti</option>
        <option value="tanti">Più attivi</option>
        <option value="nome">Nome</option>
      </select>
    </div>
  );

  const righe = (
    <>
      {lista.slice(0, quante).map((m) => {
        const acceso = largo && corrente?.id === m.id;
        const nome = conNome(m);
        return (
          <button
            key={m.id}
            type="button"
            data-persona={m.id}
            onClick={() => apri(m.id)}
            aria-current={acceso ? "true" : undefined}
            className={`relative w-full text-left px-4 py-3 border-b border-gray-200 dark:border-gray-700 ${
              acceso
                ? "bg-white dark:bg-gray-800 before:absolute before:left-0 before:inset-y-0 before:w-[3px] before:bg-indigo-600"
                : "hover:bg-white/60 dark:hover:bg-gray-800/60"
            }`}
          >
            <span className="flex items-baseline gap-3">
              <span data-testo={nome ? "" : undefined} className={`min-w-0 flex-1 truncate text-[15px] ${nome ? "font-semibold text-gray-900 dark:text-gray-100" : "text-gray-600 dark:text-gray-400"}`}>
                {m.name}
              </span>
              <span className="shrink-0 text-[12px] tabular-nums text-gray-600 dark:text-gray-400">{m.mostRecentMsg?.createdAt ? dataBreve(m.mostRecentMsg.createdAt) : VUOTO}</span>
            </span>
            {m.mostRecentMsg?.lookingFor && (
              <span data-testo="" className="mt-0.5 block truncate text-[13px] text-gray-700 dark:text-gray-300">{m.mostRecentMsg.lookingFor}</span>
            )}
            <span className="mt-1 block truncate text-[12px] text-gray-600 dark:text-gray-400">
              {[m.msgCount ? quanti(m.msgCount, "messaggio", "messaggi") : "Nessun messaggio", ...m.instagrams.slice(0, 2).map((t: string) => `@${t}`)].join(" · ")}
            </span>
          </button>
        );
      })}
      {lista.length > quante && (
        <button type="button" onClick={() => setQuante((q) => q + A_VOLTA)} className={`${BORDATO} my-6 mx-auto flex`}>
          Mostra altri {numero(Math.min(A_VOLTA, lista.length - quante))}
        </button>
      )}
    </>
  );

  if (p.errore || p.caricamento || p.persone.length === 0)
    return (
      <section aria-label={PAGINE.profiles}>
        <TestataPagina titolo={PAGINE.profiles} />
        {p.caricamento ? (
          <>
            <div aria-hidden="true" className="space-y-3">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="ac-skeleton h-16 rounded-lg" />
              ))}
            </div>
            <span className="sr-only" role="status">Caricamento dei profili in corso</span>
            {p.blocco}
          </>
        ) : p.errore ? (
          <StatoVuoto scena="errore" titolo="Non riesco a leggere i profili" azione={{ testo: "Ricarica", onClick: () => window.location.reload() }}>
            Ricarica la pagina. Se continua, esci e rientra.
          </StatoVuoto>
        ) : (
          <StatoVuoto scena="profili" titolo="Nessun profilo">Compaiono qui quando arrivano i messaggi.</StatoVuoto>
        )}
      </section>
    );

  return (
    <section aria-label={PAGINE.profiles} className={largo && scheda === "tutti" ? ALTA : ""}>
      <TestataPagina titolo={PAGINE.profiles} className="mb-3 md:mb-4">
        <Schede
          nome="Cosa guardare"
          qui={scheda}
          onScegli={setScelta}
          voci={[
            { id: "dubbi", testo: "Da verificare", quanti: p.coppie.length },
            { id: "tutti", testo: "Tutti", quanti: p.persone.length },
          ]}
        />
      </TestataPagina>
      {scheda === "dubbi" ? (
        <Verifica
          {...p}
          // Finiti i dubbi si resta qui a leggerlo, invece di cambiare pagina da soli.
          onUnisciCoppia={(a, b) => {
            setScelta("dubbi");
            p.onUnisciCoppia(a, b);
          }}
          onRifiuta={(a, k) => {
            setScelta("dubbi");
            p.onRifiuta(a, k);
          }}
          onTutti={() => setScelta("tutti")} />
      ) : (
        <ListaDettaglio
          largo={largo}
          testata={testata}
          refElenco={elenco}
          coperto={p.attiva && !largo && !!corrente && p.aperta?.macro.id === corrente.id}
          elenco={
            lista.length ? (
              righe
            ) : (
              <div className={largo ? "" : "p-4"}>
                <StatoVuoto compatto={largo} scena="risultati" titolo="Nessun risultato" azione={{ testo: "Cancella la ricerca", onClick: () => setCerca("") }}>
                  Nessun profilo si chiama così.
                </StatoVuoto>
              </div>
            )
          }
          dettaglio={
            corrente && p.aperta?.macro.id === corrente.id ? (
              <SchedaProfilo
                key={corrente.id}
                macro={corrente}
                dati={p.aperta!.dati}
                profili={p.profili}
                vista={vista}
                onVista={setVista}
                dispositivoDelMessaggio={p.dispositivoDelMessaggio}
                pieno={!largo}
                onChiudi={chiudi}
                onModifica={p.onModifica}
                onUnisci={() => p.onUnisci(corrente.id)}
                onScollega={p.onScollega}
                onRiunisci={p.onRiunisci}
                onEscludi={(pid) => p.onEscludi(corrente.id, pid)}
                onCopia={() => p.onCopia(corrente)}
                onScarica={() => p.onScarica(corrente)}
                onMessaggio={p.onMessaggio}
              />
            ) : null
          }
        />
      )}
    </section>
  );
}

const telefonoDi = (msgs: any[]) =>
  [...new Set(msgs.map((m) => m.deviceInfo?.userAgent).filter(Boolean).map((u: string) => { const x = parseUserAgent(u); return [x?.device, x?.os].filter(Boolean).join(", "); }))].filter(Boolean).slice(0, 2);

const GRIGLIA = "grid grid-cols-2 md:grid-cols-[128px_minmax(0,1fr)_minmax(0,1fr)]";

/** Una coppia per volta: le due persone fianco a fianco, i segnali in comune, e tre risposte. */
function Verifica(p: ProfiliProps & { onTutti: () => void }) {
  const [salta, setSalta] = useState<string[]>([]);
  const chiave = (c: Coppia) => `${c.a.id}|${c.b.id}`;
  const attese = p.coppie.filter((c) => !salta.includes(chiave(c)));
  const c = attese[0];
  if (!c)
    return (
      <StatoVuoto
        scena="profili"
        titolo={salta.length && p.coppie.length ? "Le hai viste tutte" : "Nessun dubbio"}
        azione={salta.length && p.coppie.length ? { testo: `Rivedi le ${p.coppie.length} rimandate`.replace("le 1 rimandate", "quella rimandata"), onClick: () => setSalta([]) } : { testo: "Vedi tutti i profili", onClick: p.onTutti }}
      >
        {salta.length && p.coppie.length ? "Quelle che hai rimandato restano da decidere." : "Quando due profili sembrano la stessa persona, li confronti qui."}
      </StatoVuoto>
    );
  const resta = [c.a, c.b].find(conNome)?.name;
  const [ma, mb] = [p.messaggiDi(c.a), p.messaggiDi(c.b)];
  const atenei = (l: any[]) => [...new Set(l.map(ateneoDi).filter(Boolean))].slice(0, 3).map(nomeAteneo);
  const righe: { nome: string; a: string[]; b: string[]; testi?: boolean }[] = [
    { nome: "Messaggi", a: [numero(c.a.msgCount)], b: [numero(c.b.msgCount)] },
    { nome: "Ultimo", a: [dataBreve(c.a.mostRecentMsg?.createdAt)], b: [dataBreve(c.b.mostRecentMsg?.createdAt)] },
    { nome: "Instagram", a: c.a.instagrams.map((t: string) => `@${t}`), b: c.b.instagrams.map((t: string) => `@${t}`) },
    { nome: "Telefono", a: telefonoDi(ma), b: telefonoDi(mb) },
    { nome: "Ateneo", a: atenei(ma), b: atenei(mb) },
    { nome: "Cosa ha scritto", a: ma.slice(0, 3).map((m) => m.lookingFor), b: mb.slice(0, 3).map((m) => m.lookingFor), testi: true },
  ];
  return (
    <div className="max-w-5xl pb-20 md:pb-0">
      <h2 className="text-[19px] leading-7 font-bold text-gray-900 dark:text-gray-100">Sono la stessa persona?</h2>
      <p className="mt-1 text-[13px] text-gray-700 dark:text-gray-300">
        Probabilità {Math.round(c.proposta.confidence * 100)}%. Cosa le collega: <span className="font-semibold">{c.proposta.reasons.join(" · ")}</span>
      </p>
      <div className="mt-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden">
        <div className={`${GRIGLIA} border-b border-gray-200 dark:border-gray-700`}>
          <span className="max-md:hidden" />
          {[c.a, c.b].map((m, i) => (
            <h3 key={m.id} data-testo="" className={`min-w-0 p-4 text-[15px] md:text-[19px] leading-snug font-bold break-words text-gray-900 dark:text-gray-100 ${i ? "border-l" : "md:border-l"} border-gray-200 dark:border-gray-700`}>
              {m.name}
            </h3>
          ))}
        </div>
        {righe
          .filter((r) => r.a.length || r.b.length)
          .map((r) => {
            const uguali = new Set(r.testi || r.nome === "Messaggi" || r.nome === "Ultimo" ? [] : r.a.filter((x) => r.b.includes(x)));
            return (
              <div key={r.nome} className={`${GRIGLIA} border-b last:border-b-0 border-gray-200 dark:border-gray-700`}>
                <h4 className="max-md:col-span-2 px-4 pt-3 max-md:-mb-2 text-[12px] font-semibold text-gray-600 dark:text-gray-400">{r.nome}</h4>
                  {[r.a, r.b].map((l, i) => (
                    <ul key={i} className={`min-w-0 px-4 py-3 space-y-1 text-[13px] text-gray-900 dark:text-gray-100 ${i ? "border-l" : "md:border-l"} border-gray-200 dark:border-gray-700`}>
                      {l.length === 0 && <li className="text-gray-600 dark:text-gray-400">{VUOTO}</li>}
                      {l.map((x, k) => (
                        <li key={k} data-testo={r.testi ? "" : undefined} className={`break-words ${r.testi ? "line-clamp-3 mb-2" : ""}`}>
                          {uguali.has(x) ? <mark className="rounded px-1 -mx-1 bg-amber-100 dark:bg-amber-900/50 text-gray-900 dark:text-gray-100 font-semibold">{x}</mark> : r.testi ? `«${x}»` : x}
                        </li>
                      ))}
                    </ul>
                  ))}
              </div>
            );
          })}
      </div>
      <div className="max-md:fixed max-md:bottom-[60px] max-md:inset-x-0 max-md:z-40 max-md:px-3 max-md:py-2 max-md:bg-white dark:max-md:bg-gray-800 max-md:border-t max-md:border-gray-200 dark:max-md:border-gray-700 md:mt-4 flex items-center gap-2 max-md:[&>button]:px-2">
        <button type="button" onClick={() => setSalta((s) => [...s, chiave(c)])} className={`${TENUE} md:order-3`}>
          Dopo
        </button>
        <button type="button" onClick={() => p.onRifiuta(c.a.id, c.proposta.dismissKey)} className={`${BORDATO} max-md:flex-1 md:order-2`}>
          Non è la stessa
        </button>
        <button type="button" onClick={() => p.onUnisciCoppia(c.a.id, c.b.id)} className={`${PIENO} max-md:flex-1 md:order-1 md:min-w-36`}>
          <IcUnisci className="w-4 h-4" />
          Unisci
        </button>
        <span className="hidden md:inline md:order-4 ml-auto text-[13px] text-gray-600 dark:text-gray-400">
          {resta ? `Unendoli, il nome resta «${resta}».` : "Unendoli, potrai dargli un nome."}
        </span>
      </div>
    </div>
  );
}
