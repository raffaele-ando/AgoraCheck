/*
 * Messaggi: leggere, decidere, passare al prossimo.
 *
 * Elenco da una parte e messaggio dall'altra. Prima ogni riga si apriva dentro
 * l'elenco: per ogni messaggio bisognava aprire, decidere, ritrovare il punto e
 * aprire il successivo. Qui si decide e il prossimo e' gia' davanti; se e' un
 * errore, «Annulla» lo riporta.
 *
 * Sul telefono il messaggio aperto prende tutto lo schermo e i due pulsanti
 * stanno sotto il pollice. Indietro torna all'elenco, dov'era.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ateneoDi, comEra, corrisponde, luogoDi, ordina, ritoccoPer, statoDi, tipoDi, TOGLI,
  type Passaggio, type Ritocco, type Stato, type Tipo,
} from "../../../flusso/messaggi";
import type { ConSlide } from "../../../flusso/slide";
import { scriviRitocchi } from "../../../flusso/scrivi";
import ConfirmDialog from "../ConfirmDialog";
import { ENTRA, ESCE } from "../pezzi/Finestra";
import Menu from "../pezzi/Menu";
import { nomeAteneo, numero, PAGINE, quanti, SCHEDE_MESSAGGI, TIPI } from "../pezzi/parole";
import { ChiediAteneo } from "../pezzi/SceltaAteneo";
import StatoVuoto from "../pezzi/StatoVuoto";
import { BORDATO, CASELLA, PIENO, SOLO_ICONA } from "../pezzi/stili";
import { useStrumenti } from "../pezzi/strumenti";
import { TestataPagina } from "../pezzi/Titoli";
import { AFFIANCATI, useMedia } from "../pezzi/useMedia";
import { IcAltro, IcArchivia, IcCerca, IcChiudi, IcElimina, IcFiltro, IcMessaggi, IcPubblicato, IcScelto, IcUnisci } from "../../ui/AcIcons";
import DettaglioMessaggio, { type ChiE } from "./DettaglioMessaggio";
import RigaMessaggio from "./RigaMessaggio";

type Scheda = Stato | "tutti";
type Messaggio = ConSlide & { profileGroupId?: string; parsedAdvanced?: any };

export interface MessaggiProps {
  messaggi: Messaggio[];
  /** La pagina e' quella davanti. */
  attiva: boolean;
  /** Chi ha l'accesso limitato vede solo cio' che arriva. */
  completo: boolean;
  /** Chi sta agendo: resta scritto su cio' che fa. */
  chiSono: string;
  caricamento: boolean;
  /** Cio' che si vede quando il database non risponde. */
  blocco: React.ReactNode;
  errore: boolean;
  /** Quanti ne sono stati letti, se ce ne sono altri piu' vecchi. */
  letti: number | null;
  onAltri: () => void;
  /** Un collegamento a un messaggio che non e' fra quelli letti. */
  onCerca: (id: string) => void;
  chiE: (m: Messaggio) => ChiE;
  onProfilo: (pid: string) => void;
  onStoria: (m: Messaggio) => void;
  onCarosello: (ateneo: string) => void;
}

