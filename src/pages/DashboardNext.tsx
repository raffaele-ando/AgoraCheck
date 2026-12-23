import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { parseUserAgent } from "../utils/userAgent";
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
  deleteDoc,
  doc,
  limit,
  updateDoc,
  setDoc,
  arrayUnion,
  where,
  startAfter,
  writeBatch,
  getDocs,
  getDoc,
  deleteField,
} from "firebase/firestore";
import { signOut } from "firebase/auth";
import { db, auth } from "../firebase";
import { format } from "date-fns";
import { it } from "date-fns/locale";
import { Logo } from "../components/ui/Logo";
import MessageRow from "../components/dashboard/MessageRow";
import MessagesToolbar from "../components/dashboard/MessagesToolbar";
import MessagesRail from "../components/dashboard/MessagesRail";
import { confrontaSlide } from "../utils/ordineCarosello";
import ConfirmDialog from "../components/dashboard/ConfirmDialog";
import StatoVuoto from "../components/dashboard/pezzi/StatoVuoto";
import NextHeader, { nelloStudio, SCHEDE_STUDIO, SCHEDE_VALIDE, type NextTab } from "../components/dashboard/NextHeader";
import {
  IcAlias,
  IcAltro,
  IcApri,
  IcArchivia,
  IcAttivita,
  IcCarosello,
  IcChiudi,
  IcCitta,
  IcConfigurazione,
  IcCopia,
  IcDispositivo,
  IcDocumento,
  IcDove,
  IcElimina,
  IcIncerta,
  IcInstagram,
  IcMessaggi,
  IcModello,
  IcOra,
  IcProfilo,
  IcQuando,
  IcRete,
  IcScarica,
  IcSpunta,
  IcStatistiche,
  IcStoria,
  IcTecnico,
  IcTrovata,
  IcZona,
} from "../components/ui/AcIcons";
import { formatArea, formatCity } from "../data/locations";
import SelectionBar from "../components/dashboard/SelectionBar";
import { Link } from "react-router-dom";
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
const StoryExportBeta = lazy(() => import("../components/dashboard/StoryExport"));
const StoryTemplateConfig = lazy(() => import("../components/dashboard/StoryTemplateConfig"));
const CarouselTemplateConfig = lazy(() => import("../components/dashboard/CarouselTemplateConfig"));
const AppSettings = lazy(() => import("../components/dashboard/AppSettings"));
// Lo Studio porta con se' la libreria di cattura: sta in un blocco suo,
// cosi' chi non lo apre non la scarica.
const StudioPanel = lazy(() => import("../components/dashboard/StudioPanel"));
// Le utilità di configurazione restano statiche: sono poche righe e servono
// subito, senza trascinare l'interfaccia delle impostazioni.
import { loadLinkConfigFromDB, LinkWidgetConfig, DEFAULT_LINK_CONFIG } from "../data/settings";
import { LinkWidgetCard } from "../components/dashboard/LinkWidgetCard";
import { LOCATIONS } from "../data/locations";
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
            Il database ha rifiutato la richiesta
          </p>
          <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
            Non è un problema di rete: la risposta è arrivata, ed è un
            errore. Di solito vuol dire che l'accesso è scaduto.
          </p>
          <p className="mt-2 font-mono text-[12px] text-gray-600 dark:text-gray-400 break-words">
            {errore}
          </p>
        </>
      ) : offline ? (
        <>
          <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
            Questo computer risulta scollegato
          </p>
          <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
            La dashboard riparte da sola appena torna la rete: non serve
            ricaricare.
          </p>
        </>
      ) : (
        <>
          <p className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">
            I dati non stanno arrivando
          </p>
          <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
            La rete c'è e l'accesso è valido, ma il database non risponde.
            Capita quando la copia locale dei dati si incastra, o quando un
            blocco-pubblicita' ferma le richieste verso Google.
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
            Svuota la copia locale e ricarica
          </button>
        )}
      </div>
    </div>
  );
}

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

  /**
   * Esegue N scritture rispettando il limite di 500 operazioni per batch
   * imposto da Firestore, e restituisce l'esito reale invece di limitarsi a un
   * console.error: le operazioni di massa possono riuscire solo in parte e
   * l'operatore deve saperlo.
   */
  const commitOperations = useCallback(
    async (ops: ((b: ReturnType<typeof writeBatch>) => void)[]) => {
      const BATCH_LIMIT = 500;
      let done = 0;
      let failed = 0;
      for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
        const chunk = ops.slice(i, i + BATCH_LIMIT);
        const batchOp = writeBatch(db);
        for (const apply of chunk) apply(batchOp);
        try {
          await batchOp.commit();
          done += chunk.length;
        } catch (e) {
          console.error("Batch commit error:", e);
          failed += chunk.length;
        }
      }
      return { done, failed, total: ops.length };
    },
    [],
  );

  const reportBulkOutcome = useCallback(
    (res: { done: number; failed: number; total: number }, label: string) => {
      if (res.total === 0) return;
      if (res.failed === 0) {
        notify(`${res.done} ${label}`, "ok");
      } else if (res.done === 0) {
        notify(`Operazione non riuscita su ${res.failed} elementi`, "error");
      } else {
        notify(`${res.done} ${label}, ${res.failed} non riusciti`, "error");
      }
    },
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
  // Elenco zone DEDUPLICATO: due città possono avere una zona con lo stesso
  // nome (es. "Centro"), il che produceva chiavi React duplicate e voci doppie
  // nel menu, con un filtro che poi confondeva le due città.
  const zoneOptions = useMemo(
    () =>
      Array.from(
        new Set(
          Object.entries(LOCATIONS).flatMap(([city, areas]) => [
            city,
            ...areas.filter((a) => a !== city),
          ]),
        ),
      ),
    [],
  );
  const [fetchLimit, setFetchLimit] = useState(MESSAGES_BASE_BUFFER);
  // true quando il tetto è stato raggiunto: lo storico potrebbe essere parziale
  // e va detto all'operatore invece di mostrare conteggi falsamente completi.
  const [historyTruncated, setHistoryTruncated] = useState(false);
  const [carouselValidatedMessages, setCarouselValidatedMessages] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  // Il numero di elementi per pagina è indipendente per ciascuna scheda:
  // cambiarlo nei Messaggi non deve riconfigurare anche i Profili.
  const [pageSizeByTab, setPageSizeByTab] = useState<Record<string, number>>({
    messages: 20,
    profiles: 20,
  });
  // Ricerca libera sui messaggi (testo, @instagram, risoluzione, zona).
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMessages, setSelectedMessages] = useState<string[]>([]);
  const [isSelectMode, setIsSelectMode] = useState(false);
  const [exportingMessage, setExportingMessage] = useState<Message | null>(null);
  const [selectedProfiles, setSelectedProfiles] = useState<string[]>([]);
  const [isProfileSelectMode, setIsProfileSelectMode] = useState(false);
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
  const [viewFilter, setViewFilter] = useState<"new" | "archived">("new");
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
  const [activeTab, setActiveTab] = useState<NextTab>(() => {
    try {
      const h = window.location.hash.replace(/^#/, "");
      return SCHEDE_VALIDE.includes(h as NextTab) ? (h as NextTab) : "messages";
    } catch {
      return "messages";
    }
  });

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
  const cambiaScheda = useCallback(
    (t: NextTab) => {
      if (t !== attivaRef.current && sospesiRef.current.size > 0) setVersoScheda(t);
      else vaiAScheda(t);
    },
    [vaiAScheda],
  );

  useEffect(() => {
    try {
      if (window.location.hash.replace(/^#/, "") !== attivaRef.current)
        window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}#${attivaRef.current}`);
    } catch {
      /* niente */
    }
    const ascolta = () => {
      const h = window.location.hash.replace(/^#/, "") as NextTab;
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
  
  const isSuperAdmin = auth.currentUser?.email === "andolinaraffaele70@gmail.com";
  
  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add("dark-theme");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark-theme");
      localStorage.setItem("theme", "light");
    }
  }, [isDarkMode]);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [onlyPostsFilter, setOnlyPostsFilter] = useState(false);
  const [selectedZoneFilter, setSelectedZoneFilter] = useState("");
  const [focusedMessageId, setFocusedMessageId] = useState<string | null>(null);

  // Un solo elenco dei filtri attivi: lo legge la colonna laterale e lo
  // ripete la conferma di eliminazione, perche' "Tutti (86)" agisce sui
  // messaggi FILTRATI e chi conferma deve sapere su quali.
  const filtriAttivi = useMemo(
    () =>
      [
        selectedZoneFilter ? `Zona: ${selectedZoneFilter}` : null,
        onlyPostsFilter ? "Solo spotted" : null,
        searchQuery ? `Ricerca: «${searchQuery}»` : null,
        viewFilter === "archived" ? "Archiviati" : null,
      ].filter(Boolean) as string[],
    [selectedZoneFilter, onlyPostsFilter, searchQuery, viewFilter],
  );
  const [resolutionInput, setResolutionInput] = useState("");
  const [configMenuOpen, setConfigMenuOpen] = useState(false);
  const [macroModalTab, setMacroModalTab] = useState<
    "timeline" | "dettagli" | "identita" | "log"
  >("timeline");
  const editingProfileInitializedRef = useRef<string | null>(null);
  const [locationInputCity, setLocationInputCity] = useState("");
  const [locationInputArea, setLocationInputArea] = useState("");
  const saveMessageLocation = async (msgId: string) => {
    try {
      await updateDoc(doc(db, "messages", msgId), {
        city: locationInputCity.trim() || deleteField(),
        area: locationInputArea.trim() || deleteField(),
      });
      setEditingMessageId(null);
      notify("Zona salvata", "ok");
    } catch (e: any) {
      console.error(e);
      notify("Errore durante il salvataggio della zona: " + e.message, "error");
    }
  };
  const saveMessageResolution = async (msgId: string) => {
    try {
      await updateDoc(doc(db, "messages", msgId), {
        // deleteField() invece di null: svuotare il campo deve rimuoverlo dal
        // documento, come già fa il salvataggio della zona. Con `null` i
        // messaggi "senza risoluzione" restavano indistinguibili da quelli mai
        // compilati e il campo sporcava ogni documento.
        resolution: resolutionInput.trim() || deleteField(),
      });
      setEditingMessageId(null);
      notify("Risoluzione salvata", "ok");
    } catch (e: any) {
      console.error(e);
      notify("Errore salvataggio risoluzione: " + e.message, "error");
    }
  };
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
        notify("Errore nel salvataggio del profilo", "error");
      } else {
        console.error(err);
        notify("Errore nel salvataggio del profilo", "error");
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
      notify("Profilo scollegato", "ok", annullaLegami([pid]));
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
      notify("Non sono riuscito a scollegare il profilo", "error");
    }
  };
  const handleRiabilitaAutoGroup = async (pid: string) => {
    try {
      await setDoc(
        doc(db, "profiles", pid),
        { excludeFromAutoGrouping: false },
        { merge: true },
      );
      notify("Il profilo torna a raggrupparsi da solo", "ok");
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
      notify(currentStatus ? "Rientra nelle statistiche" : "Escluso dalle statistiche", "ok");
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
      notify(newStatus ? "Escluso dalle statistiche" : "Rientra nelle statistiche", "ok");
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
  const parseAdvancedInfo = (msg: any) => {
    return msg.parsedAdvanced || null;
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
              ? "Stesso tag Instagram (" + tag + ")"
              : "Stesso tag Instagram (" +
                tag +
                ", uso " +
                Math.round(ownership * 100) +
                "%)";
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
            "Token di dispositivo condiviso (…" + tok.slice(-6) + ")",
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
            "Stesso token di sessione (clientMark)",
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

    addCorroborating(hwGroups, "hw_android", () => "Seed hardware identico (Android/Desktop)", CONF.HW_ANDROID);
    addCorroborating(hwGroupsiOS, "hw_ios", () => "Seed hardware identico (iOS)", CONF.HW_IOS);
    addCorroborating(igTailIdGroups, "ig_tail", () => "Stesso identificativo di coda Instagram", CONF.IG_TAIL);
    addCorroborating(ipGroups, "ip_public", (ip) => "Stesso IP pubblico (" + ip + ")", CONF.IP_PUBLIC);

    // Merge manuale — prova a livello di PERSONA: l'operatore ha già deciso,
    // quindi nessun vincolo negativo può annullarla.
    for (const n of nodes) {
      const prof = profiles[n];
      if (prof?.linkedToProfileId && adj.has(prof.linkedToProfileId)) {
        addSignal(n, prof.linkedToProfileId, "manual", "Merge manuale", CONF.MANUAL, {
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
        let name = "Profilo";
        if (names.length > 0) {
          name = Array.from(new Set(names)).join(" & ");
        } else {
          name = "Sconosciuto";
        }
        if (comp.length > 1 && names.length === 0) name = "Profilo Aggregato";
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
            "Sconosciuto"
          : "Sconosciuto";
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
        const mathSampleFlag = adv.software?.mathSample?.pi ? "Supportato" : "";
        const extraSensors =
          adv.hardware?.extraSensors || adv.h?.extraSensors || "";
        const rectsId =
          adv.software?.layoutRectsSample || adv.s?.layoutRectsSample || "";
          
        if (gpu) hardwareSignals.add(`GPU: ${gpu}`);
        if (screen) hardwareSignals.add(`Schermo: ${screen}`);
        if (cpu) hardwareSignals.add(`CPU: ${cpu} core`);
        if (mem) hardwareSignals.add(`RAM: ${mem}GB`);
        if (canvas) hardwareSignals.add(`Canvas ID: ${canvas}`);
        if (audio) hardwareSignals.add(`Audio ID: ${audio}`);
        if (mathSampleFlag) hardwareSignals.add(`Math Fp: ${mathSampleFlag}`);
        if (rectsId) hardwareSignals.add(`Rects ID: ${rectsId}`);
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
        if (incognito) automationSignals.add(`Incognito: ${incognito}`);
        const perms = adv.software?.permissions || adv.s?.permissions;
        if (perms)
          permissionsList.add(
            `Geo: ${perms.geolocation}, Camera: ${perms.camera}, Mic: ${perms.microphone}`,
          );
        const storage = adv.software?.storage || adv.s?.storage;
        if (storage) storageInfo.add(`Storage: ${storage}`);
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
      setSnapshotsError("Profili: " + error.message);
      setProfilesLoaded(true);
    });

    return () => unsubscribeProfiles();
  }, []);

  useEffect(() => {
    // 2.5 CAROUSEL APPROVED MESSAGES (background)
    const qCarousel = query(collection(db, "messages"), where("isValidatedForCarousel", "==", true), limit(50));
    const unsubscribeCarousel = onSnapshot(qCarousel, (snapshot) => {
      const msgs: any[] = [];
      snapshot.docs.forEach(doc => {
        msgs.push({ id: doc.id, ...doc.data() });
      });
      msgs.sort(confrontaSlide);
      setCarouselValidatedMessages(msgs);
    }, (err) => {
      console.error("Error loading carousel approved messages:", err);
    });

    return () => unsubscribeCarousel();
  }, []);

  useEffect(() => {
    // 3. MESSAGES
    //
    // La sottoscrizione dipende SOLO da quanti documenti servono. In passato
    // dipendeva anche da viewFilter / onlyPostsFilter / selectedZoneFilter e
    // da currentPage: filtri applicati interamente lato client, che quindi non
    // cambiano la query. Ogni click su un filtro o su "pagina successiva"
    // distruggeva e ricreava l'onSnapshot, riscaricando e ri-parsificando
    // (base64 + JSON) migliaia di documenti.
    setLoading(true);
    const q = query(
      collection(db, "messages"),
      orderBy("createdAt", "desc"),
      // Nessuna query senza limite: prima le schede Analytics/Profili e
      // l'apertura di un macro-profilo scaricavano l'INTERA collezione.
      limit(fetchLimit),
    );

    const unsubscribeMessages = onSnapshot(q, (msgsSnap) => {
      const msgs = msgsSnap.docs.map((doc) => {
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
      }) as (Message & {
        parsedAdvanced?: any;
        computedProfileId: string;
        computedProfileColor: string;
      })[];
      setMessages(msgs);
      setHistoryTruncated(msgs.length >= fetchLimit);
      setLoading(false);
      setSnapshotsError(null);
    }, (error) => {
      console.error("Firestore messages error:", error);
      setSnapshotsError("Messaggi: " + error.message);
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
  /* Reset pagination when any filter, the page size or the tab changes */
  useEffect(() => {
    setCurrentPage(1);
  }, [
    viewFilter,
    pageSize,
    activeTab,
    searchQuery,
    onlyPostsFilter,
    selectedZoneFilter,
  ]);
  /* Handle selected messages sync */ useEffect(() => {
    setSelectedMessages((prev) => {
      if (prev.length === 0) return prev;
      const validIds = new Set(messages.map((m) => m.id));
      const next = prev.filter((id) => validIds.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [messages]);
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
  type ConfirmModalState =
    | { isOpen: false; messageId: null; type: null }
    | { isOpen: true; type: "delete" | "ungroup"; messageId: string }
    | {
        isOpen: true;
        type: "delete-bulk" | "delete-profile-bulk";
        messageId: null;
      };
  const [confirmModalState, setConfirmModalState] = useState<ConfirmModalState>(
    { isOpen: false, messageId: null, type: null },
  );
  // Un doppio clic su «Elimina» non deve partire due volte.
  const inCorsoRef = useRef(false);
  const confirmAction = async () => {
    if (!confirmModalState.isOpen || inCorsoRef.current) return;
    inCorsoRef.current = true;
    try {
      if (confirmModalState.type === "delete") {
        await deleteDoc(doc(db, "messages", confirmModalState.messageId));
        notify("Messaggio eliminato", "ok");
      } else if (confirmModalState.type === "ungroup") {
        await updateDoc(doc(db, "messages", confirmModalState.messageId), {
          profileGroupId: deleteField(),
        });
        notify("Messaggio rimosso dal gruppo", "ok");
      } else if (confirmModalState.type === "delete-bulk") {
        const ops = selectedMessages.map(
          (id) => (b: ReturnType<typeof writeBatch>) =>
            b.delete(doc(db, "messages", id)),
        );
        const res = await commitOperations(ops);
        reportBulkOutcome(res, "messaggi eliminati");
        setSelectedMessages([]);
        setIsSelectMode(false);
      } else if (confirmModalState.type === "delete-profile-bulk") {
        // Prima si costruisce l'elenco COMPLETO delle operazioni, poi lo si
        // spezza in blocchi da 500. In precedenza si spezzavano i macro-profili
        // (500 macro per blocco), ma ciascuno contiene N profili PIÙ gli update
        // di pulizia: un solo blocco poteva superare di molto il limite di 500
        // operazioni imposto da Firestore e fallire per intero.
        const pidsToDelete = new Set<string>();
        for (const macroId of selectedProfiles) {
          const macro = macroProfiles.find((m) => m.id === macroId);
          if (macro) for (const pid of macro.profileIds) pidsToDelete.add(pid);
        }
        const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = [];
        for (const pid of pidsToDelete) {
          ops.push((b) => b.delete(doc(db, "profiles", pid)));
        }
        // Pulizia dei riferimenti pendenti verso i profili eliminati. Si usa
        // set(merge) e non update(): update su un documento già cancellato in
        // un blocco precedente farebbe fallire l'intero blocco successivo.
        Object.entries(profiles).forEach(([childPid, childProf]) => {
          if (
            childProf.linkedToProfileId &&
            pidsToDelete.has(childProf.linkedToProfileId) &&
            !pidsToDelete.has(childPid)
          ) {
            ops.push((b) =>
              b.set(
                doc(db, "profiles", childPid),
                { linkedToProfileId: deleteField() },
                { merge: true },
              ),
            );
          }
        });
        const res = await commitOperations(ops);
        reportBulkOutcome(res, "profili eliminati");
        setSelectedProfiles([]);
        setIsProfileSelectMode(false);
      }
    } catch (error: any) {
      console.error(error);
      notify("Errore durante l'operazione: " + (error?.message || ""), "error");
    } finally {
      inCorsoRef.current = false;
      setConfirmModalState({ isOpen: false, messageId: null, type: null });
    }
  };
  const handleDeleteMessage = (messageId: string) => {
    setConfirmModalState({ isOpen: true, messageId, type: "delete" });
  };
  /** Dentro o fuori dal carosello, con la risposta e la via del ritorno. */
  const alternaCarosello = async (msgId: string, dentro: boolean) => {
    const scrivi = (v: boolean) =>
      updateDoc(doc(db, "messages", msgId), { isValidatedForCarousel: v });
    try {
      // Chi entra va in fondo, anche se in passato aveva un posto: quello
      // ormai e' di un altro. Annullando un'uscita, invece, lo ritrova.
      if (dentro)
        await updateDoc(doc(db, "messages", msgId), {
          isValidatedForCarousel: true,
          isFirstSlideOfCarousel: false,
          carouselOrder: deleteField(),
        });
      else await scrivi(false);
      notify(dentro ? "Aggiunto al carosello" : "Tolto dal carosello", "ok", {
        label: "Annulla",
        run: () => {
          scrivi(!dentro).catch((e) => {
            console.error(e);
            notify("Non sono riuscito ad annullare", "error");
          });
        },
      });
    } catch (e) {
      console.error(e);
      notify("Non sono riuscito a cambiare il carosello", "error");
    }
  };
  const toggleArchiveStatus = async (
    messageId: string,
    currentStatus: boolean,
  ) => {
    try {
      await updateDoc(doc(db, "messages", messageId), {
        isArchived: !currentStatus,
      });
      notify(
        currentStatus ? "Rimesso fra i nuovi" : "Archiviato",
        "ok",
        {
          label: "Annulla",
          run: () => {
            updateDoc(doc(db, "messages", messageId), {
              isArchived: currentStatus,
            }).catch((e) => {
              console.error(e);
              notify("Non sono riuscito ad annullare", "error");
            });
          },
        },
      );
    } catch (e) {
      console.error(e);
      notify("Errore durante l'operazione", "error");
    }
  };
  const handleBulkArchive = async () => {
    if (selectedMessages.length === 0) return;
    /* Determiniamo in quale tab ci troviamo (new o archived) e invertirne lo stato per la selezione */
    const targetStatus = viewFilter === "new";
    const ops = selectedMessages.map(
      (id) => (b: ReturnType<typeof writeBatch>) =>
        b.update(doc(db, "messages", id), { isArchived: targetStatus }),
    );
    const touched = [...selectedMessages];
    const res = await commitOperations(ops);
    if (res.failed === 0 && res.done > 0) {
      // Anche in blocco: si agisce e si puo' tornare indietro, invece di
      // chiedere conferma prima per qualcosa che e' reversibile.
      notify(
        `${res.done} ${targetStatus ? "messaggi archiviati" : "messaggi ripristinati"}`,
        "ok",
        {
          label: "Annulla",
          run: () => {
            commitOperations(
              touched.map((id) => (b: ReturnType<typeof writeBatch>) =>
                b.update(doc(db, "messages", id), { isArchived: !targetStatus }),
              ),
            ).catch(() => notify("Non sono riuscito ad annullare", "error"));
          },
        },
      );
    } else {
      reportBulkOutcome(res, targetStatus ? "messaggi archiviati" : "messaggi ripristinati");
      // Non e' andata: la scelta resta, cosi' si riprova senza rifarla.
      if (res.done === 0) return;
    }
    setIsSelectMode(false);
    setSelectedMessages([]);
  };
  const toggleSelection = (id: string) => {
    setSelectedMessages((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const [showGroupPrompt, setShowGroupPrompt] = useState(false);
  const [groupNameInput, setGroupNameInput] = useState("");
  const handleGroupDevices = () => {
    if (selectedMessages.length < 2) {
      notify("Seleziona almeno 2 messaggi per raggrupparli", "info");
      return;
    }
    setGroupNameInput("");
    setShowGroupPrompt(true);
  };
  const confirmGroupDevices = async () => {
    const newProfileGroupId =
      groupNameInput.trim() ||
      `MANUAL-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const ops = selectedMessages.map(
      (id) => (b: ReturnType<typeof writeBatch>) =>
        b.update(doc(db, "messages", id), { profileGroupId: newProfileGroupId }),
    );
    const res = await commitOperations(ops);
    if (res.failed === 0) {
      notify(`${res.done} messaggi raggruppati in "${newProfileGroupId}"`, "ok");
    } else {
      reportBulkOutcome(res, "messaggi raggruppati");
    }
    setSelectedMessages([]);
    setIsSelectMode(false);
    setShowGroupPrompt(false);
  };
  const handleUngroupDevice = (messageId: string) => {
    setConfirmModalState({ isOpen: true, messageId, type: "ungroup" });
  };

  const generateMacroLogReport = (macro: any) => {
    let report = `Report Profili Collegati (Macro ID: ${macro.id})\n`;
    report += `Generato il: ${new Date().toLocaleString()}\n`;
    report += `Numero Dispositivi: ${macro.profileIds.length}\n\n`;

    report += `--- REGOLE DI MATCH ATTIVATE ---\n`;
    const edgeKeys = Object.keys(macro.linkReasons || {});
    if (edgeKeys.length === 0) {
      report += `Nessun match esplicito salvato (profilo singolo o generato in fallback).\n`;
    } else {
      for (const [edgeKey, reasons] of Object.entries(macro.linkReasons || {})) {
        const [pid1, pid2] = edgeKey.split("|");
        const prof1 = profiles[pid1]?.name || pid1;
        const prof2 = profiles[pid2]?.name || pid2;
        report += `Relazione: ${prof1} <-> ${prof2}\n`;
        (reasons as string[]).forEach((r) => {
          report += `  - ${r}\n`;
        });
        report += `\n`;
      }
    }

    report += `\n--- DATI HARDWARE GREZZI ---\n`;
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
        report += `  (Impronta non calcolata / vecchi dati)\n`;
      }
      report += `\n`;
    });

    return report;
  };

  const handleCopyMacroLog = async (macro: any) => {
    try {
      await navigator.clipboard.writeText(generateMacroLogReport(macro));
      notify("Log copiato negli appunti", "ok");
    } catch (err) {
      console.error("Failed to copy log", err);
      notify("Errore durante la copia del log", "error");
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

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      // 1. Archive status filter
      const matchesArchive = viewFilter === "archived" ? !!m.isArchived : !m.isArchived;
      if (!matchesArchive) return false;

      // 2. Only Spotted filter
      if (onlyPostsFilter) {
        // Senza quando ne' dove la riga e le statistiche lo chiamano
        // «Ricerca»: il filtro diceva «spotted» e li mostrava lo stesso.
        const spotted = (!m.type || m.type === "spotted") && (m.when || m.where);
        if (!spotted) return false;
      }

      // 3. Zone filter
      if (selectedZoneFilter) {
        const filterLower = selectedZoneFilter.trim().toLowerCase();
        const matchCity = m.city && m.city.trim().toLowerCase() === filterLower;
        const matchArea = m.area && m.area.trim().toLowerCase() === filterLower;
        const matchWhere = m.where && m.where.trim().toLowerCase() === filterLower;

        if (!matchCity && !matchArea && !matchWhere) {
          return false;
        }
      }

      // 4. Ricerca libera su testo, handle, risoluzione e luoghi.
      if (q) {
        const haystack = [
          m.lookingFor,
          m.instagram,
          m.resolution,
          m.city,
          m.area,
          m.where,
          m.when,
          ...(m.pollOptions || []),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });
  }, [messages, viewFilter, onlyPostsFilter, selectedZoneFilter, searchQuery]);

  const hasActiveFilters =
    onlyPostsFilter || selectedZoneFilter !== "" || searchQuery.trim() !== "";
  const clearAllFilters = useCallback(() => {
    setOnlyPostsFilter(false);
    setSelectedZoneFilter("");
    setSearchQuery("");
    setCurrentPage(1);
  }, []);

  // Contatori per i badge delle schede: quanti spotted sono ancora da leggere.
  const unreadCount = useMemo(
    () => messages.reduce((n, m) => (m.isArchived ? n : n + 1), 0),
    [messages],
  );

  // La selezione segue cio' che si vede: un filtro acceso dopo aver scelto
  // nascondeva dei messaggi che «Elimina» avrebbe cancellato lo stesso.
  useEffect(() => {
    const visibili = new Set(filteredMessages.map((m) => m.id));
    setSelectedMessages((prev) =>
      prev.every((id) => visibili.has(id)) ? prev : prev.filter((id) => visibili.has(id)),
    );
  }, [filteredMessages]);
  // Cambiando cio' che si cerca si riparte dalla prima pagina, e la riga
  // aperta si chiude: era aperta in un elenco che non c'e' piu'.
  useEffect(() => {
    setCurrentPage(1);
    setFocusedMessageId(null);
  }, [searchQuery, onlyPostsFilter, selectedZoneFilter, viewFilter, pageSize]);

  const totalPagesMsg = Math.ceil(filteredMessages.length / pageSize) || 1;
  // La pagina corrente può eccedere il totale dopo un filtro più restrittivo:
  // in quel caso si mostra l'ultima pagina utile invece di una lista vuota.
  const safePageMsg = Math.min(currentPage, totalPagesMsg);
  const paginatedMessages = filteredMessages.slice(
    (safePageMsg - 1) * pageSize,
    safePageMsg * pageSize,
  );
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
  /**
   * Selezione di massa.
   *
   * "Tutti" selezionava l'INTERO risultato filtrato nei Messaggi ma solo la
   * pagina corrente nei Profili: chi vedeva 20 schede e premeva Tutti + Elimina
   * poteva cancellare migliaia di documenti credendo di eliminarne venti.
   * Ora il comportamento è uniforme e il comando che agisce su tutto dichiara
   * esplicitamente quanti elementi coinvolge.
   */
  const selectCurrentPage = useCallback(() => {
    if (activeTab === "messages") {
      setSelectedMessages(paginatedMessages.map((m) => m.id));
    } else {
      setSelectedProfiles(paginatedProfiles.map((p) => p.id));
    }
  }, [activeTab, paginatedMessages, paginatedProfiles]);

  const selectAllFiltered = useCallback(() => {
    if (activeTab === "messages") {
      setSelectedMessages(filteredMessages.map((m) => m.id));
    } else {
      setSelectedProfiles(macroProfiles.map((p) => p.id));
    }
  }, [activeTab, filteredMessages, macroProfiles]);

  const clearSelection = useCallback(() => {
    if (activeTab === "messages") setSelectedMessages([]);
    else setSelectedProfiles([]);
  }, [activeTab]);

  const selectableTotal =
    activeTab === "messages" ? filteredMessages.length : macroProfiles.length;

  const isAnySelectMode =
    (activeTab === "messages" && isSelectMode) ||
    (activeTab === "profiles" && isProfileSelectMode);

  useEffect(() => {
    const isAnyModalOpen =
      confirmModalState.isOpen ||
      showGroupPrompt ||
      showMergeModal.isOpen ||
      !!editingProfileId ||
      !!viewingMacroId ||
      // Mancava: con l'anteprima di esportazione aperta la pagina sottostante
      // continuava a scorrere.
      !!exportingMessage;

    if (isAnyModalOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [
    confirmModalState.isOpen,
    showGroupPrompt,
    showMergeModal.isOpen,
    editingProfileId,
    viewingMacroId,
    exportingMessage,
  ]);

  /**
   * Esc chiude il livello modale più esterno. Nessuna finestra era chiudibile
   * da tastiera: l'unico modo era centrare il pulsante di chiusura.
   */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (exportingMessage) return setExportingMessage(null);
      if (confirmModalState.isOpen)
        return setConfirmModalState({ isOpen: false, messageId: null, type: null });
      if (showGroupPrompt) return setShowGroupPrompt(false);
      if (showMergeModal.isOpen) {
        setShowMergeModal({ isOpen: false, sourceMacroId: null });
        setMergeSelectedProfiles([]);
        setMergeSearchQuery("");
        return;
      }
      if (editingProfileId) return setEditingProfileId(null);
      if (viewingMacroId) return setViewingMacroId(null);
      // Fuori dai modali, Esc annulla la modalità selezione.
      if (isSelectMode) {
        setIsSelectMode(false);
        setSelectedMessages([]);
      }
      if (isProfileSelectMode) {
        setIsProfileSelectMode(false);
        setSelectedProfiles([]);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    exportingMessage,
    confirmModalState.isOpen,
    showGroupPrompt,
    showMergeModal.isOpen,
    editingProfileId,
    viewingMacroId,
    isSelectMode,
    isProfileSelectMode,
  ]);

  /**
   * Le scorciatoie della lista. Smaltire la coda del mattino vuol dire
   * ripetere leggi-decidi-archivia qualche decina di volte: farlo col mouse
   * costa un viaggio fino al pulsante per ogni messaggio.
   *
   * J e K spostano il fuoco, E archivia, C mette nel carosello, S seleziona,
   * Invio apre i dettagli tecnici. Il tasto non fa niente mentre si scrive in
   * un campo o mentre una finestra e' aperta: la scorciatoia non deve
   * rubare le lettere a chi sta digitando.
   */
  useEffect(() => {
    if (activeTab !== "messages") return;
    const modaleAperta =
      confirmModalState.isOpen ||
      showGroupPrompt ||
      showMergeModal.isOpen ||
      !!editingProfileId ||
      !!viewingMacroId ||
      !!exportingMessage ||
      !!editingMessageId;
    if (modaleAperta) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const bersaglio = e.target as HTMLElement | null;
      if (
        bersaglio &&
        (bersaglio.tagName === "INPUT" ||
          bersaglio.tagName === "TEXTAREA" ||
          bersaglio.tagName === "SELECT" ||
          bersaglio.isContentEditable)
      )
        return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      const lista = paginatedMessages;
      if (lista.length === 0) return;
      const indice = lista.findIndex((m) => m.id === focusedMessageId);
      const corrente = indice >= 0 ? lista[indice] : null;

      const vaiA = (nuovoIndice: number) => {
        const msg = lista[Math.max(0, Math.min(lista.length - 1, nuovoIndice))];
        if (!msg) return;
        setFocusedMessageId(msg.id);
        document
          .getElementById(`ac-msg-${msg.id}`)
          ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      };

      switch (e.key) {
        case "j":
        case "J":
        case "ArrowDown":
          e.preventDefault();
          vaiA(indice < 0 ? 0 : indice + 1);
          return;
        case "k":
        case "K":
        case "ArrowUp":
          e.preventDefault();
          vaiA(indice < 0 ? 0 : indice - 1);
          return;
        case "e":
        case "E":
          if (!corrente) return;
          e.preventDefault();
          // Il fuoco scende prima di archiviare: la riga sparisce dalla lista
          // e senza questo il fuoco resterebbe su un messaggio che non c'e'.
          // Dall'ultima riga sale, perche' sotto non c'e' niente.
          if (lista.length === 1) setFocusedMessageId(null);
          else vaiA(indice === lista.length - 1 ? indice - 1 : indice + 1);
          toggleArchiveStatus(corrente.id, !!corrente.isArchived);
          return;
        case "c":
        case "C":
          if (!corrente) return;
          e.preventDefault();
          alternaCarosello(corrente.id, !corrente.isValidatedForCarousel);
          return;
        case "s":
        case "S":
          if (!corrente) return;
          e.preventDefault();
          if (!isSelectMode) setIsSelectMode(true);
          toggleSelection(corrente.id);
          return;
        case "Enter":
          // Su un pulsante o un collegamento Invio e' SUO.
          if (!corrente || bersaglio?.closest("a, button, summary, [role=button]")) return;
          e.preventDefault();
          {
            const dettagli = document.getElementById(
              `ac-msg-${corrente.id}`,
            )?.querySelector("details");
            if (dettagli) (dettagli as HTMLDetailsElement).open = !(dettagli as HTMLDetailsElement).open;
          }
          return;
        default:
          return;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeTab,
    paginatedMessages,
    focusedMessageId,
    isSelectMode,
    confirmModalState.isOpen,
    showGroupPrompt,
    showMergeModal.isOpen,
    editingProfileId,
    viewingMacroId,
    exportingMessage,
    editingMessageId,
  ]);

  const paginaQui = activeTab === "messages" ? safePageMsg : safePageProf;
  const vaiAPagina = (n: number) => {
    setCurrentPage(n);
    setFocusedMessageId(null);
    window.scrollTo(0, 0);
  };
  /** Dalla casella di una riga: spuntarla E' entrare in selezione. */
  const spuntaRiga = (id: string) => {
    setIsSelectMode(true);
    toggleSelection(id);
  };

  const pagineTotali = activeTab === "messages" ? totalPagesMsg : totalPagesProf;
  const daSfogliare = activeTab === "messages" ? filteredMessages.length : macroProfiles.length;
  const classePagina =
    "h-11 md:h-9 px-2 sm:px-4 flex-1 sm:flex-none text-[13px] font-semibold rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 disabled:opacity-40 disabled:cursor-not-allowed";
  /*
   * Il piede della lista: sta dentro la sua colonna, non al centro della
   * finestra, e porta anche «per pagina», che riguarda le pagine e non i
   * filtri. Compare finche' c'e' qualcosa da sfogliare: con 200 per pagina
   * le pagine diventano una, ma il modo di tornare a 20 deve restare.
   */
  const paginazione = !loading && daSfogliare > 20 && (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-2 sm:gap-4">
      <select
        value={pageSize}
        onChange={(e) => {
          setPageSize(Number(e.target.value));
          setCurrentPage(1);
        }}
        aria-label={activeTab === "messages" ? "Quanti messaggi per pagina" : "Quanti profili per pagina"}
        className="hidden sm:block h-9 px-3 rounded-lg text-[13px] font-semibold border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 outline-none"
      >
        {[20, 50, 100, 200].map((n) => (
          <option key={n} value={n}>
            {n} per pagina
          </option>
        ))}
      </select>
      {pagineTotali > 1 && (
        <div className="flex flex-wrap items-center gap-2 sm:gap-4 w-full sm:w-auto">
          <button onClick={() => vaiAPagina(paginaQui - 1)} disabled={paginaQui === 1} className={classePagina}>
            Pagina Precedente
          </button>
          <span className="order-first sm:order-none w-full sm:w-auto py-2 text-center text-[13px] font-semibold tabular-nums text-gray-600 dark:text-gray-400">
            Pagina {paginaQui} di {pagineTotali}
          </span>
          <button onClick={() => vaiAPagina(paginaQui + 1)} disabled={paginaQui >= pagineTotali} className={classePagina}>
            Prossima Pagina
          </button>
        </div>
      )}
    </div>
  );

  return (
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
            <h1 className="text-[26px] font-black tracking-tight text-gray-900 dark:text-gray-100 mb-6">
              Statistiche
            </h1>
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
        {/* I tre strumenti dello Studio, sempre in vista e nello stesso
            punto: si passa dall'uno all'altro senza riaprire un menu. */}
        {nelloStudio(activeTab) && (
          <nav aria-label="Studio" className="mb-6 flex md:w-fit p-0.5 gap-0.5 rounded-lg bg-gray-100 dark:bg-gray-800">
            {SCHEDE_STUDIO.map(({ tab, label }) => (
              <button
                key={tab}
                onClick={() => cambiaScheda(tab)}
                aria-current={activeTab === tab ? "page" : undefined}
                className={`flex-1 md:flex-none min-h-11 md:min-h-8 px-2 md:px-4 py-1 leading-tight rounded-md text-[13px] font-semibold transition-colors ${
                  activeTab === tab
                    ? "bg-white dark:bg-gray-700 shadow-sm text-gray-900 dark:text-gray-100"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                }`}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
        {activeTab === "story_template" && (
          <Suspense fallback={<TabLoading />}>
            <StoryTemplateConfig />
          </Suspense>
        )}
        {studioAperto && (
          <div className={activeTab === "studio" ? "block" : "hidden"}>
            <Suspense fallback={<TabLoading />}>
              <StudioPanel />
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
              onUnvalidateMessage={(msgId) => alternaCarosello(msgId, false)}
            />
          </Suspense>
        )}
        <div className={activeTab === "messages" ? "block" : "hidden"}>
          <>
            {/* Il titolo sta su ogni schermo, come nelle altre schede: chi
                arriva da un collegamento sa dov'e' senza cercare quale voce
                del menu e' accesa. */}
            <h1 className="text-[26px] font-black tracking-tight text-gray-900 dark:text-gray-100 mb-2 md:mb-4">
              Messaggi
            </h1>
            <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_248px] 2xl:grid-cols-[minmax(0,1fr)_300px] gap-x-8 xl:gap-x-12 items-start">
            <div className="min-w-0">
            <MessagesToolbar
              viewFilter={viewFilter}
              onViewFilter={(v) => {
                setViewFilter(v);
                setSelectedMessages([]);
              }}
              unreadCount={unreadCount}
              searchQuery={searchQuery}
              onSearch={setSearchQuery}
              onlyPostsFilter={onlyPostsFilter}
              onOnlyPosts={() => setOnlyPostsFilter((v) => !v)}
              zoneOptions={zoneOptions}
              selectedZoneFilter={selectedZoneFilter}
              onZone={setSelectedZoneFilter}
              hasActiveFilters={hasActiveFilters}
              onClearFilters={clearAllFilters}
              resultCount={filteredMessages.length}
              isSelectMode={isSelectMode}
              onStartSelect={() => {
                setIsSelectMode((v) => !v);
                setSelectedMessages([]);
              }}
              isSuperAdmin={isSuperAdmin}
              carouselCount={carouselValidatedMessages.length}
              onOpenCarousel={() => cambiaScheda("carousel")}
              linkWidget={
                <LinkWidgetCard latestMessage={messages.find((m) => !m.isArchived)} />
              }
            />

            {historyTruncated && (
              <div className="mb-6 px-4 py-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-[12px] font-medium">
                Sono caricati i {messages.length} messaggi più recenti: i
                conteggi e la ricerca riguardano solo questi. Restringi il
                periodo o usa i filtri per analizzare lo storico più vecchio.
              </div>
            )}
            {loading || !profilesLoaded ? (
              <div className="flex flex-col gap-4">
                {/* Lo scheletro ha la forma di cio' che arriva: righe.
                    Era rimasto una griglia di sei SCHEDE su tre colonne, la
                    forma del disegno precedente — quindi annunciava una cosa
                    e ne consegnava un'altra, e al primo caricamento la pagina
                    saltava esattamente come prima che lo scheletro ci fosse.
                    L'animazione si ferma da sola con prefers-reduced-motion
                    (regola in index.css sulla classe .ac-skeleton). */}
                <div aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="flex gap-3 py-5 border-b border-gray-200 dark:border-gray-700"
                    >
                      <div className="ac-skeleton w-8 h-8 rounded-full shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="ac-skeleton h-3 w-32 rounded-lg mb-3" />
                        <div className="ac-skeleton h-4 rounded-lg mb-2" />
                        <div className="ac-skeleton h-4 rounded-lg mb-3 w-[70%]" />
                        <div className="flex gap-2">
                          <div className="ac-skeleton h-5 w-20 rounded-lg" />
                          <div className="ac-skeleton h-5 w-24 rounded-lg" />
                          <div className="ac-skeleton h-5 w-16 rounded-lg" />
                        </div>
                      </div>
                      <div className="hidden lg:flex gap-1 shrink-0">
                        <div className="ac-skeleton h-8 w-24 rounded-lg" />
                        <div className="ac-skeleton h-8 w-8 rounded-lg" />
                        <div className="ac-skeleton h-8 w-8 rounded-lg" />
                      </div>
                    </div>
                  ))}
                </div>
                <span className="sr-only" role="status">Caricamento dei messaggi in corso</span>
                {(isStuckLoading || snapshotsError) && (
                  <BloccoInCaricamento errore={snapshotsError} />
                )}
              </div>
            ) : filteredMessages.length === 0 ? (
              /* L'errore veniva mostrato SOLO nel ramo di caricamento: con
                 loading già a false e lista vuota l'operatore leggeva
                 "Nessun messaggio" mentre in realtà la connessione era
                 fallita. */
              snapshotsError ? (
                <StatoVuoto
                  scena="errore"
                  titolo="Impossibile caricare i dati"
                  azione={{ testo: "Ricarica", onClick: () => window.location.reload() }}
                >
                  <span className="text-red-600 dark:text-red-400">{snapshotsError}</span>
                </StatoVuoto>
              ) : hasActiveFilters ? (
                <StatoVuoto
                  scena="risultati"
                  titolo="Nessun risultato per i filtri attivi"
                  azione={{ testo: "Rimuovi i filtri", onClick: clearAllFilters }}
                >
                  Ci sono {messages.length} messaggi caricati, ma nessuno
                  corrisponde alla ricerca.
                </StatoVuoto>
              ) : (
                <StatoVuoto scena="messaggi" titolo="Nessun messaggio">
                  I messaggi in questa sezione appariranno qui.
                </StatoVuoto>
              )
            ) : (
              <div className="divide-y divide-gray-200 dark:divide-gray-700 border-y border-gray-200 dark:border-gray-700">
                {/* La riga archiviata si chiude invece di sparire: prima la
                    successiva saltava subito sotto il dito, e un secondo tocco
                    archiviava quella. La chiave cambia con pagina e filtri:
                    li' non esce un messaggio, cambia la lista, e venti righe
                    che si chiudono insieme sarebbero solo rumore. */}
                <AnimatePresence
                  initial={false}
                  key={[viewFilter, safePageMsg, pageSize, onlyPostsFilter, selectedZoneFilter, searchQuery].join("|")}
                >
                {paginatedMessages.map((msg) => {
                  const profileId = getDeviceProfile(msg);
                  const profileColor = getProfileColor(profileId);
                  const isSelected = selectedMessages.includes(msg.id);
                  const msgMacro = profileToMacroMap.get(profileId);
                  const displayName = (() => {
                    if (
                      msgMacro?.name &&
                      msgMacro.name !== "Sconosciuto" &&
                      msgMacro.name !== "Profilo" &&
                      msgMacro.name !== "Profilo Aggregato"
                    ) {
                      return msgMacro.name;
                    }
                    // Il prefisso "AUTO-" apparteneva a uno schema di id
                    // precedente e non viene più generato: il test era sempre
                    // falso, così OGNI profilo automatico senza nome veniva
                    // etichettato "Profilo manuale", l'esatto contrario del vero.
                    if (profiles[profileId]?.name) return profiles[profileId]!.name;
                    if (msg.profileGroupId) return "Gruppo manuale";
                    return getProfileIdConfidence(profileId) === "legacy"
                      ? "Non identificato (storico)"
                      : "Non identificato";
                  })();
                  return (
                    <motion.div
                      key={msg.id}
                      exit={{ height: 0, opacity: 0, overflow: "clip", pointerEvents: "none", transition: ESCE }}
                    >
                    <MessageRow
                      msg={msg}
                      isSelected={isSelected}
                      isFocused={focusedMessageId === msg.id}
                      isSelectMode={isSelectMode}
                      onToggleAperta={() =>
                        setFocusedMessageId((id) => (id === msg.id ? null : msg.id))
                      }
                      isSuperAdmin={isSuperAdmin}
                      displayName={displayName}
                      profileId={profileId}
                      profileColor={profileColor}
                      msgMacro={msgMacro}
                      profiles={profiles}
                      macroProfiles={macroProfiles}
                      editingMessageId={editingMessageId}
                      locationInputCity={locationInputCity}
                      locationInputArea={locationInputArea}
                      resolutionInput={resolutionInput}
                      toggleSelection={spuntaRiga}
                      setViewingMacroId={setViewingMacroId}
                      setEditingProfileId={setEditingProfileId}
                      setEditingMessageId={setEditingMessageId}
                      setLocationInputCity={setLocationInputCity}
                      setLocationInputArea={setLocationInputArea}
                      setResolutionInput={setResolutionInput}
                      saveMessageLocation={saveMessageLocation}
                      saveMessageResolution={saveMessageResolution}
                      handleUngroupDevice={handleUngroupDevice}
                      handleDeleteMessage={handleDeleteMessage}
                      toggleArchiveStatus={toggleArchiveStatus}
                      setExportingMessage={setExportingMessage}
                      toggleCarousel={(m) =>
                        alternaCarosello(m.id, !m.isValidatedForCarousel)
                      }
                      getProfileInstagrams={getProfileInstagrams}
                      parseAdvancedInfo={parseAdvancedInfo}
                      getProfileInitials={getProfileInitials}
                    />
                    </motion.div>
                  );
                })}
                </AnimatePresence>
              </div>
            )}
            {activeTab === "messages" && paginazione}
            </div>

            <MessagesRail
              unreadCount={unreadCount}
              carouselCount={carouselValidatedMessages.length}
              onOpenCarousel={() => cambiaScheda("carousel")}
              activeFilters={filtriAttivi}
              onClearFilters={clearAllFilters}
              resultCount={filteredMessages.length}
              totalLoaded={messages.length}
            >
              <LinkWidgetCard latestMessage={messages.find((m) => !m.isArchived)} />
            </MessagesRail>
            </div>
          </>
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
                  titolo="Impossibile caricare i profili"
                  azione={{ testo: "Ricarica", onClick: () => window.location.reload() }}
                >
                  <span className="text-red-600 dark:text-red-400">{snapshotsError}</span>
                </StatoVuoto>
              ) : (
                <>
                  <h1 className="text-[26px] font-black tracking-tight text-gray-900 dark:text-gray-100 -mb-2">
                    Profili
                  </h1>
                  <StatoVuoto scena="profili" titolo="Nessun profilo identificato">
                    I profili analizzati dal tracker appariranno qui.
                  </StatoVuoto>
                </>
              )
            ) : (
              <>
              {/* La schermata non aveva un titolo: si apriva direttamente su
                  "Da verificare", cioe' su un sottotitolo. Su telefono, dove
                  la navigazione sta in fondo, non c'era nulla che dicesse in
                  che sezione ci si trova. */}
              <h1 className="text-[26px] font-black tracking-tight text-gray-900 dark:text-gray-100 -mb-2">
                Profili
              </h1>
              {proposte.decisioni > 0 && (
                <div className="flex items-center gap-2 mb-1">
         <h2 className="shrink-0 text-[12px] font-semibold text-gray-600 dark:text-gray-300">
                    Da verificare
                  </h2>
                  <span className="tabular-nums text-nota font-semibold bg-indigo-600 text-su-accento shrink-0 min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full">
                    {proposte.decisioni}
                  </span>
                  <span className="text-[12px] text-gray-600 dark:text-gray-400">
                    il sistema propone un'unione: decidi tu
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
                  const isProfileSelected = selectedProfiles.includes(macro.id);
                  return (
                    <div
                      key={macro.id}
                      id={`ac-prof-${macro.id}`}
                      className={`bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border shadow-sm relative overflow-hidden flex flex-col group transition-colors duration-150 ${isProfileSelected ? "border-indigo-500 ring-4 ring-indigo-500/20 shadow-lg shadow-indigo-100 dark:shadow-indigo-900/20" : isProfileSelectMode ? "border-gray-200 dark:border-gray-600 hover:border-indigo-400 cursor-pointer" : "border-gray-200 dark:border-gray-600 hover:border-gray-300 dark:hover:border-gray-500 hover:shadow-md"}`}
                      onClick={() => {
                        if (isProfileSelectMode) {
                          setSelectedProfiles((prev) =>
                            prev.includes(macro.id)
                              ? prev.filter((x) => x !== macro.id)
                              : [...prev, macro.id],
                          );
                        } else {
                          setViewingMacroId(macro.id);
                        }
                      }}
                    >


                      {/* Selection Mode Checkbox Overlay */}
                      {isProfileSelectMode && (
                        <div
                          className={`absolute top-3 left-3 z-30 transition-all duration-150 ${isProfileSelected ? "scale-100 opacity-100" : "scale-75 opacity-0 group-hover:scale-100 group-hover:opacity-50"}`}
                        >

                          <div
                            className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${isProfileSelected ? "bg-indigo-500 border-indigo-500 text-su-accento shadow-md" : "border-gray-300 dark:border-gray-500 bg-white dark:bg-gray-800 backdrop-blur-sm"}`}
                          >

                            {isProfileSelected && (
                              <IcSpunta className="w-4 h-4" />
                            )}
                          </div>
                        </div>
                      )}
                      <div
                        className={`flex items-start gap-3 mb-4 relative z-20 transition-transform duration-150 ${isProfileSelectMode ? "translate-x-8" : "translate-x-0"}`}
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
                          <div className="text-[12px] text-gray-600 dark:text-gray-400 font-medium mt-1">

                            {macro.msgCount === 0
                              ? "nessun messaggio"
                              : macro.msgCount === 1
                                ? "1 messaggio"
                                : `${macro.msgCount} messaggi`}
                          </div>
                          {/* Un profilo ricostruito da un seed hardware (dati
                              storici, prima dei token) può aggregare persone
                              diverse con lo stesso modello di telefono: va
                              detto, non presentato come identità certa. */}
                          {macro.isLegacyIdentity && (
                            <div
                              className="mt-2 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-900/30 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 text-nota font-semibold"
                              title="Identità dedotta da dati storici senza token: potrebbe raggruppare persone diverse con lo stesso modello di dispositivo."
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

                      {/* I fatti tecnici in una riga, e solo quelli che
                          esistono davvero.

                          Prima erano tre riquadri grandi in griglia — ultima
                          attivita', tempo speso, ultimo indirizzo IP — che
                          occupavano meta' scheda e che, per la maggior parte
                          dei profili, contenevano "N/A", "N/A" e
                          "Sconosciuto": tre cornici per dire tre volte che non
                          si sa. Ed erano anche il motivo per cui le schede
                          avevano altezze diversissime e la griglia restava
                          piena di buchi. */}
                      {(() => {
                        const fatti: string[] = [];
                        if (macro.mostRecentMsg?.createdAt)
                          fatti.push(
                            "ultima volta " +
                              format(
                                macro.mostRecentMsg.createdAt.toDate(),
                                "d MMM HH:mm",
                                { locale: it },
                              ),
                          );
                        if (macro.totalTime > 0)
                          fatti.push(
                            macro.totalTime > 60
                              ? `${Math.floor(macro.totalTime / 60)}m ${macro.totalTime % 60}s sul sito`
                              : `${macro.totalTime}s sul sito`,
                          );
                        if (macro.lastIp && macro.lastIp !== "Sconosciuto")
                          fatti.push(macro.lastIp);
                        if (fatti.length === 0)
                          return (
                            <div className="mb-4 text-[12px] text-gray-600 dark:text-gray-400">
                              Nessun dato tecnico su questo profilo
                            </div>
                          );
                        return (
                          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-gray-600 dark:text-gray-400">
                            {fatti.map((f, i) => (
                              <span key={i} className="flex items-center gap-2">
                                {i > 0 && (
                                  <span className="text-gray-300 dark:text-gray-400">·</span>
                                )}
                                <span className={i === 2 ? "font-mono" : ""}>{f}</span>
                              </span>
                            ))}
                          </div>
                        );
                      })()}
                      <div className="space-y-4 pt-4 border-t border-gray-100 dark:border-gray-700 flex-1 flex flex-col justify-between">

                        {/* I possibili alias: la sezione compare solo se ce
                            n'e' almeno uno. Prima c'era sempre, con scritto
                            "Nessuno" in corsivo: un'intestazione, uno spazio e
                            una riga per dire che non c'e' niente da vedere,
                            su ogni scheda. */}
                        <div className={macro.possibleAliases.length > 0 ? "" : "hidden"}>

                          <div className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 mb-2 flex items-center gap-2">
                            <IcIncerta className="w-4 h-4" /> Possibili alias
                          </div>
                          <div className="flex flex-wrap gap-2">

                            {macro.possibleAliases.length > 0 ? (
                              macro.possibleAliases.map((s) => (
                                <span
                                  key={s}
                                  className="px-2 py-1 bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 rounded-lg text-nota font-semibold"
                                >
                                  {s}
                                </span>
                              ))
                            ) : (
                              <span className="text-nota text-gray-600 dark:text-gray-400 italic">
                                Nessuno
                              </span>
                            )}
                          </div>
                        </div>
                        {/* Instagrams */}
                        <div>

                          <div className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 mb-2 flex items-center gap-2">
                            <IcInstagram className="w-4 h-4" /> Instagram
                            associati
                          </div>
                          <div className="flex flex-wrap gap-2">

                            {macro.instagrams.length > 0 ? (
                              macro.instagrams.map((i) => (
                                <span
                                  key={i}
                                  className="px-2 py-1 bg-purple-50 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-100 dark:border-purple-800 rounded-lg text-nota font-semibold"
                                >
                                  @{i}
                                </span>
                              ))
                            ) : (
                              <span className="text-nota text-gray-600 dark:text-gray-400 italic">
                                Nessuno
                              </span>
                            )}
                          </div>
                        </div>
                        {/* Sotto-profili se ci sono, + pulsanti scollega (collapsible for mobile) */}
                        <div
                          className="mt-2 text-[13px]"
                          onClick={(e) => e.stopPropagation()}
                        >

                          <details className="group">

                            <summary className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 cursor-pointer list-none flex items-center justify-between gap-2 min-h-11 md:min-h-9 px-2 -mx-2 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">

                              <span>
                                Profili Dispositivo/Manuali (
                                {macro.profileIds.length})
                              </span>
                                <IcApri className="w-4 h-4 ml-auto text-gray-600 dark:text-gray-400 group-open:rotate-180 transition-transform" />
                            </summary>
                            <div className="mt-1 max-h-60 overflow-y-auto">

                              {macro.profileIds.map((pid: string) => {
                                const isIso =
                                  profiles[pid]?.excludeFromAutoGrouping;
                                const profileMsgs = messages.filter(
                                  (m) =>
                                    getDeviceProfile(m) === pid &&
                                    m.lookingFor &&
                                    !m.isArchived,
                                );
                                return (
                                  <div
                                    key={pid}
                                    className="py-3 border-t border-gray-200 dark:border-gray-700"
                                  >
                                  <details className="group/sub">

                                    <summary className="flex items-center gap-2 cursor-pointer list-none">

                                      <div className="break-words whitespace-pre-wrap flex-1 flex flex-col min-w-0 flex-row items-center gap-2">

                                        <svg
                                          className="w-4 h-4 text-gray-600 dark:text-gray-400 group-open/sub:rotate-90 transition-transform shrink-0"
                                          fill="none"
                                          viewBox="0 0 24 24"
                                          stroke="currentColor"
                                        >
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M9 5l7 7-7 7"
                                          />
                                        </svg>
                                        <div className="flex flex-col min-w-0">

                                          <span className="font-semibold text-gray-800 dark:text-gray-200 text-[12px] break-words whitespace-pre-wrap">
                                            {profiles[pid]?.name ||
                                              "Profilo senza nome"}
                                          </span>
                                          <span className="text-nota font-mono text-gray-600 dark:text-gray-400 break-words whitespace-pre-wrap">
                                            {pid.slice(0, 12)}...
                                          </span>
                                        </div>
                                      </div>
                                    </summary>
                                    <div className="mt-2">

                                      <div className="flex overflow-x-auto gap-2 pb-1 pt-1 hide-scrollbar snap-x">

                                        {profileMsgs.length > 0 ? (
                                          profileMsgs.map((msg) => (
                                            <div
                                              key={msg.id}
                                              className="w-[14rem] sm:w-[16rem] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg p-3 shadow-sm shrink-0 snap-start flex flex-col justify-between"
                                            >

                                              <div className="text-nota font-semibold text-gray-800 dark:text-gray-200 mb-2 break-words">
                                                "{msg.lookingFor}"
                                              </div>
                                              <div className="text-nota text-gray-600 dark:text-gray-400 space-y-1">

                                                {msg.when && (
                                                  <div>
                                                    <span className="font-bold text-gray-700 dark:text-gray-300 ">
                                                      Quando:
                                                    </span>
                                                    <span className="break-words whitespace-pre-wrap block">
                                                      {msg.when}
                                                    </span>
                                                  </div>
                                                )}
                                                {msg.where && (
                                                  <div>
                                                    <span className="font-bold text-gray-700 dark:text-gray-300 ">
                                                      Dove:
                                                    </span>
                                                    <span className="break-words whitespace-pre-wrap block">
                                                      {msg.where}
                                                    </span>
                                                  </div>
                                                )}
                                              </div>
                                            </div>
                                          ))
                                        ) : (
                                          <div className="text-nota text-gray-600 dark:text-gray-400 italic py-2">
                                            Nessuno spotted attivo.
                                          </div>
                                        )}
                                      </div>
                                    </div>
                                  </details>
                                        <div className="flex flex-wrap items-center gap-2 mt-2">

                                          <button
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              setEditingProfileId(pid);
                                            }}
                                            className="bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-400 font-semibold px-2 min-h-11 md:min-h-7 rounded-lg text-nota transition-colors"
                                            title="Modifica Identità Dati..."
                                          >
                                            Modifica
                                          </button>
                                          {macro.profileIds.length > 1 && (
                                          <button
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              handleToggleIgnoreAnalytics(pid, profiles[pid]?.ignoredFromAnalytics);
                                            }}
                                            className={`${profiles[pid]?.ignoredFromAnalytics ? "bg-amber-50 dark:bg-amber-900/40 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300" : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"} border font-semibold px-2 min-h-11 md:min-h-7 rounded-lg text-nota transition-colors`}
                                            title="Escludi o Includi questo profilo dalle statistiche"
                                          >
                                            {profiles[pid]?.ignoredFromAnalytics ? "Ignorato (Stats)" : "Ignora (Stats)"}
                                          </button>
                                          )}
                                          {macro.profileIds.length > 1 ? (
                                          <button
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              handleScollega(pid);
                                            }}
                                            className="bg-red-50 dark:bg-red-900/40 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 font-semibold px-2 min-h-11 md:min-h-7 rounded-lg text-nota transition-colors"
                                            title="Scollega da questo mega-profilo"
                                          >
                                            Scollega
                                          </button>
                                        ) : isIso ||
                                          profiles[pid]
                                            ?.linkedToProfileId ? (
                                          <button
                                            onClick={(e) => {
                                              e.preventDefault();
                                              e.stopPropagation();
                                              handleRiabilitaAutoGroup(pid);
                                            }}
                                            className="bg-emerald-50 dark:bg-emerald-900/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-600 dark:text-emerald-400 font-semibold px-2 min-h-11 md:min-h-7 rounded-lg text-nota transition-colors"
                                            title="Riabilita Auto-Join"
                                          >
                                            Reset Join
                                          </button>
                                        ) : null}
                                      </div>
                                  </div>
                                );
                              })}
                            </div>
                          </details>
                          <div className="mt-2 flex items-center gap-2">

                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    handleToggleMacroIgnoreAnalytics(macro.id);
                                  }}
                                  className={`${macro.profileIds.some((pid: string) => profiles[pid]?.ignoredFromAnalytics) ? "bg-amber-50 dark:bg-amber-900/40 border-amber-200 dark:border-amber-700 text-amber-700 dark:text-amber-300" : "bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300"} border font-semibold text-[13px] whitespace-nowrap flex items-center justify-center gap-1 px-3 min-h-11 md:min-h-9 rounded-lg`}
                                  title="Escludi o Includi questo intero mega-profilo dalle statistiche"
                                >
                                  {macro.profileIds.some((pid: string) => profiles[pid]?.ignoredFromAnalytics) ? "Ignorato (Stats)" : "Ignora (Stats)"}
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setShowMergeModal({
                                      isOpen: true,
                                      sourceMacroId: macro.id,
                                    });
                                  }}
                                  className="border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold text-[13px] whitespace-nowrap flex items-center justify-center gap-1 px-3 min-h-11 md:min-h-9 rounded-lg"
                                >
                                  Accorpa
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
      {!isAnySelectMode && isSuperAdmin && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-50 flex bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700">
          {(
            [
              ["messages", "Messaggi", IcMessaggi],
              ["profiles", "Profili", IcProfilo],
              ["analytics", "Statistiche", IcStatistiche],
              ["studio", "Studio", IcModello],
              ["settings", "Config.", IcConfigurazione],
            ] as const
          ).map(([tab, label, Icon]) => {
            const qui = activeTab === tab || (tab === "studio" && nelloStudio(activeTab));
            return (
            <button
              key={tab}
              onClick={() => cambiaScheda(tab)}
              aria-current={qui ? "page" : undefined}
              className={`flex-1 min-w-0 py-2 flex flex-col items-center gap-1 ${
                qui
                  ? "text-indigo-700 dark:text-indigo-400"
                  : "text-gray-600 dark:text-gray-400"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span
                className="text-nota font-semibold"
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
      {isAnySelectMode && (
        <SelectionBar
          count={
            activeTab === "messages" ? selectedMessages.length : selectedProfiles.length
          }
          totalFiltered={selectableTotal}
          filterSummary={
            [
              selectedZoneFilter ? `zona ${selectedZoneFilter}` : null,
              onlyPostsFilter ? "solo spotted" : null,
              searchQuery ? `«${searchQuery}»` : null,
            ]
              .filter(Boolean)
              .join(" · ") || null
          }
          isArchivedView={viewFilter === "archived"}
          onSelectPage={selectCurrentPage}
          onSelectAll={selectAllFiltered}
          onClear={clearSelection}
          onCancel={() => {
            setIsSelectMode(false);
            setIsProfileSelectMode(false);
            setSelectedMessages([]);
            setSelectedProfiles([]);
          }}
          onArchive={handleBulkArchive}
          onGroup={activeTab === "messages" ? handleGroupDevices : undefined}
          onDelete={() =>
            setConfirmModalState({
              isOpen: true,
              messageId: null,
              type:
                activeTab === "messages" ? "delete-bulk" : "delete-profile-bulk",
            })
          }
        />
      )}
      <AnimatePresence>
      {confirmModalState.isOpen &&
        (() => {
          const chiudi = () =>
            setConfirmModalState({
              isOpen: false,
              messageId: null,
              type: null,
            });
          const testoDi = (id: string) =>
            messages.find((m) => m.id === id)?.lookingFor || "(senza testo)";
          if (confirmModalState.type === "delete") {
            return (
              <ConfirmDialog
                kind="distruttivo"
                title="Eliminare questo messaggio?"
                consequence="L'azione è irreversibile."
                preview={[testoDi(confirmModalState.messageId)]}
                confirmLabel="Elimina il messaggio"
                onConfirm={confirmAction}
                onCancel={chiudi}
              />
            );
          }
          if (confirmModalState.type === "delete-bulk") {
            const n = selectedMessages.length;
            return (
              <ConfirmDialog
                kind="distruttivo"
                title={`Eliminare ${n} ${n === 1 ? "messaggio" : "messaggi"}?`}
                consequence="L'azione è irreversibile."
                note={
                  filtriAttivi.length > 0
                    ? `Filtro attivo: ${filtriAttivi.join(" · ")}`
                    : undefined
                }
                preview={selectedMessages.map(testoDi)}
                confirmLabel={`Elimina ${n} ${n === 1 ? "messaggio" : "messaggi"}`}
                onConfirm={confirmAction}
                onCancel={chiudi}
              />
            );
          }
          if (confirmModalState.type === "delete-profile-bulk") {
            const n = selectedProfiles.length;
            return (
              <ConfirmDialog
                kind="distruttivo"
                title={`Eliminare ${n} ${n === 1 ? "profilo" : "profili"}?`}
                consequence="L'azione è irreversibile e disconnetterà i messaggi collegati."
                preview={selectedProfiles.map(
                  (id) =>
                    macroProfiles.find((m) => m.id === id)?.name || "Senza nome",
                )}
                confirmLabel={`Elimina ${n} ${n === 1 ? "profilo" : "profili"}`}
                onConfirm={confirmAction}
                onCancel={chiudi}
              />
            );
          }
          return (
            <ConfirmDialog
              kind="attenzione"
              title="Togliere il messaggio dal gruppo?"
              consequence="Verrà nuovamente tracciato separatamente."
              confirmLabel="Togli dal gruppo"
              onConfirm={confirmAction}
              onCancel={chiudi}
            />
          );
        })()}
      </AnimatePresence>
      <AnimatePresence>
      {showGroupPrompt && (
        <ConfirmDialog
          kind="neutro"
          title={`Raggruppare ${selectedMessages.length} ${selectedMessages.length === 1 ? "messaggio" : "messaggi"}?`}
          consequence="I messaggi verranno attribuiti a un unico profilo."
          preview={selectedMessages.map(
            (id) =>
              messages.find((m) => m.id === id)?.lookingFor || "(senza testo)",
          )}
          confirmLabel="Raggruppa"
          invioConferma
          onConfirm={confirmGroupDevices}
          onCancel={() => setShowGroupPrompt(false)}
        >
          <label className="block">
            <span className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">
              Identificativo del gruppo
            </span>
            <input
              autoFocus
              type="text"
              value={groupNameInput}
              onChange={(e) => setGroupNameInput(e.target.value)}
              placeholder="Es. Sconosciuta del treno"
              className="w-full h-10 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 outline-none px-3 rounded-lg focus:border-indigo-600 transition-colors text-[13px] text-gray-900 dark:text-gray-100"
            />
            <span className="block mt-2 text-[12px] text-gray-600 dark:text-gray-400">
              Lascia vuoto per un identificativo casuale.
            </span>
          </label>
        </ConfirmDialog>
      )}
      </AnimatePresence>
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
          nome="Unire altri profili"
          onChiudi={chiudiUnione}
          sfondo="fixed inset-0 bg-gray-900/60 backdrop-blur-[2px] flex items-center justify-center p-4 z-[999]"
          className="bg-white dark:bg-gray-800 rounded-2xl p-6 max-w-lg w-full shadow-xl border border-gray-200 dark:border-gray-700 relative max-h-[80vh] flex flex-col"
        >

            <h2 className="text-[19px] leading-tight font-bold text-gray-900 dark:text-gray-50">
              Unire altri profili in «{nomeProfiloDestinazione}»?
            </h2>
            <p className="text-[13px] leading-relaxed text-gray-600 dark:text-gray-300 mt-2 mb-4">
              I profili che selezioni vengono assorbiti in
              «{nomeProfiloDestinazione}», che resta il gruppo principale.
            </p>
            <div className="mb-4">

              <input
                type="text"
                data-fuoco
                placeholder="Cerca per nome profilo..."
                value={mergeSearchQuery}
                onChange={(e) => setMergeSearchQuery(e.target.value)}
                className="w-full bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-600 outline-none p-3 rounded-xl focus:border-indigo-500 transition-colors font-semibold text-gray-900 dark:text-gray-100 "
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
                      Nessun profilo trovato.
                    </div>
                  );
                }
                const maxResults = 50;
                const truncated = filtered.slice(0, maxResults);
                const hasMore = filtered.length > maxResults;
                return (
                  <>

                    <div className="flex items-center gap-2 mb-3">

                      <button
                        onClick={() =>
                          setMergeSelectedProfiles(filtered.map((x) => x.id))
                        }
            className="min-h-11 md:min-h-0 text-nota font-semibold hover:bg-gray-200 dark:hover:bg-gray-600 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-3 py-2 rounded-lg transition-all"
                      >

                        Seleziona Tutti
                      </button>
                      <button
                        onClick={() => setMergeSelectedProfiles([])}
            className="min-h-11 md:min-h-0 text-nota font-semibold hover:bg-gray-200 dark:hover:bg-gray-600 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-3 py-2 rounded-lg transition-all"
                      >

                        Deseleziona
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
                          className={`w-full text-left p-4 rounded-xl transition-all group flex items-center gap-3 shadow-sm border ${isSelected ? "bg-indigo-50 dark:bg-indigo-900/40 border-indigo-500 ring-2 ring-indigo-500/20" : "bg-gray-50 dark:bg-gray-800/50 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 border-gray-200 dark:border-gray-600 hover:border-indigo-200 dark:hover:border-indigo-800 "}`}
                        >

                          <div
                            className={`w-5 h-5 rounded-lg border flex items-center justify-center shrink-0 transition-colors ${isSelected ? "bg-indigo-500 border-indigo-500 text-su-accento" : "border-gray-400 bg-white dark:bg-gray-800 group-hover:border-indigo-400"}`}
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
              <div className="text-nota text-gray-600 dark:text-gray-400 break-words whitespace-pre-wrap font-semibold mt-1">

                              {macro.profileIds.length} dispositivi
                              <span className="mx-1 opacity-50">•</span>
                              {macro.msgCount} msg
                            </div>
                          </div>
                        </button>
                      );
                    })}
                    {hasMore && (
           <div className="text-center py-3 text-[12px] font-semibold text-gray-600 dark:text-gray-400 mt-2 border-t py-4">

                        + {filtered.length - maxResults} altri profili... usa la
                        ricerca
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
                  : `Unisci ${mergeSelectedProfiles.length} ${mergeSelectedProfiles.length === 1 ? "profilo" : "profili"} in «${nomeProfiloDestinazione}»`}
              </button>
            </div>
          </Finestra>
          );
        })()}
      </AnimatePresence>
      <AnimatePresence>
      {editingProfileId && (
        <Finestra
          nome="Gestione Profilo Singolo"
          onChiudi={() => setEditingProfileId(null)}
          sfondo="fixed inset-0 bg-gray-900/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 z-[1100]"
          className="bg-white dark:bg-gray-800 rounded-t-2xl sm:rounded-2xl p-6 max-w-lg w-full shadow-xl border border-gray-200 dark:border-gray-700 relative"
        >

            <h2 className="text-[19px] leading-tight font-bold text-gray-900 dark:text-gray-50">
              Gestione Profilo Singolo
            </h2>
            <p className="mt-2 mb-6 text-[13px] leading-relaxed text-gray-600 dark:text-gray-300">
              Quello che scrivi qui sostituisce il codice del dispositivo in
              ogni messaggio che gli appartiene: è l'unico modo per
              riconoscerlo a colpo d'occhio nella lista.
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
                  Nome Identificativo
                </label>
                <input
                  type="text"
                  value={profileNameInput}
                  onChange={(e) => setProfileNameInput(e.target.value)}
                  autoFocus
                  placeholder="Es. Il ragazzo coi capelli ricci"
                  className="w-full h-10 px-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:border-indigo-600 transition-colors text-[13px] text-gray-900 dark:text-gray-100"
                />
                <span className="block mt-2 text-[12px] text-gray-600 dark:text-gray-400">
                  Codice del dispositivo, se ti serve per una segnalazione:{" "}
                  <span className="font-mono">{editingProfileId}</span>
                </span>
              </div>
              <div>

                <label className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">
                  Possibili Alias (Separati da virgola)
                </label>
                <input
                  type="text"
                  value={profilePossibleAliasesInput}
                  onChange={(e) => setProfilePossibleAliasesInput(e.target.value)}
                  placeholder="Es. Mario Rossi, Luigi Bianchi"
                  className="w-full h-10 px-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:border-indigo-600 transition-colors text-[13px] text-gray-900 dark:text-gray-100"
                />
                <span className="block mt-2 text-[12px] text-gray-600 dark:text-gray-400">
                  Separati da virgola. Compaiono nella riga come «possibili
                  alias», col punto esclamativo: servono a ricordarti che non
                  sono confermati.
                </span>
              </div>
              <div>

                <label className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">
                  Tag Instagram Custom (Separati da virgola)
                </label>
                <input
                  type="text"
                  value={profileCustomInstagramsInput}
                  onChange={(e) =>
                    setProfileCustomInstagramsInput(e.target.value)
                  }
                  placeholder="Es. mario.rossi, luigi99"
                  className="w-full h-10 px-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg outline-none focus:border-indigo-600 transition-colors text-[13px] text-gray-900 dark:text-gray-100"
                />
                <span className="block mt-2 text-[12px] text-gray-600 dark:text-gray-400">
                  Separati da virgola, senza @. Si affiancano a quelli che la
                  persona ha scritto da sé.
                </span>
              </div>
              <div className="pt-4 flex gap-3 flex-col-reverse sm:flex-row">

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

                  Salva Profilo
                </button>
              </div>
            </form>
          </Finestra>
      )}
      </AnimatePresence>
      <AnimatePresence>
      {viewingMacroId && viewingMacro && viewingMacroStats && (
        <Finestra
          nome={viewingMacro.name}
          onChiudi={() => setViewingMacroId(null)}
          sfondo="fixed inset-0 bg-black/20 backdrop-blur-[2px] flex justify-end z-[1000]"
          className="bg-white dark:bg-gray-800 w-full max-w-3xl h-full shadow-2xl relative flex flex-col overflow-hidden border-l border-gray-200 dark:border-gray-700"
          lato
        >

            <div className="p-4 sm:p-6 md:px-6 md:py-4 border-b border-gray-100 dark:border-gray-700 flex items-center justify-between shrink-0">

              <div className="flex items-center gap-3 sm:gap-4">

                <div
                  className="w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center text-white shrink-0 font-bold text-[15px]"
                  style={{
                    backgroundColor: getProfileColor(
                      viewingMacro.profileIds[0],
                    ),
                  }}
                >
                  {getProfileInitials(viewingMacro.name) ?? <IcProfilo className="w-5 h-5" />}
                </div>
                <div>

                  <h2 className="text-[19px] sm:text-[26px] font-bold tracking-tight text-gray-900 dark:text-gray-100 leading-tight">

                    {viewingMacro.name}
                  </h2>
                  <div className="text-[12px] sm:text-[13px] font-medium text-gray-600 dark:text-gray-400 mt-1 sm:mt-1">

                    {viewingMacro.profileIds.length}{" "}
                    {viewingMacro.profileIds.length === 1
                      ? "dispositivo"
                      : "dispositivi"}{" "}
                    ·{" "}
                    {viewingMacroStats.messages.length === 1
                      ? "1 messaggio"
                      : `${viewingMacroStats.messages.length} messaggi`}
                  </div>
                </div>
              </div>
              <button
                onClick={() => setViewingMacroId(null)}
                className="w-11 h-11 md:w-9 md:h-9 flex items-center justify-center bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 rounded-lg transition-colors"
                title="Chiudi"
                aria-label="Chiudi finestra"
              >

                <IcChiudi className="w-5 h-5 sm:w-6 sm:h-6" />
              </button>
            </div>
            <div className="flex-1 overflow-hidden flex flex-col md:flex-row">

              {/* Sidebar/Top Navbar for Modal */}
              <div className="md:w-56 lg:w-64 shrink-0 bg-gray-50 dark:bg-gray-800/50 border-b md:border-b-0 md:border-r border-gray-100 dark:border-gray-700 p-3 md:p-4 flex flex-row md:flex-col gap-2 md:gap-2 overflow-x-auto md:overflow-y-auto hide-scrollbar"
                // Una scheda mezza nascosta si porta in vista da sola.
                onClick={(e) =>
                  (e.target as HTMLElement)
                    .closest("button")
                    ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })
                }
              >

                <button
                  onClick={() => setMacroModalTab("timeline")}
                  className={`flex items-center gap-2 min-h-11 md:min-h-9 px-3 max-[359px]:px-2 rounded-lg font-semibold text-[13px] whitespace-nowrap text-left ${macroModalTab === "timeline" ? "bg-indigo-600 text-su-accento" : "text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 hover:text-gray-700 dark:hover:text-gray-300 "}`}
                >

                  <IcAttivita className="hidden md:block w-4 h-4 shrink-0" /> Timeline
                </button>
                <button
                  onClick={() => setMacroModalTab("identita")}
                  className={`flex items-center gap-2 min-h-11 md:min-h-9 px-3 max-[359px]:px-2 rounded-lg font-semibold text-[13px] whitespace-nowrap text-left ${macroModalTab === "identita" ? "bg-indigo-600 text-su-accento" : "text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 hover:text-gray-700 dark:hover:text-gray-300 "}`}
                >

                  <IcProfilo className="hidden md:block w-4 h-4 shrink-0" /> Identità (
                  {viewingMacro.profileIds.length})
                </button>
                <button
                  onClick={() => setMacroModalTab("dettagli")}
                  className={`flex items-center gap-2 min-h-11 md:min-h-9 px-3 max-[359px]:px-2 rounded-lg font-semibold text-[13px] whitespace-nowrap text-left ${macroModalTab === "dettagli" ? "bg-indigo-600 text-su-accento" : "text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 hover:text-gray-700 dark:hover:text-gray-300 "}`}
                >

                  <IcTecnico className="hidden md:block w-4 h-4 shrink-0" /> Info Tecniche
                </button>
                <button
                  onClick={() => setMacroModalTab("log")}
                  className={`flex items-center gap-2 min-h-11 md:min-h-9 px-3 max-[359px]:px-2 rounded-lg font-semibold text-[13px] whitespace-nowrap text-left ${macroModalTab === "log" ? "bg-indigo-600 text-su-accento" : "text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-600 hover:text-gray-700 dark:hover:text-gray-300 "}`}
                >

                  <IcDocumento className="hidden md:block w-4 h-4 shrink-0" /> Log Raggruppamento
                </button>
              </div>
              <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900 p-3 sm:p-4 md:p-6 relative">

                {macroModalTab === "timeline" && (
                  <div className="max-w-3xl mx-auto flex flex-col h-full animate-in fade-in slide-in-from-bottom-4 duration-150">

                    <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-gray-200 dark:border-gray-600 pb-3 sm:pb-4">

                      <h4 className="text-[15px] sm:text-[15px] font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">

                        <IcAttivita className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-500 dark:text-indigo-400 " />
                        Timeline Accessi & Messaggi
                      </h4>
           <div className="text-nota sm:text-[12px] font-semibold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/40 px-3 sm:px-3 py-1 sm:py-2 rounded-full border border-indigo-100 dark:border-indigo-800 shadow-sm self-start sm:self-auto ">

                        {viewingMacroStats.messages.length} Eventi
                      </div>
                    </div>
                    <div className="space-y-4">

                      {viewingMacroStats.messages.length === 0 ? (
                        <StatoVuoto scena="eventi" compatto>Nessun evento registrato</StatoVuoto>
                      ) : (
                        viewingMacroStats.messages.map((msg, idx) => {
                          const parsedUA = msg.deviceInfo?.userAgent ? parseUserAgent(msg.deviceInfo.userAgent) : null;
                          const hasMessage = !!msg.lookingFor;
                          const adv = msg.parsedAdvanced || null;
                          const prima = viewingMacroStats.messages[idx - 1];
                          const uguale =
                            !!prima &&
                            prima.deviceInfo?.userAgent === msg.deviceInfo?.userAgent &&
                            prima.deviceInfo?.location?.city === msg.deviceInfo?.location?.city;
                          const ip = adv ? adv.network?.ip || adv.n?.ip : null;
                          const fp = adv
                            ? adv.software?.canvasSample ||
                              adv.s?.canvasSample ||
                              adv.s?.c
                            : null;
                          return (
                            <div key={msg.id} className="relative pl-6 pb-2">

                              {/* Il dispositivo si dice quando cambia, non a ogni
                                  riga: cinque pastiglie uguali per ventisei
                                  eventi coprivano i messaggi. */}
                              {/* Timeline line */}
                              {idx !==
                                viewingMacroStats.messages.length - 1 && (
                                <div className="absolute left-2.5 top-8 bottom-[-16px] w-[2px] bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
                              )}
                              {/* Timeline dot */}
                              <div
                                className={`absolute left-[7px] sm:left-[5px] top-[14px] w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-full border-2 border-white dark:border-gray-900 shadow-sm ${hasMessage ? "bg-indigo-500" : "bg-gray-400"}`}
                              ></div>
                              <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 rounded-xl sm:rounded-xl border border-gray-200 dark:border-gray-600 shadow-sm transition-all hover:shadow-md">

                                <div className="flex flex-wrap items-center gap-2 sm:gap-2 mb-2 sm:mb-3">

                 <div className="text-nota font-semibold text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 px-2 py-1 rounded-lg border border-gray-100 dark:border-gray-700 flex items-center gap-1">

                                    <IcOra className="w-4 h-4" />
                                    {msg.createdAt
                                      ? format(
                                          msg.createdAt.toDate(),
                                          "dd/MM/yyyy HH:mm",
                                        )
                                      : "Data sconosciuta"}
                                  </div>
                                  {parsedUA && !uguale && (
                                    <>
                                      <div className={`text-nota font-semibold px-2 py-1 rounded-lg flex items-center gap-1 border ${parsedUA.browser === 'Instagram In-App' ? 'text-pink-700 dark:text-pink-300 bg-pink-50 dark:bg-pink-900/60 border-pink-200 dark:border-pink-700' : 'text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 border-gray-200 dark:border-gray-600'}`}>
                                        {parsedUA.browser === 'Instagram In-App' ? <IcInstagram className="w-4 h-4" /> : <IcDispositivo className="w-4 h-4" />} {parsedUA.browser} {parsedUA.instagram?.version ? `v${parsedUA.instagram.version}` : ''}
                                      </div>
                                      <div className="text-nota font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600">
                                        {parsedUA.os}
                                      </div>
                                      <div className="text-nota font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600">
                                        {parsedUA.device}
                                      </div>
                                      {parsedUA.instagram?.build && (
                                        <div className="text-nota font-semibold text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 px-2 py-1 rounded-lg border border-gray-100 dark:border-gray-700">
                                          Build: {parsedUA.instagram.build}
                                        </div>
                                      )}
                                    </>
                                  )}
                                  {msg.deviceInfo?.location && !uguale && (
                                    <div className="text-nota font-semibold text-gray-700 dark:text-gray-300 bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded-lg flex items-center gap-1 border border-gray-200 dark:border-gray-600">

                                      <IcZona className="w-4 h-4" />
                                      {msg.deviceInfo.location.city ||
                                        "Città ignota"}
                                      ,{" "}
                                      {msg.deviceInfo.location.country ||
                                        "Nazione ignota"}
                                    </div>
                                  )}
                                </div>
                                {hasMessage ? (
                                  <div>

                                    <div className="text-[12px] sm:text-[13px] font-medium text-gray-900 dark:text-gray-100 border-l-2 border-indigo-400 pl-2 sm:pl-3 break-words leading-relaxed mb-2 sm:mb-3">

                                      "{msg.lookingFor}"
                                    </div>
                                    {(msg.city || msg.area || msg.where || msg.when) && (
                                      <div className="flex flex-wrap gap-2 sm:gap-2 text-nota text-gray-700 dark:text-gray-300 mt-2 pl-2 sm:pl-3">

                                        {msg.city && (
                                          <span className="bg-white dark:bg-gray-800 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600 shadow-sm flex items-center gap-1">
                                            <IcCitta className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                                            <span className="font-bold">
                                              Città:
                                            </span>
                                            {formatCity(msg.city)}
                                          </span>
                                        )}
                                        {msg.area && (
                                          <span className="bg-white dark:bg-gray-800 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600 shadow-sm flex items-center gap-1">
                                            <IcZona className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                                            <span className="font-bold">
                                              Zona:
                                            </span>
                                            {formatArea(msg.area, msg.city || "")}
                                          </span>
                                        )}
                                        {msg.where && (
                                          <span className="bg-white dark:bg-gray-800 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600 shadow-sm flex items-center gap-1">
                                            <IcDove className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                                            <span className="font-bold">
                                              Dove:
                                            </span>
                                            {msg.where}
                                          </span>
                                        )}
                                        {msg.when && (
                                          <span className="bg-white dark:bg-gray-800 px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600 shadow-sm flex items-center gap-1">
                                            <IcQuando className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                                            <span className="font-bold">
                                              Quando:
                                            </span>
                                            {msg.when}
                                          </span>
                                        )}
                                      </div>
                                    )}
                                    {msg.resolution ? (
                                      <div className="text-nota text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-900/40 px-3 py-3 rounded-lg border border-emerald-200 dark:border-emerald-800 mt-3 font-medium whitespace-pre-wrap flex items-start gap-2">

                                        <IcSpunta className="w-4 h-4 shrink-0 mt-0.5" />
                                        <div>

                     <span className="font-semibold text-nota block mb-1">
                                            Risoluzione Inserita
                                          </span>
                                          {msg.resolution}
                                        </div>
                                      </div>
                                    ) : msg.instagram ? (
                                      <div className="text-nota text-purple-800 dark:text-purple-300 bg-purple-100/50 dark:bg-purple-900/40 px-3 py-3 rounded-lg border border-purple-200 dark:border-purple-800 mt-3 font-medium flex items-start gap-2 shadow-inner">

                                        <IcInstagram className="w-4 h-4 text-purple-500 shrink-0 mt-1" />
                                        <div>

                     <span className="font-semibold text-nota block mb-1 text-purple-600 dark:text-purple-400">
                                            Tag Instagram Originale
                                          </span>
                                          @{msg.instagram}
                                        </div>
                                      </div>
                                    ) : null}
                                  </div>
                                ) : (
                                  <div className="text-[13px] italic text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 ">

                                    Nessun messaggio inviato (Solo
                                    visita/Tracciamento)
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
                {macroModalTab === "log" && (
                  <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-150">
                    <div className="mb-4 sm:mb-6 border-b border-gray-200 dark:border-gray-600 pb-3 sm:pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                      <div>
                        <h4 className="text-[15px] sm:text-[15px] font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">
                          <IcDocumento className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-500 dark:text-indigo-400" /> Report di Analisi Gruppo
                        </h4>
                        <p className="text-[12px] sm:text-[13px] text-gray-600 dark:text-gray-400 mt-2">
                          Analisi sulle metriche hardware ed edges del grafo che ha determinato il raggruppamento di questi dispositivi come singola persona.
                        </p>
                      </div>
                      <div className="flex gap-2 w-full sm:w-auto">
                        <button
                          onClick={() => handleCopyMacroLog(viewingMacro)}
                          className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 min-h-11 md:min-h-9 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] font-semibold transition-all"
                        >
                          <IcCopia className="w-4 h-4" /> Copia
                        </button>
                        <button
                          onClick={() => handleDownloadMacroLog(viewingMacro)}
                          className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 min-h-11 md:min-h-9 bg-indigo-600 hover:bg-indigo-700 text-su-accento border border-transparent rounded-lg text-[13px] font-semibold transition-all"
                        >
                          <IcScarica className="w-4 h-4" /> Scarica
                        </button>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-xl border border-gray-200 dark:border-gray-600 shadow-sm">
            <h5 className="font-bold text-[13px] mb-4 text-emerald-600 flex items-center gap-2"><IcSpunta className="w-4 h-4"/> Regole di Match Attivate</h5>
                        {Object.entries(viewingMacro.linkReasons || {}).map(([edgeKey, reasons]) => {
                          const [pid1, pid2] = edgeKey.split("|");
                          const prof1 = profiles[pid1]?.name || pid1;
                          const prof2 = profiles[pid2]?.name || pid2;
                          return (
                            <div key={edgeKey} className="mb-4 last:mb-0 p-3 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-100 dark:border-gray-700">
                              <div className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 mb-2">Relazione Rilevata: <span className="text-indigo-600 dark:text-indigo-400">{prof1}</span> <span className="mx-1 text-gray-600 dark:text-gray-400">↔</span> <span className="text-indigo-600 dark:text-indigo-400">{prof2}</span></div>
                              <ul className="space-y-2 ml-1">
                                {(reasons as string[]).map((r: string, i: number) => (
                                  <li key={i} className="text-[12px] flex items-center gap-2"><div className="w-1.5 h-1.5 rounded-full bg-emerald-500"></div>{r}</li>
                                ))}
                              </ul>
                            </div>
                          );
                        })}
                        {Object.keys(viewingMacro.linkReasons || {}).length === 0 && (
                          <div className="text-[12px] text-gray-600 italic">Nessun match esplicito salvato (profilo singolo o generato in fallback)</div>
                        )}
                      </div>

                      <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-xl border border-gray-200 dark:border-gray-600 shadow-sm">
            <h5 className="font-bold text-[13px] mb-4 text-indigo-600 flex items-center gap-2"><IcDispositivo className="w-4 h-4"/> Dati Hardware Grezzi per Dispositivo</h5>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {viewingMacro.profileIds.map((pid: string) => {
                            const fp = (viewingMacro.compFootprints as any)?.[pid];
                            const pname = profiles[pid]?.name || pid;
                            return (
                              <div key={pid} className="p-3 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-100 dark:border-gray-700">
                                <div className="text-[12px] font-semibold text-indigo-700 dark:text-indigo-400 mb-2 truncate">{pname}</div>
                                {fp ? (
                                  <div className="space-y-2 text-nota font-mono text-gray-600 dark:text-gray-400">
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">clientMark:</span>
                                      <span className="break-all">{fp.clientMark || "-"}</span>
                                    </div>
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">Canvas:</span>
                                      <span className="break-all">{fp.canvas || "-"}</span>
                                    </div>
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">Audio:</span>
                                      <span className="break-all">{fp.audio || "-"}</span>
                                    </div>
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">GPU:</span>
                                      <span className="break-all">{fp.gpu || "-"}</span>
                                    </div>
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">Screen:</span>
                                      <span className="break-all">{fp.screen || "-"}</span>
                                    </div>
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">Cores:</span>
                                      <span className="break-all">{fp.cores || "-"}</span>
                                    </div>
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">Rects:</span>
                                      <span className="break-all">{fp.rects || "-"}</span>
                                    </div>
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">Math:</span>
                                      <span className="break-all">{fp.math || "-"}</span>
                                    </div>
                                    <div className="flex bg-white dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-600">
                                      <span className="w-20 font-bold shrink-0">UserAgent:</span>
                                      <span className="break-all">{fp.userAgent || "-"}</span>
                                    </div>
                                    <div className="mt-2 text-indigo-500 font-bold p-2 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg inline-block w-full break-all">
                                      SEED: {fp.seed}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="text-nota text-gray-600 italic">Impronta non calcolata / vecchi dati.</div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                {macroModalTab === "identita" && (
                  <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-150">

                    <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 border-b border-gray-200 dark:border-gray-600 pb-3 sm:pb-4">

                      <h4 className="text-[15px] sm:text-[15px] font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">

                        <IcProfilo className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-500" /> Identità
                        Separate
                      </h4>
           <div className="text-nota font-semibold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 px-3 sm:px-3 py-1 sm:py-2 rounded-full border border-indigo-100 dark:border-indigo-800 text-center">

                        Formato da {viewingMacro.profileIds.length}{" "}
                        dispositivi
                      </div>
                    </div>
                    <div className="grid grid-cols-1 gap-4">

                      {viewingMacro.profileIds.map((pid: string) => {
                        const profileMsgs = viewingMacroStats.messages.filter(
                          (m) => getDeviceProfile(m) === pid && m.lookingFor,
                        );
                        return (
                          <div
                            key={pid}
                            className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-xl overflow-hidden shadow-sm flex flex-col hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors duration-150 group"
                          >

                            <div className="p-4 sm:p-6 flex flex-col">

                              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 mb-3 sm:mb-4">

                                <div className="flex items-center gap-3 sm:gap-3 min-w-0">

                                  <div
                                    className="w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center shrink-0 text-white font-bold text-[13px] shadow-inner"
                                    style={{
                                      backgroundColor: getProfileColor(pid),
                                    }}
                                  >

                                    <IcProfilo className="w-4 h-4 sm:w-5 sm:h-5" />
                                  </div>
                                  <div className="flex flex-col min-w-0">

                                    <span className="font-bold text-gray-900 dark:text-gray-100 text-[13px] sm:text-[15px] break-words whitespace-pre-wrap">
                                      {profiles[pid]?.name ||
                                        "Profilo senza nome"}
                                    </span>
                                    <span className="text-nota font-mono text-gray-600 dark:text-gray-400 break-words whitespace-pre-wrap mt-1 bg-gray-50 dark:bg-gray-800/50 px-2 py-1 rounded-lg border border-gray-100 dark:border-gray-700 self-start">
                                      {pid}
                                    </span>
                                  </div>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    setEditingProfileId(pid);
                                    setViewingMacroId(null);
                                  }}
                                  className="bg-indigo-50 dark:bg-indigo-900/40 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 font-semibold px-3 min-h-11 md:min-h-9 border border-indigo-200 dark:border-indigo-800 rounded-lg text-[13px] transition-colors shrink-0"
                                >

                                  Modifica Profilo Singolo
                                </button>
                              </div>
                              <div className="w-full">

                                {profileMsgs.length > 0 ? (
                                  <div>

                                    <h5 className="text-nota font-semibold text-gray-600 dark:text-gray-400 mb-1">
                                      {profileMsgs.length} Spotted inviati
                                    </h5>
                                    <div className="divide-y divide-gray-200 dark:divide-gray-700">

                                      {profileMsgs.map((msg) => (
                                        <div
                                          key={msg.id}
                                          className="py-3 flex items-baseline justify-between gap-4"
                                        >

                                          <div className="min-w-0 text-[13px] text-gray-900 dark:text-gray-100 break-words leading-snug">
                                            "{msg.lookingFor}"
                                          </div>
                                          <div className="shrink-0 tabular-nums text-nota text-gray-600 dark:text-gray-400 ">
                                            {msg.createdAt
                                              ? format(
                                                  msg.createdAt.toDate(),
                                                  "dd/MM",
                                                )
                                              : "N/A"}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="bg-gray-50 dark:bg-gray-800/50 rounded-xl p-4 border border-gray-100 dark:border-gray-700 border-dashed flex flex-col items-center justify-center text-center">

                                    <IcAttivita className="w-6 h-6 text-gray-300 mb-2" />
                                    <span className="text-nota font-semibold text-gray-600 dark:text-gray-400 ">
                                      Nessuno Spotted Inviato
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>
                            <div className="p-3 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 sm:hidden">

                              <button
                                onClick={(e) => {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  setEditingProfileId(pid);
                                  setViewingMacroId(null);
                                }}
                                className="w-full bg-white dark:bg-gray-800 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 font-semibold px-4 py-2 border border-gray-200 dark:border-gray-600 rounded-xl text-[12px] transition-colors shadow-sm flex items-center justify-center gap-2"
                              >

                                Modifica Identità
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {macroModalTab === "dettagli" && (
                  <div className="max-w-3xl mx-auto animate-in fade-in slide-in-from-bottom-4 duration-150">

                    <div className="mb-4 sm:mb-6 border-b border-gray-200 dark:border-gray-600 pb-3 sm:pb-4">

                      <h4 className="text-[15px] sm:text-[15px] font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">

                        <IcTecnico className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-500 dark:text-indigo-400" />
                        Informazioni di Rete e Dispositivo
                      </h4>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-4 sm:mb-6">

                      <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-xl border border-gray-200 dark:border-gray-600 flex items-center gap-3 sm:gap-4">

                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center shrink-0 border border-gray-200 dark:border-gray-600 ">

                          <IcOra className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600 dark:text-indigo-400 " />
                        </div>
                        <div>

                          <div className="text-nota font-semibold text-gray-600 dark:text-gray-400 mb-1 sm:mb-1">
                            Primo Avvistamento
                          </div>
                          <div className="text-[12px] sm:text-[13px] font-semibold text-indigo-900 dark:text-indigo-300">
                            {viewingMacroStats.oldest
                              ? format(
                                  viewingMacroStats.oldest,
                                  "dd/MM/yyyy HH:mm",
                                )
                              : "-"}
                          </div>
                        </div>
                      </div>
                      <div className="bg-white dark:bg-gray-800 p-3 sm:p-4 md:p-6 rounded-xl border border-gray-200 dark:border-gray-600 flex items-center gap-3 sm:gap-4">

                        <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center shrink-0 border border-gray-200 dark:border-gray-600 ">

                          <IcAttivita className="w-4 h-4 sm:w-5 sm:h-5 text-indigo-600 dark:text-indigo-400 " />
                        </div>
                        <div>

                          <div className="text-nota font-semibold text-gray-600 dark:text-gray-400 mb-1">
                            Ultimo Avvistamento
                          </div>
                          <div className="text-[13px] font-bold text-indigo-900 dark:text-indigo-300">
                            {viewingMacroStats.newest
                              ? format(
                                  viewingMacroStats.newest,
                                  "dd/MM/yyyy HH:mm",
                                )
                              : "-"}
                          </div>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-4 sm:space-y-6">

                      <div className="bg-white dark:bg-gray-800 p-4 md:p-6 rounded-xl border border-gray-200 dark:border-gray-600">

                        <h4 className="text-[13px] font-semibold text-gray-800 dark:text-gray-200 mb-3 sm:mb-4 flex items-center gap-2">
                          <IcDispositivo className="w-4 h-4 sm:w-5 sm:h-5" /> Segnali
                          Hardware e dispositivi (
                          {viewingMacroStats.hardwareSignals.length})
                        </h4>
                        {viewingMacroStats.hardwareSignals.length > 0 ? (
                          <div className="flex flex-col gap-3">

                            {viewingMacroStats.hardwareSignals.map(
                              (fp) => {
                                let parsed = null;
                                if (fp.startsWith("Browser/Device: ")) {
                                  const raw = fp.replace("Browser/Device: ", "");
                                  parsed = parseUserAgent(raw);
                                  return (
                                    <div key={fp} className="bg-gray-100 dark:bg-gray-700 p-3 rounded-xl border border-gray-200 dark:border-gray-600 space-y-2">
                                      {parsed ? (
                                        <>
                                          <div className="flex flex-wrap gap-2 text-nota font-semibold">
                                            <div className="px-2 py-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg border border-gray-200 dark:border-gray-600">
                                              {parsed.browser} {parsed.instagram?.version ? `v${parsed.instagram.version}` : ''}
                                            </div>
                                            <div className="px-2 py-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg border border-gray-200 dark:border-gray-600">
                                              {parsed.os}
                                            </div>
                                            <div className="px-2 py-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg border border-gray-200 dark:border-gray-600">
                                              Device: {parsed.device}
                                            </div>
                                            {parsed.instagram?.build && (
                                              <div className="px-2 py-1 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg border border-gray-200 dark:border-gray-600">
                                                Build: {parsed.instagram.build}
                                              </div>
                                            )}
                                          </div>
                                          <div className="text-nota font-mono text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800/50 p-2 rounded-lg border border-gray-200 dark:border-gray-600 break-words whitespace-pre-wrap leading-relaxed">
                                            {raw}
                                          </div>
                                        </>
                                      ) : (
                                        <div className="text-nota font-mono text-gray-700 dark:text-gray-300 break-words whitespace-pre-wrap max-w-full">
                                          {fp}
                                        </div>
                                      )}
                                    </div>
                                  );
                                }
                                return (
                                  <span
                                    key={fp}
                                    className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-mono text-nota font-semibold px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600 break-words whitespace-pre-wrap max-w-full inline-block"
                                  >

                                    {fp}
                                  </span>
                                );
                              }
                            )}
                          </div>
                        ) : (
                          <div className="text-[13px] font-medium text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 px-4 py-3 rounded-xl border border-gray-100 dark:border-gray-700 ">
                            Nessun segnale hardware...
                          </div>
                        )}
                      </div>
                      <div className="bg-white dark:bg-gray-800 p-4 md:p-6 rounded-xl border border-gray-200 dark:border-gray-600">

                        <h4 className="text-[13px] font-semibold text-gray-800 dark:text-gray-200 mb-3 sm:mb-4 flex items-center gap-2">
                          <IcRete className="w-4 h-4 sm:w-5 sm:h-5" /> Rete & IP (
                          {viewingMacroStats.ipAddresses.length +
                            viewingMacroStats.netHints.length}
                          )
                        </h4>
                        <div className="space-y-4">
                          {viewingMacroStats.ipAddresses.length + viewingMacroStats.netHints.length === 0 && (
                            <div className="text-[13px] text-gray-600 dark:text-gray-400">Nessun dato</div>
                          )}
                          {viewingMacroStats.ipAddresses.length > 0 && (
                            <div>

                              <div className="text-nota font-semibold text-gray-600 dark:text-gray-400 mb-2">
                                INDIRIZZI DI RETE
                              </div>
                              <div className="flex flex-wrap gap-3">

                                {viewingMacroStats.ipAddresses.map((ip) => (
                                  <span
                                    key={ip}
                                    className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-mono text-nota font-semibold px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600"
                                  >

                                    {ip}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                          {viewingMacroStats.netHints.length > 0 && (
                            <div>

                              <div className="text-nota font-semibold text-gray-600 dark:text-gray-400 mb-2">
                                ALTRI SUGGERIMENTI DI RETE
                              </div>
                              <div className="flex flex-wrap gap-3">

                                {viewingMacroStats.netHints.map((ip) => (
                                  <span
                                    key={ip}
                                    className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-mono text-nota font-semibold px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600"
                                  >

                                    {ip}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="bg-white dark:bg-gray-800 p-4 md:p-6 rounded-xl border border-gray-200 dark:border-gray-600">

                        <h4 className="text-[13px] font-semibold text-gray-800 dark:text-gray-200 mb-3 sm:mb-4 flex items-center gap-2">
                          <IcTecnico className="w-4 h-4 sm:w-5 sm:h-5" /> Configurazione Dispositivo
                        </h4>
                        <div className="flex flex-wrap gap-3">

                          {viewingMacroStats.automationSignals.length + viewingMacroStats.permissionsList.length + viewingMacroStats.storageInfo.length === 0 && (
                            <div className="text-[13px] text-gray-600 dark:text-gray-400">Nessun dato</div>
                          )}
                          {viewingMacroStats.automationSignals.map((bot) => (
                            <span
                              key={bot}
                              className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-mono text-nota font-semibold px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600"
                            >

                              {bot}
                            </span>
                          ))}
                          {viewingMacroStats.permissionsList.map((p) => (
                            <span
                              key={p}
                              className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-mono text-nota font-semibold px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600"
                            >

                              {p}
                            </span>
                          ))}
                          {viewingMacroStats.storageInfo.map((s) => (
                            <span
                              key={s}
                              className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-mono text-nota font-semibold px-2 py-1 rounded-lg border border-gray-200 dark:border-gray-600"
                            >

                              {s}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </Finestra>
      )}
      </AnimatePresence>

      <Suspense fallback={null}>
        <AnimatePresence>
          {exportingMessage && (
            <StoryExportBeta
              message={exportingMessage}
              onClose={() => setExportingMessage(null)}
            />
          )}
        </AnimatePresence>
      </Suspense>

      {/* Notifiche non bloccanti (sostituiscono gli alert).

          Salgono quando c'e' la barra di selezione: erano entrambe ancorate
          in basso e si sovrapponevano proprio nel momento in cui servono di
          piu', cioe' subito dopo un'azione di massa — quando la notifica
          porta "Annulla". */}
      <div
        className={`fixed left-1/2 -translate-x-1/2 z-[3000] flex flex-col items-center gap-2 w-[min(92vw,28rem)] pointer-events-none ${
          isAnySelectMode ? "bottom-32 md:bottom-20" : "bottom-20 md:bottom-4"
        }`}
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
            } else notify("Non sono riuscito a salvare tutto: controlla gli errori", "error");
          }}
          onCancel={() => setVersoScheda(null)}
        />
      )}
      </AnimatePresence>
    </div>
    </MotionConfig>
    </FornitoreStrumenti>
  );
}
