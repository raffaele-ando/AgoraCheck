/*
 * La dashboard: il telaio che tiene insieme menu, pagine, fogli e avvisi.
 *
 * Le pagine stanno in una cartella ciascuna. Quelle che pesano (grafici,
 * esportazione, pannelli) si scaricano solo quando si aprono.
 */
import "../componenti/componenti.css";
import "./telaio/telaio.css";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CloudOff,
  Eraser,
  Info,
  LogOut,
  RefreshCw,
  Trash2,
  TriangleAlert,
  Undo2,
  WifiOff,
  X,
} from "lucide-react";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import { Attesa, Bottone, Domanda, Radice, Tondo, Vuoto } from "../componenti";
import { Dati, useDati } from "./comune/contesto";
import { useIndirizzo, type Posto } from "./comune/indirizzo";
import { QualeAteneo } from "./comune/DelMessaggio";
import {
  FornitoreStrumenti,
  type Annullamento,
  type DomandaFatta,
  type Strumenti,
  type TipoAvviso,
} from "./comune/strumenti";
import Home from "./home/Home";
import Messaggi from "./messaggi/Messaggi";
import FoglioMessaggio from "./messaggi/Foglio";
import FoglioPersona from "./persone/FoglioPersona";
import Persone from "./persone/Persone";
import Post from "./post/Post";
import Barra from "./telaio/Barra";
import { applicaTema } from "./telaio/tema";

const Statistiche = lazy(() => import("./statistiche/Statistiche"));
const Impostazioni = lazy(() => import("./impostazioni/Impostazioni"));
const Sfondi = lazy(() => import("./post/Sfondi"));

interface Avviso {
  id: number;
  testo: string;
  tipo: TipoAvviso;
  annulla?: Annullamento;
  chiave?: string;
}
const CAPO = "andolinaraffaele70@gmail.com";

export default function Dashboard() {
  const email = auth.currentUser?.email ?? "";
  const completo = email === CAPO;

  const [avvisi, setAvvisi] = useState<Avviso[]>([]);
  const ultimo = useRef(0);
  const via_ = useCallback((id: number) => setAvvisi((l) => l.filter((a) => a.id !== id)), []);
  const avvisa = useCallback<Strumenti["avvisa"]>(
    (testo, tipo = "info", annulla, chiave) => {
      const id = ++ultimo.current;
      setAvvisi((l) => [
        ...l.filter((a) => !chiave || a.chiave !== chiave).slice(-2),
        { id, testo, tipo, annulla, chiave },
      ]);
      setTimeout(() => via_(id), tipo === "error" ? 8000 : annulla ? 7000 : 3500);
    },
    [via_],
  );
  const [domanda, setDomanda] = useState<(DomandaFatta & { rispondi: (si: boolean) => void }) | null>(null);
  const sospesi = useRef(new Map<string, () => Promise<boolean>>());
  const strumenti = useMemo<Strumenti>(
    () => ({
      avvisa,
      chiedi: (d) =>
        new Promise((r) =>
          setDomanda({
            ...d,
            rispondi: (si) => {
              setDomanda(null);
              r(si);
            },
          }),
        ),
      sospeso: (id, salva) => {
        if (salva) sospesi.current.set(id, salva);
        else sospesi.current.delete(id);
      },
    }),
    [avvisa],
  );

  /** Il passaggio fermo finche' non si decide delle modifiche non salvate. */
  const [fermo, setFermo] = useState<{ riprendi: () => void } | null>(null);
  const puo = useCallback((p: Posto) => completo || p === "messages" || p === "settings", [completo]);
  const via = useIndirizzo(completo ? "home" : "messages", puo, (riprendi) => {
    if (!sospesi.current.size) return false;
    setFermo({ riprendi });
    return true;
  });
  const esci = () => {
    sospesi.current.clear();
    setFermo(null);
    fermo?.riprendi();
  };

  // Chi amministra non e' un visitatore: finche' non sceglie altro, le sue visite da qui non si contano.
  useEffect(() => {
    applicaTema();
    try {
      if (localStorage.getItem("IGNORE_ANALYTICS") === null) localStorage.setItem("IGNORE_ANALYTICS", "true");
    } catch {
      /* archiviazione bloccata */
    }
  }, []);

  const [radice, setRadice] = useState<HTMLElement | null>(null);
  return (
    <div className="ds" ref={setRadice}>
      <Radice.Provider value={radice}>
        <FornitoreStrumenti value={strumenti}>
          <Dati completo={completo} chiSono={email} via={via}>
            <div className="telaio">
              <Barra />
              <Pagina />
            </div>
            <FoglioMessaggio />
            <FoglioPersona />
            <QualeAteneo />
          </Dati>
          {domanda && (
            <Domanda
              titolo={domanda.title}
              dice={domanda.consequence}
              onChiudi={() => domanda.rispondi(false)}
              piede={
                <>
                  <Bottone tipo="nudo" onClick={() => domanda.rispondi(false)}>
                    Annulla
                  </Bottone>
                  <Bottone
                    tipo={domanda.kind === "distruttivo" ? "pericolo" : "pieno"}
                    icona={domanda.kind === "distruttivo" ? Trash2 : Check}
                    onClick={() => domanda.rispondi(true)}
                  >
                    {domanda.confirmLabel}
                  </Bottone>
                </>
              }
            >
              {domanda.preview && (
                <ul>
                  {domanda.preview.slice(0, 3).map((t, i) => (
                    <li key={i}>«{t}»</li>
                  ))}
                  {domanda.preview.length > 3 && <li>e altri {domanda.preview.length - 3}</li>}
                </ul>
              )}
              {domanda.note && <p>{domanda.note}</p>}
            </Domanda>
          )}
          {fermo && (
            <Domanda
              titolo="Ci sono modifiche non salvate"
              dice="Se esci adesso, le perdi."
              onChiudi={() => setFermo(null)}
              piede={
                <>
                  <Bottone tipo="nudo" onClick={() => setFermo(null)}>
                    Resta qui
                  </Bottone>
                  <Bottone onClick={esci}>Esci senza salvare</Bottone>
                  <Bottone
                    tipo="pieno"
                    icona={Check}
                    onClick={() =>
                      void Promise.all([...sospesi.current.values()].map((f) => f())).then((esiti) =>
                        esiti.every(Boolean) ? esci() : setFermo(null),
                      )
                    }
                  >
                    Salva ed esci
                  </Bottone>
                </>
              }
            />
          )}
          <div className="avvisi" role="status" aria-live="polite">
            {avvisi.map((a) => (
              <div key={a.id} className={`avviso ${a.tipo}`}>
                {a.tipo === "error" ? (
                  <TriangleAlert size={20} aria-hidden />
                ) : a.tipo === "ok" ? (
                  <Check size={20} aria-hidden />
                ) : (
                  <Info size={20} aria-hidden />
                )}
                <span>{a.testo}</span>
                {a.annulla ? (
                  <button
                    type="button"
                    onClick={() => {
                      a.annulla!.run();
                      via_(a.id);
                    }}
                  >
                    <Undo2 size={20} aria-hidden />
                    {a.annulla.label}
                  </button>
                ) : (
                  <Tondo icona={X} nome="Chiudi l'avviso" onClick={() => via_(a.id)} />
                )}
              </div>
            ))}
          </div>
        </FornitoreStrumenti>
      </Radice.Provider>
    </div>
  );
}

