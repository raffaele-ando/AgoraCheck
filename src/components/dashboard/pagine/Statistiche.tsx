/*
 * Statistiche: tre domande, con la risposta scritta e il grafico sotto.
 *
 * Prima era un elenco di conteggi — otto riquadri con otto numeri — e toccava
 * a chi guardava capire cosa volessero dire. Ogni grafico ha una misura sola,
 * e quindi un colore solo; il valore esatto si legge sopra ogni barra.
 */
import { useMemo, useState } from "react";
import { browserDi, calcola, conta, GIORNI, NOMI_FASCE, sistemaDi, type Conti, type Periodo, type Visita } from "../../../flusso/statistiche";
import { giorno, nomeAteneo, numero, PAGINE, quanti } from "../pezzi/parole";
import Schede from "../pezzi/Schede";
import { TestataPagina } from "../pezzi/Titoli";
import { IcApri } from "../../ui/AcIcons";

const PERIODI: { id: string; valore: Periodo; testo: string; prima: string }[] = [
  { id: "7", valore: 7, testo: "7 giorni", prima: "nei 7 giorni prima" },
  { id: "30", valore: 30, testo: "30 giorni", prima: "nei 30 giorni prima" },
  { id: "90", valore: 90, testo: "90 giorni", prima: "nei 90 giorni prima" },
  { id: "sempre", valore: "sempre", testo: "Sempre", prima: "" },
];

const percento = (n: number, su: number) => (su ? `${Math.round((n / su) * 100)}%` : "—");
/** «il 20%», «l'8%», «lo 0%». */
const ilPercento = (n: number, su: number) => {
  const p = Math.round((n / su) * 100);
  return `${p === 0 ? "lo " : p === 1 || p === 8 || p === 11 || (p >= 80 && p < 90) ? "l'" : "il "}${p}%`;
};
const mese = new Intl.DateTimeFormat("it-IT", { month: "short", year: "2-digit" });

