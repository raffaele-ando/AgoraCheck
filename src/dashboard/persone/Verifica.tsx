/* Una coppia per volta: le due persone fianco a fianco, cio' che hanno in comune, e tre risposte. */
import { useState } from "react";
import { CircleCheck, Clock, Merge, Split } from "lucide-react";
import * as scrivi from "../../dati/profili";
import { Avanti, Bottone, Faccia, Vuoto } from "../../componenti";
import { ateneoDi } from "../../messaggi/messaggi";
import { profiloDi, type Coppia, type Messaggio, type Persona } from "../../messaggi/persone";
import { parseUserAgent } from "../../dispositivi/browser";
import { useDati } from "../comune/contesto";
import { nomeAteneo, numero, quando, quanti, VUOTO } from "../comune/parole";
import { useStrumenti } from "../comune/strumenti";
import { conNome, nomeDi } from "./Persone";

const unici = (l: (string | undefined)[]) => [...new Set(l.filter((x): x is string => !!x))];
const telefoni = (l: Messaggio[]) =>
  unici(l.map((m) => m.deviceInfo?.userAgent))
    .map((u) => {
      const x = parseUserAgent(u);
      return [x?.device, x?.os].filter(Boolean).join(", ");
    })
    .filter((x, i, a) => x && a.indexOf(x) === i)
    .slice(0, 2);

export default function Verifica({ onTutte, onDecisa }: { onTutte: () => void; onDecisa: () => void }) {
  const {
    persone: { coppie, profili },
    recenti,
    apri,
  } = useDati();
  const { avvisa } = useStrumenti();
  const [saltate, setSaltate] = useState<string[]>([]);
  const chiave = (c: Coppia) => `${c.a.id}|${c.b.id}`;
  const c = coppie.find((x) => !saltate.includes(chiave(x)));
  if (!c) {
    const rimandate = coppie.length;
    return (
      <Vuoto
        icona={CircleCheck}
        titolo={rimandate ? "Hai visto tutte le coppie" : "Nessuna coppia da confrontare"}
        azioni={
          rimandate ? (
            <Bottone tipo="pieno" icona={Clock} onClick={() => setSaltate([])}>
              {rimandate === 1 ? "Confronta la coppia rimandata" : `Confronta le ${rimandate} coppie rimandate`}
            </Bottone>
          ) : (
            <Bottone onClick={onTutte}>Vedi tutte le persone</Bottone>
          )
        }
      >
        {rimandate
          ? "Le coppie rimandate restano da decidere."
          : "Quando due profili sembrano la stessa persona, li confronti qui."}
      </Vuoto>
    );
  }
  const annulla = (run: () => Promise<void>) => ({
    label: "Annulla",
    run: () =>
      void run().catch((e) => {
        console.error(e);
        avvisa("Impossibile annullare. Riprova.", "error");
      }),
  });
  const unisci = async () => {
    onDecisa();
    try {
      const come = await scrivi.unisci(c.a, [c.b], profili);
      avvisa("Unite in una persona sola", "ok", annulla(come), "persone");
    } catch (e) {
      console.error("Unione non riuscita", e);
      avvisa("Impossibile unire le persone. Riprova.", "error");
    }
  };
  const separa = async () => {
    onDecisa();
    try {
      await scrivi.nonSonoLaStessa(c.a, c.proposta.dismissKey);
      avvisa("Restano due persone. Questa coppia non torna più.", "ok", undefined, "persone");
    } catch (e) {
      console.error("Scelta non salvata", e);
      avvisa("Impossibile salvare. Riprova.", "error");
    }
  };
  const suoi = (p: Persona) => recenti.filter((m) => m.lookingFor && p.profileIds.includes(profiloDi(m)));
  const [ma, mb] = [suoi(c.a), suoi(c.b)];
  const atenei = (l: Messaggio[]) => unici(l.map(ateneoDi)).slice(0, 3).map(nomeAteneo);
  const righe: { nome: string; a: string[]; b: string[]; confronta?: boolean; testi?: boolean }[] = [
    { nome: "Messaggi", a: [numero(c.a.msgCount)], b: [numero(c.b.msgCount)] },
    { nome: "Ultimo messaggio", a: [quando(c.a.mostRecentMsg?.createdAt)], b: [quando(c.b.mostRecentMsg?.createdAt)] },
    {
      nome: "Instagram",
      a: c.a.instagrams.map((t) => `@${t}`),
      b: c.b.instagrams.map((t) => `@${t}`),
      confronta: true,
    },
    { nome: "Telefono", a: telefoni(ma), b: telefoni(mb), confronta: true },
    { nome: "Ateneo", a: atenei(ma), b: atenei(mb), confronta: true },
    {
      nome: "Cosa ha scritto",
      a: ma.slice(0, 3).map((m) => m.lookingFor!),
      b: mb.slice(0, 3).map((m) => m.lookingFor!),
      testi: true,
    },
  ];
  const resta = [c.a, c.b].find(conNome)?.name;
  return (
    <section className="verifica" aria-label="Sono la stessa persona?">
      <div className="domanda-grande">
        <h2>Sono la stessa persona?</h2>
        <p>
          Probabilità: {Math.round(c.proposta.confidence * 100)}%. {c.proposta.reasons.join(". ")}.
          {resta ? ` Se le unisci, il nome resta «${resta}».` : ""}
        </p>
        {coppie.length > 1 && <small>{quanti(coppie.length - 1, "altra coppia", "altre coppie")} dopo questa</small>}
      </div>
      <div className="scheda confronto">
        <div className="capi">
          {[c.a, c.b].map((p) => (
            <button key={p.id} type="button" onClick={() => apri({ p: p.id })}>
              <Faccia grande nome={conNome(p) ? p.name : null} chiave={p.profileIds[0]!} />
              <h3 className="a-capo">{nomeDi(p)}</h3>
            </button>
          ))}
        </div>
        {righe
          .filter((r) => r.a.length || r.b.length)
          .map((r) => (
            <div key={r.nome} className="fila">
              <h4>{r.nome}</h4>
              {[r.a, r.b].map((l, i) => (
                <ul key={i} className={r.testi ? "testi" : ""}>
                  {l.length ? (
                    l.map((x, k) => (
                      <li key={k} className="a-capo">
                        {r.confronta && r.a.includes(x) && r.b.includes(x) ? <mark>{x}</mark> : r.testi ? `«${x}»` : x}
                      </li>
                    ))
                  ) : (
                    <li>{VUOTO}</li>
                  )}
                </ul>
              ))}
            </div>
          ))}
      </div>
      <Avanti className="tre-scelte">
        <Bottone tipo="nudo" icona={Clock} onClick={() => setSaltate((s) => [...s, chiave(c)])}>
          Decidi dopo
        </Bottone>
        <Bottone grande icona={Split} onClick={() => void separa()}>
          Sono due persone
        </Bottone>
        <Bottone grande tipo="pieno" icona={Merge} onClick={() => void unisci()}>
          Unisci
        </Bottone>
      </Avanti>
    </section>
  );
}
