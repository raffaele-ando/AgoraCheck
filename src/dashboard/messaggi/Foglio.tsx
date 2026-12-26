/* Tutto di un messaggio, sopra a qualunque pagina. */
import { useEffect, useRef, useState } from "react";
import {
  AtSign,
  Check,
  CircleCheck,
  ChevronDown,
  Copy,
  Images,
  PartyPopper,
  School,
  Trash2,
  Undo2,
  Unlink,
  X,
} from "lucide-react";
import { Blocco, Bottone, Campo, Faccia, Foglio, Riga, Segno, Tendina } from "../../componenti";
import { ateneoDi, statoDi, tipoDi } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import { useDati } from "../comune/contesto";
import { dataPiena, nomeAteneo, SENZA_NOME, statoVisto, TIPI } from "../comune/parole";
import { Dettagli, OpzioniAteneo } from "../comune/DelMessaggio";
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
        {stato === "nuovo" ? (
          <Bottone icona={X} largo onClick={() => void decidi("archivia")}>
            Scarta
          </Bottone>
        ) : (
          <Bottone icona={Undo2} largo onClick={() => void decidi("nuovo")}>
            Rimetti fra i nuovi
          </Bottone>
        )}
        {completo && (
          <Bottone icona={Check} tipo="pieno" largo onClick={() => void decidi("scegli")}>
            Tieni
          </Bottone>
        )}
      </>
    ) : stato === "scelto" ? (
      <>
        <Bottone icona={Undo2} largo onClick={() => void decidi("nuovo")}>
          Togli dal post
        </Bottone>
        <Bottone
          icona={Images}
          tipo="pieno"
          largo
          onClick={() => (tipo === "sondaggio" ? storia("storia") : vai({ posto: "post", resto: [ateneo || "-"] }))}
        >
          {tipo === "sondaggio" ? "Apri la storia" : "Apri il post"}
        </Bottone>
      </>
    ) : (
      completo && (
        <Bottone icona={PartyPopper} tipo="pieno" largo onClick={() => storia("risultati")}>
          {tipo === "sondaggio" ? "Crea la storia dei risultati" : "Crea la storia «Com'è finita»"}
        </Bottone>
      )
    );
  return (
    <Foglio titolo={TIPI[tipo]} onChiudi={chiudi} accanto={<Segno stato={visto} />} piede={piede}>
      <Blocco>
        <p className="lettura a-capo">{m.lookingFor}</p>
        <Dettagli m={m} />
        <small>Arrivato il {dataPiena(m.createdAt)}</small>
      </Blocco>
      {(completo || chi.instagram.length > 0) && (
        <div className="righe">
          {completo && (
            <Riga
              davanti={<Faccia nome={chi.nome} chiave={chi.persona?.profileIds[0] ?? chi.profilo} />}
              freccia
              onClick={() => apri({ p: chi.persona?.id ?? chi.profilo })}
            >
              <small>Chi ha scritto</small>
              <b className="a-capo">{chi.nome ?? SENZA_NOME}</b>
            </Riga>
          )}
          {chi.instagram.map((t) => (
            <Riga key={t} icona={AtSign} aCapo fuori href={`https://instagram.com/${t}`}>
              {t}
            </Riga>
          ))}
        </div>
      )}
      <div className="campo">
        <span>
          <School size={16} aria-hidden />
          Ateneo
        </span>
        <Tendina
          piena
          nome="Ateneo"
          valore={ateneo}
          onCambia={(a) => void d.mettiAteneo(m, a)}
          detto={nomeAteneo(ateneo)}
        >
          <option value="">Senza ateneo</option>
          <OpzioniAteneo ora={ateneo} />
        </Tendina>
      </div>
      {tipo !== "sondaggio" && (stato !== "nuovo" || esito) && (
        <Campo
          nome="Com'è finita"
          icona={PartyPopper}
          righe={1}
          valore={esito}
          onCambia={(t) => {
            setEsito(t);
            salva(t, m.id);
          }}
          placeholder="Per esempio: si sono trovati"
        />
      )}
      {completo && (
        <Blocco titolo={stato === "nuovo" ? "Anteprima della slide" : "La slide"}>
          <div className="meta-larghezza">
            <SlideDi m={m} />
          </div>
        </Blocco>
      )}
      <div className="righe">
        {completo && (
          <Riga icona={Images} onClick={() => storia("storia")}>
            {tipo === "sondaggio" ? "Crea la storia del sondaggio" : "Crea una storia per Instagram"}
          </Riga>
        )}
        {completo && stato !== "pubblicato" && (m.resolution || tipo === "sondaggio") && (
          <Riga icona={PartyPopper} onClick={() => storia("risultati")}>
            {tipo === "sondaggio" ? "Crea la storia dei risultati" : "Crea la storia «Com'è finita»"}
          </Riga>
        )}
        {completo && stato !== "pubblicato" && (
          <Riga icona={CircleCheck} onClick={() => void decidi("pubblica")}>
            Segna come pubblicato
          </Riga>
        )}
        {stato === "pubblicato" && (
          <Riga icona={Undo2} onClick={() => void decidi("nuovo")}>
            Rimetti fra i nuovi
          </Riga>
        )}
        <Riga icona={Copy} onClick={() => void copia(m.lookingFor ?? "", "Testo copiato")}>
          Copia il testo
        </Riga>
        {completo && m.profileGroupId && (
          <Riga icona={Unlink} onClick={() => void d.togliDalGruppo(m)}>
            Separa da questa persona
          </Riga>
        )}
        <Riga icona={Trash2} male onClick={() => void d.elimina([m])}>
          Elimina
        </Riga>
      </div>
      {completo && (
        <details className="tecnici">
          <summary>
            Dati tecnici
            <ChevronDown size={20} aria-hidden />
          </summary>
          <DatiTecnici m={m} />
          <button type="button" className="parola" onClick={() => void copia(m.id, "Codice copiato")}>
            <Copy size={16} aria-hidden />
            Codice {m.id}
          </button>
        </details>
      )}
    </Foglio>
  );
}