export default function Statistiche({
  messaggi,
  visite,
  personaDi,
  caricamento,
  onImpostazioni,
}: {
  messaggi: any[];
  visite: Visita[] | null;
  personaDi: (m: any) => string;
  caricamento: boolean;
  onImpostazioni: () => void;
}) {
  const [quale, setQuale] = useState("30");
  const periodo = PERIODI.find((p) => p.id === quale)!;
  const c = useMemo(() => calcola(messaggi, visite ?? [], periodo.valore, Date.now(), personaDi), [messaggi, visite, periodo, personaDi]);
  const nome = (k: { da: number; a: number }) =>
    c.passo === "giorno" ? giorno(k.da) : c.passo === "mese" ? mese.format(k.da) : `${giorno(k.da)} – ${giorno(k.a)}`;

  return (
    <section aria-label={PAGINE.analytics} className="max-w-6xl">
      <TestataPagina titolo={PAGINE.analytics} className="mb-6">
        <Schede nome="Periodo" qui={quale} onScegli={setQuale} voci={PERIODI.map(({ id, testo }) => ({ id, testo }))} />
      </TestataPagina>
      {caricamento ? (
        <div aria-hidden="true" className="space-y-6">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ac-skeleton h-56 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-24">
          <Domanda
            titolo="Arrivano messaggi?"
            risposta={
              c.ricevuti === 0
                ? "In questo periodo no."
                : `${quanti(c.ricevuti, "messaggio", "messaggi")} da ${quanti(c.persone, "persona", "persone")}.`
            }
            nota={c.prima !== null ? <Confronto adesso={c.ricevuti} prima={c.prima} dove={periodo.prima} /> : null}
          >
            {c.ricevuti > 0 && (
              <>
                <Colonne colonne={c.colonne.map((k) => ({ nome: nome(k), n: k.n }))} unita={c.passo} />
                <div className="mt-8 grid gap-8 lg:grid-cols-2">
                  <Blocco titolo="Da dove">
                    <Barre righe={c.perAteneo.slice(0, 8).map((x) => ({ nome: nomeAteneo(x.ateneo), n: x.n }))} su={c.ricevuti} />
                    {c.perAteneo.length > 8 && (
                      <p className="mt-2 text-[12px] text-gray-600 dark:text-gray-400">e altri {c.perAteneo.length - 8} atenei</p>
                    )}
                  </Blocco>
                  <Blocco titolo={c.picco ? `Quando: soprattutto ${c.picco.giorno.toLowerCase()} ${c.picco.fascia.toLowerCase()}` : "Quando"}>
                    <Griglia righe={c.griglia} />
                  </Blocco>
                </div>
              </>
            )}
          </Domanda>

          <Domanda
            titolo="Cosa ne facciamo?"
            risposta={
              c.ricevuti === 0
                ? "Niente da raccontare in questo periodo."
                : c.pubblicati
                  ? `Ne pubblichiamo ${ilPercento(c.pubblicati, c.ricevuti)}${c.conEsito ? `, e di ${numero(c.conEsito)} sappiamo com'è finita` : ""}.`
                  : "Nessuno segnato pubblicato, per ora."
            }
            nota="Si contano da quando si segnano: chi era già uscito si può segnare dai Messaggi."
          >
            {c.ricevuti > 0 && (
              <Barre
                su={c.ricevuti}
                righe={[
                  { nome: "Ricevuti", n: c.ricevuti },
                  { nome: "Scelti", n: c.scelti },
                  { nome: "Pubblicati", n: c.pubblicati },
                  { nome: "Con un esito", n: c.conEsito },
                ]}
              />
            )}
          </Domanda>

          <Domanda
            titolo="Dove si fermano?"
            risposta={
              c.visite === 0
                ? "Nessuna visita registrata in questo periodo."
                : `${quanti(c.visite, "visita", "visite")}: manda un messaggio ${ilPercento(c.mandate, c.visite)}.`
            }
            nota={
              <>
                {c.primaVisita && c.primaVisita > c.da + 86_400_000 && `Le visite si registrano dal ${giorno(c.primaVisita)}. `}
                Quali visite contare si decide nelle{" "}
                <button type="button" onClick={onImpostazioni} className="relative after:absolute after:-inset-3 font-semibold underline underline-offset-2">
                  Impostazioni
                </button>
                .
              </>
            }
          >
            {c.visite > 0 && (
              <>
                <Barre
                  su={c.visite}
                  righe={[
                    { nome: "Aprono la bacheca", n: c.visite },
                    { nome: "Cominciano a scrivere", n: c.iniziate },
                    { nome: "Mandano", n: c.mandate },
                  ]}
                />
                <Campi conti={c} />
              </>
            )}
          </Domanda>

          {c.ricevuti > 0 && (
            <details className="group border-t border-gray-200 dark:border-gray-700">
              <summary className="min-h-12 flex items-center gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-[15px] font-semibold text-gray-900 dark:text-gray-100">
                Con quali dispositivi scrivono
                <IcApri className="w-4 h-4 text-gray-600 dark:text-gray-400 group-open:rotate-180" />
              </summary>
              <div className="pt-2 pb-6 grid gap-8 lg:grid-cols-2">
                <Blocco titolo="Sistema">
                  <Barre righe={conta(c.messaggi.map(sistemaDi))} su={c.ricevuti} />
                </Blocco>
                <Blocco titolo="Browser">
                  <Barre righe={conta(c.messaggi.map(browserDi))} su={c.ricevuti} />
                </Blocco>
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

function Domanda({ titolo, risposta, nota, children }: { titolo: string; risposta: string; nota?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-[15px] text-gray-600 dark:text-gray-400">{titolo}</h2>
      <p className="mt-1 max-w-[24ch] text-[28px] md:text-[44px] leading-[1.1] tracking-tight font-semibold text-gray-900 dark:text-gray-100 text-balance">{risposta}</p>
      {nota && <p className="mt-3 max-w-[60ch] text-[15px] text-gray-600 dark:text-gray-400">{nota}</p>}
      {children && <div className="mt-8">{children}</div>}
    </section>
  );
}
const Blocco = ({ titolo, children }: { titolo: string; children: React.ReactNode }) => (
  <div>
    <h3 className="mb-3 text-[15px] text-gray-900 dark:text-gray-100">{titolo}</h3>
    {children}
  </div>
);

function Confronto({ adesso, prima, dove }: { adesso: number; prima: number; dove: string }) {
  const d = adesso - prima;
  if (d === 0) return <>Come {dove}.</>;
  return (
    <>
      {quanti(Math.abs(d), "messaggio", "messaggi")} in {d > 0 ? "più" : "meno"} che {dove}, quando erano {numero(prima)}.
    </>
  );
}

/** Quanti nel tempo. La colonna e' sottile, il bersaglio e' tutta la sua striscia. */
function Colonne({ colonne, unita }: { colonne: { nome: string; n: number }[]; unita: Conti["passo"] }) {
  const max = Math.max(1, ...colonne.map((c) => c.n));
  // Una scala di numeri interi: mezzo messaggio non esiste.
  const cima = max <= 4 ? max : Math.ceil(max / 4) * 4;
  const tacche = max <= 4 ? [cima, 0] : [cima, cima / 2, 0];
  const [su, setSu] = useState<number | null>(null);
  const qui = su !== null ? colonne[su] : null;
  // Le date sotto: la prima, l'ultima, e in mezzo quante ci stanno.
  const ogni = Math.max(1, Math.ceil(colonne.length / 6));
  return (
    <figure>
      <figcaption className="mb-2 min-h-5 text-[13px] text-gray-700 dark:text-gray-300" aria-live="polite">
        {qui ? (
          <>
            <strong className="font-semibold tabular-nums">{quanti(qui.n, "messaggio", "messaggi")}</strong>, {qui.nome}
          </>
        ) : (
          `Messaggi per ${unita}`
        )}
      </figcaption>
      <div className="flex gap-2">
        <div aria-hidden="true" className="w-6 h-[160px] md:h-[200px] flex flex-col justify-between text-right text-[12px] leading-none tabular-nums text-gray-600 dark:text-gray-400">
          {tacche.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="min-w-0 flex-1">
          <div className="relative h-[160px] md:h-[200px]" onMouseLeave={() => setSu(null)}>
            {tacche.map((t) => (
              <span key={t} aria-hidden="true" className="absolute inset-x-0 h-px bg-gray-200 dark:bg-gray-700" style={{ bottom: `${(t / cima) * 100}%` }} />
            ))}
            <ol className="absolute inset-0 flex items-stretch">
              {colonne.map((c, i) => (
                <li key={i} className="flex-1 min-w-0">
                  <button
                    type="button"
                    onMouseEnter={() => setSu(i)}
                    onFocus={() => setSu(i)}
                    onBlur={() => setSu(null)}
                    onClick={() => setSu(i)}
                    aria-label={`${c.nome}: ${quanti(c.n, "messaggio", "messaggi")}`}
                    className={`w-full h-full flex items-end justify-center px-px ${su === i ? "bg-gray-200/60 dark:bg-gray-700/60" : ""}`}
                  >
                    <span className={`w-full max-w-6 rounded-t ${su === i ? "bg-gray-900 dark:bg-gray-100" : "bg-gray-400 dark:bg-gray-500"}`} style={{ height: `${(c.n / cima) * 100}%` }} />
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div aria-hidden="true" className="mt-2 flex text-[12px] text-gray-600 dark:text-gray-400">
            {colonne.map((c, i) => (
              <span key={i} className="flex-1 min-w-0 relative h-4">
                {i % ogni === 0 && i + ogni / 2 <= colonne.length && <span className="absolute left-0 whitespace-nowrap">{c.nome.split(" – ")[0]}</span>}
              </span>
            ))}
          </div>
        </div>
      </div>
    </figure>
  );
}

/** Quanti per ciascuno, col numero e la quota in fondo: non serve una scala. */
function Barre({ righe, su }: { righe: { nome: string; n: number }[]; su: number }) {
  const max = Math.max(1, ...righe.map((r) => r.n));
  return (
    <ul className="space-y-1">
      {righe.map((r) => (
        <li key={r.nome} className="grid grid-cols-[104px_minmax(0,1fr)_88px] sm:grid-cols-[168px_minmax(0,1fr)_96px] items-center gap-3 min-h-8 text-[13px]">
          <span className="leading-tight text-gray-900 dark:text-gray-100 break-words">{r.nome}</span>
          <span aria-hidden="true" className="h-4 bg-gray-200/60 dark:bg-gray-700/60 rounded-r">
            <span className="block h-full rounded-r bg-gray-400 dark:bg-gray-500" style={{ width: `${(r.n / max) * 100}%` }} />
          </span>
          <span className="tabular-nums text-gray-900 dark:text-gray-100">
            <span className="font-semibold">{numero(r.n)}</span> <span className="text-gray-600 dark:text-gray-400">{percento(r.n, su)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Giorni per fasce: piu' e' pieno, piu' ne arrivano. Il numero c'e' sempre, il colore aiuta. */
function Griglia({ righe }: { righe: number[][] }) {
  const max = Math.max(1, ...righe.flat());
  return (
    <table className="w-full max-w-md border-separate border-spacing-0.5 text-[12px] table-fixed">
      <thead>
        <tr>
          <th className="w-24" />
          {NOMI_FASCE.map((f) => (
            <th key={f} scope="col" className="pb-1 font-normal text-gray-600 dark:text-gray-400 truncate">
              {f}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {righe.map((r, i) => (
          <tr key={GIORNI[i]}>
            <th scope="row" className="pr-2 text-left font-normal text-gray-900 dark:text-gray-100">
              {GIORNI[i]}
            </th>
            {r.map((n, j) => {
              const q = n / max;
              return (
                <td key={j} className="relative h-7 rounded overflow-hidden bg-gray-200/60 dark:bg-gray-700/60 text-center tabular-nums">
                  <span aria-hidden="true" className="absolute inset-0 bg-gray-400 dark:bg-gray-500" style={{ opacity: n ? 0.12 + q * 0.88 : 0 }} />
                  <span className={`relative ${n === 0 ? "text-gray-600 dark:text-gray-400" : q > 0.55 ? "font-semibold text-white dark:text-gray-900" : "font-semibold text-gray-900 dark:text-gray-100"}`}>{n}</span>
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Campo per campo: quanti hanno lasciato li', e quanto ci mette chi lo compila. */
function Campi({ conti }: { conti: Conti }) {
  const peggiore = Math.max(...conti.campi.map((x) => x.fermi));
  const chi = conti.campi.find((x) => x.fermi === peggiore);
  if (!conti.campi.some((x) => x.fermi || x.secondi)) return null;
  return (
    <div className="mt-8">
      <h3 className="mb-3 text-[15px] text-gray-900 dark:text-gray-100">
        {peggiore > 0 ? `Chi comincia e non manda si ferma soprattutto su «${chi!.nome}»` : "Campo per campo"}
      </h3>
      <table className="w-full max-w-xl text-[13px]">
        <thead>
          <tr className="text-[12px] text-gray-600 dark:text-gray-400">
            <th scope="col" className="py-2 text-left font-normal">Campo</th>
            <th scope="col" className="py-2 text-right font-normal">Si fermano qui</th>
            <th scope="col" className="py-2 text-right font-normal">Tempo medio</th>
          </tr>
        </thead>
        <tbody className="tabular-nums text-gray-900 dark:text-gray-100">
          {conti.campi.map((x) => (
            <tr key={x.nome} className="border-t border-gray-200 dark:border-gray-700">
              <th scope="row" className="py-2 text-left font-normal">{x.nome}</th>
              <td className="py-2 text-right font-semibold">{numero(x.fermi)}</td>
              <td className="py-2 text-right">{x.secondi === null ? "—" : `${x.secondi.toLocaleString("it-IT", { maximumFractionDigits: 1 })} s`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
