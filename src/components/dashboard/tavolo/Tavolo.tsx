/*
 * Il tavolo: a sinistra si legge, a destra il carosello si riempie.
 *
 * Messaggi e Studio erano due pagine, e il lavoro e' uno solo: leggere, tenere,
 * comporre, pubblicare. Qui stanno insieme, e l'importanza ha quattro gradini:
 * il testo e la slide; il gesto; il contorno piccolo e grigio; il resto dietro
 * un «⋯». Cosa si fa a un messaggio lo decide `src/flusso`, non questa pagina.
 */
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../../../firebase";
import "../../../studio/caratteri.css";
import Tela from "../../../studio/Tela";
import { MODELLI, modelloPerId } from "../../../studio/modelli";
import {
  ateneoDi, caroselli, comEra, corrisponde, luogoDi, MASSIMO_SLIDE, ordina, ritoccoPer, statoDi, tipoDi, TOGLI,
  type MessaggioFlusso, type Passaggio, type Ritocco, type Stato, type Tipo,
} from "../../../flusso/messaggi";
import { valoriDi, type ConSlide } from "../../../flusso/slide";
import { scriviRitocchi } from "../../../flusso/scrivi";
import { readDocDataSafe } from "../../../utils/firestoreRead";
import ConfirmDialog from "../ConfirmDialog";
import Cerca from "../pezzi/Cerca";
import { ESCE } from "../pezzi/Finestra";
import { useAperto } from "../pezzi/ListaDettaglio";
import Menu, { type Voce } from "../pezzi/Menu";
import { nomeAteneo, numero, PAGINE, quanti, STRUMENTI_STUDIO, TIPI } from "../pezzi/parole";
import SceltaAteneo, { ChiediAteneo } from "../pezzi/SceltaAteneo";
import StatoVuoto from "../pezzi/StatoVuoto";
import { BORDATO, CASELLA, PIENO, SOLO_ICONA, TENUE } from "../pezzi/stili";
import { useStrumenti } from "../pezzi/strumenti";
import { AFFIANCATI, useMedia } from "../pezzi/useMedia";
import { modelliConBozza } from "./bozze";
import { IcAltro, IcApri, IcCerca, IcChiudi, IcElimina, IcMessaggi, IcPubblicato, IcUnisci } from "../../ui/AcIcons";
import Barra, { type ComandiBarra } from "./Barra";
import Foglio, { type ChiE } from "./Foglio";
import { NomePalco } from "./NomePalco";
import Riga from "./Riga";

// Il palco porta con se' la cattura delle immagini: chi legge soltanto non la scarica.
const PalcoAteneo = lazy(() => import("./PalcoAteneo"));
const PalcoStoria = lazy(() => import("./PalcoStoria"));
const PalcoLibero = lazy(() => import("./PalcoLibero"));

type Vista = Stato | "tutti";
type Messaggio = ConSlide & { profileGroupId?: string; parsedAdvanced?: any };

export interface TavoloProps {
  messaggi: Messaggio[];
  /** Il tavolo e' cio' che si vede: niente tasti rapidi da un'altra pagina. */
  attiva: boolean;
  /** Chi ha l'accesso limitato legge e archivia, e basta. */
  completo: boolean;
  chiSono: string;
  caricamento: boolean;
  blocco: React.ReactNode;
  errore: boolean;
  /** Quanti ne sono stati letti, se ce ne sono altri piu' vecchi. */
  letti: number | null;
  onAltri: () => void;
  onCerca: (id: string) => void;
  chiE: (m: Messaggio) => ChiE;
  onProfilo: (pid: string) => void;
  /** Cosa c'e' sul palco: vuoto, `carosello/POLIMI`, `storia/<id>`, `risultati/<id>`, `nuovo/<modello>`. */
  dove: string;
  onVai: (dove: string) => void;
  onStrumento: (quale: "carousel" | "story_template") => void;
  barra: ComandiBarra;
}

const FATTO: Record<Passaggio, [string, string]> = {
  scegli: ["Scelto", "scelti"],
  archivia: ["Archiviato", "archiviati"],
  nuovo: ["Di nuovo fra i nuovi", "rimessi fra i nuovi"],
  pubblica: ["Segnato pubblicato", "segnati pubblicati"],
};
const NOMI_VISTA: Record<Vista, [string, string, string]> = {
  nuovo: ["Nuovi", "nuovo", "nuovi"],
  scelto: ["Scelti", "scelto", "scelti"],
  pubblicato: ["Pubblicati", "pubblicato", "pubblicati"],
  archiviato: ["Archiviati", "archiviato", "archiviati"],
  tutti: ["Tutti", "messaggio", "messaggi"],
};
const VUOTI: Record<Vista, [string, string]> = {
  nuovo: ["Hai letto tutto", "I prossimi compaiono qui da soli."],
  scelto: ["Nessuno scelto", "Quelli che scegli vanno nel carosello."],
  pubblicato: ["Niente di pubblicato, per ora", "Quando un post è online, segnalo: finisce qui e puoi raccontare com'è andata."],
  archiviato: ["Nessun messaggio archiviato", "Quelli che archivi finiscono qui."],
  tutti: ["Nessun messaggio", "I primi compaiono qui da soli."],
};
const A_VOLTA = 40;
/** Un doppio tocco non decide due messaggi. */
const RESPIRO = 350;