function Pagina() {
  const { luogo, caricamento, errore, tutti } = useDati();
  const main = useRef<HTMLElement>(null);
  const dove = `${luogo.posto}/${luogo.resto.slice(0, 2).join("/")}`;
  useEffect(() => void main.current?.scrollTo(0, 0), [dove]);
  const [fermo, setFermo] = useState(false);
  useEffect(() => {
    if (!caricamento) return setFermo(false);
    const t = setTimeout(() => setFermo(true), 5000);
    return () => clearTimeout(t);
  }, [caricamento]);
  if ((errore && !tutti.length) || (caricamento && fermo))
    return (
      <main ref={main}>
        <>
          <h1 className="solo-lettore">Dashboard</h1>
          <NonArrivano rifiutati={errore} />
        </>
      </main>
    );
  return (
    <main ref={main} data-posto={luogo.posto}>
      <Suspense
        fallback={
          <div className="pagina">
            <Attesa righe={3} alta={160} dice="Caricamento della pagina…" />
          </div>
        }
      >
        {luogo.posto === "home" && <Home />}
        {luogo.posto === "messages" && <Messaggi />}
        {luogo.posto === "post" && <Post />}
        {luogo.posto === "profiles" && <Persone />}
        {luogo.posto === "analytics" && <Statistiche />}
        {luogo.posto === "settings" && <Impostazioni />}
        {(luogo.posto === "carousel" || luogo.posto === "story_template") && <Sfondi quale={luogo.posto} />}
      </Suspense>
    </main>
  );
}

/** Impossibile caricare i dati: si dice perche', e cosa fare. */
function NonArrivano({ rifiutati }: { rifiutati: boolean }) {
  const [offline, setOffline] = useState(navigator.onLine === false);
  useEffect(() => {
    const f = () => setOffline(navigator.onLine === false);
    window.addEventListener("online", f);
    window.addEventListener("offline", f);
    return () => {
      window.removeEventListener("online", f);
      window.removeEventListener("offline", f);
    };
  }, []);
  const ricarica = (
    <Bottone tipo="pieno" icona={RefreshCw} onClick={() => window.location.reload()}>
      Ricarica
    </Bottone>
  );
  if (rifiutati)
    return (
      <Vuoto
        icona={TriangleAlert}
        titolo="Impossibile leggere i dati"
        azioni={
          <>
            {ricarica}
            <Bottone icona={LogOut} onClick={() => void signOut(auth)}>
              Esci
            </Bottone>
          </>
        }
      >
        Di solito l'accesso è scaduto. Esci, accedi di nuovo e riprova.
      </Vuoto>
    );
  if (offline)
    return (
      <Vuoto icona={WifiOff} titolo="Sei senza connessione" azioni={ricarica}>
        La dashboard riparte quando torna la connessione.
      </Vuoto>
    );
  return (
    <Vuoto
      icona={CloudOff}
      titolo="Impossibile caricare i dati"
      azioni={
        <>
          {ricarica}
          <Bottone
            icona={Eraser}
            onClick={async () => {
              // La copia locale a volte si incastra: si toglie e si riparte.
              try {
                const basi = (await indexedDB.databases?.()) ?? [];
                basi.forEach((d) => d.name?.includes("firestore") && indexedDB.deleteDatabase(d.name));
              } catch {
                /* il browser non lo permette: si ricarica e basta */
              }
              window.location.reload();
            }}
          >
            Cancella i dati temporanei e ricarica
          </Bottone>
        </>
      }
    >
      La connessione funziona, ma il database non risponde. Se usi un blocco della pubblicità, disattivalo per questa
      pagina.
    </Vuoto>
  );
}