const FATTO: Record<Passaggio, [string, string]> = {
  scegli: ["Scelto", "scelti"],
  archivia: ["Archiviato", "archiviati"],
  nuovo: ["Di nuovo fra i nuovi", "rimessi fra i nuovi"],
  pubblica: ["Segnato pubblicato", "segnati pubblicati"],
};
const VUOTI: Record<Scheda, [string, string]> = {
  nuovo: ["Nessun messaggio nuovo", "I prossimi compaiono qui da soli."],
  scelto: ["Nessun messaggio scelto", "Quelli che scegli aspettano qui di essere pubblicati."],
  pubblicato: ["Niente di pubblicato, per ora", "Quando un post è online, segnalo: finisce qui e puoi raccontare com'è andata."],
  archiviato: ["Nessun messaggio archiviato", "Quelli che archivi finiscono qui."],
  tutti: ["Nessun messaggio", "I primi compaiono qui da soli."],
};
/** L'indirizzo del messaggio aperto: `#messages/<id>`. */
const idDaIndirizzo = () => {
  const [pagina, id] = window.location.hash.replace(/^#/, "").split("/");
  return pagina === "messages" && id ? decodeURIComponent(id) : null;
};
const indirizzo = (id: string | null) => `${window.location.pathname}${window.location.search}#messages${id ? `/${encodeURIComponent(id)}` : ""}`;
const A_VOLTA = 60;
/** Quanto si aspetta fra una decisione e l'altra: un doppio tocco non decide due messaggi. */
const RESPIRO = 350;

export default function Messaggi(p: MessaggiProps) {
  const { avvisa, chiedi } = useStrumenti();
  const largo = useMedia(AFFIANCATI);
  const [scheda, setScheda] = useState<Scheda>("nuovo");
  const [cerca, setCerca] = useState("");
  // Cercando si guarda ovunque: chi cerca una cosa non sa in che stato e'.
  const [schedaCerca, setSchedaCerca] = useState<Scheda>("tutti");
  const [ateneo, setAteneo] = useState<string | null>(null);
  const [tipo, setTipo] = useState<Tipo | "">("");
  const [aperto, setAperto] = useState<string | null>(idDaIndirizzo);
  const [scelte, setScelte] = useState<string[] | null>(null);
  const [filtriAperti, setFiltriAperti] = useState(false);
  const [quante, setQuante] = useState(A_VOLTA);
  const [chiediAteneo, setChiediAteneo] = useState<Messaggio | null>(null);
  const [gruppo, setGruppo] = useState<string | null>(null);

  const cercando = cerca.trim() !== "";
  const vista = cercando ? schedaCerca : scheda;
  const selezione = scelte !== null;

  /* ── Cosa si vede ──────────────────────────────────────────────────── */

  const filtrati = useMemo(
    () => p.messaggi.filter((m) => (!tipo || tipoDi(m) === tipo) && corrisponde(m, cerca)),
    [p.messaggi, tipo, cerca],
  );
  const conAteneo = useMemo(() => (ateneo === null ? filtrati : filtrati.filter((m) => ateneoDi(m) === ateneo)), [filtrati, ateneo]);
  const quantiPer = useMemo(() => {
    const n: Record<Scheda, number> = { nuovo: 0, scelto: 0, pubblicato: 0, archiviato: 0, tutti: conAteneo.length };
    for (const m of conAteneo) n[statoDi(m)]++;
    return n;
  }, [conAteneo]);
  const lista = useMemo(
    () => ordina(vista === "tutti" ? conAteneo : conAteneo.filter((m) => statoDi(m) === vista), vista),
    [conAteneo, vista],
  );
  const atenei = useMemo(() => {
    const n = new Map<string, number>();
    for (const m of filtrati) if (vista === "tutti" || statoDi(m) === vista) n.set(ateneoDi(m), (n.get(ateneoDi(m)) ?? 0) + 1);
    if (ateneo !== null && !n.has(ateneo)) n.set(ateneo, 0);
    return [...n].sort((a, b) => b[1] - a[1]);
  }, [filtrati, vista, ateneo]);

  const indice = lista.findIndex((m) => m.id === aperto);
  // Su schermo largo c'e' sempre un messaggio davanti: il primo da leggere.
  const corrente = indice >= 0 ? lista[indice] : largo ? lista[0] ?? null : null;
  const qui = corrente ? Math.max(indice, 0) : -1;

  const filtriAccesi = ateneo !== null || tipo !== "";
  const senzaFiltri = () => {
    setAteneo(null);
    setTipo("");
    setCerca("");
  };
  const cambiaScheda = (s: Scheda) => {
    if (cercando) setSchedaCerca(s);
    else setScheda(s);
    if (selezione) setScelte([]);
  };
  // Un altro elenco si legge dall'inizio.
  const elenco = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setQuante(A_VOLTA);
    elenco.current?.scrollTo(0, 0);
  }, [vista, cerca, ateneo, tipo]);
  // Le schede sul telefono non ci stanno tutte: quella accesa si vede sempre.
  const navStati = useRef<HTMLElement>(null);
  useEffect(() => {
    const n = navStati.current;
    const t = n?.querySelector<HTMLElement>('[aria-current="true"]');
    if (n && t) n.scrollTo({ left: t.offsetLeft - (n.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
  }, [vista]);
  // La selezione segue cio' che si vede: niente si elimina senza vederlo.
  useEffect(() => {
    setScelte((s) => {
      if (!s?.length) return s;
      const ci = new Set(lista.map((m) => m.id));
      const n = s.filter((id) => ci.has(id));
      return n.length === s.length ? s : n;
    });
  }, [lista]);

  /* ── Aprire, chiudere, e l'indirizzo ───────────────────────────────── */

  const attivaRef = useRef(p.attiva);
  attivaRef.current = p.attiva;
  /** Vero se per aprire il dettaglio abbiamo aggiunto un passo alla cronologia. */
  const spinto = useRef(false);
  const apri = useCallback(
    (id: string) => {
      setAperto(id);
      if (largo) window.history.replaceState(null, "", indirizzo(id));
      else {
        window.history[spinto.current ? "replaceState" : "pushState"](null, "", indirizzo(id));
        spinto.current = true;
      }
    },
    [largo],
  );
  const chiudi = useCallback(() => {
    if (spinto.current) window.history.back();
    else {
      setAperto(null);
      window.history.replaceState(null, "", indirizzo(null));
    }
  }, []);
  useEffect(() => {
    const torna = () => {
      if (!window.location.hash.startsWith("#messages")) {
        spinto.current = false;
        return;
      }
      const id = idDaIndirizzo();
      if (!id) spinto.current = false;
      setAperto(id);
    };
    window.addEventListener("popstate", torna);
    window.addEventListener("hashchange", torna);
    return () => {
      window.removeEventListener("popstate", torna);
      window.removeEventListener("hashchange", torna);
    };
  }, []);
  // Un collegamento porta al messaggio, in qualunque stato sia.
  const daCollegamento = useRef(aperto);
  const cercato = useRef(false);
  useEffect(() => {
    const id = daCollegamento.current;
    if (!id || p.caricamento) return;
    const m = p.messaggi.find((x) => x.id === id);
    if (m) {
      setScheda(statoDi(m));
      daCollegamento.current = null;
    } else if (!cercato.current) {
      cercato.current = true;
      p.onCerca(id);
    }
  }, [p]);

  const mostraRiga = (id: string) =>
    requestAnimationFrame(() => document.getElementById(`ac-msg-${id}`)?.scrollIntoView({ block: "nearest" }));
  const vai = (passo: 1 | -1) => {
    const n = lista[Math.max(0, Math.min(lista.length - 1, qui + passo))];
    if (!n) return;
    setQuante((q) => Math.max(q, qui + 10));
    apri(n.id);
    mostraRiga(n.id);
  };

  // Sul telefono il dettaglio copre la pagina, che sotto non deve scorrere.
  const coperto = p.attiva && !largo && !!corrente && !selezione;
  useEffect(() => {
    if (!coperto) return;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [coperto]);

  /* ── Decidere ──────────────────────────────────────────────────────── */

  const ultima = useRef(0);
  const passa = async (m: Messaggio, passo: Passaggio, luogo?: { city: string; area: string }) => {
    if (Date.now() - ultima.current < RESPIRO) return;
    if (passo === "scegli" && !ateneoDi(m) && !luogo) return setChiediAteneo(m);
    ultima.current = Date.now();
    const prima: Ritocco = { ...comEra(m), ...(luogo ? { city: m.city ?? TOGLI, area: m.area ?? TOGLI } : {}) };
    // Il prossimo si sceglie adesso, finche' questo e' ancora nell'elenco. In
    // «Tutti» non se ne va nessuno, e si resta a guardare com'e' cambiato.
    const i = lista.findIndex((x) => x.id === m.id);
    const prossimo = vista === "tutti" ? m : lista[i + 1] ?? lista[i - 1];
    if (corrente?.id === m.id && i >= 0) {
      if (prossimo) {
        apri(prossimo.id);
        mostraRiga(prossimo.id);
      } else if (!largo) chiudi();
    }
    const { falliti } = await scriviRitocchi([{ id: m.id, dati: { ...ritoccoPer(passo, p.chiSono), ...luogo } }]);
    if (falliti) {
      if (largo || prossimo) apri(m.id);
      return avvisa("Non sono riuscito a salvare. Riprova.", "error", undefined, "decisione");
    }
    const dove = passo === "scegli" ? ` per ${nomeAteneo(luogo?.area ?? ateneoDi(m))}` : "";
    avvisa(
      `${FATTO[passo][0]}${dove}`,
      "ok",
      {
        label: "Annulla",
        run: async () => {
          ultima.current = 0;
          const r = await scriviRitocchi([{ id: m.id, dati: prima }]);
          if (r.falliti) avvisa("Non sono riuscito ad annullare.", "error");
          else if (largo || spinto.current) apri(m.id);
        },
      },
      "decisione",
    );
  };

  const passaTutti = async (passo: Passaggio) => {
    const presi = lista.filter((m) => scelte?.includes(m.id));
    if (!presi.length) return;
    const { fatti, falliti } = await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: ritoccoPer(passo, p.chiSono) })));
    if (falliti) return avvisa(fatti ? `${fatti} salvati, ${falliti} no: riprova con quelli rimasti.` : "Non sono riuscito a salvare. Riprova.", "error");
    setScelte(null);
    avvisa(fatti === 1 ? FATTO[passo][0] : `${numero(fatti)} ${FATTO[passo][1]}`, "ok", {
      label: "Annulla",
      run: async () => {
        const r = await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: comEra(m) })));
        if (r.falliti) avvisa("Non sono riuscito ad annullare tutto.", "error");
      },
    });
  };

  const elimina = async (presi: Messaggio[]) => {
    if (!presi.length) return;
    const n = presi.length;
    const si = await chiedi({
      kind: "distruttivo",
      title: n === 1 ? "Eliminare questo messaggio?" : `Eliminare ${numero(n)} messaggi?`,
      consequence: "Non si può annullare.",
      note: n === 1 ? "Per toglierlo dai nuovi basta archiviarlo." : "Per toglierli dai nuovi basta archiviarli.",
      preview: presi.map((m) => m.lookingFor || "Senza testo"),
      confirmLabel: n === 1 ? "Elimina" : `Elimina ${numero(n)}`,
      classico: "Eliminare?",
    });
    if (!si) return;
    if (n === 1 && corrente?.id === presi[0].id) {
      const prossimo = lista[qui + 1] ?? lista[qui - 1];
      if (prossimo) apri(prossimo.id);
      else if (!largo) chiudi();
    }
    const { falliti } = await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: null })));
    if (falliti) return avvisa("Non sono riuscito a eliminare. Riprova.", "error");
    setScelte((s) => (s ? null : s));
    avvisa(n === 1 ? "Messaggio eliminato" : `${numero(n)} messaggi eliminati`, "ok");
  };

  const scriviUno = async (id: string, dati: Ritocco, fatto: string | null, nonRiuscito: string) => {
    const { falliti } = await scriviRitocchi([{ id, dati }]);
    if (falliti) avvisa(nonRiuscito, "error");
    else if (fatto) avvisa(fatto, "ok", undefined, "salvato");
  };
  const cambiaAteneo = (m: Messaggio, a: string) =>
    scriviUno(m.id, a ? luogoDi(a) : { city: TOGLI, area: TOGLI }, "Ateneo salvato", "Non sono riuscito a salvare l'ateneo. Riprova.");
  const cambiaEsito = useCallback(
    (id: string, t: string) => scriviUno(id, { resolution: t || TOGLI }, "Esito salvato", "Non sono riuscito a salvare l'esito. Riprova."),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [avvisa],
  );
  const libera = async (m: Messaggio) => {
    const si = await chiedi({
      kind: "attenzione",
      title: "Rimuovere il messaggio dal gruppo?",
      consequence: "Torna al profilo del dispositivo da cui è arrivato.",
      confirmLabel: "Rimuovi",
      classico: "Rimuovere dal gruppo?",
    });
    if (si) scriviUno(m.id, { profileGroupId: TOGLI }, "Rimosso dal gruppo", "Non sono riuscito a rimuoverlo dal gruppo. Riprova.");
  };
  const raggruppa = async () => {
    const ids = scelte ?? [];
    const nome = gruppo?.trim() || `MANUAL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    setGruppo(null);
    const { falliti } = await scriviRitocchi(ids.map((id) => ({ id, dati: { profileGroupId: nome } })));
    if (falliti) return avvisa("Non sono riuscito a raggrupparli. Riprova.", "error");
    setScelte(null);
    avvisa(`${quanti(ids.length, "messaggio raggruppato", "messaggi raggruppati")} in «${nome}»`, "ok");
  };

  const spunta = useCallback((id: string) => setScelte((s) => (s?.includes(id) ? s.filter((x) => x !== id) : [...(s ?? []), id])), []);

  /* ── Tastiera ──────────────────────────────────────────────────────── */

  const casella = useRef<HTMLInputElement>(null);
  const tasto = useRef<(e: KeyboardEvent) => void>(() => {});
  tasto.current = (e) => {
    if (!p.attiva || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[role="dialog"]')) return;
    const su = e.target as HTMLElement;
    const scrive = su.matches?.("input, textarea, select, [contenteditable]");
    if (e.key === "Escape") {
      if (selezione) setScelte(null);
      else if (su === casella.current && cerca) setCerca("");
      else if (scrive) su.blur();
      else if (!largo && corrente) chiudi();
      return;
    }
    if (scrive) return;
    const k = e.key.toLowerCase();
    const fai = (f: () => void) => {
      e.preventDefault();
      f();
    };
    if (k === "/") return fai(() => casella.current?.focus());
    if (k === "j" || e.key === "ArrowDown") return fai(() => vai(1));
    if (k === "k" || e.key === "ArrowUp") return fai(() => vai(-1));
    if (e.repeat || !corrente) return;
    if (k === "x") return fai(() => spunta(corrente.id));
    if (selezione) return;
    const stato = statoDi(corrente);
    if (k === "e") return fai(() => passa(corrente, stato === "archiviato" ? "nuovo" : "archivia"));
    if (!p.completo) return;
    if (k === "s") return fai(() => passa(corrente, stato === "scelto" ? "nuovo" : "scegli"));
    if (k === "p" && stato !== "pubblicato") return fai(() => passa(corrente, "pubblica"));
  };
  useEffect(() => {
    const f = (e: KeyboardEvent) => tasto.current(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);

  /* ── La fine dell'elenco ───────────────────────────────────────────── */

  const fine = useRef<HTMLDivElement>(null);
  const altre = lista.length > quante;
  useEffect(() => {
    if (!altre || !fine.current) return;
    const o = new IntersectionObserver((v) => v[0].isIntersecting && setQuante((q) => q + A_VOLTA), { rootMargin: "600px" });
    o.observe(fine.current);
    return () => o.disconnect();
  }, [altre, quante]);

  /* ── Disegno ───────────────────────────────────────────────────────── */

  const schede: Scheda[] = p.completo ? ["nuovo", "scelto", "pubblicato", "archiviato", "tutti"] : ["nuovo", "archiviato", "tutti"];
  const contate = cercando || filtriAccesi;

  const seleziona = (
    <button type="button" onClick={() => setScelte((s) => (s ? null : []))} aria-pressed={selezione} className={`${BORDATO} px-3`}>
      {selezione ? "Fine" : "Seleziona"}
    </button>
  );
  const testata = (
    <div className={largo ? "p-3 pb-0" : ""}>
      <div className="flex gap-2">
      <div className="relative flex-1">
        <IcCerca className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 dark:text-gray-400 pointer-events-none" />
        <input
          ref={casella}
          type="search"
          value={cerca}
          onChange={(e) => {
            if (!cercando) setSchedaCerca("tutti");
            setCerca(e.target.value);
          }}
          placeholder="Cerca in tutti i messaggi"
          aria-label="Cerca in tutti i messaggi"
          className={`${CASELLA} w-full pl-9 [&::-webkit-search-cancel-button]:hidden ${cerca ? "pr-11" : ""}`}
        />
        {cerca && (
          <button type="button" onClick={() => setCerca("")} aria-label="Cancella la ricerca" className="absolute right-0 top-0 w-11 h-11 md:h-10 pointer-coarse:h-11 flex items-center justify-center text-gray-600 dark:text-gray-400">
            <IcChiudi className="w-4 h-4" />
          </button>
        )}
      </div>
      {!largo && (
        <button
          type="button"
          onClick={() => setFiltriAperti((v) => !v)}
          aria-expanded={filtriAperti || filtriAccesi}
          aria-label="Filtri"
          className={`${BORDATO} w-11 px-0 ${filtriAccesi ? "border-indigo-600 text-indigo-700 dark:text-indigo-300" : ""}`}
        >
          <IcFiltro className="w-4 h-4" />
        </button>
      )}
      </div>
      <div className={`mt-2 gap-2 ${largo || filtriAperti || filtriAccesi ? "flex" : "hidden"}`}>
        <select
          value={ateneo ?? "*"}
          onChange={(e) => setAteneo(e.target.value === "*" ? null : e.target.value)}
          aria-label="Ateneo"
          className={`${CASELLA} min-w-0 flex-1 ${ateneo !== null ? "border-indigo-600 text-indigo-700 dark:text-indigo-300" : ""}`}
        >
          <option value="*">Ateneo</option>
          {atenei.map(([a, n]) => (
            <option key={a} value={a}>
              {nomeAteneo(a)} ({n})
            </option>
          ))}
        </select>
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as Tipo | "")}
          aria-label="Tipo"
          className={`${CASELLA} min-w-0 flex-1 ${tipo ? "border-indigo-600 text-indigo-700 dark:text-indigo-300" : ""}`}
        >
          <option value="">Tipo</option>
          {(["spotted", "ricerca", "sondaggio"] as const).map((t) => (
            <option key={t} value={t}>
              {TIPI[t]}
            </option>
          ))}
        </select>
        {largo && seleziona}
      </div>
      {(contate || selezione) && (
        <div className="mt-1 min-h-11 md:min-h-9 pointer-coarse:min-h-11 flex items-center justify-between gap-3 text-[12px] text-gray-600 dark:text-gray-400">
          <span className="tabular-nums" role="status">
            {selezione ? quanti(scelte.length, "selezionato", "selezionati") : quanti(lista.length, "risultato", "risultati")}
          </span>
          {selezione ? (
            <button
              type="button"
              onClick={() => setScelte(scelte.length === lista.length ? [] : lista.map((m) => m.id))}
              className="min-h-11 md:min-h-9 pointer-coarse:min-h-11 font-semibold text-indigo-700 dark:text-indigo-400 hover:underline"
            >
              {scelte.length === lista.length && lista.length ? "Deseleziona tutti" : `Seleziona tutti (${numero(lista.length)})`}
            </button>
          ) : (
            <button type="button" onClick={senzaFiltri} className="min-h-11 md:min-h-9 pointer-coarse:min-h-11 font-semibold text-indigo-700 dark:text-indigo-400 hover:underline">
              Rimuovi i filtri
            </button>
          )}
        </div>
      )}
    </div>
  );

  const righe = p.caricamento ? (
    <>
      <div aria-hidden="true">
        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <div className="ac-skeleton h-4 rounded mb-2" />
            <div className="ac-skeleton h-4 rounded w-2/3 mb-2" />
            <div className="ac-skeleton h-3 rounded w-1/3" />
          </div>
        ))}
      </div>
      <span className="sr-only" role="status">Caricamento dei messaggi in corso</span>
      {p.blocco}
    </>
  ) : (
    <>
      <AnimatePresence initial={false} key={[vista, cerca, ateneo, tipo].join("|")}>
        {lista.slice(0, quante).map((m) => (
          <motion.div key={m.id} exit={{ height: 0, opacity: 0, overflow: "clip", pointerEvents: "none", transition: ESCE }}>
            <RigaMessaggio
              m={m}
              nome={p.completo ? p.chiE(m).nome : null}
              aperto={largo && corrente?.id === m.id}
              conStato={vista === "tutti"}
              spuntato={scelte ? scelte.includes(m.id) : null}
              onApri={selezione ? spunta : apri}
            />
          </motion.div>
        ))}
      </AnimatePresence>
      <div ref={fine} />
      {!altre && p.letti !== null && (
        <div className="px-4 py-6 text-center text-[13px] text-gray-600 dark:text-gray-400">
          {cercando ? "Ho cercato" : "Hai davanti"} {cercando ? "nei" : "i"} {numero(p.letti)} messaggi più recenti.
          <button type="button" onClick={p.onAltri} className={`${BORDATO} mt-3 mx-auto flex`}>
            {cercando ? "Cerca anche nei precedenti" : "Carica i precedenti"}
          </button>
        </div>
      )}
    </>
  );

  const vuoto = !p.caricamento && lista.length === 0 && (
    <StatoVuoto
      compatto={largo}
      scena={p.errore ? "errore" : contate ? "risultati" : "messaggi"}
      titolo={p.errore ? "Non riesco a leggere i messaggi" : contate ? "Nessun risultato" : VUOTI[vista][0]}
      azione={
        p.errore
          ? { testo: "Ricarica", onClick: () => window.location.reload() }
          : contate
            ? { testo: "Rimuovi i filtri", onClick: senzaFiltri }
            : vista === "scelto" && quantiPer.nuovo > 0
              ? { testo: "Vai ai nuovi", onClick: () => cambiaScheda("nuovo") }
              : vista === "nuovo" && quantiPer.scelto > 0 && p.completo
                ? { testo: `Vai ai ${numero(quantiPer.scelto)} scelti`, onClick: () => cambiaScheda("scelto") }
                : undefined
      }
    >
      {p.errore ? "Ricarica la pagina. Se continua, esci e rientra." : contate ? "Nessun messaggio corrisponde ai filtri." : VUOTI[vista][1]}
    </StatoVuoto>
  );

  const dettaglio = corrente && (
    <DettaglioMessaggio
      m={corrente}
      chi={p.chiE(corrente)}
      completo={p.completo}
      pieno={!largo}
      posizione={qui + 1}
      totale={lista.length}
      onVai={vai}
      onChiudi={chiudi}
      onPassa={(passo) => passa(corrente, passo)}
      onAteneo={(a) => cambiaAteneo(corrente, a)}
      onEsito={cambiaEsito}
      onProfilo={p.onProfilo}
      onStoria={() => p.onStoria(corrente)}
      onCarosello={() => p.onCarosello(ateneoDi(corrente))}
      onElimina={() => elimina([corrente])}
      onLibera={() => libera(corrente)}
    />
  );

  const presi = selezione ? lista.filter((m) => scelte.includes(m.id)) : [];
  const azioniScelte = (
    <div className={`flex items-center gap-2 ${largo ? "" : "[&>button]:flex-1 [&>button]:px-2"}`}>
      <Menu
        nome="Altro"
        className={`${SOLO_ICONA} ${presi.length ? "" : "opacity-40 pointer-events-none"}`}
        voci={[
          ...(p.completo && vista !== "pubblicato" ? [{ testo: "Segna pubblicati", Icona: IcPubblicato, onClick: () => passaTutti("pubblica") }] : []),
          ...(vista !== "nuovo" ? [{ testo: "Rimetti fra i nuovi", Icona: IcMessaggi, onClick: () => passaTutti("nuovo") }] : []),
          ...(p.completo && presi.length > 1 ? [{ testo: "Raggruppa", Icona: IcUnisci, onClick: () => setGruppo("") }] : []),
          { testo: "Elimina", Icona: IcElimina, onClick: () => elimina(presi), pericolo: true },
        ]}
      >
        <IcAltro className="w-5 h-5" />
      </Menu>
      {vista !== "archiviato" && (
        <button type="button" disabled={!presi.length} onClick={() => passaTutti("archivia")} className={p.completo ? BORDATO : PIENO}>
          <IcArchivia className="w-4 h-4" />
          Archivia
        </button>
      )}
      {p.completo &&
        (vista === "scelto" ? (
          <button type="button" disabled={!presi.length} onClick={() => passaTutti("pubblica")} className={PIENO}>
            <IcPubblicato className="w-4 h-4" />
            Segna pubblicati
          </button>
        ) : (
          <button type="button" disabled={!presi.length} onClick={() => passaTutti("scegli")} className={PIENO}>
            <IcScelto className="w-4 h-4" />
            Scegli
          </button>
        ))}
    </div>
  );

  return (
    <section aria-label={PAGINE.messages} className={largo ? "h-[calc(100dvh-80px)] -mb-12 pb-6 flex flex-col" : ""}>
      <TestataPagina titolo={PAGINE.messages} className="mb-3 md:mb-4">
        {!largo && <div className="ml-auto">{seleziona}</div>}
        <nav ref={navStati} aria-label="Stato dei messaggi" className="-mx-4 md:mx-0 px-4 md:px-0 max-w-[100vw] relative flex gap-1 overflow-x-auto hide-scrollbar">
          {schede.map((s) => {
            const qua = vista === s;
            const conta = contate || s === "nuovo" || s === "scelto";
            return (
              <button
                key={s}
                type="button"
                onClick={() => cambiaScheda(s)}
                aria-current={qua ? "true" : undefined}
                className={`shrink-0 h-11 md:h-9 pointer-coarse:h-11 px-3 rounded-lg text-[13px] font-semibold flex items-center gap-2 ${
                  qua
                    ? "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900"
                    : "text-gray-700 dark:text-gray-300 hover:bg-gray-200/60 dark:hover:bg-gray-700"
                }`}
              >
                {SCHEDE_MESSAGGI[s]}
                {conta && quantiPer[s] > 0 && <span className="tabular-nums font-normal">{numero(quantiPer[s])}</span>}
              </button>
            );
          })}
        </nav>
      </TestataPagina>

      {largo ? (
        <div className="min-h-0 flex-1 grid grid-cols-[320px_minmax(0,1fr)] lg:grid-cols-[360px_minmax(0,1fr)] xl:grid-cols-[420px_minmax(0,1fr)] rounded-xl border border-gray-200 dark:border-gray-700">
          <div className="min-h-0 flex flex-col border-r border-gray-200 dark:border-gray-700">
            <div className="shrink-0 pb-3 border-b border-gray-200 dark:border-gray-700">{testata}</div>
            <div ref={elenco} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
              {vuoto || righe}
              {vuoto && righeFine(p, lista.length, cercando)}
            </div>
          </div>
          <div className="min-h-0 bg-white dark:bg-gray-800 rounded-r-xl">
            {selezione ? (
              <div className="h-full flex flex-col">
                <div className="min-h-0 flex-1 overflow-y-auto p-6 xl:p-8">
                  <h2 className="text-[19px] font-bold text-gray-900 dark:text-gray-100">
                    {presi.length ? quanti(presi.length, "messaggio selezionato", "messaggi selezionati") : "Seleziona i messaggi nell'elenco"}
                  </h2>
                  <ul className="mt-4 max-w-[60ch] text-[13px] text-gray-700 dark:text-gray-300">
                    {presi.slice(0, 12).map((m) => (
                      <li key={m.id} className="py-2 truncate border-b border-gray-200 dark:border-gray-700">{m.lookingFor}</li>
                    ))}
                    {presi.length > 12 && <li className="py-2">e altri {numero(presi.length - 12)}</li>}
                  </ul>
                </div>
                <footer className="shrink-0 flex justify-end border-t border-gray-200 dark:border-gray-700 px-4 py-3">{azioniScelte}</footer>
              </div>
            ) : (
              dettaglio
            )}
          </div>
        </div>
      ) : (
        <>
          {testata}
          <div className="-mx-4 mt-3 border-t border-gray-200 dark:border-gray-700">
            {vuoto ? <div className="p-4">{vuoto}{righeFine(p, lista.length, cercando)}</div> : righe}
          </div>
          <AnimatePresence>
            {coperto && (
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0, transition: ENTRA }}
                exit={{ x: "100%", transition: ESCE }}
                className="fixed inset-0 z-[60] bg-white dark:bg-gray-800"
              >
                {dettaglio}
              </motion.div>
            )}
          </AnimatePresence>
          {selezione && p.attiva && (
            <div className="fixed bottom-0 inset-x-0 z-[60] px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
              {azioniScelte}
            </div>
          )}
        </>
      )}

      <AnimatePresence>
        {chiediAteneo && (
          <ChiediAteneo
            testo={chiediAteneo.lookingFor ?? ""}
            onChiudi={() => setChiediAteneo(null)}
            onScelto={(a) => {
              setChiediAteneo(null);
              passa(chiediAteneo, "scegli", luogoDi(a));
            }}
          />
        )}
        {gruppo !== null && (
          <ConfirmDialog
            kind="neutro"
            title={`Raggruppare ${quanti(presi.length, "messaggio", "messaggi")}?`}
            consequence="Diventano di un solo profilo."
            preview={presi.map((m) => m.lookingFor || "Senza testo")}
            confirmLabel="Raggruppa"
            invioConferma
            onConfirm={raggruppa}
            onCancel={() => setGruppo(null)}
          >
            <label className="block">
              <span className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">Nome del gruppo</span>
              <input autoFocus type="text" value={gruppo} onChange={(e) => setGruppo(e.target.value)} placeholder="Sconosciuta del treno" className={`${CASELLA} w-full`} />
              <span className="block mt-2 text-[12px] text-gray-600 dark:text-gray-400">Se lo lasci vuoto, ne scelgo uno io.</span>
            </label>
          </ConfirmDialog>
        )}
      </AnimatePresence>
    </section>
  );
}

/** Un elenco vuoto puo' esserlo solo fra i recenti: si dice, e si guarda oltre. */
const righeFine = (p: MessaggiProps, n: number, cercando: boolean) =>
  n === 0 && p.letti !== null && !p.errore ? (
    <div className="px-4 pb-6 text-center text-[13px] text-gray-600 dark:text-gray-400">
      Ho guardato nei {numero(p.letti)} messaggi più recenti.
      <button type="button" onClick={p.onAltri} className={`${BORDATO} mt-3 mx-auto flex`}>
        {cercando ? "Cerca anche nei precedenti" : "Carica i precedenti"}
      </button>
    </div>
  ) : null;