/** Il colore scelto per ogni ateneo: uguale su ogni dispositivo. */
function useVarianti(attivo: boolean) {
  const [v, setV] = useState<Record<string, string>>({});
  useEffect(() => {
    if (attivo) readDocDataSafe<{ varianti?: Record<string, string> }>(["settings", "studio"]).then((d) => d?.varianti && setV(d.varianti));
  }, [attivo]);
  const cambia = (chiave: string, variante: string) => {
    setV((x) => ({ ...x, [chiave]: variante }));
    setDoc(doc(db, "settings", "studio"), { varianti: { [chiave]: variante } }, { merge: true }).catch((e) => console.error("Colore non salvato", e));
  };
  return [v, cambia] as const;
}

/** Dalla lettura alla fila: si vede dove e' andato il messaggio scelto. */
function vola(id: string) {
  const da = document.querySelector(`#ac-msg-${CSS.escape(id)} [data-testo]`)?.getBoundingClientRect();
  const a = [...document.querySelectorAll("[data-fantasma], [data-carosello]")].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0);
  if (!da || !a || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const e = document.createElement("div");
  e.setAttribute("aria-hidden", "true");
  Object.assign(e.style, { position: "fixed", left: "0", top: "0", width: `${da.width}px`, height: `${Math.max(da.height, 24)}px`, background: "#f2ecdf", border: "1px solid #db5e00", borderRadius: "4px", transformOrigin: "0 0", zIndex: "95", pointerEvents: "none" });
  document.body.appendChild(e);
  const largo = Math.min(a.width, 45);
  e.animate(
    [
      { transform: `translate(${da.left}px, ${da.top}px)`, opacity: 0.9 },
      { transform: `translate(${a.left}px, ${a.top}px) scale(${largo / da.width}, ${(largo * 1.33) / Math.max(da.height, 24)})`, opacity: 0.9 },
    ],
    { duration: 220, easing: "cubic-bezier(0.4, 0, 0.2, 1)" },
  ).onfinish = () => e.remove();
}

