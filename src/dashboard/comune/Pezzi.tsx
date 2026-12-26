/* I pezzi di un messaggio che si ripetono in ogni pagina. */
import type { ReactNode } from "react";
import { ArrowLeft, CalendarDays, ChartNoAxesColumn, MapPin, Search } from "lucide-react";
import { Domanda, Bottone, Faccia, Tondo } from "../../componenti";
import { formatCity, LOCATIONS } from "../../dati/locations";
import { ateneoDi, tipoDi } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import { useDati } from "./contesto";
import { nomeAteneo, nomeZona, quando, SENZA_NOME } from "./parole";

/** Il titolo di una pagina, e a destra i suoi comandi. */
export function Testata({ titolo, sotto, indietro, children }: { titolo: string; sotto?: ReactNode; indietro?: { nome: string; fai: () => void }; children?: ReactNode }) {
  return (
    <header className="testata">
      {indietro && <Tondo rialzato icona={ArrowLeft} nome={indietro.nome} onClick={indietro.fai} />}
      <div><h1>{titolo}</h1>{sotto && <p>{sotto}</p>}</div>
      {children}
    </header>
  );
}
/** Chi ha scritto, e quando. Si tocca e si apre la persona. */
export function ChiScrive({ m }: { m: Messaggio }) {
  const { chiE, apri, completo } = useDati();
  const chi = chiE(m);
  if (!completo) return <span className="chi"><span>{chi.instagram[0] && <b>@{chi.instagram[0]}</b>}<small>{quando(m.createdAt)}</small></span></span>;
  return (
    <button type="button" className="chi" aria-label={`Chi ha scritto: ${chi.nome ?? SENZA_NOME}`} onClick={(e) => { e.stopPropagation(); apri({ p: chi.persona?.id ?? chi.profilo }); }}>
      <Faccia nome={chi.nome} chiave={chi.persona?.profileIds[0] ?? chi.profilo} />
      <span><b className="una-riga">{chi.nome ?? SENZA_NOME}</b><small>{quando(m.createdAt)}</small></span>
    </button>
  );
}
export function Dove({ m }: { m: Messaggio }) {
  const a = ateneoDi(m);
  return <span className={`etichetta ${a ? "" : "manca"}`}>{a ? nomeAteneo(a) : "Ateneo?"}</span>;
}
/** Quando e dove; e se non e' uno spotted, cos'e'. */
export function Dettagli({ m }: { m: Messaggio }) {
  const tipo = tipoDi(m);
  if (tipo === "sondaggio")
    return (
      <div className="dettagli">
        <span><ChartNoAxesColumn size={16} aria-hidden />Sondaggio</span>
        {!!m.pollOptions?.length && <span>{m.pollOptions.join(" · ")}</span>}
      </div>
    );
  if (tipo === "ricerca" && !m.when?.trim() && !m.where?.trim()) return <p className="dettagli"><span><Search size={16} aria-hidden />Ricerca</span></p>;
  return (
    <p className="dettagli">
      {m.when?.trim() && <span><CalendarDays size={16} aria-hidden />{m.when}</span>}
      {m.where?.trim() && <span><MapPin size={16} aria-hidden />{m.where}</span>}
    </p>
  );
}
/** Le zone in una tendina, divise per citta'. */
export function OpzioniAteneo({ ora }: { ora?: string }) {
  const note = Object.values(LOCATIONS).flat();
  return (
    <>
      {ora && !note.includes(ora) && <option value={ora}>{nomeAteneo(ora)}</option>}
      {Object.entries(LOCATIONS).map(([citta, zone]) => (
        <optgroup key={citta} label={formatCity(citta)}>
          {zone.map((z) => <option key={z} value={z}>{z === citta ? `${nomeZona(z)}, tutta la città` : nomeZona(z)}</option>)}
        </optgroup>
      ))}
    </>
  );
}
/** Sceglierlo vuol dire tenere il messaggio. */
export function SceltaAteneo({ m }: { m: Messaggio }) {
  const { passa } = useDati();
  return Object.entries(LOCATIONS).map(([citta, zone]) => (
    <div key={citta} className="gruppo-zone">
      <h3>{formatCity(citta)}</h3>
      <div className="scelte">{zone.map((z) => <Bottone key={z} onClick={() => void passa([m], "scegli", { ateneo: z })}>{z === citta ? "Tutta la città" : nomeZona(z)}</Bottone>)}</div>
    </div>
  ));
}
/** Si chiede solo quando serve: al momento di tenere un messaggio che non lo dice. */
export function QualeAteneo() {
  const { senzaAteneo: m, chiudiAteneo } = useDati();
  if (!m) return null;
  return (
    <Domanda titolo="Di quale ateneo è?" dice="Il messaggio non indica un ateneo. Scegline uno per aggiungerlo al post Instagram di quell'ateneo." onChiudi={chiudiAteneo} piede={<Bottone tipo="nudo" onClick={chiudiAteneo}>Annulla</Bottone>}>
      <SceltaAteneo m={m} />
    </Domanda>
  );
}
