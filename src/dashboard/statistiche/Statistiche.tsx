/*
 * Statistiche: tre domande, con la risposta scritta e il grafico sotto.
 *
 * Prima era un elenco di conteggi — otto riquadri con otto numeri — e toccava
 * a chi guardava capire cosa volessero dire. Ogni grafico ha una misura sola,
 * e quindi un colore solo; il valore esatto si legge sopra ogni barra.
 */
import { useCallback, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import {
  browserDi,
  calcola,
  conta,
  GIORNI,
  NOMI_FASCE,
  sistemaDi,
  type Conti,
  type Periodo,
} from "../../messaggi/statistiche";
import { ChevronDown } from "lucide-react";
import { useVisite } from "../../dati/useVisite";
import { Attesa, Blocco, Viste } from "../../componenti";
import { profiloDi, type Messaggio } from "../../messaggi/persone";
import { useDati } from "../comune/contesto";
import { giorno, nomeAteneo, numero, PAGINE, quanti } from "../comune/parole";
import { Testata } from "../comune/Testata";
import { useStrumenti } from "../comune/strumenti";
import "./statistiche.css";

const PERIODI: { id: string; valore: Periodo; testo: string; prima: string }[] = [
  { id: "7", valore: 7, testo: "7 giorni", prima: "nei 7 giorni prima" },
  { id: "30", valore: 30, testo: "30 giorni", prima: "nei 30 giorni prima" },
  { id: "90", valore: 90, testo: "90 giorni", prima: "nei 90 giorni prima" },
  { id: "sempre", valore: "sempre", testo: "Sempre", prima: "" },
];

const percento = (n: number, su: number) => (su ? `${Math.round((n / su) * 100)}%` : "—");
/** «Il 20%», «L'8%», «Lo 0%». */
const ilPercento = (n: number, su: number) => {
  const p = Math.round((n / su) * 100);
  return `${p === 0 ? "Lo " : p === 1 || p === 8 || p === 11 || (p >= 80 && p < 90) ? "L'" : "Il "}${p}%`;
};
const mese = new Intl.DateTimeFormat("it-IT", { month: "short", year: "2-digit" });

export default function Statistiche() {
  const { recenti, persone, caricamento: leggo, vai } = useDati();
  const { avvisa } = useStrumenti();
  const visite = useVisite(
    true,
    useCallback(() => avvisa("Impossibile leggere le visite. Ricarica la pagina.", "error"), [avvisa]),
  );
  const caricamento = leggo || visite === null;
  const { esclusi, perProfilo } = persone;
  const messaggi = useMemo(() => recenti.filter((m) => !esclusi.has(profiloDi(m))), [recenti, esclusi]);
  /** Piu' dispositivi della stessa persona contano una volta. */
  const personaDi = useCallback((m: Messaggio) => perProfilo.get(profiloDi(m))?.id ?? profiloDi(m), [perProfilo]);
  const [quale, setQuale] = useState("30");
  const periodo = PERIODI.find((p) => p.id === quale) ?? PERIODI[1]!;
  const c = useMemo(
    () => calcola(messaggi, visite ?? [], periodo.valore, Date.now(), personaDi),
    [messaggi, visite, periodo, personaDi],
  );
  const nome = (k: { da: number; a: number }) =>
    c.passo === "giorno" ? giorno(k.da) : c.passo === "mese" ? mese.format(k.da) : `${giorno(k.da)} – ${giorno(k.a)}`;

  return (
    <div className="pagina statistiche">
      <Testata titolo={PAGINE.analytics} indietro={{ nome: "Torna alla Home", fai: () => vai({ posto: "home" }) }}>
        <Viste
          nome="Periodo"
          qui={quale}
          onScegli={setQuale}
          voci={PERIODI.map(({ id, testo }) => ({ id, nome: testo }))}
        />
      </Testata>
      {caricamento ? (
        <Attesa righe={3} alta={240} dice="Caricamento delle statistiche…" />
      ) : (
        <>
          <Domanda
            titolo="Messaggi ricevuti"
            risposta={
              c.ricevuti === 0
                ? "Nessun messaggio in questo periodo."
                : `${quanti(c.ricevuti, "messaggio", "messaggi")} da ${quanti(c.persone, "persona", "persone")}.`
            }
            nota={c.prima !== null ? <Confronto adesso={c.ricevuti} prima={c.prima} dove={periodo.prima} /> : null}
          >
            {c.ricevuti > 0 && (
              <>
                <Colonne colonne={c.colonne.map((k) => ({ nome: nome(k), n: k.n }))} unita={c.passo} />
                <div className="affianco">
                  <Blocco titolo="Per ateneo">
                    <Barre
                      righe={c.perAteneo.slice(0, 8).map((x) => ({ nome: nomeAteneo(x.ateneo), n: x.n }))}
                      su={c.ricevuti}
                    />
                    {c.perAteneo.length > 8 && <p>e altri {c.perAteneo.length - 8} atenei</p>}
                  </Blocco>
                  <Blocco
                    titolo={
                      c.picco
                        ? `Quando: soprattutto ${c.picco.giorno.toLowerCase()} ${c.picco.fascia.toLowerCase()}`
                        : "Quando"
                    }
                  >
                    <Griglia righe={c.griglia} />
                  </Blocco>
                </div>
              </>
            )}
          </Domanda>

          <Domanda
            titolo="Messaggi pubblicati"
            risposta={
              c.ricevuti === 0
                ? "Nessun dato per questo periodo."
                : c.pubblicati
                  ? `${ilPercento(c.pubblicati, c.ricevuti)} dei messaggi è stato pubblicato.${c.conEsito ? ` Di ${numero(c.conEsito)} si sa com'è finita.` : ""}`
                  : "Nessun messaggio segnato come pubblicato."
            }
            nota="Contano solo i messaggi segnati come pubblicati. Puoi segnare quelli vecchi da Messaggi."
          >
            {c.ricevuti > 0 && (
              <Barre
                su={c.ricevuti}
                righe={[
                  { nome: "Ricevuti", n: c.ricevuti },
                  { nome: "Tenuti", n: c.scelti },
                  { nome: "Pubblicati", n: c.pubblicati },
                  { nome: "Si sa com'è finita", n: c.conEsito },
                ]}
              />
            )}
          </Domanda>

          <Domanda
            titolo="Chi visita e chi invia"
            risposta={
              c.visite === 0
                ? "Nessuna visita registrata in questo periodo."
                : `${ilPercento(c.mandate, c.visite)} di ${quanti(c.visite, "visita", "visite")} finisce con un messaggio inviato.`
            }
            nota={
              <>
                {c.primaVisita &&
                  c.primaVisita > c.da + 86_400_000 &&
                  `Le visite si registrano dal ${giorno(c.primaVisita)}. `}
                Scegli quali visite contare nelle{" "}
                <button
                  type="button"
                  className="collegamento"
                  onClick={() => vai({ posto: "settings", resto: ["conteggi"] })}
                >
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
                    { nome: "Inviano", n: c.mandate },
                  ]}
                />
                <Campi conti={c} />
              </>
            )}
          </Domanda>

          {c.ricevuti > 0 && (
            <details className="scheda tecnici">
              <summary>
                Dispositivi e browser usati
                <ChevronDown size={20} aria-hidden />
              </summary>
              <div className="affianco">
                <Blocco titolo="Sistema">
                  <Barre righe={conta(c.messaggi.map(sistemaDi))} su={c.ricevuti} />
                </Blocco>
                <Blocco titolo="Browser">
                  <Barre righe={conta(c.messaggi.map(browserDi))} su={c.ricevuti} />
                </Blocco>
              </div>
            </details>
          )}
        </>
      )}
    </div>
  );
}

