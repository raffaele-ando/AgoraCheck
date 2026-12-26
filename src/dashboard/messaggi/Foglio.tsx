/* Tutto di un messaggio, sopra a qualunque pagina. */
import { useEffect, useRef, useState } from "react";
import { AtSign, Check, CircleCheck, ChevronDown, ChevronRight, Copy, Images, PartyPopper, School, Trash2, Undo2, Unlink, X } from "lucide-react";
import { Bottone, Campo, Faccia, Foglio, Segno, Tendina } from "../../ds";
import { ateneoDi, statoDi, tipoDi } from "../../flusso/messaggi";
import type { Messaggio } from "../../flusso/persone";
import { useDati } from "../comune/contesto";
import { dataPiena, nomeAteneo, SENZA_NOME, statoVisto, TIPI } from "../comune/parole";
import { Dettagli, OpzioniAteneo } from "../comune/Pezzi";
import { SlideDi } from "../comune/Slide";
import { useCopia, useSalvaDopo, useStrumenti } from "../comune/strumenti";
import DatiTecnici from "./DatiTecnici";

export default function FoglioMessaggio() {
  const { luogo, tutti, caricamento, cerca, chiudi } = useDati();
  const { avvisa } = useStrumenti();
  const id = luogo.m;
  const m = tutti.find((x) => x.id === id);
  const cercato = useRef("");
  useEffect(() => {
    if (m) cercato.current = m.id;
    if (!id || m || caricamento) return;
    // C'era e non c'e' piu': l'abbiamo appena eliminato.
    if (cercato.current === id) return chiudi();
    cercato.current = id;
    void cerca(id).then((c) => {
      if (c) return;
      avvisa("Questo messaggio non c'è più.", "info");
      chiudi();
    });
  }, [id, m, caricamento, cerca, avvisa, chiudi]);
  // Con una persona aperta sopra si mostra solo quella: due fogli insieme si nascondono a vicenda a chi usa un lettore di schermo.
  return m && !luogo.p ? <Aperto key={m.id} m={m} /> : null;
}