export default function Tavolo(p: TavoloProps) {
  const { avvisa, chiedi } = useStrumenti();
  const affiancati = useMedia(AFFIANCATI);
  /** Le due meta' stanno insieme. */
  const largo = affiancati && p.completo;
  const [vista, setVista] = useState<Vista>("nuovo");
  const [ateneo, setAteneo] = useState<string | null>(null);
  const [tipo, setTipo] = useState<Tipo | "">("");
  /** `null` finche' non si cerca. Cercando si guarda in ogni stato. */
  const [cerca, setCerca] = useState<string | null>(null);
  const [qui, setQui] = useState<string | null>(null);
  const [scelte, setScelte] = useState<string[] | null>(null);
  const [quante, setQuante] = useState(A_VOLTA);
  const [chiediAteneo, setChiediAteneo] = useState<Messaggio | null>(null);
  const [gruppo, setGruppo] = useState<string | null>(null);
  const [conAnteprima, setConAnteprima] = useState(false);
  /** Dove e' finito l'ultimo scelto: sul telefono la barra in fondo mostra quel carosello. */
  const [ultimoScelto, setUltimoScelto] = useState("");
  const [varianti, setVariante] = useVarianti(p.completo);
  const foglio = useAperto("messages", false);

  const cercando = !!cerca?.trim();
  const stati = cercando ? "tutti" : vista;
  const selezione = scelte !== null;

  /* ── Cosa si legge ─────────────────────────────────────────────────── */

  const filtrati = useMemo(
    () => p.messaggi.filter((m) => (!tipo || tipoDi(m) === tipo) && corrisponde(m, cerca ?? "")),
    [p.messaggi, tipo, cerca],
  );
  const lista = useMemo(
    () => ordina(filtrati.filter((m) => (ateneo === null || ateneoDi(m) === ateneo) && (stati === "tutti" || statoDi(m) === stati)), stati),
    [filtrati, ateneo, stati],
  );
  const conta = useMemo(() => {
    const n: Record<Vista, number> = { nuovo: 0, scelto: 0, pubblicato: 0, archiviato: 0, tutti: 0 };
    for (const m of p.messaggi)
      if ((ateneo === null || ateneoDi(m) === ateneo) && (!tipo || tipoDi(m) === tipo)) {
        n[statoDi(m)]++;
        n.tutti++;
      }
    return n;
  }, [p.messaggi, ateneo, tipo]);
  const gruppi = useMemo(() => caroselli(p.messaggi), [p.messaggi]);
  const sondaggi = useMemo(() => p.messaggi.filter((m) => statoDi(m) === "scelto" && tipoDi(m) === "sondaggio"), [p.messaggi]);
  /** Gli atenei con qualcosa da fare: prima chi ha un carosello piu' avanti. */
  const atenei = useMemo(() => {
    const n = new Map<string, { nuovi: number; scelti: number }>();
    for (const m of p.messaggi) {
      const s = statoDi(m);
      if (s !== "nuovo" && s !== "scelto") continue;
      const a = ateneoDi(m);
      const x = n.get(a) ?? { nuovi: 0, scelti: 0 };
      if (s === "nuovo") x.nuovi++;
      else x.scelti++;
      n.set(a, x);
    }
    if (ateneo !== null && !n.has(ateneo)) n.set(ateneo, { nuovi: 0, scelti: 0 });
    return [...n].sort(([a, x], [b, y]) => Number(!a) - Number(!b) || y.scelti - x.scelti || y.nuovi - x.nuovi);
  }, [p.messaggi, ateneo]);

  const indice = Math.max(0, lista.findIndex((m) => m.id === qui));
  const corrente = lista[indice] ?? null;
  const filtrato = cercando || tipo !== "";

  const cambiaAteneo = (a: string | null) => {
    setAteneo(a);
    setScelte((s) => (s ? [] : s));
    if (largo && p.dove) p.onVai("");
  };
  const cambiaVista = (v: Vista) => {
    setVista(v);
    setCerca(null);
    setScelte((s) => (s ? [] : s));
  };
  const azzera = () => {
    setTipo("");
    setCerca(null);
  };

  // Un altro elenco si legge dall'inizio.
  const elenco = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setQuante(A_VOLTA);
    setQui(null);
    if (largo) elenco.current?.scrollTo(0, 0);
    else if (window.scrollY > 0) window.scrollTo(0, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stati, cerca, ateneo, tipo]);
  useEffect(() => {
    setScelte((s) => {
      if (!s?.length) return s;
      const ci = new Set(lista.map((m) => m.id));
      const n = s.filter((id) => ci.has(id));
      return n.length === s.length ? s : n;
    });
  }, [lista]);

  /* ── Su quale messaggio si e' ──────────────────────────────────────── */

  // Lo dice lo scorrimento: il messaggio che passa sulla riga di lettura, che
  // scende da cima a fondo insieme alla pagina, cosi' ci arrivano anche i primi
  // e gli ultimi. Un clic o un tasto comandano finche' non si riscorre.
  const fermo = useRef(0);
  const fissa = useCallback((id: string, vedi = false) => {
    fermo.current = Date.now() + 600;
    setQui(id);
    if (vedi) requestAnimationFrame(() => document.getElementById(`ac-msg-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
  }, []);
  useEffect(() => {
    if (!p.attiva) return;
    const el = elenco.current;
    const chi: HTMLElement | Window = largo && el ? el : window;
    let atteso = 0;
    const segui = () => {
      atteso = 0;
      if (Date.now() < fermo.current || !el) return;
      const r = largo ? el.getBoundingClientRect() : { top: 112, height: window.innerHeight - 180 };
      const corsa = largo ? el.scrollHeight - el.clientHeight : document.documentElement.scrollHeight - window.innerHeight;
      const giu = largo ? el.scrollTop : window.scrollY;
      const linea = r.top + 32 + (corsa > 0 ? Math.min(1, giu / corsa) : 0) * (r.height - 64);
      let meglio: string | null = null;
      for (const a of el.querySelectorAll<HTMLElement>("[data-riga]")) {
        const q = a.getBoundingClientRect();
        if (q.top > linea) break;
        meglio = a.dataset.riga!;
      }
      if (meglio) setQui(meglio);
    };
    const f = () => {
      atteso ||= requestAnimationFrame(segui);
    };
    chi.addEventListener("scroll", f, { passive: true });
    return () => {
      chi.removeEventListener("scroll", f);
      cancelAnimationFrame(atteso);
    };
  }, [largo, p.attiva]);
  const vai = (passo: 1 | -1) => {
    const n = lista[qui === null ? 0 : Math.max(0, Math.min(lista.length - 1, indice + passo))];
    if (!n) return;
    setQuante((q) => Math.max(q, indice + 10));
    fissa(n.id, true);
  };

  /* ── Il foglio, e i collegamenti a un messaggio ────────────────────── */

  const aperto = foglio.aperto ? p.messaggi.find((m) => m.id === foglio.aperto) ?? null : null;
  const portato = useRef<string | null>(null);
  useEffect(() => {
    const id = foglio.aperto;
    if (!id || p.caricamento || portato.current === id) return;
    const m = p.messaggi.find((x) => x.id === id);
    portato.current = id;
    if (!m) return p.onCerca(id);
    if (!lista.includes(m)) {
      setAteneo(null);
      setTipo("");
      setCerca(null);
      setVista(statoDi(m));
    }
    setTimeout(() => fissa(id, true), 80);
  }, [foglio.aperto, p, lista, fissa]);
  useEffect(() => {
    if (!foglio.aperto) portato.current = null;
  }, [foglio.aperto]);

  /* ── Decidere ──────────────────────────────────────────────────────── */

  const ultima = useRef(0);
  const passa = async (m: Messaggio, passo: Passaggio, luogo?: { city: string; area: string }) => {
    if (Date.now() - ultima.current < RESPIRO) return;
    if (passo === "scegli" && !ateneoDi(m) && !luogo) return setChiediAteneo(m);
    ultima.current = Date.now();
    const prima: Ritocco = { ...comEra(m), ...(luogo ? { city: m.city ?? TOGLI, area: m.area ?? TOGLI } : {}) };
    if (passo === "scegli") setUltimoScelto(luogo?.area ?? ateneoDi(m));
    if (passo === "scegli" && tipoDi(m) !== "sondaggio") vola(m.id);
    // Il prossimo si decide adesso, finche' questo e' ancora nell'elenco.
    const i = lista.findIndex((x) => x.id === m.id);
    if (stati !== "tutti" && corrente?.id === m.id && i >= 0) {
      const prossimo = lista[i + 1] ?? lista[i - 1];
      if (prossimo) fissa(prossimo.id, true);
    }
    if (foglio.aperto === m.id) foglio.chiudi();
    const { falliti } = await scriviRitocchi([{ id: m.id, dati: { ...ritoccoPer(passo, p.chiSono), ...luogo } }]);
    if (falliti) {
      fissa(m.id, true);
      return avvisa("Non sono riuscito a salvare. Riprova.", "error", undefined, "decisione");
    }
    avvisa(
      `${FATTO[passo][0]}${passo === "scegli" ? ` per ${nomeAteneo(luogo?.area ?? ateneoDi(m))}` : ""}`,
      "ok",
      {
        label: "Annulla",
        run: async () => {
          ultima.current = 0;
          if ((await scriviRitocchi([{ id: m.id, dati: prima }])).falliti) avvisa("Non sono riuscito ad annullare.", "error");
          else setTimeout(() => fissa(m.id, true), 60);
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
        if ((await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: comEra(m) })))).falliti) avvisa("Non sono riuscito ad annullare tutto.", "error");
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
    if (foglio.aperto) foglio.chiudi();
    const { falliti } = await scriviRitocchi(presi.map((m) => ({ id: m.id, dati: null })));
    if (falliti) return avvisa("Non sono riuscito a eliminare. Riprova.", "error");
    setScelte((s) => (s ? null : s));
    avvisa(n === 1 ? "Messaggio eliminato" : `${numero(n)} messaggi eliminati`, "ok");
  };
  const scriviUno = async (id: string, dati: Ritocco, fatto: string, nonRiuscito: string) => {
    const { falliti } = await scriviRitocchi([{ id, dati }]);
    if (falliti) avvisa(nonRiuscito, "error");
    else avvisa(fatto, "ok", undefined, "salvato");
  };
  const scriviAteneo = (m: Messaggio, a: string) =>
    scriviUno(m.id, a ? luogoDi(a) : { city: TOGLI, area: TOGLI }, "Ateneo salvato", "Non sono riuscito a salvare l'ateneo. Riprova.");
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

  // Le righe sono in memoria: ricevono sempre le stesse funzioni.
  const ultimi = useRef({ passa, foglio, p });
  ultimi.current = { passa, foglio, p };
  const gestiRiga = useMemo(
    () => ({
      onQui: (id: string) => fissa(id),
      onPassa: (m: MessaggioFlusso, passo: Passaggio) => void ultimi.current.passa(m as Messaggio, passo),
      onApri: (id: string) => {
        fissa(id);
        ultimi.current.foglio.apri(id);
      },
      onSlide: (m: MessaggioFlusso) => {
        fissa(m.id);
        if (tipoDi(m) === "sondaggio") return ultimi.current.p.onVai(`storia/${encodeURIComponent(m.id)}`);
        setConAnteprima(statoDi(m) !== "scelto");
        ultimi.current.p.onVai(`carosello/${encodeURIComponent(ateneoDi(m) || "-")}`);
      },
      onStoria: (m: MessaggioFlusso) => ultimi.current.p.onVai(`risultati/${encodeURIComponent(m.id)}`),
      onSpunta: (id: string) => setScelte((s) => (s?.includes(id) ? s.filter((x) => x !== id) : [...(s ?? []), id])),
    }),
    [fissa],
  );

  /* ── Tastiera ──────────────────────────────────────────────────────── */

  const casella = useRef<HTMLInputElement>(null);
  const tasto = useRef<(e: KeyboardEvent) => void>(() => {});
  tasto.current = (e) => {
    if (!p.attiva || e.metaKey || e.ctrlKey || e.altKey || document.querySelector('[role="dialog"]')) return;
    const su = e.target as HTMLElement;
    const scrive = su.matches?.("input:not([type=checkbox]), textarea, select, [contenteditable]");
    if (e.key === "Escape") {
      if (selezione) setScelte(null);
      else if (cerca !== null) setCerca(null);
      else if (scrive) su.blur();
      else if (p.dove) p.onVai("");
      return;
    }
    if (scrive) return;
    const k = e.key.toLowerCase();
    const fai = (f: () => void) => {
      e.preventDefault();
      f();
    };
    if (k === "/") return fai(() => setCerca((c) => c ?? ""));
    if (k === "j" || e.key === "ArrowDown") return fai(() => vai(1));
    if (k === "k" || e.key === "ArrowUp") return fai(() => vai(-1));
    if (e.repeat || !corrente) return;
    if (k === "x") return fai(() => gestiRiga.onSpunta(corrente.id));
    if (selezione) return;
    if (k === "o") return fai(() => gestiRiga.onApri(corrente.id));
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
  useEffect(() => {
    if (cerca !== null) casella.current?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cerca !== null]);

  const fine = useRef<HTMLDivElement>(null);
  const altre = lista.length > quante;
  useEffect(() => {
    if (!altre || !fine.current) return;
    const o = new IntersectionObserver((v) => v[0].isIntersecting && setQuante((q) => q + A_VOLTA), { rootMargin: "800px" });
    o.observe(fine.current);
    return () => o.disconnect();
  }, [altre, quante]);

  /* ── La barra ──────────────────────────────────────────────────────── */

  const navAtenei = useRef<HTMLElement>(null);
  useEffect(() => {
    const n = navAtenei.current;
    const t = n?.querySelector<HTMLElement>('[aria-current="true"]');
    if (n && t) n.scrollTo({ left: t.offsetLeft - (n.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
  }, [ateneo]);
  const fila = (
    <nav ref={navAtenei} aria-label="Atenei" className="relative min-w-0 flex-1 flex overflow-x-auto hide-scrollbar">
      {([[null, { nuovi: 0, scelti: 0 }], ...atenei] as [string | null, { nuovi: number; scelti: number }][]).map(([a, n]) => (
        <button
          key={a ?? "*"}
          type="button"
          onClick={() => cambiaAteneo(a)}
          aria-current={ateneo === a ? "true" : undefined}
          aria-label={a === null ? "Tutti gli atenei" : `${nomeAteneo(a)}${n.scelti ? `, ${n.scelti} nel carosello` : ""}`}
          className={`shrink-0 h-11 px-3 first:pl-0 text-[15px] whitespace-nowrap ${ateneo === a ? "font-semibold text-gray-900 dark:text-gray-100" : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"}`}
        >
          {a === null ? "Tutti" : nomeAteneo(a)}
          {n.scelti > 0 && <span className="ml-1.5 font-normal tabular-nums text-[13px] text-gray-600 dark:text-gray-400">{n.scelti}</span>}
        </button>
      ))}
    </nav>
  );
  const ricerca = (
    <div className="min-w-0 flex-1 max-w-xl flex items-center gap-1">
      <Cerca ref={casella} valore={cerca ?? ""} onCambia={setCerca} testo="Cerca in tutti i messaggi" />
      <button type="button" onClick={() => setCerca(null)} className={TENUE}>
        Chiudi
      </button>
    </div>
  );
  const lente = cerca === null && (
    <button type="button" onClick={() => setCerca("")} aria-label="Cerca" title="Cerca" className={`${SOLO_ICONA} ml-auto md:-mr-6`}>
      <IcCerca className="w-5 h-5" />
    </button>
  );

  /* ── Leggere ───────────────────────────────────────────────────────── */

  const [uno, molti] = [NOMI_VISTA[vista][1], NOMI_VISTA[vista][2]];
  const titolo = cercando
    ? quanti(lista.length, "risultato", "risultati")
    : `${quanti(lista.length, tipo ? `${TIPI[tipo].toLowerCase()} ${vista === "tutti" ? "" : uno}` : uno, tipo ? `${{ spotted: "spotted", ricerca: "ricerche", sondaggio: "sondaggi" }[tipo]} ${vista === "tutti" ? "" : molti}` : molti)}`.trim();
  const viste: Vista[] = p.completo ? ["nuovo", "pubblicato", "archiviato", "tutti"] : ["nuovo", "archiviato", "tutti"];
  const cosaLeggere: Voce[] = [
    ...viste.map((v) => ({ testo: NOMI_VISTA[v][0], scelta: vista === v, coda: numero(conta[v]), onClick: () => cambiaVista(v) })),
    ...([["", "Ogni tipo"], ["spotted", "Spotted"], ["ricerca", "Ricerche"], ["sondaggio", "Sondaggi"]] as [Tipo | "", string][]).map(([t, testo], i) => ({
      testo,
      scelta: tipo === t,
      stacca: i === 0,
      onClick: () => setTipo(t),
    })),
    { testo: "Seleziona più messaggi", stacca: true, onClick: () => setScelte([]) },
  ];
  const presi = selezione ? lista.filter((m) => scelte.includes(m.id)) : [];
  const testata = (
    <div className={`flex items-center justify-between gap-4 min-h-14 ${largo ? "" : "sticky top-[104px] z-20 -mx-5 px-5 bg-gray-50 dark:bg-gray-900"}`}>
      {selezione ? (
        <>
          <p className="text-[15px] font-semibold tabular-nums text-gray-900 dark:text-gray-100" role="status">
            {quanti(scelte.length, "selezionato", "selezionati")}
          </p>
          <span className="flex">
            <button type="button" onClick={() => setScelte(scelte.length === lista.length ? [] : lista.map((m) => m.id))} className={TENUE}>
              {scelte.length === lista.length && lista.length ? "Nessuno" : `Tutti (${numero(lista.length)})`}
            </button>
            <button type="button" onClick={() => setScelte(null)} className={TENUE}>
              Fine
            </button>
          </span>
        </>
      ) : cercando ? (
        <p className="text-[15px] tabular-nums text-gray-900 dark:text-gray-100" role="status">{titolo}</p>
      ) : (
        <Menu nome="Cosa leggere" voci={cosaLeggere} verso="giu" className="min-h-11 inline-flex items-center gap-1.5 text-[15px] tabular-nums text-gray-900 dark:text-gray-100">
          <h1 className="font-semibold">{titolo}</h1>
          <IcApri className="w-4 h-4 text-gray-600 dark:text-gray-400" />
        </Menu>
      )}
      {!selezione && filtrato && (
        <button type="button" onClick={azzera} className={`${TENUE} -mr-3`}>
          <IcChiudi className="w-4 h-4" />
          {cercando ? "Chiudi la ricerca" : "Ogni tipo"}
        </button>
      )}
    </div>
  );

  const ancora = p.letti !== null && !altre && !p.errore && (
    <div className="py-8 text-[13px] text-gray-600 dark:text-gray-400">
      {lista.length ? (cercando ? "Ho cercato nei" : "Hai davanti i") : "Ho guardato nei"} {numero(p.letti)} messaggi più recenti.
      <button type="button" onClick={p.onAltri} className={`${BORDATO} mt-3 flex`}>
        {cercando ? "Cerca anche nei precedenti" : "Carica i precedenti"}
      </button>
    </div>
  );
  const righe = p.caricamento ? (
    <>
      <div aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="py-5">
            <div className="ac-skeleton h-5 rounded mb-2 max-w-[60ch]" />
            <div className="ac-skeleton h-5 rounded w-2/3 mb-3" />
            <div className="ac-skeleton h-3 rounded w-1/3" />
          </div>
        ))}
      </div>
      <span className="sr-only" role="status">Caricamento dei messaggi in corso</span>
      {p.blocco}
    </>
  ) : lista.length === 0 ? (
    <>
      <StatoVuoto
        compatto
        className="!items-start !text-left !px-0 !py-10"
        scena={p.errore ? "errore" : filtrato ? "risultati" : "messaggi"}
        titolo={p.errore ? "Non riesco a leggere i messaggi" : filtrato ? "Nessun risultato" : VUOTI[vista][0]}
        azione={
          p.errore
            ? { testo: "Ricarica", onClick: () => window.location.reload() }
            : filtrato
              ? { testo: cercando ? "Chiudi la ricerca" : "Vedi ogni tipo", onClick: azzera }
              : ateneo !== null
                ? { testo: "Vedi tutti gli atenei", onClick: () => cambiaAteneo(null) }
                : undefined
        }
      >
        {p.errore ? "Ricarica la pagina. Se continua, esci e rientra." : filtrato ? "Nessun messaggio corrisponde." : VUOTI[vista][1]}
      </StatoVuoto>
      {ancora}
    </>
  ) : (
    <>
      <AnimatePresence initial={false} key={[stati, cerca, ateneo, tipo].join("|")}>
        {lista.slice(0, quante).map((m) => (
          <motion.div key={m.id} exit={{ height: 0, opacity: 0, overflow: "clip", pointerEvents: "none", transition: { ...ESCE, duration: 0.2 } }}>
            <Riga
              m={m}
              nome={p.completo ? p.chiE(m).nome : null}
              qui={corrente?.id === m.id}
              completo={p.completo}
              conAteneo={ateneo === null}
              conStato={stati === "tutti"}
              spuntato={scelte ? scelte.includes(m.id) : null}
              {...gestiRiga}
            />
          </motion.div>
        ))}
      </AnimatePresence>
      <div ref={fine} />
      {ancora}
    </>
  );

  const azioniScelte = selezione && (
    <div className={`flex items-center gap-2 bg-gray-50 dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700 ${largo ? "shrink-0 px-14 max-lg:px-6 py-3 justify-end" : "fixed bottom-0 inset-x-0 z-[60] px-4 pt-3 pb-[max(12px,env(safe-area-inset-bottom))] [&>button]:flex-1"}`}>
      <Menu
        nome="Altro"
        className={`${SOLO_ICONA} ${presi.length ? "" : "opacity-40 pointer-events-none"}`}
        voci={[
          ...(p.completo ? [{ testo: "Segna pubblicati", Icona: IcPubblicato, onClick: () => passaTutti("pubblica") }] : []),
          ...(vista !== "nuovo" ? [{ testo: "Rimetti fra i nuovi", Icona: IcMessaggi, onClick: () => passaTutti("nuovo") }] : []),
          ...(p.completo && presi.length > 1 ? [{ testo: "Raggruppa", Icona: IcUnisci, onClick: () => setGruppo("") }] : []),
          { testo: "Elimina", Icona: IcElimina, onClick: () => elimina(presi), pericolo: true },
        ]}
      >
        <IcAltro className="w-5 h-5" />
      </Menu>
      {vista !== "archiviato" && (
        <button type="button" disabled={!presi.length} onClick={() => passaTutti("archivia")} className={p.completo ? BORDATO : PIENO}>
          Archivia
        </button>
      )}
      {p.completo && (
        <button type="button" disabled={!presi.length} onClick={() => passaTutti("scegli")} className={PIENO}>
          Scegli
        </button>
      )}
    </div>
  );

  /* ── Il palco ──────────────────────────────────────────────────────── */

  const [cosa, ...resto] = p.dove.split("/");
  const quale = decodeURIComponent(resto.join("/"));
  const storia = cosa === "storia" || cosa === "risultati" ? p.messaggi.find((m) => m.id === quale) : undefined;
  const modello = cosa === "nuovo" ? modelloPerId(quale) : undefined;
  const cercata = useRef("");
  useEffect(() => {
    if ((cosa !== "storia" && cosa !== "risultati") || storia || p.caricamento || cercata.current === quale) return;
    cercata.current = quale;
    p.onCerca(quale);
  }, [cosa, quale, storia, p]);
  // Un indirizzo di prima, o il carosello di un ateneo finito: si torna a leggere.
  useEffect(() => {
    if (cosa === "nuovo" && !modello) p.onVai("");
  }, [cosa, modello, p]);
  useEffect(() => {
    if (cosa === "carosello" && affiancati && quale && quale !== "-") setAteneo(quale);
  }, [cosa, quale, affiancati]);

  // Il carosello e' quello dell'ateneo scelto, o del messaggio che si legge.
  const ultimoAteneo = useRef("");
  const diChi =
    cosa === "carosello" ? (quale === "-" ? "" : quale)
    : ateneo !== null ? ateneo
    : !largo ? ultimoScelto || gruppi[0]?.ateneo || ""
    : corrente ? ateneoDi(corrente)
    : ultimoAteneo.current || gruppi[0]?.ateneo || "";
  useEffect(() => {
    if (diChi) ultimoAteneo.current = diChi;
  }, [diChi]);
  const slide = gruppi.find((g) => g.ateneo === diChi)?.slide ?? [];
  const suoiSondaggi = sondaggi.filter((m) => ateneoDi(m) === diChi);
  const variante = varianti[diChi || "-"] ?? "crema";
  const leggo = corrente && ateneoDi(corrente) === diChi && tipoDi(corrente) !== "sondaggio" && statoDi(corrente) !== "scelto" ? corrente : null;
  const senzaAteneo = !!corrente && !diChi && largo && !cosa;

  const [bozze, setBozze] = useState<Set<string>>(new Set());
  const nuovo = (
    <span onPointerDown={() => setBozze(modelliConBozza(MODELLI))} onFocus={() => setBozze(modelliConBozza(MODELLI))}>
      <Menu
        nome="Nuovo"
        verso="giu"
        className={TENUE}
        voci={[
          ...MODELLI.map((m) => ({ testo: m.nome, coda: bozze.has(m.id) ? "Bozza" : undefined, onClick: () => p.onVai(`nuovo/${m.id}`) })),
          ...(["carousel", "story_template"] as const).map((t, i) => ({ testo: STRUMENTI_STUDIO[t], stacca: i === 0, coda: "Da finire", onClick: () => p.onStrumento(t) })),
        ]}
      >
        Nuovo
        <IcApri className="w-4 h-4" />
      </Menu>
    </span>
  );
  const torna = () => p.onVai("");
  const pieno = !largo;
  const palco = !p.completo ? null : modello ? (
    <PalcoLibero key={modello.id} modello={modello} pieno={pieno} onChiudi={torna} />
  ) : storia ? (
    <PalcoStoria
      key={`${storia.id}${cosa}`}
      m={storia}
      risultati={cosa === "risultati"}
      chiSono={p.chiSono}
      pieno={pieno}
      variante={varianti[ateneoDi(storia) || "-"] ?? "crema"}
      onVariante={(v) => setVariante(ateneoDi(storia) || "-", v)}
      onChiudi={torna}
      onCambia={() => p.onVai(`${cosa === "risultati" ? "storia" : "risultati"}/${encodeURIComponent(storia.id)}`)}
    />
  ) : (
    <PalcoAteneo
      key={diChi || "-"}
      ateneo={diChi}
      slide={slide}
      anteprima={largo || conAnteprima ? leggo : null}
      chiSono={p.chiSono}
      pieno={pieno}
      onChiudi={pieno ? torna : undefined}
      onMessaggio={(id) => foglio.apri(id)}
      variante={variante}
      onVariante={(v) => setVariante(diChi || "-", v)}
      comandi={nuovo}
      titolo={
        senzaAteneo ? (
          <SceltaAteneo valore="" onCambia={(a) => a && corrente && scriviAteneo(corrente, a)} className="w-full max-w-56" />
        ) : (
          <NomePalco ateneo nome={diChi ? nomeAteneo(diChi) : "Carosello"} />
        )
      }
      coda={
        suoiSondaggi.length > 0 && (
          <span className="flex items-center gap-2 pl-4">
            {suoiSondaggi.map((m) => (
              <button key={m.id} type="button" onClick={() => p.onVai(`storia/${encodeURIComponent(m.id)}`)} aria-label={`Storia sondaggio: ${(m.lookingFor ?? "").slice(0, 60)}`} title="Sondaggio scelto" className="rounded-[3px] overflow-hidden">
                <span aria-hidden="true" className="block pointer-events-none">
                  <Tela modello={modelloPerId("sondaggio")!} valori={valoriDi(m)} variante={variante} larghezza={34} />
                </span>
              </button>
            ))}
          </span>
        )
      }
      vuoto={
        <div className="max-w-xs text-center text-[15px] leading-relaxed text-gray-600 dark:text-gray-400">
          {p.caricamento ? "" : `Il carosello${diChi ? ` di ${nomeAteneo(diChi)}` : ""} è vuoto. Scegli un messaggio e compare qui, già scritto.`}
        </div>
      }
    />
  );

  /** Sul telefono il carosello sta in fondo, a portata di pollice. */
  const primo = slide[0];
  const daSegnare = slide.filter((m) => m.downloadedAt).length;
  const barraCarosello = p.completo && !largo && !selezione && (
    <button
      type="button"
      data-carosello=""
      onClick={() => {
        setConAnteprima(false);
        p.onVai(`carosello/${encodeURIComponent(diChi || "-")}`);
      }}
      className="fixed bottom-0 inset-x-0 z-40 px-5 pt-2 pb-[max(8px,env(safe-area-inset-bottom))] flex items-center gap-3 text-left bg-palco border-t border-gray-200 dark:border-gray-700"
    >
      <span aria-hidden="true" className="shrink-0 w-[33px] h-11 rounded-[3px] overflow-hidden border border-dashed border-gray-400">
        {primo && <Tela modello={modelloPerId("spotted-carosello")!} valori={valoriDi(primo)} variante={variante} larghezza={33} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold truncate text-gray-900 dark:text-gray-100">{diChi ? `Carosello ${nomeAteneo(diChi)}` : "Carosello"}</span>
        <span className="block text-[13px] tabular-nums text-gray-600 dark:text-gray-400">
          {daSegnare ? `${daSegnare} da segnare pubblicate` : slide.length ? `${Math.min(slide.length, MASSIMO_SLIDE)} di ${MASSIMO_SLIDE}` : "Ancora vuoto"}
        </span>
      </span>
      <IcApri className="w-5 h-5 rotate-180 text-gray-600 dark:text-gray-400" />
    </button>
  );

  /* ── Disegno ───────────────────────────────────────────────────────── */

  return (
    <section aria-label={PAGINE.messages} className={largo ? "h-[100dvh] flex flex-col" : ""}>
      <Barra c={p.barra}>
        {affiancati ? (
          <>
            {cerca !== null ? ricerca : fila}
            {lente}
          </>
        ) : (
          <span className="flex-1 flex justify-end -mr-4">{lente}</span>
        )}
      </Barra>
      {!affiancati && (
        <div className="sticky top-14 z-30 h-12 px-5 flex items-center bg-gray-50 dark:bg-gray-900">{cerca !== null ? ricerca : fila}</div>
      )}
      {largo ? (
        <div className="min-h-0 flex-1 grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,11fr)_minmax(0,12fr)]">
          <div className="min-h-0 min-w-0 flex flex-col border-r border-gray-200 dark:border-gray-700">
            <div className="shrink-0 px-14 max-lg:px-6">{testata}</div>
            <div ref={elenco} data-elenco="" className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-14 max-lg:px-6 pb-24">
              {righe}
            </div>
            {azioniScelte}
          </div>
          <Suspense fallback={<div className="bg-palco" />}>{palco}</Suspense>
        </div>
      ) : (
        <div className={`px-5 md:px-14 ${affiancati ? "max-w-3xl mx-auto" : ""}`}>
          {testata}
          <div ref={elenco} data-elenco="" className="pb-28">
            {righe}
          </div>
          {azioniScelte}
          {barraCarosello}
          <Suspense fallback={null}>
            <AnimatePresence>{p.completo && !!p.dove && p.attiva && palco}</AnimatePresence>
          </Suspense>
        </div>
      )}

      <AnimatePresence>
        {aperto && p.attiva && (
          <Foglio
            key={aperto.id}
            m={aperto}
            chi={p.chiE(aperto)}
            completo={p.completo}
            onChiudi={foglio.chiudi}
            onPassa={(passo) => passa(aperto, passo)}
            onAteneo={(a) => scriviAteneo(aperto, a)}
            onEsito={(id, t) => scriviUno(id, { resolution: t || TOGLI }, "Esito salvato", "Non sono riuscito a salvare l'esito. Riprova.")}
            onProfilo={p.onProfilo}
            onStoria={(risultati) => p.onVai(`${risultati ? "risultati" : "storia"}/${encodeURIComponent(aperto.id)}`)}
            onElimina={() => elimina([aperto])}
            onLibera={() => libera(aperto)}
          />
        )}
      </AnimatePresence>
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
              <span className="block text-[13px] text-gray-600 dark:text-gray-300 mb-2">Nome del gruppo</span>
              <input autoFocus type="text" value={gruppo} onChange={(e) => setGruppo(e.target.value)} placeholder="Sconosciuta del treno" className={`${CASELLA} w-full`} />
              <span className="block mt-2 text-[13px] text-gray-600 dark:text-gray-400">Se lo lasci vuoto, ne scelgo uno io.</span>
            </label>
          </ConfirmDialog>
        )}
      </AnimatePresence>
    </section>
  );
}
