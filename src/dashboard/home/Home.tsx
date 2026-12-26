/* Home: cosa ti aspetta, e a che punto sono i post. */
import { useEffect, useMemo, useState } from "react";
import { doc, getDoc } from "firebase/firestore";
import { ChartNoAxesColumn, ChevronRight, CircleCheck, Play, Plus, Settings, Users } from "lucide-react";
import { db } from "../../firebase";
import { Attesa, Avanza, CartaVuota, Riga, Segno, Tondo } from "../../componenti";
import { MASSIMO_SLIDE } from "../../messaggi/messaggi";
import { calcola } from "../../messaggi/statistiche";
import { profiloDi } from "../../messaggi/persone";
import { useDati } from "../comune/contesto";
import { giorno, nomeAteneo, numero, quanti, USCITE } from "../comune/parole";
import { SlideDi } from "../comune/Slide";
import Marchio from "../telaio/Marchio";
import "./home.css";

export default function Home() {
  const { nuovi, post, usciti, vai, caricamento, altri, persone } = useDati();
  const pochi = post.slice(0, 9);
  return (
    <div className="pagina home">
      <div className="solo-telefono">
        <Marchio />
        <Tondo icona={Settings} nome="Impostazioni" onClick={() => vai({ posto: "settings" })} />
      </div>
      <h1 className="solo-lettore">Home</h1>
      {caricamento ? (
        <Attesa righe={3} alta={216} dice="Caricamento della dashboard…" />
      ) : (
        <>
          <button
            type="button"
            className={`eroe ${nuovi.length ? "" : "finito"}`}
            onClick={() => vai({ posto: "messages", resto: ["uno"] })}
          >
            <span className="parole">
              {nuovi.length ? (
                <strong>
                  {numero(nuovi.length)}
                  {altri ? "+" : ""}
                </strong>
              ) : (
                <CircleCheck size={28} aria-hidden />
              )}
              <b>
                {nuovi.length === 1 ? "messaggio da leggere" : nuovi.length ? "messaggi da leggere" : "Hai letto tutto"}
              </b>
              {nuovi.length > 0 && (
                <span className="finto">
                  <Play size={20} fill="currentColor" aria-hidden />
                  Leggi
                </span>
              )}
            </span>
            <span className="fogli" aria-hidden>
              {nuovi
                .slice(0, 3)
                .reverse()
                .map((m) => (
                  <i key={m.id}>{m.lookingFor}</i>
                ))}
            </span>
          </button>
          <section>
            <h2>I tuoi post</h2>
            <div className="copertine">
              {pochi.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className="scheda copertina"
                  onClick={() => vai({ posto: "post", resto: p.tipo === "carosello" ? [p.id] : ["storia", p.id] })}
                >
                  <SlideDi m={p.slide[0]!} />
                  <span>
                    <b className="una-riga">{nomeAteneo(p.ateneo)}</b>
                    {p.tappa === "pronto" ? (
                      <Segno stato="pronto" />
                    ) : p.tipo === "sondaggio" ? (
                      <small>Sondaggio</small>
                    ) : (
                      <>
                        <small>
                          {p.slide.length} di {MASSIMO_SLIDE} slide
                        </small>
                        <Avanza fatte={p.slide.length} su={MASSIMO_SLIDE} />
                      </>
                    )}
                  </span>
                </button>
              ))}
              {post.length > pochi.length ? (
                <CartaVuota
                  icona={ChevronRight}
                  titolo={<>Altri {post.length - pochi.length}</>}
                  dice="Vedi tutti i post"
                  onClick={() => vai({ posto: "post" })}
                />
              ) : (
                <CartaVuota
                  icona={Plus}
                  titolo="Inizia un post"
                  dice="Tieni un messaggio"
                  onClick={() => vai({ posto: "messages", resto: ["uno"] })}
                />
              )}
            </div>
          </section>
          {usciti.length > 0 && (
            <section>
              <h2>Pubblicati di recente</h2>
              <div className="recenti">
                {usciti.slice(0, 10).map((u) => (
                  <button key={u.id} type="button" onClick={() => vai({ posto: "post", resto: ["uscito", u.id] })}>
                    <SlideDi m={u.slide[0]!} />
                    <span>
                      <b className="una-riga">{nomeAteneo(u.ateneo)}</b>
                      <small>
                        {USCITE[u.come]}, {giorno(u.quando)}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
          <div className="righe">
            {persone.coppie.length > 0 && (
              <Riga icona={Users} grande freccia onClick={() => vai({ posto: "profiles" })}>
                <b>
                  {persone.coppie.length === 1
                    ? "Due profili potrebbero essere la stessa persona"
                    : `${persone.coppie.length} coppie di profili potrebbero essere la stessa persona`}
                </b>
                <small>Confrontale e decidi se unirle</small>
              </Riga>
            )}
            <Settimana />
          </div>
        </>
      )}
    </div>
  );
}

/** Gli ultimi sette giorni in una frase; il resto e' nelle Statistiche. */
function Settimana() {
  const { recenti, vai, persone, altri } = useDati();
  const [totale, setTotale] = useState<number | null>(null);
  useEffect(() => {
    getDoc(doc(db, "stats", "totali"))
      .then((s) => s.exists() && setTotale((s.data() as { totalMessages?: number }).totalMessages ?? null))
      .catch((e) => console.error("Totale non letto", e));
  }, []);
  const c = useMemo(() => {
    const suoi = recenti.filter((m) => !persone.esclusi.has(profiloDi(m)));
    return calcola(suoi, [], 7, Date.now(), profiloDi);
  }, [recenti, persone.esclusi]);
  // Se quelli letti non coprono la settimana, il numero e' «almeno».
  const almeno = altri && recenti.length > 0 && c.ricevuti === recenti.length;
  const dove = c.perAteneo
    .filter((a) => a.ateneo)
    .slice(0, 2)
    .map((a) => nomeAteneo(a.ateneo))
    .join(" e ");
  const confronto = c.prima
    ? c.ricevuti > c.prima
      ? "Più della settimana precedente. "
      : c.ricevuti < c.prima
        ? "Meno della settimana precedente. "
        : "Come la settimana precedente. "
    : "";
  return (
    <Riga icona={ChartNoAxesColumn} grande freccia onClick={() => vai({ posto: "analytics" })}>
      <b>
        {c.ricevuti
          ? `${almeno ? "Più di " : ""}${quanti(c.ricevuti, "messaggio", "messaggi")} negli ultimi 7 giorni`
          : "Nessun messaggio negli ultimi 7 giorni"}
      </b>
      <small>
        {c.ricevuti
          ? `${confronto}${dove ? `La maggior parte arriva da ${dove}.` : ""}`
          : "Vedi l'andamento dei mesi scorsi."}
        {totale ? ` Totale: ${numero(totale)}.` : ""}
      </small>
    </Riga>
  );
}
