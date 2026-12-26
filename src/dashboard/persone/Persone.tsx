/* Persone: chi scrive. Prima i dubbi — due che forse sono uno — poi tutte. */
import { useMemo, useState } from "react";
import { ArrowDownUp, CircleHelp, Plus, UserRound, Users } from "lucide-react";
import { Attesa, Bottone, Cerca, Faccia, Riga, Tendina, Viste, Vuoto } from "../../componenti";
import { NON_IDENTIFICATO, type Persona } from "../../messaggi/persone";
import { useDati } from "../comune/contesto";
import { numero, PAGINE, quando, quanti, SENZA_NOME } from "../comune/parole";
import { Testata } from "../comune/Testata";
import Verifica from "./Verifica";
import "./persone.css";

type Ordine = "ultimo" | "tanti" | "nome";
const ORDINI: Record<Ordine, string> = { ultimo: "Recenti", tanti: "Più attive", nome: "Per nome" };
export const conNome = (p: Persona) => !!p.name && p.name !== NON_IDENTIFICATO;
export const nomeDi = (p: Persona) => (conNome(p) ? p.name : SENZA_NOME);
const A_VOLTA = 60;

export default function Persone() {
  const {
    persone: { persone, coppie },
    caricamento,
    apri,
  } = useDati();
  const [scelta, setScelta] = useState<"dubbi" | "tutte" | null>(null);
  // Finiti i dubbi si resta a leggerlo, invece di cambiare vista da soli.
  const vista = scelta ?? (coppie.length ? "dubbi" : "tutte");
  const [cerca, setCerca] = useState("");
  const [ordine, setOrdine] = useState<Ordine>("ultimo");
  const [quante, setQuante] = useState(A_VOLTA);
  const lista = useMemo(() => {
    const q = cerca.trim().toLowerCase().replace(/^@/, "");
    const l = q
      ? persone.filter((p) =>
          [p.name, ...p.instagrams, ...p.possibleAliases, ...p.profileIds].join(" ").toLowerCase().includes(q),
        )
      : persone;
    const ultimo = (p: Persona) => p.mostRecentMsg?.createdAt?.seconds ?? 0;
    return [...l].sort((a, b) =>
      ordine === "tanti"
        ? b.msgCount - a.msgCount
        : ordine === "nome"
          ? Number(conNome(b)) - Number(conNome(a)) || a.name.localeCompare(b.name, "it")
          : ultimo(b) - ultimo(a),
    );
  }, [persone, cerca, ordine]);

  return (
    <div className="pagina">
      <Testata titolo={PAGINE.profiles}>
        <Viste
          nome="Cosa guardare"
          qui={vista}
          onScegli={setScelta}
          voci={[
            { id: "dubbi", nome: "Da verificare", icona: CircleHelp, quanti: coppie.length },
            { id: "tutte", nome: "Tutte", icona: Users, quanti: persone.length },
          ]}
        />
      </Testata>
      {caricamento ? (
        <Attesa righe={5} alta={72} dice="Caricamento delle persone…" />
      ) : vista === "dubbi" ? (
        <Verifica onTutte={() => setScelta("tutte")} onDecisa={() => setScelta("dubbi")} />
      ) : (
        <>
          <div className="cima-persone">
            <Cerca valore={cerca} onCambia={setCerca} testo="Cerca un nome o @instagram" />
            <Tendina
              icona={ArrowDownUp}
              nome="Ordina"
              valore={ordine}
              onCambia={(v) => setOrdine(v as Ordine)}
              detto={ORDINI[ordine]}
            >
              {Object.entries(ORDINI).map(([id, n]) => (
                <option key={id} value={id}>
                  {n}
                </option>
              ))}
            </Tendina>
          </div>
          {lista.length ? (
            <div className="righe">
              {lista.slice(0, quante).map((p) => (
                <Riga
                  key={p.id}
                  data-persona={p.id}
                  davanti={<Faccia nome={conNome(p) ? p.name : null} chiave={p.profileIds[0]!} />}
                  dopo={
                    <em>
                      <span>{quanti(p.msgCount, "messaggio", "messaggi")}</span>
                      {p.mostRecentMsg && <small>{quando(p.mostRecentMsg.createdAt)}</small>}
                    </em>
                  }
                  freccia
                  onClick={() => apri({ p: p.id })}
                >
                  <b className="una-riga">
                    {nomeDi(p)}
                    {p.instagrams[0] && !conNome(p) ? `, @${p.instagrams[0]}` : ""}
                  </b>
                  <small className="una-riga">
                    {p.mostRecentMsg?.lookingFor ??
                      (p.instagrams.length ? p.instagrams.map((t) => `@${t}`).join(", ") : "Nessun messaggio")}
                  </small>
                  <small className="quanti">
                    {quanti(p.msgCount, "messaggio", "messaggi")}
                    {p.mostRecentMsg ? `, ${quando(p.mostRecentMsg.createdAt)}` : ""}
                  </small>
                </Riga>
              ))}
            </div>
          ) : (
            <Vuoto
              icona={UserRound}
              titolo={cerca ? "Nessuna persona" : "Nessuna persona, per ora"}
              azioni={cerca ? <Bottone onClick={() => setCerca("")}>Cancella la ricerca</Bottone> : undefined}
            >
              {cerca ? `Nessuno si chiama «${cerca.trim()}».` : "Le persone compaiono qui quando arrivano i messaggi."}
            </Vuoto>
          )}
          {lista.length > quante && (
            <div className="ancora">
              <Bottone icona={Plus} onClick={() => setQuante((n) => n + A_VOLTA)}>
                Mostra altre {numero(Math.min(A_VOLTA, lista.length - quante))}
              </Bottone>
            </div>
          )}
        </>
      )}
    </div>
  );
}