function Domanda({
  titolo,
  risposta,
  nota,
  children,
}: {
  titolo: string;
  risposta: string;
  nota?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="scheda risposta">
      <h2>{titolo}</h2>
      <p className="detto">{risposta}</p>
      {nota && <p>{nota}</p>}
      {children}
    </section>
  );
}

function Confronto({ adesso, prima, dove }: { adesso: number; prima: number; dove: string }) {
  const d = adesso - prima;
  if (d === 0) return <>Come {dove}.</>;
  return (
    <>
      {quanti(Math.abs(d), "messaggio", "messaggi")} in {d > 0 ? "più" : "meno"} che {dove}, quando erano{" "}
      {numero(prima)}.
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
    <figure className="colonnine">
      <figcaption aria-live="polite">
        {qui ? (
          <>
            <strong>{quanti(qui.n, "messaggio", "messaggi")}</strong>, {qui.nome}
          </>
        ) : (
          `Messaggi per ${unita}`
        )}
      </figcaption>
      <div className="scala" aria-hidden>
        {tacche.map((t) => (
          <span key={t}>{t}</span>
        ))}
      </div>
      <div className="campo-grafico" onMouseLeave={() => setSu(null)}>
        {tacche.map((t) => (
          <i key={t} aria-hidden style={{ bottom: `${(t / cima) * 100}%` }} />
        ))}
        <ol>
          {colonne.map((c, i) => (
            <li key={i}>
              <button
                type="button"
                className={su === i ? "su" : ""}
                onMouseEnter={() => setSu(i)}
                onFocus={() => setSu(i)}
                onBlur={() => setSu(null)}
                onClick={() => setSu(i)}
                aria-label={`${c.nome}: ${quanti(c.n, "messaggio", "messaggi")}`}
              >
                <span style={{ height: `${(c.n / cima) * 100}%` }} />
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="date" aria-hidden>
        {colonne.map((c, i) => (
          <span key={i}>{i % ogni === 0 && i + ogni / 2 <= colonne.length && <em>{c.nome.split(" – ")[0]}</em>}</span>
        ))}
      </div>
    </figure>
  );
}

/** Quanti per ciascuno, col numero e la quota in fondo: non serve una scala. */
function Barre({ righe, su }: { righe: { nome: string; n: number }[]; su: number }) {
  const max = Math.max(1, ...righe.map((r) => r.n));
  return (
    <ul className="barre">
      {righe.map((r) => (
        <li key={r.nome}>
          <span className="a-capo">{r.nome}</span>
          <i aria-hidden>
            <b style={{ width: `${(r.n / max) * 100}%` }} />
          </i>
          <span>
            <strong>{numero(r.n)}</strong> <small>{percento(r.n, su)}</small>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Due gradazioni staccate: in mezzo il numero non si leggerebbe ne' chiaro ne' scuro. */
const intensita = (q: number) => Math.round(q > 0.45 ? 62 + q * 38 : 10 + q * 70);

/** Giorni per fasce: piu' e' pieno, piu' ne arrivano. Il numero c'e' sempre, il colore aiuta. */
function Griglia({ righe }: { righe: number[][] }) {
  const max = Math.max(1, ...righe.flat());
  return (
    <table className="calore">
      <thead>
        <tr>
          <th />
          {NOMI_FASCE.map((f) => (
            <th key={f} scope="col">
              {f}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {righe.map((r, i) => (
          <tr key={GIORNI[i]}>
            <th scope="row" aria-label={GIORNI[i]}>
              <abbr>{GIORNI[i]!.slice(0, 3)}</abbr>
              <span>{GIORNI[i]}</span>
            </th>
            {r.map((n, j) => (
              <td
                key={j}
                className={n / max > 0.45 ? "pieno" : ""}
                style={{ "--q": `${n ? intensita(n / max) : 0}%` } as CSSProperties}
              >
                {n}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Dettaglio per campo: quanti hanno lasciato li', e quanto ci mette chi lo compila. */
function Campi({ conti }: { conti: Conti }) {
  const peggiore = Math.max(...conti.campi.map((x) => x.fermi));
  const chi = conti.campi.find((x) => x.fermi === peggiore);
  if (!conti.campi.some((x) => x.fermi || x.secondi)) return null;
  return (
    <Blocco
      titolo={peggiore > 0 && chi ? `Chi non invia si ferma soprattutto su «${chi.nome}»` : "Dettaglio per campo"}
    >
      <table className="campi-persi">
        <thead>
          <tr>
            <th scope="col">Campo</th>
            <th scope="col">Abbandonano qui</th>
            <th scope="col">Tempo medio</th>
          </tr>
        </thead>
        <tbody>
          {conti.campi.map((x) => (
            <tr key={x.nome}>
              <th scope="row">{x.nome}</th>
              <td>{numero(x.fermi)}</td>
              <td>
                {x.secondi === null ? "—" : `${x.secondi.toLocaleString("it-IT", { maximumFractionDigits: 1 })} s`}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Blocco>
  );
}
