import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  computeDeviceProfileId,
  computeProfileSlotColor,
  extractAllDeviceTokens,
  extractDeviceTraits,
  areDeviceTraitsCompatible,
  hasGeographicConflict,
  getProfileIdConfidence,
  type DeviceTraits,
  type GeoEvent,
} from "../utils/profiling";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import Finestra, { ENTRA, ESCE } from "../components/dashboard/pezzi/Finestra";
import { FornitoreStrumenti, type Domanda, type Strumenti } from "../components/dashboard/pezzi/strumenti";
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  Timestamp,
  doc,
  limit,
  setDoc,
  arrayUnion,
  where,
  writeBatch,
  getDocs,
  getDoc,
  deleteField,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { db, auth } from "../firebase";
import { Logo } from "../components/ui/Logo";
import Messaggi from "../components/dashboard/pagine/Messaggi";
import type { ChiE } from "../components/dashboard/pagine/DettaglioMessaggio";
import { statoDi } from "../flusso/messaggi";
import { scriviRitocchi } from "../flusso/scrivi";
import { confrontaSlide } from "../utils/ordineCarosello";
import ConfirmDialog from "../components/dashboard/ConfirmDialog";
import StatoVuoto from "../components/dashboard/pezzi/StatoVuoto";
import { SOLO_ICONA } from "../components/dashboard/pezzi/stili";
import SchedaProfilo from "../components/dashboard/SchedaProfilo";
import { TestataPagina, TitoloPagina } from "../components/dashboard/pezzi/Titoli";
import { DashboardNuova, dataBreve, dataPiena, NON_IDENTIFICATO, PAGINE, quanti, SENZA_NOME, STRUMENTI_STUDIO } from "../components/dashboard/pezzi/parole";
import NextHeader, { nelloStudio, SCHEDE_VALIDE, type NextTab } from "../components/dashboard/NextHeader";
import {
  IcApri,
  IcChiudi,
  IcFreccia,
  IcConfigurazione,
  IcIncerta,
  IcInstagram,
  IcMessaggi,
  IcModello,
  IcProfilo,
  IcSpunta,
  IcStatistiche,
} from "../components/ui/AcIcons";
import { lazy, Suspense } from "react";

/**
 * Componenti delle schede caricati SOLO quando la scheda viene aperta.
 *
 * Erano importati staticamente, quindi il pacchetto della Dashboard (700 KB)
 * conteneva anche recharts e html-to-image: chi apriva soltanto "Messaggi" —
 * cioè l'uso normale — li scaricava comunque. Ora ciascuno diventa un file a
 * parte, richiesto al primo utilizzo.
 */
const Analytics = lazy(() =>
  import("../components/dashboard/AnalyticsNext").then((m) => ({
    default: m.AnalyticsNext,
  })),
);
const StoryTemplateConfig = lazy(() => import("../components/dashboard/StoryTemplateConfig"));
const CarouselTemplateConfig = lazy(() => import("../components/dashboard/CarouselTemplateConfig"));
const AppSettings = lazy(() => import("../components/dashboard/AppSettings"));
// Lo Studio porta con se' la libreria di cattura: sta in un blocco suo,
// cosi' chi non lo apre non la scarica.
const Studio = lazy(() => import("../components/dashboard/pagine/Studio"));
interface Message {
  id: string;
  lookingFor: string;
  when?: string;
  where?: string;
  city?: string;
  area?: string;
  type?: string;
  pollOptions?: string[];
  instagram?: string;
  resolution?: string;
  createdAt: Timestamp | null;
  isValidatedForCarousel?: boolean;
  deviceInfo: {
    userAgent: string;
    language: string;
    platform: string;
    screenResolution: string;
    timezone: string;
    location?: { city?: string; country?: string };
  };
  advancedInfo?: any;
  profileGroupId?: string;
  isArchived?: boolean;
  computedProfileId?: string;
  computedProfileColor?: string;
  parsedAdvanced?: any;
}
interface ProfileRecord {
  id: string;
  name?: string;
  possibleAliases?: string[];
  instagram?: string;
  /* deprecated */ customInstagrams?: string[];
  removedInstagrams?: string[];
  excludeFromAutoGrouping?: boolean;
  linkedToProfileId?: string;
  ignoredFromAnalytics?: boolean;
  /**
   * Suggerimenti di unione che l'operatore ha respinto.
   *
   * Contiene il primo identificativo del gruppo proposto. Senza questo, un
   * "no" durava fino al ricalcolo successivo e la stessa proposta tornava
   * su ogni volta.
   */
  dismissedMatches?: string[];
}
/**
 * Iniziali da mostrare dentro il cerchio colorato del profilo.
 *
 * Il colore da solo non basta a distinguere i profili: è un hash, quindi due
 * profili possono avere tinte quasi identiche, e chi ha una ridotta percezione
 * dei colori perde del tutto l'informazione. Le iniziali restano leggibili in
 * ogni caso; l'icona generica resta come ripiego per i profili senza nome.
 */
const getProfileInitials = (name?: string): string | null => {
  const clean = (name || "").trim();
  if (
    !clean ||
    clean === "Sconosciuto" ||
    clean === "Profilo" ||
    clean === "Profilo Aggregato" ||
    clean.startsWith("Non identificato")
  ) {
    return null;
  }
  return clean
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
};

// Delegato all'implementazione condivisa in utils/profiling: la copia locale
// duplicava la stessa funzione, con il rischio che le due divergessero e che
// lo stesso profilo apparisse di colori diversi in schede diverse.
const computeDeviceProfileColor = computeProfileSlotColor;

/** Documenti caricati all'apertura: copre abbondantemente le prime pagine. */
const MESSAGES_BASE_BUFFER = 120;
/**
 * Tetto assoluto di documenti sottoscritti. Le schede che analizzano l'intero
 * storico si fermano qui invece di scaricare la collezione senza limite.
 */
const MESSAGES_HARD_CAP = 2500;

/** Un documento del database come lo usa la pagina: coi dati tecnici letti e il suo profilo. */
type MessaggioLetto = Message & { parsedAdvanced?: any; computedProfileId: string; computedProfileColor: string };
function leggiMessaggio(doc: { id: string; data: () => any }): MessaggioLetto {
  const data = doc.data();
  let parsedAdv = null;
  if (data.advancedInfo) {
    try {
      let decodedStr =
        typeof data.advancedInfo === "string"
          ? data.advancedInfo
          : JSON.stringify(data.advancedInfo);
      if (
        typeof data.advancedInfo === "string" &&
        !data.advancedInfo.startsWith("{")
      ) {
        try {
          const base64Decoded = atob(data.advancedInfo);
          decodedStr = decodeURIComponent(base64Decoded);
        } catch (e) {
          console.error(
            "Error decoding base64 advancedInfo for message " + doc.id,
            e,
          );
        }
      }
      parsedAdv = JSON.parse(decodedStr);
    } catch (e: any) {
      console.error(
        `Failed to parse advancedInfo for message ${doc.id}: ${e.message}`,
      );
    }
  }
  let profileId = data.profileGroupId;
  if (!profileId) {
    profileId = computeDeviceProfileId(parsedAdv, data.deviceInfo, data.instagram);
  }
  const profileColor = computeDeviceProfileColor(profileId);
  return {
    id: doc.id,
    ...data,
    parsedAdvanced: parsedAdv,
    computedProfileId: profileId,
    computedProfileColor: profileColor,
  };
}

/** `#messages/abc` e' la scheda dei Messaggi con un messaggio aperto. */
const schedaDaIndirizzo = () => window.location.hash.replace(/^#/, "").split("/")[0];

/** Segnaposto mostrato mentre il codice di una scheda viene scaricato. */
function TabLoading() {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="w-8 h-8 border-4 border-gray-300 dark:border-gray-600 border-t-indigo-600 rounded-full animate-spin" />
    </div>
  );
}

/**
 * Cosa si vede quando i dati non arrivano.
 *
 * Diceva "Controlla la connessione e ricarica la pagina" e basta: una
 * diagnosi che poteva essere sbagliata (il computer puo' essere benissimo
 * collegato) e un'istruzione da eseguire a mano, senza un pulsante.
 *
 * Ora distingue i tre casi che capitano davvero e in ognuno dice cosa fare,
 * con il comando li' accanto.
 */
function BloccoInCaricamento({ errore }: { errore: string | null }) {
  const [offline, setOffline] = useState(
    typeof navigator !== "undefined" && navigator.onLine === false,
  );
  useEffect(() => {
    const su = () => setOffline(false);
    const giu = () => setOffline(true);
    window.addEventListener("online", su);
    window.addEventListener("offline", giu);
    return () => {
      window.removeEventListener("online", su);
      window.removeEventListener("offline", giu);
    };
  }, []);

  return (
    <div className="mx-auto mt-4 max-w-md rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-6 text-center">
      {errore ? (
        <>
          <p className="text-[13px] font-semibold text-red-700 dark:text-red-400">
            Non riesco a leggere i dati
          </p>
          <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
            Di solito vuol dire che l'accesso è scaduto: esci, rientra e
            riprova.
          </p>
        </>
      ) : offline ? (
        <>
          <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
            Sei senza connessione
          </p>
          <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
            La dashboard riparte da sola appena torna la rete.
          </p>
        </>
      ) : (
        <>
          <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
            I dati non arrivano
          </p>
          <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
            La rete c'è, ma il database non risponde. Prova a ricaricare; se
            usi un blocco della pubblicità, spegnilo su questa pagina.
          </p>
        </>
      )}
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <button
          onClick={() => window.location.reload()}
          className="h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-su-accento text-[13px] font-semibold transition-colors"
        >
          Ricarica
        </button>
        {!offline && (
          <button
            onClick={async () => {
              // Svuota la copia locale: e' il rimedio quando la cache si
              // incastra, e prima si poteva fare solo dagli strumenti per
              // sviluppatori del browser.
              try {
                const dbs = await (indexedDB as any).databases?.();
                await Promise.all(
                  (dbs || [])
                    .filter((d: any) => String(d.name || "").includes("firestore"))
                    .map((d: any) => indexedDB.deleteDatabase(d.name)),
                );
              } catch {
                /* se il browser non lo permette si ricarica e basta */
              }
              window.location.reload();
            }}
            className="h-9 px-4 rounded-lg bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 text-[13px] font-semibold hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            Svuota la memoria e ricarica
          </button>
        )}
      </div>
    </div>
  );
}

const TASTO_SCHEDA =
  "min-h-11 md:min-h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-[13px] font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap";

/** Un titoletto e le sue pastiglie, nelle schede dei profili. */
const Gruppetto = ({ Icona, titolo, children }: { Icona: React.ComponentType<{ className?: string }>; titolo: string; children: React.ReactNode }) => (
  <div>
    <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold text-gray-600 dark:text-gray-400">
      <Icona className="w-4 h-4" />
      {titolo}
    </div>
    <div className="flex flex-wrap gap-2">{children}</div>
  </div>
);