function Aperto({ m }: { m: Messaggio }) {
  const d = useDati();
  const { completo, passa, apri, chiudi, vai } = d;
  const copia = useCopia();
  const [esito, setEsito] = useState(m.resolution ?? "");
  const salva = useSalvaDopo<string>((t) => void d.mettiEsito(m, t), 700);
  const stato = statoDi(m);
  const visto = statoVisto(m);
  const tipo = tipoDi(m);
  const chi = d.chiE(m);
  const ateneo = ateneoDi(m);
  const decidi = async (passo: "scegli" | "archivia" | "nuovo" | "pubblica") => {
    chiudi();
    // Il foglio si chiude con un Indietro, che arriva un attimo dopo.
    await new Promise((r) => setTimeout(r, 30));
    await passa([m], passo);
  };
  const storia = (quale: "storia" | "risultati") => vai({ posto: "post", resto: [quale, m.id] });
  const piede =
    stato === "nuovo" || stato === "archiviato" ? (
      <>
        {stato === "nuovo" ? <Bottone icona={X} largo onClick={() => void decidi("archivia")}>Scarta</Bottone> : <Bottone icona={Undo2} largo onClick={() => void decidi("nuovo")}>Rimetti fra i nuovi</Bottone>}
        {completo && <Bottone icona={Check} tipo="pieno" largo onClick={() => void decidi("scegli")}>Tieni</Bottone>}
      </>
    ) : stato === "scelto" ? (
      <>
        <Bottone icona={Undo2} largo onClick={() => void decidi("nuovo")}>Togli dal post</Bottone>
        <Bottone icona={Images} tipo="pieno" largo onClick={() => (tipo === "sondaggio" ? storia("storia") : vai({ posto: "post", resto: [ateneo || "-"] }))}>{tipo === "sondaggio" ? "Apri la storia" : "Apri il post"}</Bottone>
      </>
    ) : (
      completo && <Bottone icona={PartyPopper} tipo="pieno" largo onClick={() => storia("risultati")}>{tipo === "sondaggio" ? "Crea la storia dei risultati" : "Crea la storia «Com'è finita»"}</Bottone>
    );
  return (
    <Foglio titolo={TIPI[tipo]} onChiudi={chiudi} accanto={<Segno stato={visto} />} piede={piede}>
      <section className="blocco">
        <p className="lettura a-capo">{m.lookingFor}</p>
        <Dettagli m={m} />
        <small>Arrivato il {dataPiena(m.createdAt)}</small>
      </section>
      {(completo || chi.instagram.length > 0) && (
        <div className="righe">
          {completo && (
            <button type="button" className="riga" onClick={() => apri({ p: chi.persona?.id ?? chi.profilo })}>
              <Faccia nome={chi.nome} chiave={chi.persona?.profileIds[0] ?? chi.profilo} />
              <span className="mezzo"><small>Chi ha scritto</small><b className="a-capo">{chi.nome ?? SENZA_NOME}</b></span>
              <ChevronRight size={20} aria-hidden />
            </button>
          )}
          {chi.instagram.map((t) => <a key={t} className="riga" href={`https://instagram.com/${t}`} target="_blank" rel="noopener noreferrer"><AtSign size={20} aria-hidden /><span className="mezzo a-capo">{t}</span></a>)}
        </div>
      )}
      <div className="campo">
        <span><School size={16} aria-hidden />Ateneo</span>
        <Tendina piena nome="Ateneo" valore={ateneo} onCambia={(a) => void d.mettiAteneo(m, a)} detto={nomeAteneo(ateneo)}>
          <option value="">Senza ateneo</option>
          <OpzioniAteneo ora={ateneo} />
        </Tendina>
      </div>
      {tipo !== "sondaggio" && (stato !== "nuovo" || esito) && <Campo nome="Com'è finita" icona={PartyPopper} righe={1} valore={esito} onCambia={(t) => { setEsito(t); salva(t, m.id); }} placeholder="Per esempio: si sono trovati" />}
      {completo && (
        <section className="blocco">
          <h3>{stato === "nuovo" ? "Anteprima della slide" : "La slide"}</h3>
          <div className="meta-larghezza"><SlideDi m={m} /></div>
        </section>
      )}
      <div className="righe">
        {completo && <button type="button" className="riga" onClick={() => storia("storia")}><Images size={20} aria-hidden /><span className="mezzo">{tipo === "sondaggio" ? "Crea la storia del sondaggio" : "Crea una storia per Instagram"}</span></button>}
        {completo && stato !== "pubblicato" && (m.resolution || tipo === "sondaggio") && <button type="button" className="riga" onClick={() => storia("risultati")}><PartyPopper size={20} aria-hidden /><span className="mezzo">{tipo === "sondaggio" ? "Crea la storia dei risultati" : "Crea la storia «Com'è finita»"}</span></button>}
        {completo && stato !== "pubblicato" && <button type="button" className="riga" onClick={() => void decidi("pubblica")}><CircleCheck size={20} aria-hidden /><span className="mezzo">Segna come pubblicato</span></button>}
        {stato === "pubblicato" && <button type="button" className="riga" onClick={() => void decidi("nuovo")}><Undo2 size={20} aria-hidden /><span className="mezzo">Rimetti fra i nuovi</span></button>}
        <button type="button" className="riga" onClick={() => void copia(m.lookingFor ?? "", "Testo copiato")}><Copy size={20} aria-hidden /><span className="mezzo">Copia il testo</span></button>
        {completo && m.profileGroupId && <button type="button" className="riga" onClick={() => void d.togliDalGruppo(m)}><Unlink size={20} aria-hidden /><span className="mezzo">Separa da questa persona</span></button>}
        <button type="button" className="riga male" onClick={() => void d.elimina([m])}><Trash2 size={20} aria-hidden /><span className="mezzo">Elimina</span></button>
      </div>
      {completo && (
        <details className="tecnici">
          <summary>Dati tecnici<ChevronDown size={20} aria-hidden /></summary>
          <DatiTecnici m={m} />
          <button type="button" className="parola" onClick={() => void copia(m.id, "Codice copiato")}><Copy size={16} aria-hidden />Codice {m.id}</button>
        </details>
      )}
    </Foglio>
  );
}