export default function DashboardNext() {
  // Il flag IGNORE_ANALYTICS ha un'unica fonte di verità nella scheda
  // Analytics, che lo mostra e lo modifica. Qui esisteva una seconda copia in
  // useState, mai usata dall'interfaccia: due stati indipendenti sulla stessa
  // chiave di localStorage, liberi di divergere nella stessa sessione.
  const [profiles, setProfiles] = useState<Record<string, ProfileRecord>>({});
  const [loading, setLoading] = useState(true);
  const [profilesLoaded, setProfilesLoaded] = useState(false);
  const [totalGlobalMessages, setTotalGlobalMessages] = useState<number | null>(null);
  const [isStuckLoading, setIsStuckLoading] = useState(false);
  const [snapshotsError, setSnapshotsError] = useState<string | null>(null);

  // --- Notifiche non bloccanti -------------------------------------------
  // Sostituiscono gli alert(): non bloccano il thread, non sono tematizzabili
  // e soprattutto permettono di riportare l'esito reale delle operazioni di
  // massa (che possono riuscire solo in parte).
  type Toast = {
    id: number;
    text: string;
    kind: "ok" | "error" | "info";
    /**
     * Come disfare cio' che la notifica annuncia.
     *
     * Archiviare e' reversibile, eppure era trattato come irreversibile:
     * agire subito e poter tornare indietro costa un clic, chiedere il
     * permesso ogni volta ne costa due e interrompe il lavoro. La finestra
     * di conferma resta a cio' che distrugge davvero.
     */
    undo?: { label: string; run: () => void };
    /** Due avvisi con la stessa chiave non si accumulano. */
    chiave?: string;
  };
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toastSeqRef = useRef(0);
  const notify = useCallback(
    (text: string, kind: Toast["kind"] = "info", undo?: Toast["undo"], chiave?: string) => {
      const id = ++toastSeqRef.current;
      setToasts((prev) => [
        ...prev.filter((t) => !chiave || t.chiave !== chiave).slice(-3),
        { id, text, kind, undo, chiave },
      ]);
      setTimeout(
        () => setToasts((prev) => prev.filter((t) => t.id !== id)),
        kind === "error" ? 7000 : undo ? 8000 : 3500,
      );
    },
    [],
  );
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // La domanda aperta in questo momento, e chi ne aspetta la risposta.
  const [domanda, setDomanda] = useState<(Domanda & { rispondi: (si: boolean) => void }) | null>(null);
  // Le modifiche non salvate, dichiarate dai pannelli (vedi useNonSalvato).
  const sospesiRef = useRef(new Map<string, () => Promise<boolean>>());
  const strumenti = useMemo<Strumenti>(
    () => ({
      avvisa: notify,
      chiedi: (d) =>
        new Promise((rispondi) =>
          setDomanda({
            ...d,
            rispondi: (si) => {
              setDomanda(null);
              rispondi(si);
            },
          }),
        ),
      sospeso: (id, salva) => {
        if (salva) sospesiRef.current.set(id, salva);
        else sospesiRef.current.delete(id);
      },
    }),
    [notify],
  );

  useEffect(() => {
    let timeout = setTimeout(() => {
      if (loading || !profilesLoaded) {
        setIsStuckLoading(true);
      }
    }, 5000);
    return () => clearTimeout(timeout);
  }, [loading, profilesLoaded]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [fetchLimit, setFetchLimit] = useState(MESSAGES_BASE_BUFFER);
  // true quando il tetto è stato raggiunto: lo storico potrebbe essere parziale
  // e va detto all'operatore invece di mostrare conteggi falsamente completi.
  const [historyTruncated, setHistoryTruncated] = useState(false);
  const [carouselValidatedMessages, setCarouselValidatedMessages] = useState<any[]>([]);
  /** Gia' usciti su Instagram, di qualunque eta'. */
  const [pubblicati, setPubblicati] = useState<MessaggioLetto[]>([]);
  /** Aperti da un collegamento, fuori da quelli letti. */
  const [extra, setExtra] = useState<MessaggioLetto[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  // Il numero di elementi per pagina è indipendente per ciascuna scheda:
  // cambiarlo nei Messaggi non deve riconfigurare anche i Profili.
  const [pageSizeByTab, setPageSizeByTab] = useState<Record<string, number>>({
    messages: 20,
    profiles: 20,
  });
  const [editingProfileId, setEditingProfileId] = useState<string | null>(null);
  const [viewingMacroId, setViewingMacroId] = useState<string | null>(null);
  const [showMergeModal, setShowMergeModal] = useState<{
    isOpen: boolean;
    sourceMacroId: string | null;
  }>({ isOpen: false, sourceMacroId: null });
  const [mergeSelectedProfiles, setMergeSelectedProfiles] = useState<string[]>(
    [],
  );
  const [mergeSearchQuery, setMergeSearchQuery] = useState("");
  const [profileNameInput, setProfileNameInput] = useState("");
  const [profilePossibleAliasesInput, setProfilePossibleAliasesInput] = useState("");
  const [profileCustomInstagramsInput, setProfileCustomInstagramsInput] =
    useState("");
  // Il tipo e' quello esportato dall'intestazione, non una copia scritta a
  // mano: la copia era gia' rimasta indietro di una scheda, e il compilatore
  // se n'e' accorto solo perche' ne ho aggiunta un'altra.
  /*
   * La scheda aperta sta nell'indirizzo.
   *
   * Prima no, e il prezzo era doppio: un collegamento a «Studio» apriva
   * i Messaggi, e ricaricando la pagina si tornava all'inizio perdendo
   * il posto. Per una dashboard a sei schede e' un difetto serio — si
   * manda un link a qualcuno e quello vede un'altra cosa.
   *
   * Sta nella parte dopo il cancelletto e non in un parametro: e' una
   * scheda dentro la stessa pagina, non una pagina diversa, e cosi' non
   * si mescola ai parametri che la dashboard gia' usa.
   */
  const isSuperAdmin = auth.currentUser?.email === "andolinaraffaele70@gmail.com";
  const [schedaScelta, setActiveTab] = useState<NextTab>(() => {
    try {
      const h = schedaDaIndirizzo();
      return SCHEDE_VALIDE.includes(h as NextTab) ? (h as NextTab) : "messages";
    } catch {
      return "messages";
    }
  });

  // Le altre schede non compaiono nel menu di chi ha l'accesso limitato, ma
  // scrivendo #settings nell'indirizzo si aprivano lo stesso.
  const activeTab: NextTab = isSuperAdmin ? schedaScelta : "messages";

  /** La scheda in cui si vuole andare, ferma finche' non si decide delle modifiche. */
  const [versoScheda, setVersoScheda] = useState<NextTab | null>(null);
  const attivaRef = useRef(activeTab);
  attivaRef.current = activeTab;

  /*
   * Ogni scheda entra nella cronologia: il tasto Indietro torna a quella di
   * prima. Con `replaceState`, com'era, Indietro usciva dalla dashboard: sul
   * telefono, dove e' il gesto piu' naturale che ci sia, chiudeva tutto.
   */
  const vaiAScheda = useCallback((t: NextTab, storia = true) => {
    if (t === attivaRef.current) return;
    if (storia) {
      try {
        window.history.pushState(null, "", `${window.location.pathname}${window.location.search}#${t}`);
      } catch {
        /* cronologia non disponibile: la scheda funziona lo stesso */
      }
    }
    setActiveTab(t);
    setCurrentPage(1);
    // Una scheda nuova si legge dall'inizio, non da dov'era l'altra.
    window.scrollTo(0, 0);
  }, []);
  /** Il punto dentro lo Studio: `#studio/carosello/POLIMI`. */
  const [doveStudio, setDoveStudio] = useState(() => (schedaDaIndirizzo() === "studio" ? window.location.hash.split("/").slice(1).join("/") : ""));
  const vaiNelloStudio = useCallback((dove: string) => {
    const qui = `#studio${dove ? `/${dove}` : ""}`;
    if (window.location.hash !== qui) window.history.pushState(null, "", `${window.location.pathname}${window.location.search}${qui}`);
    setDoveStudio(dove);
    window.scrollTo(0, 0);
  }, []);
  const cambiaScheda = useCallback(
    (t: NextTab) => {
      // «Studio» dal menu, stando gia' dentro un lavoro, torna alla sua prima pagina.
      if (t === "studio" && attivaRef.current === "studio") return vaiNelloStudio("");
      if (t !== attivaRef.current && sospesiRef.current.size > 0) setVersoScheda(t);
      else vaiAScheda(t);
    },
    [vaiAScheda, vaiNelloStudio],
  );
  const apriStudio = (dove: string) => {
    vaiAScheda("studio");
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#studio/${dove}`);
    setDoveStudio(dove);
  };

  useEffect(() => {
    try {
      if (schedaDaIndirizzo() !== attivaRef.current)
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${attivaRef.current}`);
    } catch {
      /* niente */
    }
    const ascolta = () => {
      const h = schedaDaIndirizzo() as NextTab;
      if (h === "studio") setDoveStudio(window.location.hash.split("/").slice(1).join("/"));
      if (!SCHEDE_VALIDE.includes(h) || h === attivaRef.current) return;
      if (sospesiRef.current.size > 0) {
        // Il browser si e' gia' spostato: lo si rimette dov'era e si chiede.
        window.history.pushState(null, "", `${window.location.pathname}${window.location.search}#${attivaRef.current}`);
        setVersoScheda(h);
      } else vaiAScheda(h, false);
    };
    window.addEventListener("popstate", ascolta);
    window.addEventListener("hashchange", ascolta);
    return () => {
      window.removeEventListener("popstate", ascolta);
      window.removeEventListener("hashchange", ascolta);
    };
  }, [vaiAScheda]);
  /*
   * Lo Studio, una volta aperto, non si smonta piu'.
   *
   * La lista dei messaggi sta gia' nascosta invece che smontata, per non
   * perdere il punto in cui si era. Nello Studio la posta e' piu' alta:
   * smontarlo butta via il post che stai scrivendo, e basta una passata
   * ai Messaggi per controllare una cosa. Resta pero' differito finche'
   * non lo si apre la prima volta, cosi' chi non lo usa non ne scarica
   * il codice ne' tiene in memoria le tele da 1080.
   */
  const [studioAperto, setStudioAperto] = useState(false);
  useEffect(() => {
    if (activeTab === "studio") setStudioAperto(true);
  }, [activeTab]);
  const pageSize = pageSizeByTab[activeTab] ?? 20;
  const setPageSize = useCallback(
    (size: number) => {
      setPageSizeByTab((prev) => ({ ...prev, [activeTab]: size }));
    },
    [activeTab],
  );
  const [isDarkMode, setIsDarkMode] = useState(
    () => localStorage.getItem("theme") === "dark",
  );
  
  
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark-theme");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark-theme");
      localStorage.setItem("theme", "light");
    }
  }, [isDarkMode]);
  const [macroModalTab, setMacroModalTab] = useState<
    "timeline" | "dettagli" | "identita" | "log"
  >("timeline");
  const editingProfileInitializedRef = useRef<string | null>(null);
  useEffect(() => {
    if (editingProfileId) {
      if (
        editingProfileInitializedRef.current !== editingProfileId &&
        profiles[editingProfileId]
      ) {
        setProfileNameInput(profiles[editingProfileId]?.name || "");
        setProfilePossibleAliasesInput(
          profiles[editingProfileId]?.possibleAliases?.join(", ") || "",
        );
        setProfileCustomInstagramsInput(
          profiles[editingProfileId]?.customInstagrams?.join(", ") || "",
        );
        editingProfileInitializedRef.current = editingProfileId;
      }
    } else {
      editingProfileInitializedRef.current = null;
    }
  }, [editingProfileId, profiles]);
  const saveProfile = async () => {
    if (!editingProfileId) return;
    try {
      const newCustomInstagrams = profileCustomInstagramsInput
        .split(",")
        .map((s) =>
          // Prima minuscolo, POI via i caratteri non ammessi: al contrario le
          // maiuscole venivano cancellate, e «Marco_B» diventava «arco_».
          s
            .trim()
            .toLowerCase()
            .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//, "")
            .replace(/[^a-z0-9._]/g, ""),
        )
        .filter(Boolean);
      /* Track removed tags to prevent auto-sync from restoring them */ const currentProfile =
        profiles[editingProfileId];
      const prevCustom = currentProfile?.customInstagrams || [];
      const prevLegacy = currentProfile?.instagram
        ? [currentProfile.instagram.toLowerCase().replace(/[^a-z0-9._]/g, "")]
        : [];
      const allPrevTags = Array.from(new Set([...prevCustom, ...prevLegacy]));
      const newlyRemoved = allPrevTags.filter(
        (t) => !newCustomInstagrams.includes(t),
      );
      const removedInstagrams = Array.from(
        new Set([
          ...(currentProfile?.removedInstagrams || []),
          ...newlyRemoved,
        ]),
      );
      await setDoc(
        doc(db, "profiles", editingProfileId),
        {
          name: profileNameInput.trim(),
          possibleAliases: profilePossibleAliasesInput
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
          customInstagrams: newCustomInstagrams,
          removedInstagrams,
          instagram: deleteField(),
        },
        { merge: true },
      );
      /* Clean up orphaned tags from messages */ const msgsForProfile =
        messages.filter(
          (m) => getDeviceProfile(m) === editingProfileId && m.instagram,
        );
      if (msgsForProfile.length > 0) {
        const batchSize = 500;
        for (let i = 0; i < msgsForProfile.length; i += batchSize) {
          const chunk = msgsForProfile.slice(i, i + batchSize);
          const batchOp = writeBatch(db);
          let hasUpdates = false;
          for (const m of chunk) {
            const cleanMsgInsta = m
              .instagram!.toLowerCase()
              .replace(/[^a-z0-9._]/g, "");
            if (!newCustomInstagrams.includes(cleanMsgInsta)) {
              batchOp.update(doc(db, "messages", m.id), {
                instagram: deleteField(),
              });
              hasUpdates = true;
            }
          }
          if (hasUpdates) {
            try {
              await batchOp.commit();
            } catch (e) {
              console.error("Could not remove instagram from message batch", e);
            }
          }
        }
      }
      setEditingProfileId(null);
      notify("Profilo salvato", "ok");
    } catch (err: any) {
      if (err.message?.includes("Missing or insufficient permissions")) {
        const errInfo = {
          error: err instanceof Error ? err.message : String(err),
          operationType: "write",
          path: `profiles/${editingProfileId}`,
          authInfo: {
            userId: auth.currentUser?.uid,
            email: auth.currentUser?.email,
            emailVerified: auth.currentUser?.emailVerified,
            isAnonymous: auth.currentUser?.isAnonymous,
            tenantId: auth.currentUser?.tenantId,
            providerInfo:
              auth.currentUser?.providerData?.map((provider: any) => ({
                providerId: provider.providerId,
                email: provider.email,
              })) || [],
          },
        };
        console.error("Firestore Error: ", JSON.stringify(errInfo));
        notify("Non sono riuscito a salvare il profilo. Riprova.", "error");
      } else {
        console.error(err);
        notify("Non sono riuscito a salvare il profilo. Riprova.", "error");
      }
    }
  };
  /**
   * Rimette i legami di questi profili com'erano un momento fa: in
   * questa chiusura `profiles` e' ancora quello di prima della scrittura.
   */
  const annullaLegami = (pids: string[]) => {
    const prima = pids.map((pid) => [pid, profiles[pid]] as const);
    return {
      label: "Annulla",
      run: () => {
        const batch = writeBatch(db);
        for (const [pid, p] of prima)
          batch.set(
            doc(db, "profiles", pid),
            {
              linkedToProfileId: p?.linkedToProfileId ?? deleteField(),
              excludeFromAutoGrouping: p?.excludeFromAutoGrouping ?? deleteField(),
            },
            { merge: true },
          );
        batch.commit().catch((e) => {
          console.error(e);
          notify("Non sono riuscito ad annullare", "error");
        });
      },
    };
  };
  const handleScollega = async (pid: string) => {
    try {
      await setDoc(
        doc(db, "profiles", pid),
        { excludeFromAutoGrouping: true, linkedToProfileId: deleteField() },
        { merge: true },
      );
      notify("Dispositivo scollegato", "ok", annullaLegami([pid]));
    } catch (err: any) {
      if (err.message?.includes("Missing or insufficient permissions")) {
        const errInfo = {
          error: err instanceof Error ? err.message : String(err),
          operationType: "write",
          path: `profiles/${pid}`,
          authInfo: {
            userId: auth.currentUser?.uid,
            email: auth.currentUser?.email,
          },
        };
        console.error("Firestore Error: ", JSON.stringify(errInfo));
      }
      console.error("Errore nello scollegamento", err);
      notify("Non sono riuscito a scollegare il dispositivo", "error");
    }
  };
  const handleRiabilitaAutoGroup = async (pid: string) => {
    try {
      await setDoc(
        doc(db, "profiles", pid),
        { excludeFromAutoGrouping: false },
        { merge: true },
      );
      notify("Il dispositivo torna a raggrupparsi da solo", "ok");
    } catch (err: any) {
      console.error("Errore nel riabilitare auto-group", err);
      notify("Non sono riuscito a salvare la scelta", "error");
    }
  };
  const handleToggleIgnoreAnalytics = async (pid: string, currentStatus: boolean | undefined) => {
    try {
      await setDoc(
        doc(db, "profiles", pid),
        { ignoredFromAnalytics: !currentStatus },
        { merge: true },
      );
      notify(currentStatus ? "Riammesso nelle statistiche" : "Escluso dalle statistiche", "ok");
    } catch (err: any) {
      console.error("Errore nel toggle ignore analytics", err);
      notify("Non sono riuscito a salvare la scelta", "error");
    }
  };
  const handleToggleMacroIgnoreAnalytics = async (macroId: string) => {
    const macro = macroProfiles.find((m) => m.id === macroId);
    if (!macro) return;
    const isPresentlyIgnored = macro.profileIds.some((pid: string) => profiles[pid]?.ignoredFromAnalytics);
    const newStatus = !isPresentlyIgnored;
    const batch = writeBatch(db);
    for (const pid of macro.profileIds) {
      batch.set(doc(db, "profiles", pid), { ignoredFromAnalytics: newStatus }, { merge: true });
    }
    try {
      await batch.commit();
      notify(newStatus ? "Escluso dalle statistiche" : "Riammesso nelle statistiche", "ok");
    } catch (err) {
      console.error("Errore nel toggle ignore analytics per macro", err);
      notify("Non sono riuscito a salvare la scelta", "error");
    }
  };
  /**
   * Accetta un suggerimento in un colpo solo.
   *
   * Prima il sistema calcolava "87%, stesso dispositivo, stessa rete" e poi
   * lasciava rifare l'unione a mano: aprire l'altro profilo, tornare
   * indietro, aprire la fisarmonica, "Accorpa", ricercare il nome,
   * selezionarlo, confermare. Otto passaggi, e la percentuale che ti aveva
   * convinto non era piu' sotto gli occhi.
   */
  const handleAcceptSuggestion = async (
    sourceMacroId: string,
    targetMacroId: string,
  ) => {
      const source = macroProfiles.find((m) => m.id === sourceMacroId);
      const target = macroProfiles.find((m) => m.id === targetMacroId);
      if (!source || !target) return;
      try {
        const batch = writeBatch(db);
        for (const pid of target.profileIds) {
          batch.set(
            doc(db, "profiles", pid),
            { linkedToProfileId: source.profileIds[0], excludeFromAutoGrouping: false },
            { merge: true },
          );
        }
        await batch.commit();
        notify(`«${target.name}» unito a «${source.name}»`, "ok", annullaLegami(target.profileIds));
      } catch (e) {
        console.error("Errore unione suggerita", e);
        notify("Non sono riuscito a unire i due profili", "error");
    }
  };

  /** «Non e' la stessa persona»: il suggerimento non torna piu'. */
  const handleDismissSuggestion = async (
    sourceMacroId: string,
    dismissKey: string,
    targetName: string,
  ) => {
      const source = macroProfiles.find((m) => m.id === sourceMacroId);
      if (!source) return;
      try {
        await setDoc(
          doc(db, "profiles", source.profileIds[0]),
          { dismissedMatches: arrayUnion(dismissKey) },
          { merge: true },
        );
        notify(`«${targetName}» non verrà più proposto`, "ok");
      } catch (e) {
        console.error("Errore rifiuto suggerimento", e);
        notify("Non sono riuscito a salvare la scelta", "error");
    }
  };

  const confirmMergeMacro = async () => {
    if (!showMergeModal.sourceMacroId || mergeSelectedProfiles.length === 0)
      return;
    try {
      const sourceMacro = macroProfiles.find(
        (m) => m.id === showMergeModal.sourceMacroId,
      );
      if (!sourceMacro) return;
      const sourcePid = sourceMacro.profileIds[0];
      const batch = writeBatch(db);
      for (const targetMacroId of mergeSelectedProfiles) {
        const targetMacro = macroProfiles.find((m) => m.id === targetMacroId);
        if (!targetMacro) continue;
        for (const targetPid of targetMacro.profileIds) {
          batch.set(
            doc(db, "profiles", targetPid),
            { linkedToProfileId: sourcePid, excludeFromAutoGrouping: false },
            { merge: true },
          );
        }
      }
      await batch.commit();
      const uniti = mergeSelectedProfiles.flatMap(
        (id) => macroProfiles.find((m) => m.id === id)?.profileIds ?? [],
      );
      const n = mergeSelectedProfiles.length;
      notify(
        `${n} ${n === 1 ? "profilo unito" : "profili uniti"} a «${sourceMacro.name}»`,
        "ok",
        annullaLegami(uniti),
      );
      setShowMergeModal({ isOpen: false, sourceMacroId: null });
      setMergeSelectedProfiles([]);
      setMergeSearchQuery("");
    } catch (e) {
      console.error("Errore unione", e);
      notify("Non sono riuscito a unire i profili", "error");
    }
  };
  const getDeviceProfileCacheRef = useRef(
    new Map<
      string,
      {
        result: string;
      }
    >(),
  );

  const getDeviceProfile = useCallback(
    (msg: Message) => {
      if (msg.profileGroupId) return msg.profileGroupId;
      const cacheKey = msg.id;
      const cache = getDeviceProfileCacheRef.current.get(cacheKey);

      if (cache) {
        return cache.result;
      }

      const result = computeDeviceProfileId(
        msg.parsedAdvanced,
        msg.deviceInfo,
        msg.instagram
      );

      getDeviceProfileCacheRef.current.set(cacheKey, {
        result,
      });
      return result;
    },
    [],
  );
  const profileInstagramsMap = useMemo(() => {
    const tagsByProfile = new Map<string, string[]>();
    for (const m of messages) {
      if (m.instagram) {
        const pId = getDeviceProfile(m);
        const cleanInsta = m.instagram
          .toLowerCase()
          .replace(/[^a-z0-9._]/g, "");
        if (!tagsByProfile.has(pId)) tagsByProfile.set(pId, []);
        tagsByProfile.get(pId)!.push(cleanInsta);
      }
    }
    const result = new Map<string, { tags: string[]; hasMultiple: boolean }>();
    const allProfileIds = new Set([
      ...Object.keys(profiles),
      ...Array.from(tagsByProfile.keys()),
    ]);
    for (const profileId of allProfileIds) {
      const msgTags = tagsByProfile.get(profileId) || [];
      const profile = profiles[profileId];
      const profileTags = [];
      if (profile?.instagram)
        profileTags.push(
          profile.instagram.toLowerCase().replace(/[^a-z0-9._]/g, ""),
        );
      if (profile?.customInstagrams)
        profileTags.push(
          ...profile.customInstagrams.map((t) =>
            t.toLowerCase().replace(/[^a-z0-9._]/g, ""),
          ),
        );
      const uniqueTags = Array.from(new Set([...msgTags, ...profileTags]));
      result.set(profileId, {
        tags: uniqueTags,
        hasMultiple: uniqueTags.length > 1,
      });
    }
    return result;
  }, [messages, profiles, getDeviceProfile]);

  const getProfileInstagrams = useCallback(
    (profileId: string): { tags: string[]; hasMultiple: boolean } => {
      return (
        profileInstagramsMap.get(profileId) || { tags: [], hasMultiple: false }
      );
    },
    [profileInstagramsMap],
  );
  const allProfileIds = useMemo(() => {
    const ids = new Set<string>();
    for (const m of messages) {
      ids.add(getDeviceProfile(m));
    }
    for (const id of profileInstagramsMap.keys()) {
      ids.add(id);
    }
    return Array.from(ids);
  }, [messages, getDeviceProfile, profileInstagramsMap]);
  const macroProfiles = useMemo(() => {
    const nodes = allProfileIds;
    const adj = new Map<string, Set<string>>();
    const edgeReasons = new Map<string, string[]>();
    for (const n of nodes) adj.set(n, new Set());
    const tagGroups = new Map<string, string[]>();
    
    // Tracking device footprints for debugging
    const deviceFootprints = new Map<string, any>();
    
    // We group by identical hardware footprints that provide high confidence:
    const hwGroups = new Map<string, Set<string>>();
    const clientMarkGroups = new Map<string, Set<string>>();
    const hwGroupsiOS = new Map<string, Set<string>>();
    const igTailIdGroups = new Map<string, Set<string>>();
    const ipGroups = new Map<string, Set<string>>();

    // Every persistent token ever co-observed on a message, per profile. Two
    // profiles sharing one of these are the same device with certainty.
    const tokenGroups = new Map<string, Set<string>>();
    // Immutable physical traits per profile — used as a NEGATIVE constraint.
    const traitsByPid = new Map<string, DeviceTraits>();
    // Quante volte ciascun profilo ha dichiarato ciascun handle, e quanti
    // messaggi con handle ha inviato in tutto. Serve a misurare quanto un
    // dispositivo "possiede" davvero un handle (vedi handleOwnership).
    const handleCountsByPid = new Map<string, Map<string, number>>();
    const handleTotalByPid = new Map<string, number>();
    // Dove e quando ciascun profilo si è manifestato — usato come vincolo
    // negativo temporale (vedi hasGeographicConflict).
    const geoEventsByPid = new Map<string, GeoEvent[]>();
    const GEO_EVENTS_PER_PROFILE = 40;

    for (const m of messages) {
       const pid = getDeviceProfile(m);
       if (profiles[pid]?.excludeFromAutoGrouping) continue;
       const adv = m.parsedAdvanced || null;

       // --- deterministic evidence: co-observed persistent tokens ------------
       for (const tok of extractAllDeviceTokens(adv)) {
         if (!tokenGroups.has(tok)) tokenGroups.set(tok, new Set());
         tokenGroups.get(tok)!.add(pid);
       }

       // --- quanto questo profilo usa davvero l'handle che dichiara --------
       if (m.instagram) {
         const cleanTag = m.instagram.toLowerCase().replace(/[^a-z0-9._]/g, "");
         if (cleanTag) {
           if (!handleCountsByPid.has(pid)) handleCountsByPid.set(pid, new Map());
           const perTag = handleCountsByPid.get(pid)!;
           perTag.set(cleanTag, (perTag.get(cleanTag) ?? 0) + 1);
           handleTotalByPid.set(pid, (handleTotalByPid.get(pid) ?? 0) + 1);
         }
       }

       // --- dove e quando il profilo si è manifestato ----------------------
       const eventCountry = String(adv?.network?.country || adv?.n?.country || "");
       const eventTime = m.createdAt?.toMillis?.();
       if (eventCountry && typeof eventTime === "number") {
         if (!geoEventsByPid.has(pid)) geoEventsByPid.set(pid, []);
         const list = geoEventsByPid.get(pid)!;
         // I messaggi arrivano dal più recente: ne bastano pochi per profilo,
         // il vincolo cerca una contraddizione, non una cronologia completa.
         if (list.length < GEO_EVENTS_PER_PROFILE) {
           list.push({
             t: eventTime,
             country: eventCountry,
             city: String(adv?.network?.city || adv?.n?.city || ""),
           });
         }
       }

       // --- immutable traits (also available without advancedInfo) ----------
       const traits = extractDeviceTraits(adv, m.deviceInfo);
       const knownTraits = traitsByPid.get(pid);
       if (!knownTraits) {
         traitsByPid.set(pid, traits);
       } else {
         // Keep the most specific view we have seen for this profile.
         traitsByPid.set(pid, {
           platform:
             knownTraits.platform !== "unknown" ? knownTraits.platform : traits.platform,
           model: knownTraits.model || traits.model,
         });
       }

       if (adv) {
         const tt = adv.behavior?.cmk || adv.b?.cmk || adv.b?.clientMark;
         if (tt) {
           if (!clientMarkGroups.has(tt)) clientMarkGroups.set(tt, new Set());
           clientMarkGroups.get(tt)!.add(pid);
         }

         const canvas = adv.software?.canvasSample || adv.s?.canvasSample || adv.s?.c || "";
         const audio = adv.software?.audioSample || adv.s?.audioSample || adv.s?.a || "";
         const gpu = adv.hardware?.gpu || adv.h?.gpu || adv.h?.g || "";
         const screen = adv.hardware?.screen || adv.h?.screen || adv.h?.s || "";
         const cores = adv.hardware?.cores || adv.h?.cores || adv.h?.c || "";
         // Include math for better precision, especially on Android devices.
         const math = adv.software?.mathSample
           ? JSON.stringify(adv.software.mathSample)
           : adv.s?.mathSample
           ? JSON.stringify(adv.s.mathSample)
           : "";

         // Nuovi segnali — già raccolti in Home.tsx, ora estratti per il seed
         const pixelRatio  = String(adv.h?.pixelRatio   || adv.hardware?.pixelRatio   || "");
         const colorDepth  = String(adv.h?.colorDepth   || adv.hardware?.colorDepth   || "");
         const webglVendor = String(adv.h?.detailedWebGL?.vendor        || adv.hardware?.detailedWebGL?.vendor        || "");
         const maxTexture  = String(adv.h?.detailedWebGL?.maxTextureSize || adv.hardware?.detailedWebGL?.maxTextureSize || "");
         const webglScene  = String(adv.s?.webglSceneSample   || adv.software?.webglSceneSample   || "");
         const fontMetrics = String(adv.s?.fontMetricsSample  || adv.software?.fontMetricsSample  || "");
         const timerRes    = String(adv.s?.clockResolution         || adv.software?.clockResolution         || "");
         const igContextRaw = adv.h?.igContext || adv.hardware?.igContext || null;
         const ua = adv.browser?.userAgent || adv.network?.userAgent || adv.n?.ua || adv.s?.userAgent || m.deviceInfo?.userAgent || "";
         
         // SEED stabile: solo segnali hardware puri (rects rimosso — è DOM-volatile)
         const hwSeed = [canvas, audio, gpu, screen, cores, math, pixelRatio, colorDepth].join("-");

         // SEED esteso: aggiunge rendering GPU (più discriminativo, immune a omogenizzazione iOS)
         const webglSceneOk = webglScene && webglScene !== "Error" && webglScene !== "N/A" && webglScene !== "ShaderErr";
         const hwSeedExtended = webglSceneOk
           ? hwSeed + "-" + webglScene
           : (webglVendor || maxTexture)
           ? hwSeed + "-" + webglVendor + "-" + maxTexture
           : hwSeed;

         // rects mantenuto come variabile separata (usato come segnale di sessione)
         const rects = adv.software?.layoutRectsSample || adv.s?.layoutRectsSample || "";
         
         const seed = hwSeedExtended;
         
         // Only group by hardware seed if it's NOT an Apple device.
         // Apple devices heavily restrict device signal collection and return identical seeds
         // for thousands of users with the same model, causing massive false positives.
         // iOS tracking will instead heavily rely on clientMark (local-store CMK) and Instagram Tags.
         const isAppleDevice = gpu.toLowerCase().includes("apple")
           || ua.includes("iPhone") || ua.includes("iPad") || ua.includes("Mac OS");

         // Footprint of the profile. Messages arrive newest-first, so the first
         // one seen wins; later (older) messages only FILL IN fields the newer
         // ones left empty, instead of being discarded outright as before —
         // otherwise one message with a blocked signal hid data we do have.
         const incomingFootprint: Record<string, any> = {
           canvas, audio, gpu, screen, cores, rects, math,
           hwSeed, hwSeedExtended,
           // `seed` is the field the report/UI reads (previously undefined).
           seed: tt || hwSeedExtended || "-",
           token: tt || "",
           pixelRatio, colorDepth, webglVendor, maxTexture,
           webglScene, fontMetrics, timerRes,
           igContext: igContextRaw,
           userAgent: ua,
           clientMark: tt || "",
           isApple: isAppleDevice,
         };
         const existingFootprint = deviceFootprints.get(pid);
         if (!existingFootprint) {
           deviceFootprints.set(pid, incomingFootprint);
         } else {
           for (const [k, v] of Object.entries(incomingFootprint)) {
             const cur = existingFootprint[k];
             const curEmpty =
               cur === undefined || cur === null || cur === "" || cur === "-";
             if (curEmpty && v !== undefined && v !== null && v !== "") {
               existingFootprint[k] = v;
             }
           }
         }

         if (!isAppleDevice) {
           // Android / Desktop: seed hardware completo
           const blankCheck = hwSeedExtended.replace(/-/g, "");
           if (blankCheck.length > 0) {
             if (!hwGroups.has(hwSeedExtended)) hwGroups.set(hwSeedExtended, new Set());
             hwGroups.get(hwSeedExtended)!.add(pid);
           }
         } else {
           // iOS / macOS: Apple omogenizza canvas e audio,
           // ma device model + physical resolution + GPU chip rimangono discriminativi
           const igDeviceModel = igContextRaw?.deviceModel || (() => {
             const mm = ua.match(/\(([A-Za-z]+\d+(?:,\d+)?);/);
             return mm?.[1] ?? "";
           })();
           const igPhysRes = igContextRaw?.physicalRes || (() => {
             const matches = ua.match(/(\d{3,4}x\d{3,4})/g);
             return matches ? matches[matches.length - 1] : "";
           })();
           // GPU chip: "Apple A17 Pro GPU" è discriminativo, "Apple GPU" non lo è
           const gpuChip = gpu.match(/Apple A\d+/)?.[0] ?? "";

           if (igDeviceModel && igPhysRes) {
             const iosSeed = [igDeviceModel, igPhysRes, gpuChip, pixelRatio].join("-");
             if (!hwGroupsiOS.has(iosSeed)) hwGroupsiOS.set(iosSeed, new Set());
             hwGroupsiOS.get(iosSeed)!.add(pid);
           }

           // Campo numerico finale dell'UA Instagram: potrebbe essere specifico
           // per installazione (cambia solo se l'utente disinstalla/reinstalla),
           // ma non è accertato — potrebbe anche essere un id di build condiviso.
           const igTailId = igContextRaw?.igTailId || "";
           if (igTailId && igTailId.length >= 6) {
             if (!igTailIdGroups.has(igTailId)) igTailIdGroups.set(igTailId, new Set());
             igTailIdGroups.get(igTailId)!.add(pid);
           }
         }

         // IP pubblico come segnale soft (evita IP privati e NAT aziendali)
         const publicIp = adv.n?.ip || adv.network?.ip || "";
         const isPrivateIp = !publicIp
           || publicIp === "Unknown"
           || publicIp.startsWith("10.")
           || publicIp.startsWith("192.168.")
           || publicIp.startsWith("172.16.")
           || publicIp.startsWith("127.")
           || publicIp.startsWith("::1");
         if (!isPrivateIp) {
           if (!ipGroups.has(publicIp)) ipGroups.set(publicIp, new Set());
           ipGroups.get(publicIp)!.add(pid);
         }
       }
    }

    const CONF = {
      TOKEN_UNION:  1.00,  // token persistente condiviso: deterministico
      MANUAL:       1.00,  // merge manuale: definitivo
      CLIENT_MARK:  0.98,  // stesso session token: quasi definitivo
      IG_TAG:       0.88,  // stesso handle Instagram: forte
      // --- segnali CORROBORANTI: non collegano mai da soli (vedi sotto) ---
      HW_ANDROID:   0.45,
      IG_TAIL:      0.35,
      HW_IOS:       0.20,
      IP_PUBLIC:    0.12,
    } as const;

    const LINK_THRESHOLD = 0.55;
    // Una coppia sostenuta SOLO da segnali corroboranti non viene mai unita in
    // automatico: viene proposta all'operatore (vedi mergeSuggestions).
    const SUGGEST_THRESHOLD = 0.40;

    const edgeConfidence = new Map<string, number>();
    // key -> (reasonKey -> confidence). Un Map interno perché lo stesso segnale
    // osservato N volte è UNA sola prova, non N prove indipendenti.
    const edgeSignals = new Map<
      string,
      Map<string, { conf: number; label: string; linking: boolean }>
    >();

    /**
     * Combinazione noisy-OR di prove indipendenti:  P = 1 - Π(1 - pᵢ)
     *
     * Sostituisce il precedente `max`, che buttava via ogni prova successiva
     * alla più forte: due indizi da 0.45 restavano 0.45 invece di valere 0.70.
     */
    const combineConfidence = (
      sigs: Map<string, { conf: number; label: string; linking: boolean }>,
    ) => {
      let inverse = 1;
      for (const s of sigs.values()) inverse *= 1 - s.conf;
      return 1 - inverse;
    };

    /**
     * Registra una prova su una coppia di profili.
     *
     * `linking`  : la prova può, da sola, giustificare l'unione (token, merge
     *              manuale, handle Instagram).
     * `deviceLevel`: la prova afferma «stesso dispositivo fisico», quindi è
     *              soggetta al VINCOLO NEGATIVO — viene scartata se i due
     *              profili hanno tratti hardware incompatibili (un iPhone14,5
     *              non può essere anche un SM-G991B). Le prove a livello di
     *              PERSONA (handle, merge manuale) non lo applicano: una persona
     *              possiede legittimamente sia un iPhone sia un Android.
     */
    const addSignal = (
      u: string,
      v: string,
      reasonKey: string,
      label: string,
      confidence: number,
      opts: { linking: boolean; deviceLevel: boolean },
    ) => {
      if (u === v) return;
      if (profiles[u]?.excludeFromAutoGrouping || profiles[v]?.excludeFromAutoGrouping) return;
      if (!adj.has(u) || !adj.has(v)) return;
      if (confidence <= 0) return;

      if (opts.deviceLevel) {
        const ta = traitsByPid.get(u);
        const tb = traitsByPid.get(v);
        if (ta && tb && !areDeviceTraitsCompatible(ta, tb)) return;

        // Impossibilità temporale: due paesi diversi a poca distanza di tempo.
        // Applicata SOLO alle prove deboli — una VPN può spostare il paese
        // apparente, quindi al massimo si perde un suggerimento, mai un
        // collegamento certo come quello dato da un token condiviso.
        if (!opts.linking) {
          const ga = geoEventsByPid.get(u);
          const gb = geoEventsByPid.get(v);
          if (ga && gb && hasGeographicConflict(ga, gb)) return;
        }
      }

      const key = [u, v].sort().join("|");
      if (!edgeSignals.has(key)) edgeSignals.set(key, new Map());
      const sigs = edgeSignals.get(key)!;
      const prev = sigs.get(reasonKey);
      if (!prev || confidence > prev.conf) {
        sigs.set(reasonKey, {
          conf: confidence,
          label,
          linking: opts.linking,
        });
      }
    };


    for (const n of nodes) {
      const prof = profiles[n];
      if (prof?.excludeFromAutoGrouping) continue;
      const { tags } = getProfileInstagrams(n);
      for (const tag of tags) {
        if (!tagGroups.has(tag)) tagGroups.set(tag, []);
        tagGroups.get(tag)!.push(n);
      }
    }
    /**
     * Quanto un dispositivo "possiede" un handle: la quota dei suoi messaggi
     * con handle in cui compare proprio quello.
     *
     * L'handle è testo libero, non verificato: chiunque può digitare quello di
     * un altro. Finora l'unica difesa era scartare gli handle rivendicati da
     * più di 3 dispositivi, quindi bastava digitarlo una o due volte per essere
     * fusi nell'identità della vittima.
     *
     * Un dispositivo che dichiara sempre lo stesso handle lo possiede davvero;
     * uno che lo nomina una volta su sei ha molto più probabilmente parlato di
     * qualcun altro. La confidenza dell'arco viene quindi ridotta in proporzione
     * al possesso PIÙ DEBOLE fra i due: un handle diluito non unisce più in
     * automatico, ma può ancora emergere come suggerimento se altri segnali lo
     * corroborano.
     *
     * Un tag che non proviene dai messaggi ma dal documento del profilo è stato
     * inserito da un operatore: vale come possesso pieno.
     */
    const handleOwnership = (pid: string, tag: string): number => {
      const total = handleTotalByPid.get(pid) ?? 0;
      if (total === 0) return 1;
      const used = handleCountsByPid.get(pid)?.get(tag) ?? 0;
      if (used === 0) return 1;
      return used / total;
    };

    const CONTESTED_HANDLE_MAX = 3; // handle claimed by >3 devices => contested
    for (const [tag, pids] of tagGroups.entries()) {
      const distinct = Array.from(new Set(pids));
      // A handle spread across many distinct devices is likely typed by several
      // people (or someone entering another user's username): do NOT auto-merge.
      if (distinct.length > CONTESTED_HANDLE_MAX) continue;
      for (let i = 0; i < distinct.length; i++) {
        for (let j = i + 1; j < distinct.length; j++) {
          const ownership = Math.min(
            handleOwnership(distinct[i], tag),
            handleOwnership(distinct[j], tag),
          );
          const confidence = CONF.IG_TAG * ownership;
          const label =
            ownership >= 0.999
              ? "Stesso tag Instagram, @" + tag
              : "Stesso tag Instagram, @" +
                tag +
                ", nel " +
                Math.round(ownership * 100) +
                "% dei suoi messaggi";
          addSignal(
            distinct[i],
            distinct[j],
            "ig_tag:" + tag,
            label,
            confidence,
            // PERSON-level: nessun vincolo negativo, una persona può usare lo
            // stesso handle da un iPhone e da un Android.
            { linking: true, deviceLevel: false },
          );
        }
      }
    }

    // -----------------------------------------------------------------------
    // PROVA DETERMINISTICA: token persistenti condivisi.
    //
    // resolveIdentity fotografa OGNI backend prima di riseminarli tutti con il
    // token primario, quindi un messaggio inviato durante una transizione
    // (compare il cookie di server mentre uno storage locale ha ancora il vecchio id,
    // una cancellazione parziale dello storage, un relay fra browser) trasporta sia il
    // valore vecchio sia quello nuovo. Due profili che condividono uno di questi
    // valori sono lo stesso dispositivo: nessuna probabilità, nessun
    // segnale probabilistico. È ciò che ricongiunge un dispositivo che altrimenti si
    // spezzerebbe in due profili quando il suo token primario cambia.
    // -----------------------------------------------------------------------
    for (const [tok, pidsSet] of tokenGroups.entries()) {
      const pids = Array.from(pidsSet);
      if (pids.length < 2) continue;
      for (let i = 0; i < pids.length; i++) {
        for (let j = i + 1; j < pids.length; j++) {
          addSignal(
            pids[i],
            pids[j],
            "token:" + tok,
            "Stesso codice di dispositivo, …" + tok.slice(-6),
            CONF.TOKEN_UNION,
            { linking: true, deviceLevel: false },
          );
        }
      }
    }

    for (const [, pidsSet] of clientMarkGroups.entries()) {
      const pids = Array.from(pidsSet);
      for (let i = 0; i < pids.length; i++)
        for (let j = i + 1; j < pids.length; j++)
          addSignal(
            pids[i],
            pids[j],
            "clientmark",
            "Stessa sessione del browser",
            CONF.CLIENT_MARK,
            { linking: true, deviceLevel: true },
          );
    }

    // -----------------------------------------------------------------------
    // SEGNALI CORROBORANTI (segnali hardware, IG install id, IP pubblico).
    //
    // Non creano MAI un collegamento da soli: è esattamente ciò che in passato
    // fondeva persone diverse che possiedono lo stesso modello di telefono
    // (canvas/audio identici su iOS, seed hardware identico su Android) o la
    // stessa build dell'app Instagram.
    //
    // Ora vengono registrati come prove deboli: alzano la confidenza di una
    // coppia già sostenuta da una prova vera e, quando da soli non bastano,
    // diventano un SUGGERIMENTO DI UNIONE mostrato all'operatore invece di una
    // fusione silenziosa. Sono inoltre soggetti al vincolo negativo, quindi non
    // possono nemmeno essere proposti fra dispositivi fisicamente incompatibili.
    // -----------------------------------------------------------------------
    const addCorroborating = (
      groups: Map<string, Set<string>>,
      reasonPrefix: string,
      label: (k: string) => string,
      confidence: number,
    ) => {
      for (const [k, pidsSet] of groups.entries()) {
        const pids = Array.from(pidsSet);
        if (pids.length < 2) continue;
        // Un valore condiviso da moltissimi profili non è un indizio di
        // identità (es. NAT di ateneo, build dell'app diffusa): è rumore.
        if (pids.length > 8) continue;
        for (let i = 0; i < pids.length; i++) {
          for (let j = i + 1; j < pids.length; j++) {
            addSignal(pids[i], pids[j], reasonPrefix, label(k), confidence, {
              linking: false,
              deviceLevel: true,
            });
          }
        }
      }
    };

    addCorroborating(hwGroups, "hw_android", () => "Stessa impronta hardware, Android o computer", CONF.HW_ANDROID);
    addCorroborating(hwGroupsiOS, "hw_ios", () => "Stessa impronta hardware, iOS", CONF.HW_IOS);
    addCorroborating(igTailIdGroups, "ig_tail", () => "Stesso identificativo dell'app di Instagram", CONF.IG_TAIL);
    addCorroborating(ipGroups, "ip_public", (ip) => "Stesso indirizzo IP, " + ip, CONF.IP_PUBLIC);

    // Merge manuale — prova a livello di PERSONA: l'operatore ha già deciso,
    // quindi nessun vincolo negativo può annullarla.
    for (const n of nodes) {
      const prof = profiles[n];
      if (prof?.linkedToProfileId && adj.has(prof.linkedToProfileId)) {
        addSignal(n, prof.linkedToProfileId, "manual", "Uniti a mano", CONF.MANUAL, {
          linking: true,
          deviceLevel: false,
        });
      }
    }

    // -----------------------------------------------------------------------
    // MATERIALIZZAZIONE: dalle prove agli archi.
    //
    // Una coppia diventa un arco solo se possiede almeno una prova capace di
    // collegare da sola E la confidenza combinata supera la soglia. Le coppie
    // sostenute unicamente da segnali corroboranti non vengono fuse: diventano
    // suggerimenti per l'operatore, che decide con il merge manuale.
    // -----------------------------------------------------------------------
    const suggestedPairs: {
      a: string;
      b: string;
      confidence: number;
      reasons: string[];
    }[] = [];

    for (const [key, sigs] of edgeSignals.entries()) {
      const [u, v] = key.split("|");
      if (!adj.has(u) || !adj.has(v)) continue;
      const combined = combineConfidence(sigs);
      const hasLinkingProof = Array.from(sigs.values()).some((s) => s.linking);
      const reasons = Array.from(sigs.values()).map((s) => s.label);

      if (hasLinkingProof && combined >= LINK_THRESHOLD) {
        edgeConfidence.set(key, combined);
        edgeReasons.set(key, reasons);
        adj.get(u)!.add(v);
        adj.get(v)!.add(u);
      } else if (combined >= SUGGEST_THRESHOLD) {
        suggestedPairs.push({ a: u, b: v, confidence: combined, reasons });
      }
    }

    const visited = new Set<string>();
    const components: string[][] = [];
    for (const n of nodes) {
      if (!visited.has(n)) {
        const comp: string[] = [];
        const q = [n];
        visited.add(n);
        while (q.length > 0) {
          const curr = q.shift()!;
          comp.push(curr);
          const neighbors = adj.get(curr);
          if (neighbors) {
            for (const neighbor of neighbors) {
              if (!visited.has(neighbor)) {
                visited.add(neighbor);
                q.push(neighbor);
              }
            }
          }
        }
        components.push(comp);
      }
    }

    // Suggerimenti di unione, riportati dal livello profilo a quello macro.
    const compIndexByPid = new Map<string, number>();
    components.forEach((comp, idx) =>
      comp.forEach((p) => compIndexByPid.set(p, idx)),
    );
    const macroIdByIndex = components.map((comp) => [...comp].sort().join("_"));
    const suggestionsByComp = new Map<
      number,
      Map<number, { confidence: number; reasons: string[] }>
    >();
    for (const s of suggestedPairs) {
      const ia = compIndexByPid.get(s.a);
      const ib = compIndexByPid.get(s.b);
      // Se sono già finiti nello stesso macro-profilo il suggerimento è inutile.
      if (ia === undefined || ib === undefined || ia === ib) continue;
      const record = (from: number, to: number) => {
        if (!suggestionsByComp.has(from)) suggestionsByComp.set(from, new Map());
        const m = suggestionsByComp.get(from)!;
        const prev = m.get(to);
        if (!prev || s.confidence > prev.confidence) {
          m.set(to, { confidence: s.confidence, reasons: s.reasons });
        }
      };
      record(ia, ib);
      record(ib, ia);
    }

    return components
      .map((comp, compIdx) => {
        comp.sort();
        const id = comp.join("_");
        const compMsgs = messages.filter((m) =>
          comp.includes(getDeviceProfile(m)),
        );
        const names = comp
          .map((p) => profiles[p]?.name)
          .filter(Boolean) as string[];
        let name = NON_IDENTIFICATO;
        if (names.length > 0) {
          name = Array.from(new Set(names)).join(" & ");
        }
        const possibleAliases = new Set<string>();
        comp.forEach((p) => {
          (profiles[p]?.possibleAliases || []).forEach((s) => possibleAliases.add(s));
        });
        const instagrams = new Set<string>();
        comp.forEach((p) => {
          getProfileInstagrams(p).tags.forEach((t) => instagrams.add(t));
        });
        const mostRecentMsg = compMsgs.sort(
          (a, b) =>
            (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0),
        )[0];
        const totalTime = compMsgs.reduce((acc, curr) => {
          const s = curr.parsedAdvanced?.behavior?.sessionTimeSeconds;
          return acc + (typeof s === "number" ? s : 0);
        }, 0);
        const lastIp = mostRecentMsg
          ? mostRecentMsg.parsedAdvanced?.network?.ip ||
            mostRecentMsg.parsedAdvanced?.n?.ip ||
            ""
          : "";
        const linkReasons: Record<string, string[]> = {};
        comp.forEach(p1 => {
          comp.forEach(p2 => {
            if (p1 !== p2) {
              const key = [p1, p2].sort().join("|");
              if (edgeReasons.has(key)) {
                linkReasons[key] = edgeReasons.get(key)!;
              }
            }
          });
        });
        
        const compFootprints: Record<string, any> = {};
        comp.forEach(p => {
          if (deviceFootprints.has(p)) {
            compFootprints[p] = deviceFootprints.get(p);
          }
        });

        // Suggerimenti verso altri macro-profili, ordinati per confidenza.
        const compSuggestions =
          suggestionsByComp.get(compIdx) ??
          new Map<number, { confidence: number; reasons: string[] }>();
        const dismissed = new Set<string>();
        comp.forEach((p) => {
          (profiles[p]?.dismissedMatches || []).forEach((d: string) =>
            dismissed.add(d),
          );
        });
        const suggestions = Array.from(compSuggestions.entries())
          .map(([otherIdx, info]) => ({
            macroId: macroIdByIndex[otherIdx],
            // Chiave stabile del suggerimento: il primo identificativo del
            // gruppo proposto. L'id del macro-profilo cambia appena la sua
            // composizione cambia, quindi non serve per ricordare un "no".
            dismissKey: [...components[otherIdx]].sort()[0],
            confidence: info.confidence,
            reasons: info.reasons,
          }))
          .filter((s) => !!s.macroId && !dismissed.has(s.dismissKey))
          .sort((a, b) => b.confidence - a.confidence);

        // Un macro-profilo è affidabile solo se OGNI profilo che lo compone
        // deriva da un token. Se anche uno solo proviene da un seed hardware
        // legacy, potrebbe aggregare persone diverse: va segnalato.
        const isLegacyIdentity = comp.some(
          (p) => getProfileIdConfidence(p) === "legacy",
        );

        return {
          id,
          profileIds: comp,
          name,
          possibleAliases: Array.from(possibleAliases),
          instagrams: Array.from(instagrams),
          msgCount: compMsgs.length,
          totalTime,
          lastIp,
          mostRecentMsg,
          linkReasons,
          compFootprints,
          suggestions,
          isLegacyIdentity,
        };
      })
      .sort(
        (a, b) =>
          (b.suggestions.length > 0 ? 1 : 0) - (a.suggestions.length > 0 ? 1 : 0) ||
          b.msgCount - a.msgCount,
      );
  }, [
    allProfileIds,
    profiles,
    getProfileInstagrams,
    messages,
    getDeviceProfile,
  ]);
  const profileToMacroMap = useMemo(() => {
    const map = new Map<string, typeof macroProfiles[0]>();
    for (const macro of macroProfiles) {
      for (const pid of macro.profileIds) {
        map.set(pid, macro);
      }
    }
    return map;
  }, [macroProfiles]);

  // --- Dati per la scheda Analytics ---------------------------------------
  // Erano tre useMemo scritti DENTRO le props JSX di <Analytics>: funzionavano
  // solo perché quel ramo è sempre montato, ma bastava racchiuderlo in una
  // condizione per rompere l'ordine degli hook. Inoltre ogni messaggio faceva
  // un macroProfiles.find() lineare (costo quadratico): ora si usa la mappa
  // profilo→macro già disponibile, con accesso costante.
  const ignoredProfileIds = useMemo(() => {
    const ignored = new Set<string>();
    for (const [pid, prof] of Object.entries(profiles)) {
      if (prof?.ignoredFromAnalytics) ignored.add(pid);
    }
    // Se anche un solo profilo del macro è escluso, lo è l'intero macro.
    for (const macro of macroProfiles) {
      if (macro.profileIds.some((id) => ignored.has(id))) {
        for (const id of macro.profileIds) ignored.add(id);
      }
    }
    return ignored;
  }, [profiles, macroProfiles]);

  const analyticsMessages = useMemo(
    () => messages.filter((m) => !ignoredProfileIds.has(getDeviceProfile(m))),
    [messages, ignoredProfileIds, getDeviceProfile],
  );

  const analyticsProfiles = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(profiles).filter(([pid]) => !ignoredProfileIds.has(pid)),
      ),
    [profiles, ignoredProfileIds],
  );

  const analyticsMacroProfiles = useMemo(
    () =>
      macroProfiles.filter(
        (m) => !m.profileIds.some((pid) => ignoredProfileIds.has(pid)),
      ),
    [macroProfiles, ignoredProfileIds],
  );

  const viewingMacro = useMemo(() => {
    if (!viewingMacroId) return null;
    return macroProfiles.find((m) => m.id === viewingMacroId) || null;
  }, [viewingMacroId, macroProfiles]);
  const viewingMacroStats = useMemo(() => {
    if (!viewingMacro) return null;
    const msgs = messages.filter((m) =>
      viewingMacro.profileIds.includes(getDeviceProfile(m)),
    );
    const sortedMsgs = [...msgs].sort(
      (a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0),
    );
    const oldest =
      sortedMsgs[sortedMsgs.length - 1]?.createdAt?.toDate() || null;
    const newest = sortedMsgs[0]?.createdAt?.toDate() || null;
    const hardwareSignals = new Set<string>();
    const clientMarks = new Set<string>();
    let totalSessionTime = 0;
    const ipAddresses = new Set<string>();
    const automationSignals = new Set<string>();
    const netHints = new Set<string>();
    const permissionsList = new Set<string>();
    const storageInfo = new Set<string>();
    msgs.forEach((m) => {
      const adv = m.parsedAdvanced || null;
      if (adv) {
        const gpu = adv.hardware?.gpu || adv.h?.gpu || adv.h?.g || "";
        const screen = adv.hardware?.screen || adv.h?.screen || adv.h?.s || "";
        const cpu = adv.hardware?.cores || adv.h?.cores || adv.h?.c || "";
        const mem =
          adv.hardware?.memory ||
          adv.h?.memory ||
          adv.h?.m ||
          adv.hardware?.ram ||
          adv.h?.ram ||
          "";
        const canvas =
          adv.software?.canvasSample ||
          adv.s?.canvasSample ||
          adv.s?.c ||
          "";
        const audio =
          adv.software?.audioSample ||
          adv.s?.audioSample ||
          adv.s?.a ||
          "";
        const mathSampleFlag = adv.software?.mathSample?.pi ? "disponibile" : "";
        const extraSensors =
          adv.hardware?.extraSensors || adv.h?.extraSensors || "";
        const rectsId =
          adv.software?.layoutRectsSample || adv.s?.layoutRectsSample || "";
          
        if (gpu) hardwareSignals.add(`GPU: ${gpu}`);
        if (screen) hardwareSignals.add(`Schermo: ${screen}`);
        if (cpu) hardwareSignals.add(`CPU: ${cpu} core`);
        if (mem) hardwareSignals.add(`RAM: ${mem} GB`);
        if (canvas) hardwareSignals.add(`Impronta canvas: ${canvas}`);
        if (audio) hardwareSignals.add(`Impronta audio: ${audio}`);
        if (mathSampleFlag) hardwareSignals.add(`Impronta di calcolo: ${mathSampleFlag}`);
        if (rectsId) hardwareSignals.add(`Impronta dei riquadri: ${rectsId}`);
        if (extraSensors)
          hardwareSignals.add(`Sensori: ${extraSensors}`);
        const sessionTime =
          adv.behavior?.sessionTimeSeconds ?? adv.b?.sessionTimeSeconds;
        if (typeof sessionTime === "number") totalSessionTime += sessionTime;
        const ip = adv.network?.ip || adv.n?.ip;
        if (ip) ipAddresses.add(ip);
        const netHint = adv.network?.netHint || adv.n?.netHint;
        if (netHint) netHints.add(netHint);
        const automationSignal = adv.software?.automationSignal || adv.s?.automationSignal;
        if (automationSignal) automationSignals.add(automationSignal);
        const incognito = adv.software?.incognito || adv.s?.incognito;
        if (incognito) automationSignals.add(`Navigazione privata: ${incognito}`);
        const perms = adv.software?.permissions || adv.s?.permissions;
        if (perms)
          permissionsList.add(
            `Posizione: ${perms.geolocation}, camera: ${perms.camera}, microfono: ${perms.microphone}`,
          );
        const storage = adv.software?.storage || adv.s?.storage;
        if (storage) storageInfo.add(`Archiviazione: ${storage}`);
        const tt = adv.behavior?.cmk || adv.b?.cmk || adv.b?.clientMark;
        if (tt) clientMarks.add(tt);
      }
      if (m.deviceInfo?.userAgent) {
        hardwareSignals.add(
          `Browser/Device: ${m.deviceInfo.userAgent}`
        );
      }
    });
    return {
      messages: sortedMsgs,
      oldest,
      newest,
      hardwareSignals: Array.from(hardwareSignals),
      clientMarks: Array.from(clientMarks),
      totalSessionTime,
      ipAddresses: Array.from(ipAddresses),
      netHints: Array.from(netHints),
      automationSignals: Array.from(automationSignals),
      permissionsList: Array.from(permissionsList),
      storageInfo: Array.from(storageInfo),
    };
  }, [viewingMacro, messages, getDeviceProfile]);
  const getProfileColorCacheRef = useRef(new Map<string, string>());
  const getProfileColor = (profileId: string) => {
    const cached = getProfileColorCacheRef.current.get(profileId);
    if (cached) return cached;
    const result = computeDeviceProfileColor(profileId);
    getProfileColorCacheRef.current.set(profileId, result);
    return result;
  };
  useEffect(() => {
    // 1. STATS
    getDoc(doc(db, "stats", "totali")).then((statsDoc) => {
      if (statsDoc.exists()) {
        setTotalGlobalMessages(statsDoc.data().totalMessages || null);
      }
    }).catch(err => console.error("error stats", err));
  }, []);

  useEffect(() => {
    // 2. PROFILES
    const unsubscribeProfiles = onSnapshot(collection(db, "profiles"), (profilesSnap) => {
      const pmap: Record<string, ProfileRecord> = {};
      profilesSnap.docs.forEach((doc) => {
        pmap[doc.id] = { id: doc.id, ...doc.data() } as ProfileRecord;
      });
      setProfiles(pmap);
      setProfilesLoaded(true);
    }, (error) => {
      console.error("Firestore profiles error:", error);
      // In precedenza il messaggio veniva concatenato a ogni errore, crescendo
      // senza limite ad ogni tentativo di riconnessione.
      setSnapshotsError("Non riesco a leggere i profili. Ricarica; se continua, esci e rientra.");
      setProfilesLoaded(true);
    });

    return () => unsubscribeProfiles();
  }, []);

  useEffect(() => {
    // 2.5 CAROUSEL APPROVED MESSAGES (background)
    const qCarousel = query(collection(db, "messages"), where("isValidatedForCarousel", "==", true), limit(200));
    const unsubscribeCarousel = onSnapshot(qCarousel, (snapshot) => {
      const msgs = snapshot.docs.map(leggiMessaggio);
      msgs.sort(confrontaSlide);
      setCarouselValidatedMessages(msgs);
    }, (err) => {
      console.error("Error loading carousel approved messages:", err);
    });

    return () => unsubscribeCarousel();
  }, []);

  useEffect(() => {
    // 2.6 I PUBBLICATI: chi ha l'accesso limitato non li vede.
    if (!isSuperAdmin) return;
    const q = query(collection(db, "messages"), where("publishedAt", ">", new Date(0)), orderBy("publishedAt", "desc"), limit(300));
    return onSnapshot(
      q,
      (snap) => setPubblicati(snap.docs.map(leggiMessaggio)),
      (e) => console.error("Pubblicati non letti:", e),
    );
  }, [isSuperAdmin]);

  useEffect(() => {
    // 3. MESSAGES
    //
    // La sottoscrizione dipende SOLO da quanti documenti servono. In passato
    // dipendeva anche da viewFilter / onlyPostsFilter / selectedZoneFilter e
    // da currentPage: filtri applicati interamente lato client, che quindi non
    // cambiano la query. Ogni click su un filtro o su "pagina successiva"
    // distruggeva e ricreava l'onSnapshot, riscaricando e ri-parsificando
    // (base64 + JSON) migliaia di documenti.
    // Chiedendone di piu' quelli gia' letti restano in vista.
    const q = query(
      collection(db, "messages"),
      orderBy("createdAt", "desc"),
      // Nessuna query senza limite: prima le schede Analytics/Profili e
      // l'apertura di un macro-profilo scaricavano l'INTERA collezione.
      limit(fetchLimit),
    );

    const unsubscribeMessages = onSnapshot(q, (msgsSnap) => {
      const msgs = msgsSnap.docs.map(leggiMessaggio);
      setMessages(msgs);
      setHistoryTruncated(msgs.length >= fetchLimit);
      setLoading(false);
      setSnapshotsError(null);
    }, (error) => {
      console.error("Firestore messages error:", error);
      setSnapshotsError("Non riesco a leggere i messaggi. Ricarica; se continua, esci e rientra.");
      setLoading(false);
    });

    return () => unsubscribeMessages();
  }, [fetchLimit]);

  // Il tetto di documenti cresce solo quando serve davvero (schede che
  // analizzano l'intero storico, apertura di un macro-profilo, o navigazione
  // oltre il buffer già caricato) e non torna mai indietro: così cambiare
  // scheda o pagina non provoca una nuova sottoscrizione se i dati bastano.
  useEffect(() => {
    const needsFullHistory =
      activeTab === "analytics" ||
      activeTab === "profiles" ||
      viewingMacroId !== null;
    const needed = needsFullHistory
      ? MESSAGES_HARD_CAP
      : Math.min(
          MESSAGES_HARD_CAP,
          Math.max(MESSAGES_BASE_BUFFER, pageSize * currentPage * 3),
        );
    setFetchLimit((prev) => (needed > prev ? needed : prev));
  }, [activeTab, viewingMacroId, pageSize, currentPage]);

  useEffect(() => {
    // 4. VISITS (Only when analytics is requested)
    if (activeTab === "analytics" && visits.length === 0) {
      getDocs(collection(db, "analytics_visits")).then((visitsSnap) => {
        const v: any[] = [];
        visitsSnap.docs.forEach((doc) => {
          v.push({ id: doc.id, ...doc.data() });
        });
        setVisits(v);
      }).catch(error => {
        console.error("Firestore visits error:", error);
      });
    }
  }, [activeTab, visits.length]);
  useEffect(() => {
    setCurrentPage(1);
  }, [pageSize, activeTab]);
  const processedSyncsRef = useRef<Set<string>>(new Set());
  const profilesRef = useRef(profiles);
  useEffect(() => {
    profilesRef.current = profiles;
  }, [profiles]);
  /* Auto-sync discovered instagram tags to the persistent profile records */ useEffect(() => {
    // Senza i profili già caricati, `profilesRef.current` è vuoto: il controllo
    // su removedInstagrams non troverebbe nulla e i tag rimossi a mano
    // verrebbero re-inseriti da arrayUnion. Lo snapshot dei messaggi arriva
    // spesso prima di quello dei profili, quindi la condizione era reale.
    if (!profilesLoaded) return;

    const syncInstagrams = async () => {
      const updatesByPid = new Map<string, Set<string>>();
      // Le chiavi marcate in questo giro: vengono confermate come "processate"
      // solo se la scrittura va a buon fine, altrimenti un errore di rete
      // farebbe perdere il tag per sempre (nessun nuovo tentativo).
      const pendingSyncKeys: string[] = [];
      for (const msg of messages) {
        if (msg.instagram) {
          const cleanInsta = msg.instagram
            .toLowerCase()
            .replace(/[^a-z0-9._]/g, "");
          const pid = getDeviceProfile(msg);
          if (pid === "UNKNOWN") continue;
          const syncKey = `${pid}-${cleanInsta}`;
          if (processedSyncsRef.current.has(syncKey)) continue;
          const currentProfile = profilesRef.current[pid];
          const currCustom = currentProfile?.customInstagrams || [];
          const currCustomNormalized = currCustom.map((t) =>
            t.toLowerCase().replace(/[^a-z0-9._]/g, ""),
          );
          const removedInstas = currentProfile?.removedInstagrams || [];
          /* Check if already present, or if user explicitly removed it before */ if (
            currentProfile?.instagram
              ?.toLowerCase()
              .replace(/[^a-z0-9._]/g, "") === cleanInsta ||
            currCustomNormalized.includes(cleanInsta) ||
            removedInstas.includes(cleanInsta)
          ) {
            processedSyncsRef.current.add(syncKey);
            continue;
          }
          pendingSyncKeys.push(syncKey);
          if (!updatesByPid.has(pid)) {
            updatesByPid.set(pid, new Set());
          }
          updatesByPid.get(pid)!.add(cleanInsta);
        }
      }
      if (updatesByPid.size > 0) {
        try {
          const batchOp = writeBatch(db);
          for (const [pid, tags] of Array.from(updatesByPid.entries())) {
            batchOp.set(
              doc(db, "profiles", pid),
              { customInstagrams: arrayUnion(...Array.from(tags)) },
              { merge: true },
            );
          }
          await batchOp.commit();
          for (const k of pendingSyncKeys) processedSyncsRef.current.add(k);
        } catch (e: any) {
          console.error("Batch auto-sync error:", e);
          // Nessuna chiave marcata: al prossimo snapshot si riprova.
        }
      }
    };
    const timeoutId = setTimeout(syncInstagrams, 1000);
    return () => clearTimeout(timeoutId);
    // `profiles` resta volutamente fuori dalle dipendenze (si legge via ref)
    // per non innescare un ciclo: la sincronizzazione scrive sui profili.
  }, [messages, profilesLoaded]);
  /* Removed profiles from deps to avoid infinite loops */ const handleLogout =
    () => {
      signOut(auth);
    };
  /** Fuori dal carosello, dallo strumento coi tuoi sfondi. */
  const togliDalCarosello = async (msgId: string) => {
    const scrivi = (v: boolean) => scriviRitocchi([{ id: msgId, dati: { isValidatedForCarousel: v } }]);
    if ((await scrivi(false)).falliti) return notify("Non sono riuscito a cambiare il carosello", "error");
    notify("Rimosso dal carosello", "ok", {
      label: "Annulla",
      run: async () => {
        if ((await scrivi(true)).falliti) notify("Non sono riuscito ad annullare", "error");
      },
    });
  };
  const generateMacroLogReport = (macro: any) => {
    let report = `Perché sono uniti: ${macro.name}\n`;
    report += `Codice: ${macro.id}\n`;
    report += `Creato il ${dataPiena(new Date())}\n`;
    report += `${quanti(macro.profileIds.length, "dispositivo", "dispositivi")}\n\n`;

    report += `--- MOTIVI ---\n`;
    const coppie = Object.entries(macro.linkReasons || {});
    if (coppie.length === 0) report += `Nessun dato\n`;
    for (const [edgeKey, reasons] of coppie) {
      const [pid1, pid2] = edgeKey.split("|");
      report += `${profiles[pid1]?.name || pid1} e ${profiles[pid2]?.name || pid2}\n`;
      (reasons as string[]).forEach((r) => {
        report += `  - ${r}\n`;
      });
      report += `\n`;
    }

    report += `\n--- DATI DEI DISPOSITIVI ---\n`;
    macro.profileIds.forEach((pid: string) => {
      const fp = (macro.compFootprints as any)?.[pid];
      const pname = profiles[pid]?.name || pid;
      report += `Dispositivo: ${pname} (ID: ${pid})\n`;
      if (fp) {
        report += `  clientMark:  ${fp.clientMark || "-"}\n`;
        report += `  Canvas:      ${fp.canvas || "-"}\n`;
        report += `  Audio:       ${fp.audio || "-"}\n`;
        report += `  GPU:         ${fp.gpu || "-"}\n`;
        report += `  Screen:      ${fp.screen || "-"}\n`;
        report += `  Cores:       ${fp.cores || "-"}\n`;
        report += `  Rects:       ${fp.rects || "-"}\n`;
        report += `  Math:        ${fp.math || "-"}\n`;
        report += `  UserAgent:   ${fp.userAgent || "-"}\n`;
        report += `  SEED EXACT:  ${fp.seed}\n`;
      } else {
        report += `  Nessun dato\n`;
      }
      report += `\n`;
    });

    return report;
  };

  const handleCopyMacroLog = async (macro: any) => {
    try {
      await navigator.clipboard.writeText(generateMacroLogReport(macro));
      notify("Copiato", "ok");
    } catch (err) {
      console.error("Failed to copy log", err);
      notify("Il browser non mi lascia copiare. Usa «Scarica».", "error");
    }
  };

  const handleDownloadMacroLog = (macro: any) => {
    const blob = new Blob([generateMacroLogReport(macro)], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `report_gruppo_${macro.id}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /*
   * I messaggi della pagina Messaggi: i piu' recenti, piu' gli scelti e i
   * pubblicati di qualunque eta' (che altrimenti sparirebbero con gli anni) e
   * quello aperto da un collegamento.
   */
  const tuttiMessaggi = useMemo(() => {
    const per = new Map<string, any>();
    for (const m of [...extra, ...pubblicati, ...carouselValidatedMessages, ...messages]) per.set(m.id, m);
    return [...per.values()];
  }, [messages, carouselValidatedMessages, pubblicati, extra]);
  const cercaMessaggio = useCallback(
    async (id: string) => {
      try {
        const d = await getDoc(doc(db, "messages", id));
        if (d.exists()) return setExtra((e) => [...e, leggiMessaggio(d)]);
      } catch (e) {
        console.error(e);
      }
      notify("Questo messaggio non c'è più.", "info");
    },
    [notify],
  );
  const unreadCount = useMemo(
    () => messages.reduce((n, m) => n + (statoDi(m) === "nuovo" ? 1 : 0), 0),
    [messages],
  );
  /** Chi ha mandato un messaggio, per quanto se ne sa. */
  const chiE = (msg: any): ChiE => {
    const profilo = getDeviceProfile(msg);
    const macro = profileToMacroMap.get(profilo);
    const nome =
      macro?.name && macro.name !== NON_IDENTIFICATO
        ? macro.name
        : profiles[profilo]?.name || (msg.profileGroupId ? "Gruppo manuale" : null);
    return {
      nome,
      profilo,
      instagram: isSuperAdmin
        ? macro
          ? macro.instagrams
          : getProfileInstagrams(profilo).tags
        : msg.instagram
          ? [msg.instagram]
          : [],
      alias: profiles[profilo]?.possibleAliases ?? [],
    };
  };
  const apriProfilo = (pid: string) => {
    const macro = profileToMacroMap.get(pid);
    if (macro) setViewingMacroId(macro.id);
    else setEditingProfileId(pid);
  };

  /*
   * Le proposte di unione, una volta sola.
   *
   * «A potrebbe essere B» stava sulla scheda di A e su quella di B: quattro
   * riquadri per due decisioni, e il contatore diceva tre. Ora la decisione
   * sta sul profilo con piu' messaggi, che e' quello che resta; l'altro ha un
   * rimando. Vale solo se la proposta c'e' da tutti e due i lati: se uno ha
   * gia' risposto «non e' lei», la risposta e' data.
   */
  const proposte = useMemo(() => {
    const posto = new Map(macroProfiles.map((m, i) => [m.id, i]));
    const mie = new Map<string, (typeof macroProfiles)[number]["suggestions"]>();
    const altrove = new Map<string, { id: string; name: string }[]>();
    let decisioni = 0;
    macroProfiles.forEach((m, i) => {
      for (const sug of m.suggestions) {
        const j = posto.get(sug.macroId);
        const altro = j === undefined ? undefined : macroProfiles[j];
        if (!altro || !altro.suggestions.some((x) => x.macroId === m.id)) continue;
        const qui = m.msgCount !== altro.msgCount ? m.msgCount > altro.msgCount : i < j!;
        if (qui) {
          mie.set(m.id, [...(mie.get(m.id) ?? []), sug]);
          decisioni++;
        } else altrove.set(m.id, [...(altrove.get(m.id) ?? []), { id: altro.id, name: altro.name }]);
      }
    });
    return { mie, altrove, decisioni };
  }, [macroProfiles]);
  /** Porta alla scheda che chiede la decisione, anche se e' in un'altra pagina. */
  const vaiAProposta = (id: string) => {
    const i = macroProfiles.findIndex((m) => m.id === id);
    if (i < 0) return;
    setCurrentPage(Math.floor(i / pageSize) + 1);
    setTimeout(() => {
      const el = document.getElementById(`ac-prof-${id}`);
      el?.scrollIntoView({ block: "center", behavior: "smooth" });
      el?.querySelector<HTMLElement>("[data-proposta]")?.focus({ preventScroll: true });
    }, 60);
  };
  const totalPagesProf = Math.ceil(macroProfiles.length / pageSize) || 1;
  const safePageProf = Math.min(currentPage, totalPagesProf);
  const paginatedProfiles = macroProfiles.slice(
    (safePageProf - 1) * pageSize,
    safePageProf * pageSize,
  );
  useEffect(() => {
    const isAnyModalOpen =
      showMergeModal.isOpen ||
      !!editingProfileId ||
      !!viewingMacroId;

    if (isAnyModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [
    showMergeModal.isOpen,
    editingProfileId,
    viewingMacroId,
  ]);

  /**
   * Esc chiude il livello modale più esterno. Nessuna finestra era chiudibile
   * da tastiera: l'unico modo era centrare il pulsante di chiusura.
   */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (showMergeModal.isOpen) {
        setShowMergeModal({ isOpen: false, sourceMacroId: null });
        setMergeSelectedProfiles([]);
        setMergeSearchQuery("");
        return;
      }
      if (editingProfileId) return setEditingProfileId(null);
      if (viewingMacroId) return setViewingMacroId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    showMergeModal.isOpen,
    editingProfileId,
    viewingMacroId,
  ]);

  const vaiAPagina = (n: number) => {
    setCurrentPage(n);
    window.scrollTo(0, 0);
  };
  const classePagina =
    "h-11 md:h-9 px-2 sm:px-4 flex-1 sm:flex-none text-[13px] font-semibold rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed";
  /*
   * Il piede della lista: sta dentro la sua colonna, non al centro della
   * finestra, e porta anche «per pagina», che riguarda le pagine e non i
   * filtri. Compare finche' c'e' qualcosa da sfogliare: con 200 per pagina
   * le pagine diventano una, ma il modo di tornare a 20 deve restare.
   */
  const paginazione = !loading && macroProfiles.length > 20 && (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
      <select
        value={pageSize}
        onChange={(e) => {
          setPageSize(Number(e.target.value));
          setCurrentPage(1);
        }}
        aria-label="Profili per pagina"
        className="hidden sm:block h-9 px-3 rounded-lg text-[13px] font-semibold border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 outline-none"
      >
        {[20, 50, 100, 200].map((n) => (
          <option key={n} value={n}>
            {n} per pagina
          </option>
        ))}
      </select>
      {totalPagesProf > 1 && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-4 w-full sm:w-auto">
          <button onClick={() => vaiAPagina(safePageProf - 1)} disabled={safePageProf === 1} className={classePagina}>
            Pagina precedente
          </button>
          <span className="order-first sm:order-none w-full sm:w-auto py-2 text-center text-[13px] font-semibold tabular-nums text-gray-600 dark:text-gray-400">
            Pagina {safePageProf} di {totalPagesProf}
          </span>
          <button onClick={() => vaiAPagina(safePageProf + 1)} disabled={safePageProf >= totalPagesProf} className={classePagina}>
            Pagina successiva
          </button>
        </div>
      )}
    </div>
  );

  return (
    <DashboardNuova>
    <FornitoreStrumenti value={strumenti}>
    <MotionConfig reducedMotion="user">
    <div
      /*
        `overflow-x-clip` e non `hidden`.
        Sembra la stessa cosa e non lo e': `hidden` crea un contenitore
        di scorrimento, e un contenitore di scorrimento diventa il
        riferimento per tutto cio' che sta dentro ed e' «appiccicato».
        Siccome a scorrere e' la finestra e non questo riquadro, gli
        elementi appiccicati non si muovevano mai rispetto al loro
        riferimento — cioe' non si appiccicavano affatto. `clip` taglia
        quello che sborda senza creare lo scorrimento, ed e' l'unico modo
        per avere tutte e due le cose.
      */
      className="ac-next min-h-[100dvh] overflow-x-clip px-4 pb-4 md:px-8 md:pb-12 transition-colors duration-150 bg-gray-50 dark:bg-gray-900"
    >

      <div className="w-full max-w-[1600px] mx-auto">

        <NextHeader
          activeTab={activeTab}
          onTab={cambiaScheda}
          unreadCount={unreadCount}
          isSuperAdmin={isSuperAdmin}
          email={auth.currentUser?.email}
          totalMessages={totalGlobalMessages}
          isDarkMode={isDarkMode}
          onToggleTheme={() => setIsDarkMode(!isDarkMode)}
          onLogout={handleLogout}
          logo={<Logo className="h-6 w-[80px] [&_img]:object-left" />}
        />
        {activeTab === "analytics" && (
          <>
            {/* Sul telefono la navigazione sta in fondo, piccola: senza
                questo titolo la pagina cominciava a meta' di un grafico e
                niente diceva dove fossi. C'era su Messaggi e Profili e non
                qui — un'incoerenza, non una scelta. */}
            <TestataPagina titolo={PAGINE.analytics} />
          <Suspense fallback={<TabLoading />}>
            <Analytics
              messages={analyticsMessages}
              profiles={analyticsProfiles}
              macroProfiles={analyticsMacroProfiles}
              visits={visits}
            />
          </Suspense>
          </>
        )}
        {(activeTab === "carousel" || activeTab === "story_template") && (
          <div className="mb-4 flex items-center gap-2">
            <button type="button" onClick={() => cambiaScheda("studio")} aria-label="Torna allo Studio" title="Torna allo Studio" className={`${SOLO_ICONA} -ml-2`}>
              <IcFreccia className="w-5 h-5 rotate-180" />
            </button>
            <TitoloPagina className="min-w-0">{STRUMENTI_STUDIO[activeTab]}</TitoloPagina>
          </div>
        )}
        {activeTab === "story_template" && (
          <Suspense fallback={<TabLoading />}>
            <StoryTemplateConfig />
          </Suspense>
        )}
        {studioAperto && (
          <div className={activeTab === "studio" ? "block" : "hidden"}>
            <Suspense fallback={<TabLoading />}>
              <Studio
                messaggi={tuttiMessaggi}
                caricamento={(loading || !profilesLoaded) && !snapshotsError}
                chiSono={auth.currentUser?.email ?? ""}
                dove={doveStudio}
                onVai={vaiNelloStudio}
                onMessaggi={(id) => {
                  cambiaScheda("messages");
                  if (id) setTimeout(() => (window.location.hash = `messages/${encodeURIComponent(id)}`), 0);
                }}
                onStrumento={cambiaScheda}
                onCerca={cercaMessaggio}
              />
            </Suspense>
          </div>
        )}
        {activeTab === "settings" && (
          <Suspense fallback={<TabLoading />}>
            <AppSettings isSuperAdmin={isSuperAdmin} />
          </Suspense>
        )}
        {activeTab === "carousel" && (
          <Suspense fallback={<TabLoading />}>
            <CarouselTemplateConfig
              variant="next"
              validatedMessages={carouselValidatedMessages}
              onUnvalidateMessage={togliDalCarosello}
            />
          </Suspense>
        )}
        {/* Resta montata: tornando dallo Studio si ritrova il punto in cui si era. */}
        <div className={activeTab === "messages" ? "block" : "hidden"}>
          <Messaggi
            messaggi={tuttiMessaggi}
            attiva={activeTab === "messages"}
            completo={isSuperAdmin}
            chiSono={auth.currentUser?.email ?? ""}
            caricamento={(loading || !profilesLoaded) && !snapshotsError}
            blocco={isStuckLoading ? <BloccoInCaricamento errore={null} /> : null}
            errore={!!snapshotsError && messages.length === 0}
            letti={historyTruncated && fetchLimit < MESSAGES_HARD_CAP ? messages.length : null}
            onAltri={() => setFetchLimit((n) => Math.min(MESSAGES_HARD_CAP, n * 4))}
            onCerca={cercaMessaggio}
            chiE={chiE}
            onProfilo={apriProfilo}
            onStoria={(m) => apriStudio(`${statoDi(m) === "pubblicato" ? "risultati" : "storia"}/${encodeURIComponent(m.id)}`)}
            onCarosello={(a) => apriStudio(`carosello/${encodeURIComponent(a || "-")}`)}
          />
        </div>
        <div className={`flex flex-col gap-6 w-full max-w-[1600px] mx-auto ${activeTab === "profiles" ? "flex" : "hidden"}`}>

            {loading || !profilesLoaded ? (
              <div className="flex flex-col items-center justify-center py-16 gap-4">
                <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                {(isStuckLoading || snapshotsError) && (
                  <BloccoInCaricamento errore={snapshotsError} />
                )}
              </div>
            ) : macroProfiles.length === 0 ? (
              snapshotsError ? (
                <StatoVuoto
                  scena="errore"
                  titolo="Non riesco a leggere i profili"
                  azione={{ testo: "Ricarica", onClick: () => window.location.reload() }}
                >
                  Ricarica la pagina. Se continua, esci e rientra.
                </StatoVuoto>
              ) : (
                <>
                  <TestataPagina titolo={PAGINE.profiles} className="-mb-2" />
                  <StatoVuoto scena="profili" titolo="Nessun profilo">
                    Compaiono qui quando arrivano i messaggi.
                  </StatoVuoto>
                </>
              )
            ) : (
              <>
              {/* La schermata non aveva un titolo: si apriva direttamente su
                  "Da verificare", cioe' su un sottotitolo. Su telefono, dove
                  la navigazione sta in fondo, non c'era nulla che dicesse in
                  che sezione ci si trova. */}
              <TestataPagina titolo={PAGINE.profiles} className="-mb-2" />
              {proposte.decisioni > 0 && (
                <div className="flex items-center gap-2 mb-1">
         <h2 className="shrink-0 text-[12px] font-semibold text-gray-600 dark:text-gray-300">
                    Da verificare
                  </h2>
                  <span className="tabular-nums text-nota font-semibold bg-indigo-600 text-su-accento shrink-0 min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full">
                    {proposte.decisioni}
                  </span>
                  <span className="text-[12px] text-gray-600 dark:text-gray-400">
                    forse sono la stessa persona
                  </span>
                </div>
              )}
              {/* Colonne invece di griglia.
                  Le schede profilo hanno altezze molto diverse — chi ha due
                  suggerimenti e' alto il doppio di chi non ne ha — e in una
                  griglia a righe ogni riga si allinea alla piu' alta: sotto
                  le schede corte restava un buco alto centinaia di pixel.
                  Con le colonne ognuna scorre per conto suo e il buco non
                  esiste. L'ordine resta leggibile perche' non c'e' un ordine
                  di priorita' fra i profili: si guardano tutti. */}
              <div className="columns-1 md:columns-2 lg:columns-3 gap-6 [&>*]:mb-6 [&>*]:break-inside-avoid">

                {paginatedProfiles.map((macro) => {
                  const profileColor = getProfileColor(macro.profileIds[0]);
                  return (
                    <div
                      key={macro.id}
                      id={`ac-prof-${macro.id}`}
                      className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 hover:shadow-md shadow-sm relative overflow-hidden flex flex-col group"
                      onClick={() => setViewingMacroId(macro.id)}
                    >


                      <div
                        className="flex items-start gap-3 mb-4 relative z-20"
                      >

                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 font-bold text-[13px]"
                          style={{ backgroundColor: profileColor }}
                          aria-hidden="true"
                        >
                          {getProfileInitials(macro.name) ?? (
                            <IcProfilo className="w-5 h-5" />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">

                          <h3
                            className="font-bold text-gray-900 dark:text-gray-100 text-[19px] break-words whitespace-pre-wrap relative z-20"
                            title={macro.name}
                          >

                            <button type="button" className="text-left rounded-md">
                              {macro.name}
                            </button>
                          </h3>
                          <div className="mt-1 text-[12px] tabular-nums text-gray-600 dark:text-gray-400">
                            {macro.msgCount === 0 ? "Nessun messaggio" : quanti(macro.msgCount, "messaggio", "messaggi")}
                            {macro.mostRecentMsg?.createdAt && ` · ultimo ${dataBreve(macro.mostRecentMsg.createdAt)}`}
                          </div>
                          {/* Un profilo ricostruito da un seed hardware (dati
                              storici, prima dei token) può aggregare persone
                              diverse con lo stesso modello di telefono: va
                              detto, non presentato come identità certa. */}
                          {macro.isLegacyIdentity && (
                            <div
                              className="mt-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-nota font-semibold"
                              title="Ricostruito da dati vecchi: potrebbe unire persone diverse con lo stesso modello di telefono."
                            >
                              <IcIncerta className="w-4 h-4" /> Identità incerta
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Suggerimenti di unione: segnali deboli (hardware, IP,
                          install id) che NON uniscono da soli, proposti
                          all'operatore invece di essere applicati in silenzio. */}
                      {proposte.altrove.has(macro.id) && (
                        <p className="mb-4 text-[12px] leading-snug text-gray-600 dark:text-gray-400">
                          Potrebbe essere la stessa persona di{" "}
                          {proposte.altrove.get(macro.id)!.map((a, i) => (
                            <span key={a.id}>
                              {i > 0 && ", "}
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  vaiAProposta(a.id);
                                }}
                                className="relative after:absolute after:-inset-3.5 font-semibold text-indigo-700 dark:text-indigo-300 underline underline-offset-2"
                              >
                                {a.name}
                              </button>
                            </span>
                          ))}
                        </p>
                      )}
                      {proposte.mie.has(macro.id) && (
                        <div
                          className="mb-4 space-y-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {proposte.mie.get(macro.id)!.slice(0, 3).map((sug) => {
                            const other = macroProfiles.find((x) => x.id === sug.macroId);
                            if (!other) return null;
                            return (
                              <div
                                key={sug.macroId}
                                className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-900/25 border border-indigo-200 dark:border-indigo-800"
                              >
                                <div className="flex items-start justify-between gap-2 text-[12px] text-gray-800 dark:text-gray-200 leading-snug">
                                  <span className="min-w-0 text-pretty">
                                    Potrebbe essere la stessa persona di{" "}
                                    <strong className="font-bold">{other.name}</strong>
                                  </span>
                                  <span className="shrink-0 text-nota font-semibold text-indigo-700 dark:text-indigo-300 bg-white dark:bg-gray-900 border border-indigo-200 dark:border-indigo-800 px-2 rounded-full align-middle leading-5 inline-block">
                                    {Math.round(sug.confidence * 100)}%
                                  </span>
                                </div>
                                <div
                                  className="text-[12px] text-gray-600 dark:text-gray-400 mt-1"
                                  title={sug.reasons.join(" · ")}
                                >
                                  {sug.reasons.slice(0, 2).join(" · ")}
                                </div>
                                <div className="flex flex-wrap items-center gap-2 mt-3">
                                  <button
                                    data-proposta
                                    onClick={() => handleAcceptSuggestion(macro.id, sug.macroId)}
                                    className="h-11 md:h-9 px-3 max-[359px]:px-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-su-accento text-[13px] font-semibold transition-colors"
                                  >
                                    Unisci
                                  </button>
                                  <button
                                    onClick={() => setViewingMacroId(sug.macroId)}
                                    className="h-11 md:h-9 px-3 max-[359px]:px-2 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 text-[13px] font-semibold text-gray-700 dark:text-gray-300 hover:border-gray-300"
                                  >
                                    Confronta
                                  </button>
                                  <button
                                    onClick={() =>
                                      handleDismissSuggestion(macro.id, sug.dismissKey, other.name)
                                    }
                                    className="h-11 md:h-9 px-3 max-[359px]:px-2 rounded-lg text-[13px] font-semibold text-gray-600 dark:text-gray-400 hover:bg-white dark:hover:bg-gray-800"
                                  >
                                    Non è lei
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      <div className="space-y-4">

                        {/* I possibili alias: la sezione compare solo se ce
                            n'e' almeno uno. Prima c'era sempre, con scritto
                            "Nessuno" in corsivo: un'intestazione, uno spazio e
                            una riga per dire che non c'e' niente da vedere,
                            su ogni scheda. */}
                        {macro.possibleAliases.length > 0 && (
                          <Gruppetto Icona={IcIncerta} titolo="Possibili alias">
                            {macro.possibleAliases.map((s) => (
                              <span
                                key={s}
                                className="h-7 inline-flex items-center px-2 bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg text-nota font-semibold"
                              >
                                {s}
                              </span>
                            ))}
                          </Gruppetto>
                        )}
                        {macro.instagrams.length > 0 && (
                          <Gruppetto Icona={IcInstagram} titolo="Instagram">
                            {macro.instagrams.map((i) => (
                              <span
                                key={i}
                                className="h-7 inline-flex items-center px-2 bg-purple-50 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-100 dark:border-purple-800 rounded-lg text-nota font-semibold"
                              >
                                @{i}
                              </span>
                            ))}
                          </Gruppetto>
                        )}
                        <div className="text-[13px]" onClick={(e) => e.stopPropagation()}>
                          <details className="group border-t border-gray-200 dark:border-gray-700">
                            <summary className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 cursor-pointer list-none flex items-center justify-between gap-2 min-h-11">
                              {quanti(macro.profileIds.length, "dispositivo", "dispositivi")}
                              <IcApri className="w-4 h-4 group-open:rotate-180 transition-transform" />
                            </summary>
                            <ul className="mb-3">
                              {macro.profileIds.map((pid: string) => {
                                const escluso = !!profiles[pid]?.ignoredFromAnalytics;
                                const isolato = profiles[pid]?.excludeFromAutoGrouping || profiles[pid]?.linkedToProfileId;
                                const suoi = messages.filter((m) => getDeviceProfile(m) === pid && m.lookingFor && !m.isArchived);
                                const tasto =
                                  "min-h-11 md:min-h-9 text-[12px] font-semibold text-gray-700 dark:text-gray-300 hover:underline underline-offset-2";
                                return (
                                  <li key={pid} className="py-3 border-t border-gray-200 dark:border-gray-700">
                                    <div className="font-semibold text-gray-900 dark:text-gray-100 break-words">
                                      {profiles[pid]?.name || SENZA_NOME}
                                    </div>
                                    <div className="mt-1 text-[12px] font-mono break-all text-gray-600 dark:text-gray-400">{pid}</div>
                                    {suoi.length > 0 && (
                                      <ul className="mt-2 space-y-1 text-[12px] text-gray-600 dark:text-gray-400">
                                        {suoi.slice(0, 3).map((m) => (
                                          <li key={m.id} className="line-clamp-2 break-words">«{m.lookingFor}»</li>
                                        ))}
                                        {suoi.length > 3 && <li>e {quanti(suoi.length - 3, "altro", "altri")}</li>}
                                      </ul>
                                    )}
                                    <div className="mt-1 flex flex-wrap items-center gap-x-4">
                                      <button onClick={() => setEditingProfileId(pid)} className={tasto}>
                                        Modifica
                                      </button>
                                      {macro.profileIds.length > 1 && (
                                        <>
                                          <button onClick={() => handleToggleIgnoreAnalytics(pid, profiles[pid]?.ignoredFromAnalytics)} className={tasto}>
                                            {escluso ? "Riammetti nelle statistiche" : "Escludi dalle statistiche"}
                                          </button>
                                          <button onClick={() => handleScollega(pid)} className={`${tasto} !text-red-700 dark:!text-red-400`}>
                                            Scollega
                                          </button>
                                        </>
                                      )}
                                      {macro.profileIds.length === 1 && isolato && (
                                        <button onClick={() => handleRiabilitaAutoGroup(pid)} className={tasto}>
                                          Raggruppa in automatico
                                        </button>
                                      )}
                                    </div>
                                  </li>
                                );
                              })}
                            </ul>
                          </details>
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              onClick={() => setShowMergeModal({ isOpen: true, sourceMacroId: macro.id })}
                              className={TASTO_SCHEDA}
                            >
                              Unisci…
                            </button>
                            <button onClick={() => handleToggleMacroIgnoreAnalytics(macro.id)} className={TASTO_SCHEDA}>
                              {macro.profileIds.some((pid: string) => profiles[pid]?.ignoredFromAnalytics)
                                ? "Riammetti nelle statistiche"
                                : "Escludi dalle statistiche"}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              {activeTab === "profiles" && paginazione}
              </>
            )}
          </div>

      </div>
      {isSuperAdmin && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 flex bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          {(
            [
              ["messages", PAGINE.messages, IcMessaggi],
              ["studio", PAGINE.studio, IcModello],
              ["profiles", PAGINE.profiles, IcProfilo],
              ["analytics", PAGINE.analytics, IcStatistiche],
              ["settings", PAGINE.settings, IcConfigurazione],
            ] as const
          ).map(([tab, label, Icon]) => {
            const qui = activeTab === tab || (tab === "studio" && nelloStudio(activeTab));
            return (
            <button
              key={tab}
              onClick={() => cambiaScheda(tab)}
              aria-current={qui ? "page" : undefined}
              // Larghe quanto la parola, non tutte uguali: «Impostazioni» e
              // «Studio» non chiedono lo stesso posto.
              className={`grow py-2 flex flex-col items-center gap-1 ${
                qui
                  ? "text-indigo-700 dark:text-indigo-400"
                  : "text-gray-600 dark:text-gray-400"
              }`}
            >
              <span className="relative">
                <Icon className="w-5 h-5" />
                {tab === "messages" && unreadCount > 0 && (
                  <span className="absolute -top-1 left-3 min-w-4 h-4 px-1 rounded-full bg-indigo-600 text-su-accento text-[11px] leading-4 font-semibold tabular-nums text-center">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </span>
              <span
                className="text-nota max-[359px]:text-[11px] max-[359px]:tracking-tight font-semibold"
              >
                {label}
              </span>
            </button>
            );
          })}
        </nav>
      )}
      {/* Lo spazio sotto all'ultimo contenuto.
          Era 64 pixel, cioe' esattamente l'altezza della barra: l'ultima
          riga finiva appoggiata al bordo superiore della barra, e
          sembrava tagliata a meta' invece che finita. Con un po' d'aria
          in piu' si vede che il contenuto e' finito. */}
      <div className="md:hidden h-24" />
      <AnimatePresence>
      {showMergeModal.isOpen &&
        (() => {
          const nomeProfiloDestinazione =
            macroProfiles.find((m) => m.id === showMergeModal.sourceMacroId)
              ?.name || "questo profilo";
          const chiudiUnione = () => {
            setShowMergeModal({ isOpen: false, sourceMacroId: null });
            setMergeSearchQuery("");
            setMergeSelectedProfiles([]);
          };
          return (
        <Finestra
          nome="Unisci altri profili"
          onChiudi={chiudiUnione}
          sfondo="fixed inset-0 bg-gray-900/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 z-[999]"
          className="bg-white dark:bg-gray-800 rounded-t-2xl sm:rounded-2xl p-6 max-w-lg w-full shadow-xl border border-gray-200 dark:border-gray-700 relative max-h-[80vh] flex flex-col"
        >

            <h2 className="text-[19px] leading-tight font-bold text-gray-900 dark:text-gray-50">
              Unisci altri profili a «{nomeProfiloDestinazione}»
            </h2>
            <p className="text-[13px] leading-relaxed text-gray-600 dark:text-gray-300 mt-2 mb-4">
              Quelli che scegli diventano dispositivi di questo profilo, che
              tiene il suo nome.
            </p>
            <div className="mb-4">

              <input
                type="text"
                data-fuoco
                aria-label="Cerca un profilo"
                placeholder="Cerca per nome…"
                value={mergeSearchQuery}
                onChange={(e) => setMergeSearchQuery(e.target.value)}
                className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-600 outline-none px-3 rounded-lg focus:border-indigo-600 transition-colors text-[13px] text-gray-900 dark:text-gray-100"
              />
            </div>
            <div className="flex-1 overflow-y-auto mb-6 space-y-2 hide-scrollbar">

              {(() => {
                const filtered = macroProfiles
                  .filter((m) => m.id !== showMergeModal.sourceMacroId)
                  .filter((m) => {
                    if (!mergeSearchQuery.trim()) return true;
                    const query = mergeSearchQuery.toLowerCase();
                    return (
                      (m.name && m.name.toLowerCase().includes(query)) ||
                      m.id.toLowerCase().includes(query)
                    );
                  });
                if (filtered.length === 0) {
                  return (
                    <div className="text-center py-8 text-gray-600 dark:text-gray-400 font-medium">
                      Nessun profilo
                    </div>
                  );
                }
                const maxResults = 50;
                const truncated = filtered.slice(0, maxResults);
                const hasMore = filtered.length > maxResults;
                return (
                  <>

                    <div className="flex items-center gap-4 mb-1">

                      <button
                        onClick={() =>
                          setMergeSelectedProfiles(filtered.map((x) => x.id))
                        }
            className="min-h-11 md:min-h-9 px-1 text-[13px] font-semibold text-indigo-700 dark:text-indigo-400 hover:underline"
                      >

                        Tutti
                      </button>
                      <button
                        onClick={() => setMergeSelectedProfiles([])}
            className="min-h-11 md:min-h-9 px-1 text-[13px] font-semibold text-indigo-700 dark:text-indigo-400 hover:underline"
                      >

                        Nessuno
                      </button>
                    </div>
                    {truncated.map((macro) => {
                      const isSelected = mergeSelectedProfiles.includes(
                        macro.id,
                      );
                      return (
                        <button
                          key={macro.id}
                          onClick={() => {
                            setMergeSelectedProfiles((prev) =>
                              prev.includes(macro.id)
                                ? prev.filter((x) => x !== macro.id)
                                : [...prev, macro.id],
                            );
                          }}
                          className={`w-full text-left p-3 rounded-xl transition-colors group flex items-center gap-3 border ${isSelected ? "bg-indigo-50 dark:bg-indigo-900/40 border-indigo-600" : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700"}`}
                        >

                          <div
                            className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${isSelected ? "bg-indigo-500 border-indigo-500 text-su-accento" : "border-gray-400 bg-white dark:bg-gray-800 group-hover:border-indigo-400"}`}
                          >

                            {isSelected && (
                              <IcSpunta className="w-4 h-4" />
                            )}
                          </div>
                          <div
                            className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 font-bold text-[13px]"
                            style={{
                              backgroundColor: getProfileColor(
                                macro.profileIds[0],
                              ),
                            }}
                          >
                            {getProfileInitials(macro.name) ?? <IcProfilo className="w-5 h-5" />}
                          </div>
                          <div className="min-w-0 flex-1">

                            <h4 className="font-bold text-gray-900 dark:text-gray-100 break-words whitespace-pre-wrap">
                              {macro.name}
                            </h4>
              <div className="text-[12px] text-gray-600 dark:text-gray-400 mt-1">

                              {quanti(macro.profileIds.length, "dispositivo", "dispositivi")} · {quanti(macro.msgCount, "messaggio", "messaggi")}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                    {hasMore && (
           <div className="text-center py-3 text-[12px] font-semibold text-gray-600 dark:text-gray-400 mt-2 border-t py-4">

                        E altri {filtered.length - maxResults}: cercali per nome
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
            <div className="flex justify-between items-center pt-4 border-t border-gray-100 dark:border-gray-700 gap-3">

              <button
                onClick={() => {
                  setShowMergeModal({ isOpen: false, sourceMacroId: null });
                  setMergeSearchQuery("");
                  setMergeSelectedProfiles([]);
                }}
                className="px-4 h-11 md:h-9 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200 font-semibold text-[13px] rounded-lg transition-colors"
              >

                Annulla
              </button>
              <button
                onClick={confirmMergeMacro}
                disabled={mergeSelectedProfiles.length === 0}
                className="flex-1 h-11 md:h-9 bg-indigo-600 hover:bg-indigo-700 text-su-accento font-semibold text-[13px] rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >

                {mergeSelectedProfiles.length === 0
                  ? "Scegli almeno un profilo"
                  : `Unisci ${quanti(mergeSelectedProfiles.length, "profilo", "profili")}`}
              </button>
            </div>
          </Finestra>
          );
        })()}
      </AnimatePresence>
      <AnimatePresence>
      {editingProfileId && (
        <Finestra
          nome="Modifica dispositivo"
          onChiudi={() => setEditingProfileId(null)}
          sfondo="fixed inset-0 bg-gray-900/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 z-[1100]"
          className="bg-white dark:bg-gray-800 rounded-t-2xl sm:rounded-2xl p-6 max-w-lg w-full shadow-xl border border-gray-200 dark:border-gray-700 relative"
        >

            <h2 className="text-[19px] leading-tight font-bold text-gray-900 dark:text-gray-50">
              Modifica dispositivo
            </h2>
            <p className="mt-2 mb-6 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">
              Il nome compare accanto a tutti i messaggi mandati da questo
              dispositivo.
            </p>
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                saveProfile();
              }}
            >

              <div>

                <label className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">
                  Nome
                </label>
                <input
                  type="text"
                  value={profileNameInput}
                  onChange={(e) => setProfileNameInput(e.target.value)}
                  autoFocus
                  placeholder="Ragazzo coi capelli ricci"
                  className="w-full h-10 px-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:border-indigo-600 transition-colors text-[13px] text-gray-900 dark:text-gray-100"
                />
                <span className="block mt-2 text-[12px] text-gray-600 dark:text-gray-400">
                  Codice:{" "}
                  <span className="font-mono">{editingProfileId}</span>
                </span>
              </div>
              <div>

                <label className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">
                  Possibili alias
                </label>
                <input
                  type="text"
                  value={profilePossibleAliasesInput}
                  onChange={(e) => setProfilePossibleAliasesInput(e.target.value)}
                  placeholder="Mario Rossi, Luigi Bianchi"
                  className="w-full h-10 px-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:border-indigo-600 transition-colors text-[13px] text-gray-900 dark:text-gray-100"
                />
                <span className="block mt-2 text-[12px] text-gray-600 dark:text-gray-400">
                  Separati da virgola. Sono nomi non ancora confermati.
                </span>
              </div>
              <div>

                <label className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">
                  Instagram
                </label>
                <input
                  type="text"
                  value={profileCustomInstagramsInput}
                  onChange={(e) =>
                    setProfileCustomInstagramsInput(e.target.value)
                  }
                  placeholder="mario.rossi, luigi99"
                  className="w-full h-10 px-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:border-indigo-600 transition-colors text-[13px] text-gray-900 dark:text-gray-100"
                />
                <span className="block mt-2 text-[12px] text-gray-600 dark:text-gray-400">
                  Separati da virgola, senza @. Si aggiungono a quelli scritti
                  dalla persona.
                </span>
              </div>
              <div className="pt-4 flex gap-3">

                <button
                  type="button"
                  onClick={() => setEditingProfileId(null)}
                  className="flex-1 h-11 md:h-9 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-200 font-semibold text-[13px] rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >

                  Annulla
                </button>
                <button
                  type="submit"
                  className="flex-1 h-11 md:h-9 bg-indigo-600 text-su-accento font-semibold text-[13px] rounded-lg hover:bg-indigo-700 transition-colors"
                >

                  Salva
                </button>
              </div>
            </form>
          </Finestra>
      )}
      </AnimatePresence>
      <AnimatePresence>
      {viewingMacroId && viewingMacro && viewingMacroStats && (
        <SchedaProfilo
          macro={viewingMacro}
          dati={viewingMacroStats}
          profili={profiles}
          vista={macroModalTab}
          onVista={setMacroModalTab}
          colore={getProfileColor}
          iniziali={getProfileInitials}
          dispositivoDelMessaggio={getDeviceProfile}
          onModifica={(pid) => {
            setEditingProfileId(pid);
            setViewingMacroId(null);
          }}
          onCopia={() => handleCopyMacroLog(viewingMacro)}
          onScarica={() => handleDownloadMacroLog(viewingMacro)}
          onChiudi={() => setViewingMacroId(null)}
        />
      )}
      </AnimatePresence>


      {/* Notifiche non bloccanti (sostituiscono gli alert).

          Salgono quando c'e' la barra di selezione: erano entrambe ancorate
          in basso e si sovrapponevano proprio nel momento in cui servono di
          piu', cioe' subito dopo un'azione di massa — quando la notifica
          porta "Annulla". */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 z-[3000] flex flex-col items-center gap-2 w-[min(92vw,28rem)] pointer-events-none bottom-20`}
        role="status"
        aria-live="polite"
      >
        <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout="position"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0, transition: ENTRA }}
            exit={{ opacity: 0, y: 8, pointerEvents: "none", transition: ESCE }}
            className={`pointer-events-auto w-full flex items-start gap-3 px-4 py-3 rounded-xl shadow-lg border text-[13px] font-semibold ${
              t.kind === "ok"
                ? "bg-emerald-50 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
                : t.kind === "error"
                  ? "bg-red-50 dark:bg-red-950 border-red-300 dark:border-red-800 text-red-900 dark:text-red-100"
                  : "bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-gray-100"
            }`}
          >
            <span className="flex-1 break-words">{t.text}</span>
            {t.undo && (
              <button
                onClick={() => {
                  t.undo!.run();
                  dismissToast(t.id);
                }}
                className="shrink-0 h-11 md:h-7 px-3 -my-3 md:-my-1 rounded-lg md:bg-black/10 md:dark:bg-white/15 md:hover:bg-black/20 md:dark:hover:bg-white/25 underline md:no-underline underline-offset-4 text-[13px] font-bold"
              >
                {t.undo.label}
              </button>
            )}
            <button
              onClick={() => dismissToast(t.id)}
              aria-label="Chiudi notifica"
              className="shrink-0 w-11 h-11 md:w-7 md:h-7 -my-3 md:-my-1 -mr-3 md:-mr-1 flex items-center justify-center rounded-lg"
            >
              <IcChiudi className="w-4 h-4" />
            </button>
          </motion.div>
        ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
      {domanda && (
        <ConfirmDialog
          kind={domanda.kind}
          title={domanda.title}
          consequence={domanda.consequence}
          note={domanda.note}
          preview={domanda.preview}
          confirmLabel={domanda.confirmLabel}
          onConfirm={() => domanda.rispondi(true)}
          onCancel={() => domanda.rispondi(false)}
        />
      )}
      </AnimatePresence>
      <AnimatePresence>
      {versoScheda && (
        <ConfirmDialog
          kind="attenzione"
          title="Ci sono modifiche non salvate"
          consequence="Se esci adesso vanno perse."
          cancelLabel="Resta qui"
          altra={{
            label: "Esci senza salvare",
            onClick: () => {
              sospesiRef.current.clear();
              setVersoScheda(null);
              vaiAScheda(versoScheda);
            },
          }}
          confirmLabel="Salva ed esci"
          onConfirm={async () => {
            const esiti = await Promise.all([...sospesiRef.current.values()].map((f) => f()));
            setVersoScheda(null);
            // Se un salvataggio non riesce si resta: l'errore e' li' da leggere.
            if (esiti.every(Boolean)) {
              sospesiRef.current.clear();
              vaiAScheda(versoScheda);
            } else notify("Non ho salvato tutto: guarda gli errori nella pagina", "error");
          }}
          onCancel={() => setVersoScheda(null)}
        />
      )}
      </AnimatePresence>
    </div>
    </MotionConfig>
    </FornitoreStrumenti>
    </DashboardNuova>
  );
}
