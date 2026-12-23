/*
 * Statistiche, disegno nuovo.
 *
 * Copia di Analytics.tsx con la gerarchia rifatta. File separato perche'
 * il disegno precedente deve restare confrontabile e intatto.
 */
import StatoVuoto from "./pezzi/StatoVuoto";
import { useStrumenti } from "./pezzi/strumenti";
import { useFinestra } from "./pezzi/Finestra";
import React, { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { db } from "../../firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { computeProfileSlotColor } from "../../utils/profiling";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import {
  IcAttivita,
  IcChiudi,
  IcConfigurazione,
  IcDispositivo,
  IcFreccia,
  IcInstagram,
  IcOra,
  IcProfilo,
  IcRete,
  IcSchermo,
  IcTecnico,
  IcZona,
} from "../ui/AcIcons";
interface AnalyticsProps {
  messages: any[];
  profiles: Record<string, any>;
  macroProfiles: any[];
  visits: any[];
}
/*
 * I colori dei grafici: arancio e blu notte del marchio per primi, perche'
 * sono la coppia piu' lontana che c'e' — anche per chi confonde rosso e
 * verde. Con l'arancio e il verde di prima quella coppia si perdeva.
 */
const TINTE = {
  chiaro: ["#c25400", "#234079", "#9a7b12", "#3f7f6c", "#8a7c6b", "#8a4a66"],
  scuro: ["#ff7a1a", "#92abdd", "#e2c256", "#6fc3a5", "#bdb0a0", "#d99bb3"],
};

/** La cornice della finestra di dettaglio. Vive fuori da `.ac-next`. */
function Dettaglio({ nome, onChiudi, children }: { nome: string; onChiudi: () => void; children: React.ReactNode }) {
  const ref = useFinestra<HTMLDivElement>({ esc: onChiudi });
  return (
    <div
      className="ac-next fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-[200] flex justify-center items-end md:items-center p-0 md:p-6"
      onClick={(e) => e.target === e.currentTarget && onChiudi()}
    >
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={nome}
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 24 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        className="outline-none bg-gray-50 dark:bg-gray-900 rounded-t-2xl md:rounded-2xl shadow-2xl w-full max-w-6xl h-[90vh] md:h-auto md:max-h-[85vh] flex flex-col overflow-hidden relative"
      >
        {children}
      </motion.div>
    </div>
  );
}

/** Una scheda con un numero: la stessa, per tutti e otto gli indicatori. */
function Indicatore({ etichetta, valore, ordine, onClick }: { etichetta: string; valore: string; ordine: number; onClick?: () => void }) {
  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: ordine * 0.05 }}
      onClick={onClick}
      className="group relative text-left bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm hover:border-gray-300 dark:hover:border-gray-600 flex flex-col"
    >
      {/* Sul telefono stanno due per riga: numero sopra, nome sotto, la
          freccia nell'angolo. In colonna ne servivano quattro righe, col
          nome perso fra il numero e la freccia. */}
      <span className="order-2 sm:order-1 mt-2 sm:mt-0 min-w-0 text-[13px] leading-snug font-semibold text-gray-600 dark:text-gray-400">
        {etichetta}
      </span>
      <span className="order-1 sm:order-2 sm:mt-2 text-[26px] sm:text-[44px] leading-none font-black tracking-tight tabular-nums text-gray-900 dark:text-gray-100">
        {valore}
      </span>
      <span className="order-3 absolute top-5 right-4 sm:static sm:mt-6 sm:pt-4 sm:border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-[13px] font-semibold text-indigo-700 dark:text-indigo-400">
        <span className="hidden sm:inline">Vedi dettagli</span>
        <IcFreccia className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
      </span>
    </motion.button>
  );
}

/**
 * Il tema è applicato con la classe `dark-theme` sull'elemento radice, che
 * Recharts non può leggere: griglie, tick e tooltip erano codificati con colori
 * chiari e in tema scuro sparivano. Qui lo si osserva e si espone come stato.
 */
const useIsDarkTheme = () => {
  const [isDark, setIsDark] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.classList.contains("dark-theme"),
  );
  useEffect(() => {
    const el = document.documentElement;
    const update = () => setIsDark(el.classList.contains("dark-theme"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(el, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return isDark;
};

/** Quante righe mostrare per volta nei modali di dettaglio. */
const DETAIL_PAGE_SIZE = 50;
const getPlatform = (m: any) => {
  const ua = m.deviceInfo?.userAgent || "";
  const platform = m.deviceInfo?.platform || "Sconosciuto";
  const adv = (m as any).parsedAdvanced;
  const platformLower = platform.toLowerCase();
  const uaLower = ua.toLowerCase();
  const maxTouches =
    adv?.hardware?.maxTouchPoints || adv?.h?.maxTouchPoints || 0;
  const isTouch =
    adv?.hardware?.touchSupport || adv?.h?.touchSupport || maxTouches > 0;
  /* Rilevamento iPad: esplicito o tramite Mac con touch support */ const isExplicitIpad =
    platformLower.includes("ipad") || uaLower.includes("ipad");
  const isIpadMaskedAsMac = platformLower.includes("mac") && isTouch;
  if (isExplicitIpad || isIpadMaskedAsMac) return "iPadOS";
  if (platformLower.includes("iphone") || uaLower.includes("iphone"))
    return "iOS";
  if (platformLower.includes("mac") || uaLower.includes("mac")) return "macOS";
  if (platformLower.includes("win") || uaLower.includes("windows"))
    return "Windows";
  if (platformLower.includes("android") || uaLower.includes("android"))
    return "Android";
  return "Altro";
};
const getBrowser = (m: any) => {
  const ua = m.deviceInfo?.userAgent || "";
  const isIg = ua.includes("Instagram");
  return isIg
    ? "Instagram In-App"
    : ua.includes("Chrome")
      ? "Chrome"
      : ua.includes("Safari") && !ua.includes("Chrome")
        ? "Safari"
        : ua.includes("Firefox")
          ? "Firefox"
          : "Altro";
};
type DetailView = {
  title: string;
  type: "messages" | "profiles" | "macro" | "visits";
  data: any[];
} | null;
export const AnalyticsNext: React.FC<AnalyticsProps> = ({
  messages = [],
  profiles = {},
  macroProfiles = [],
  visits = [],
}) => {
  const [detailView, setDetailView] = useState<DetailView>(null);
  const [isReady, setIsReady] = useState(false);
  const isDark = useIsDarkTheme();
  // I modali di dettaglio renderizzavano OGNI riga del set selezionato: con
  // migliaia di messaggi la tabella bloccava la pagina all'apertura.
  const [detailVisible, setDetailVisible] = useState(DETAIL_PAGE_SIZE);

  // Palette dei grafici, dipendente dal tema.
  const colori = isDark ? TINTE.scuro : TINTE.chiaro;
  const chartTheme = useMemo(
    () => ({
      grid: isDark ? "#3d342b" : "#eae0d0",
      tick: isDark ? "#bdb0a0" : "#5c5348",
      tickStrong: isDark ? "#e9e0d4" : "#2f2923",
      tooltip: {
        borderRadius: "8px",
        border: `1px solid ${isDark ? "#3d342b" : "#ddd0bb"}`,
        boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.25)",
        backgroundColor: isDark ? "#221d19" : "#ffffff",
        color: isDark ? "#f3f4f6" : "#111827",
      } as React.CSSProperties,
      cursorFill: isDark ? "#3d342b" : "#eae0d0",
    }),
    [isDark],
  );
  React.useEffect(() => {
    const timer = setTimeout(() => setIsReady(true), 50);
    return () => clearTimeout(timer);
  }, []);
  React.useEffect(() => {
    setDetailVisible(DETAIL_PAGE_SIZE);
  }, [detailView]);

  React.useEffect(() => {
    if (detailView) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [detailView]);


  const [trackAllBrowsers, setTrackAllBrowsers] = useState(false);
  const [loadingSettings, setLoadingSettings] = useState(true);

  useEffect(() => {
    getDoc(doc(db, "settings", "analytics")).then(snap => {
      if (snap.exists()) {
        setTrackAllBrowsers(!!snap.data().trackAllBrowsers);
      }
      setLoadingSettings(false);
    }).catch((e) => {
      console.warn("Could not load analytics settings", e);
      setLoadingSettings(false);
    });
  }, []);

  const { avvisa, chiedi } = useStrumenti();
  const toggleTrackAllBrowsers = async () => {
    const spegnendo = trackAllBrowsers;
    const testo = spegnendo
      ? "Da adesso il sito raccoglierà i dati SOLO dal browser interno di Instagram.\n\nGli accessi da Safari, Chrome e dagli altri browser non verranno più registrati, per tutti i visitatori. Procedo?"
      : "Da adesso il sito raccoglierà i dati da TUTTI i browser, non solo da quello interno di Instagram. Procedo?";
    const ok = await chiedi({
      kind: "attenzione",
      title: "Cambiare cosa viene raccolto?",
      consequence: testo.replace(" Procedo?", ""),
      confirmLabel: spegnendo ? "Solo Instagram" : "Tutti i browser",
      classico: testo,
    });
    if (!ok) return;
    const newVal = !trackAllBrowsers;
    setTrackAllBrowsers(newVal);
    try {
      await setDoc(doc(db, "settings", "analytics"), { trackAllBrowsers: newVal }, { merge: true });
    } catch (e) {
      console.error("Failed to update settings:", e);
      setTrackAllBrowsers(!newVal);
      avvisa("Non sono riuscito a salvare la scelta", "error");
    }
  };

  const [isAdminTrackingIgnored, setIsAdminTrackingIgnored] = useState(() => {
    try {
      return localStorage.getItem("IGNORE_ANALYTICS") !== "false";
    } catch {
      return true;
    }
  });

  // Il valore predefinito (dispositivo admin escluso) va scritto davvero:
  // useVisitAnalytics legge la chiave e, se assente, tratterebbe l'admin come
  // un visitatore qualsiasi.
  useEffect(() => {
    try {
      if (localStorage.getItem("IGNORE_ANALYTICS") === null) {
        localStorage.setItem("IGNORE_ANALYTICS", "true");
      }
    } catch {}
  }, []);

  const toggleAdminTracking = () => {
    const newVal = !isAdminTrackingIgnored;
    setIsAdminTrackingIgnored(newVal);
    try {
      localStorage.setItem("IGNORE_ANALYTICS", newVal ? "true" : "false");
    } catch {}
  };

  /** Messaggi raggruppati per profilo: evita un filter() per ogni riga. */
  const messagesByProfileId = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const m of messages) {
      const pid = m.computedProfileId || m.profileId;
      if (!pid) continue;
      if (!map.has(pid)) map.set(pid, []);
      map.get(pid)!.push(m);
    }
    return map;
  }, [messages]);

  /** Messaggi raggruppati per gruppo manuale, usati dalla vista macro. */
  const messagesByGroupId = useMemo(() => {
    const map = new Map<string, any[]>();
    for (const m of messages) {
      if (!m.profileGroupId) continue;
      if (!map.has(m.profileGroupId)) map.set(m.profileGroupId, []);
      map.get(m.profileGroupId)!.push(m);
    }
    return map;
  }, [messages]);

  const stats = useMemo(() => {
    const totalViews = messages.length;
    const uniqueDevices = Object.keys(profiles).length;
    const identifiedUsers = macroProfiles.length;
    const postMessages = messages.filter((m) => (!m.type || m.type === "spotted") && (m.when || m.where)).length;
    const sondaggioMessages = messages.filter((m) => m.type === "sondaggio").length;
    const ricercaMessages = messages.filter((m) => m.type === "ricerca" || ((!m.type || m.type === "spotted") && !m.when && !m.where)).length;
    const safeVisits = Array.isArray(visits) ? visits : [];
    const totalVisits = safeVisits.length;
    const submittedVisits = safeVisits.filter((v: any) => v.hasSubmitted).length;
    // Senza visite la conversione NON e' zero: e' indefinita. Mostrare
    // "0.0%" quando il denominatore e' zero e' un numero inventato che
    // sembra misurato — ed e' capitato davvero, con 0 visite e 6 messaggi
    // ricevuti, cioe' una percentuale impossibile presentata come un fatto.
    const conversionRate =
      totalVisits > 0
        ? ((submittedVisits / totalVisits) * 100).toFixed(1)
        : null;
    
    // Visit field tracking
    let totalTimeWhen = 0, totalTimeWhere = 0, totalTimeLookingFor = 0;
    let countWhen = 0, countWhere = 0, countLookingFor = 0;
    const abandoned: Record<string, number> = { when: 0, where: 0, lookingFor: 0, instagram: 0, none: 0 };
    
    /* Traffic by Date */ 
    const last14Days = Array.from(
      { length: 14 },
      (_, i) => {
        const d = startOfDay(subDays(new Date(), 13 - i));
        return { _date: d, date: format(d, "dd/MM"), views: 0, actions: 0 };
      },
    );

    safeVisits.forEach((v: any) => {
      if (v.createdAt) {
        let vDate = v.createdAt;
        if (vDate.toDate) {
          vDate = vDate.toDate();
        } else if (typeof vDate === 'number') {
           vDate = new Date(vDate);
        } else if (typeof vDate === 'string') {
           vDate = new Date(vDate);
        }
        
        if (vDate instanceof Date) {
          const d = startOfDay(vDate).getTime();
          const dayStat = last14Days.find((day) => day._date.getTime() === d);
          if (dayStat) {
            dayStat.views += 1;
          }
        }
      }

      if (v.fieldTimeWhen > 0) { totalTimeWhen += v.fieldTimeWhen; countWhen++; }
      if (v.fieldTimeWhere > 0) { totalTimeWhere += v.fieldTimeWhere; countWhere++; }
      if (v.fieldTimeLookingFor > 0) { totalTimeLookingFor += v.fieldTimeLookingFor; countLookingFor++; }

      if (!v.hasSubmitted && v.exitField && v.exitField !== 'none') {
        let field = v.exitField.replace('fieldTime', ''); // strip 'fieldTime'
        field = field.charAt(0).toLowerCase() + field.slice(1);
        if (abandoned[field] !== undefined) abandoned[field]++;
      } else if (!v.hasSubmitted) {
        abandoned.none++;
      }
    });
    
    const avgTimeWhen = countWhen > 0 ? (totalTimeWhen / countWhen).toFixed(1) : "0";
    const avgTimeWhere = countWhere > 0 ? (totalTimeWhere / countWhere).toFixed(1) : "0";
    const avgTimeLookingFor = countLookingFor > 0 ? (totalTimeLookingFor / countLookingFor).toFixed(1) : "0";

    /* Browser/Platform */ const platforms: Record<string, number> = {};
    const browsers: Record<string, number> = {};
    messages.forEach((m) => {
      if (m.createdAt) {
        const d = startOfDay(m.createdAt.toDate()).getTime();
        const dayStat = last14Days.find((day) => day._date.getTime() === d);
        if (dayStat) {
          if (m.lookingFor || m.type === 'sondaggio') dayStat.actions += 1;
        }
      }
      const pKey = getPlatform(m);
      platforms[pKey] = (platforms[pKey] || 0) + 1;
      const bKey = getBrowser(m);
      browsers[bKey] = (browsers[bKey] || 0) + 1;
    });
    const platformData = Object.entries(platforms)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    const browserData = Object.entries(browsers)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
    return {
      totalViews,
      uniqueDevices,
      identifiedUsers,
      postMessages,
      sondaggioMessages,
      ricercaMessages,
      totalVisits,
      conversionRate,
      abandoned,
      avgTimeWhen,
      avgTimeWhere,
      avgTimeLookingFor,
      trafficData: last14Days,
      platformData,
      browserData,
    };
  }, [messages, profiles, macroProfiles, visits]);
  const detailRows = useMemo(
    () => (detailView ? detailView.data.slice(0, detailVisible) : []),
    [detailView, detailVisible],
  );
  const detailHasMore = !!detailView && detailView.data.length > detailRows.length;

  const kpis = [
    {
      label: "Totale Avvistamenti",
      value: stats.totalViews,
      bg: "bg-indigo-50 dark:bg-indigo-900/40 ",
      text: "text-indigo-600 dark:text-indigo-400 ",
      border:
        "group-hover:border-indigo-200 dark:group-hover:border-indigo-800 ",
      onClick: () =>
        setDetailView({
          title: "Messaggi in tutto",
          type: "messages",
          data: messages,
        }),
    },
    {
      label: "Spotted Effettuati",
      value: stats.postMessages,
      bg: "bg-emerald-50 dark:bg-emerald-900/40 ",
      text: "text-emerald-600",
      border: "group-hover:border-emerald-200",
      onClick: () =>
        setDetailView({
          title: "Spotted",
          type: "messages",
          data: messages.filter((m) => (!m.type || m.type === "spotted") && (m.when || m.where)),
        }),
    },
    {
      label: "Sondaggi Creati",
      value: stats.sondaggioMessages,
      bg: "bg-purple-50 dark:bg-purple-900/40 ",
      text: "text-purple-600",
      border: "group-hover:border-purple-200",
      onClick: () =>
        setDetailView({
          title: "Sondaggi",
          type: "messages",
          data: messages.filter((m) => m.type === "sondaggio"),
        }),
    },
    {
      label: "Ricerche Create",
      value: stats.ricercaMessages,
      bg: "bg-indigo-50 dark:bg-indigo-900/40 ",
      text: "text-indigo-600",
      border: "group-hover:border-indigo-200",
      onClick: () =>
        setDetailView({
          title: "Ricerche",
          type: "messages",
          data: messages.filter((m) => m.type === "ricerca" || ((!m.type || m.type === "spotted") && !m.when && !m.where)),
        }),
    },
    {
      label: "Dispositivi Unici",
      value: stats.uniqueDevices,
      bg: "bg-amber-50 dark:bg-amber-900/40 ",
      text: "text-amber-600",
      border: "group-hover:border-amber-200",
      onClick: () =>
        setDetailView({
          title: "Dispositivi Unici",
          type: "profiles",
          data: Object.entries(profiles).map(([id, doc]) => ({ id, ...doc })),
        }),
    },
    {
      label: "Identità Unificate",
      value: stats.identifiedUsers,
      bg: "bg-purple-50 dark:bg-purple-900/40 ",
      text: "text-purple-600",
      border: "group-hover:border-purple-200",
      onClick: () =>
        setDetailView({
          title: "Identità Unificate",
          type: "macro",
          data: macroProfiles,
        }),
    },
    {
      label: "Totale Utenti (Entrati)",
      value: stats.totalVisits,
      bg: "bg-indigo-50 dark:bg-indigo-900/40 ",
      text: "text-indigo-600 dark:text-indigo-400 ",
      border: "group-hover:border-indigo-200 dark:group-hover:border-indigo-800 ",
      onClick: () =>
        setDetailView({
          title: "Totale Utenti (Entrati)",
          type: "visits",
          data: Array.isArray(visits) ? visits : [],
        }),
    },
    {
      label: "Conversione spotted",
      value: stats.conversionRate === null ? "—" : `${stats.conversionRate}%`,
      bg: "bg-pink-50 dark:bg-pink-900/40 ",
      text: "text-pink-600 dark:text-pink-400 ",
      border: "group-hover:border-pink-200 dark:group-hover:border-pink-800 ",
      onClick: () =>
        setDetailView({
          title: "Conversione spotted",
          type: "visits",
          data: (Array.isArray(visits) ? visits : []).filter((v: any) => v.hasSubmitted),
        }),
    },
  ];
  return (
    <div className="space-y-6 md:space-y-8 pb-8">

      {/*
        La conversione in evidenza.

        Gli otto indicatori erano tutti graficamente identici, ma sette
        raccontano e uno solo dice se c'e' qualcosa da aggiustare: se la
        quota di chi entra e scrive davvero cala, il problema e' nel modulo.
        Annegato fra sette numeri decorativi, nessuno lo guardava.
      */}
      {/*
        Sul telefono i tre numeri stanno su UNA riga, e la spiegazione di
        «non calcolabile» in una sola riga sotto.

        Con zero visite questo blocco era alto circa 205 pixel, un quarto
        dello schermo, per dire «non c'e' niente da dire»: un trattino
        grande come un titolo, una frase che spiega il trattino, e poi gli
        altri due numeri a capo. Ora e' una riga di numeri e una di nota.
        Su schermo largo e' rimasto com'era.
      */}
      <div className="grid grid-cols-3 gap-x-4 gap-y-3 sm:flex sm:flex-wrap sm:items-end sm:gap-x-8 sm:gap-y-4 pb-5 sm:pb-6 border-b border-gray-200 dark:border-gray-700">
        <div className="sm:contents">
          <div className="flex flex-col-reverse justify-end sm:block">
            <div className="text-[12px] sm:font-semibold text-gray-600 dark:text-gray-400 mt-1 sm:mt-0 sm:mb-1">
              <span className="sm:hidden">Conversione</span>
              <span className="hidden sm:inline">Conversione: chi entra e scrive davvero</span>
            </div>
            {stats.conversionRate === null ? (
              <>
                <div className="text-[26px] sm:text-[44px] font-black tracking-tight text-gray-600 dark:text-gray-400 leading-none">
                  —
                </div>
                <div className="hidden sm:block mt-2 text-[12px] text-gray-600 dark:text-gray-400 max-w-xs">
                  Nessuna visita registrata: la percentuale non è calcolabile.
                </div>
              </>
            ) : (
              <div className="text-[26px] sm:text-[44px] font-black tracking-tight text-gray-900 dark:text-gray-100 tabular-nums leading-none">
                {stats.conversionRate}
                <span className="text-[19px] sm:text-[26px] text-gray-600 dark:text-gray-400">%</span>
              </div>
            )}
          </div>
        </div>
        <div className="contents sm:flex sm:items-end sm:gap-6 sm:pb-1">
          <div>
            <div className="text-[26px] font-black tabular-nums text-gray-800 dark:text-gray-200 leading-none">
              {stats.totalVisits ?? "—"}
            </div>
            <div className="text-[12px] text-gray-600 dark:text-gray-400 mt-1">visite</div>
          </div>
          <div>
            <div className="text-[26px] font-black tabular-nums text-gray-800 dark:text-gray-200 leading-none">
              {stats.postMessages + stats.sondaggioMessages + stats.ricercaMessages}
            </div>
            <div className="text-[12px] text-gray-600 dark:text-gray-400 mt-1">messaggi inviati</div>
          </div>
        </div>
        {stats.conversionRate === null && (
          <p className="col-span-3 sm:hidden text-[12px] text-gray-600 dark:text-gray-400">
            Nessuna visita registrata: la percentuale non è calcolabile.
          </p>
        )}
      </div>

      <div className="space-y-12">
        {/* SECTION 1: SPOTTED & MESSAGES */}
        <section className="space-y-6">
          <div className="flex items-start gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-100 dark:border-indigo-800 flex items-center justify-center shrink-0">
              <IcAttivita className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-gray-800 dark:text-gray-200">Avvistamenti & Spotted</h2>
              <p className="text-[12px] text-gray-600 dark:text-gray-400">Quanti ne arrivano, di che tipo, e quanto traffico portano.</p>
              <p className="text-[12px] text-gray-600 dark:text-gray-400 mt-1">Contati {messages.length} messaggi (esclusi quelli messi da parte)</p>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            {kpis.filter(k => ["Totale Avvistamenti", "Spotted Effettuati", "Sondaggi Creati", "Ricerche Create"].includes(k.label)).map((kpi, i) => (
              <Indicatore key={kpi.label} etichetta={kpi.label} valore={kpi.value.toLocaleString()} ordine={i} onClick={kpi.onClick} />
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-8">
                <h3 className="text-[15px] font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-3">
                  Andamento Traffico
                </h3>
                <span className="shrink-0 text-[12px] font-semibold bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 px-3 max-[359px]:px-2 py-2 rounded-xl">
                  Ultimi 14 Giorni
                </span>
              </div>
              <div className="relative h-[200px] sm:h-[240px] w-full">
                {isReady && (
                  <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={stats.trafficData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorViews" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={colori[1]} stopOpacity={0.25} />
                            <stop offset="95%" stopColor={colori[1]} stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="colorActions" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={colori[0]} stopOpacity={0.25} />
                            <stop offset="95%" stopColor={colori[0]} stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="4 4" vertical={false} stroke={chartTheme.grid} />
                        <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: chartTheme.tick, fontWeight: 600 }} dy={8} height={32} />
                        <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: chartTheme.tick, fontWeight: 600 }} dx={-10} />
                        <RechartsTooltip contentStyle={chartTheme.tooltip} cursor={{ stroke: chartTheme.tick, strokeWidth: 1, strokeDasharray: "4 4" }} />
                        <Area animationBegin={0} animationDuration={400} type="monotone" dataKey="views" name="Accessi Totali" stroke={colori[1]} strokeWidth={2} fillOpacity={1} fill="url(#colorViews)" />
                        <Area animationBegin={0} animationDuration={400} type="monotone" dataKey="actions" name="Spotted" stroke={colori[0]} strokeWidth={2} fillOpacity={1} fill="url(#colorActions)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="contents">
              <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col flex-1 relative group overflow-hidden">
                <h3 className="text-[15px] font-semibold text-gray-800 dark:text-gray-200 mb-6 sticky z-10 flex items-center gap-3">
                  Sistemi Operativi
                </h3>
                <div className="h-[160px] sm:h-[180px] w-full relative z-10">
                  {isReady && (
                    <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie animationBegin={0} animationDuration={400} data={stats.platformData} cx="50%" cy="50%" innerRadius={56} outerRadius={80} stroke="none" paddingAngle={5} dataKey="value" className="cursor-pointer focus:outline-none transition-transform hover:scale-105 duration-150" onClick={(data) => setDetailView({ title: `Piattaforma: ${data.name}`, type: "messages", data: messages.filter((m) => getPlatform(m) === data.name) })}>
                            {stats.platformData.map((entry, index) => <Cell key={`cell-${entry.name}`} fill={colori[index % colori.length]} />)}
                          </Pie>
                          <RechartsTooltip contentStyle={chartTheme.tooltip} />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap gap-2 justify-center mt-6 relative z-10 bg-gray-50 dark:bg-gray-900/60 p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                  {stats.platformData.map((p, i) => (
                    <div key={p.name} className="flex items-center gap-2 text-[12px] text-gray-700 dark:text-gray-300 font-semibold bg-white dark:bg-gray-800 px-3 py-2 rounded-xl border border-gray-100 dark:border-gray-700 shadow-sm">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: colori[i % colori.length] }}></div>
                      {p.name} <span className="text-gray-600 dark:text-gray-400 font-medium">({p.value})</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col flex-1">
                <h3 className="text-[15px] font-semibold text-gray-800 dark:text-gray-200 mb-6 flex items-center gap-3">
                  Sorgente Accessi (Browser)
                </h3>
                <div className="relative h-[200px] sm:h-[220px] w-full mt-2">
                  {isReady && (
                    <div style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.browserData} layout="vertical" margin={{ top: 0, right: 0, left: -10, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={chartTheme.grid} />
                          <XAxis type="number" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: chartTheme.tick, fontWeight: 600 }} />
                          <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: chartTheme.tickStrong, fontWeight: "bold" }} width={100} />
                          <RechartsTooltip cursor={{ fill: chartTheme.cursorFill }} contentStyle={chartTheme.tooltip} />
                          <Bar animationBegin={0} animationDuration={400} dataKey="value" name="Visite" fill={colori[0]} barSize={28} radius={[0, 6, 6, 0]} className="cursor-pointer hover:opacity-80 transition-opacity" onClick={(data) => setDetailView({ title: `Sorgente: ${data.name}`, type: "messages", data: messages.filter((m) => getBrowser(m) === data.name) })}>
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: USERS & IDENTITIES */}
        <section className="space-y-6">
          <div className="flex items-start gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-100 dark:border-indigo-800 flex items-center justify-center shrink-0">
              <IcProfilo className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-gray-800 dark:text-gray-200">Dispositivi & Identità</h2>
              <p className="text-[12px] text-gray-600 dark:text-gray-400">Quante persone diverse ci sono dietro i messaggi.</p>
              <p className="text-[12px] text-gray-600 dark:text-gray-400 mt-1">{Object.keys(profiles).length} dispositivi, riuniti in {macroProfiles.length} persone</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:gap-6">
            {kpis.filter(k => ["Dispositivi Unici", "Identità Unificate"].includes(k.label)).map((kpi, i) => (
              <Indicatore key={kpi.label} etichetta={kpi.label} valore={kpi.value.toLocaleString()} ordine={i} onClick={kpi.onClick} />
            ))}
          </div>
        </section>

        {/* SECTION 3: VISITS & FORMS */}
        <section className="space-y-6">
          <div className="flex items-start gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-100 dark:border-indigo-800 flex items-center justify-center shrink-0">
              <IcRete className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h2 className="text-[19px] font-bold text-gray-800 dark:text-gray-200">Visite & Form</h2>
              <p className="text-[12px] text-gray-600 dark:text-gray-400">Quanti arrivano sulla bacheca e quanti arrivano in fondo al modulo.</p>
              <p className="text-[12px] text-gray-600 dark:text-gray-400 mt-1">Su {Array.isArray(visits) ? visits.length : 0} visite registrate</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:gap-6">
            {kpis.filter(k => ["Totale Utenti (Entrati)", "Conversione spotted"].includes(k.label)).map((kpi, i) => (
              <Indicatore key={kpi.label} etichetta={kpi.label} valore={kpi.value.toLocaleString()} ordine={i} onClick={kpi.onClick} />
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 mt-6 md:mt-8">
            {/* Abandonment Rate UI */}
            <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col flex-1">
              <h3 className="text-[15px] font-semibold text-gray-800 dark:text-gray-200 mb-6 flex items-center gap-3">
                Abbandoni per Campo
              </h3>
              <div className="space-y-2 sm:space-y-4">
                <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/60 px-4 py-3 sm:p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">1. Quando?</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.abandoned.when}</span>
                </div>
                <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/60 px-4 py-3 sm:p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">2. Dove?</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.abandoned.where}</span>
                </div>
                <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/60 px-4 py-3 sm:p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">3. Chi cerchi?</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.abandoned.lookingFor}</span>
                </div>
                <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/60 px-4 py-3 sm:p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">Interrotto prima di scrivere</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.abandoned.none}</span>
                </div>
              </div>
            </div>

            {/* Time spent UI */}
            <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col flex-1">
              <h3 className="text-[15px] font-semibold text-gray-800 dark:text-gray-200 mb-6 flex items-center gap-3">
                Tempo medio di compilazione
              </h3>
              <div className="space-y-2 sm:space-y-4">
                <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/60 px-4 py-3 sm:p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">1. Quando?</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.avgTimeWhen}s</span>
                </div>
                <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/60 px-4 py-3 sm:p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">2. Dove?</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.avgTimeWhere}s</span>
                </div>
                <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-900/60 px-4 py-3 sm:p-4 rounded-xl border border-gray-100 dark:border-gray-700">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">3. Chi cerchi?</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.avgTimeLookingFor}s</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>

      {createPortal(
        <AnimatePresence>
          {detailView && (
            <Dettaglio nome={detailView.title} onChiudi={() => setDetailView(null)}>

              {/* Header */}
              <div className="flex items-center justify-between p-4 md:p-8 border-b border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 z-20 shrink-0">

                <div className="flex flex-col gap-1">

         <h2 className="text-[19px] md:text-[26px] font-black text-gray-900 dark:text-gray-100 tracking-tight flex items-center gap-3">

                    {detailView.title}
                    <span className="text-[12px] md:text-[13px] font-semibold bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300 px-3 py-1 rounded-full border border-indigo-100 dark:border-indigo-800 ">
                      {detailView.data.length}
                    </span>
                  </h2>
         <p className="text-[12px] text-gray-600 dark:text-gray-400 font-semibold ">
                    Dettaglio statistica per la voce selezionata
                  </p>
                </div>
                <button
                  onClick={() => setDetailView(null)}
                  aria-label="Chiudi"
                  className="w-11 h-11 md:w-9 md:h-9 flex items-center justify-center bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg text-gray-600 dark:text-gray-300 shrink-0 ml-4"
                >

                  <IcChiudi className="w-5 h-5" />
                </button>
              </div>
              {/* Content Body */}
              <div className="p-0 flex-1 overflow-auto bg-gray-50 dark:bg-gray-800/50 relative pb-8 md:pb-0">

                {detailView.data.length === 0 && (
                  <StatoVuoto scena="eventi" compatto>Nessun dato</StatoVuoto>
                )}
                {/* MESSAGES VIEW */}
                {detailView.data.length > 0 && detailView.type === "messages" && (
                  <div className="flex flex-col w-full">

                    {/* Desktop Table View */}
                    <div className="hidden md:block p-8">

                      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 overflow-hidden shadow-sm">

                        <table className="w-full text-left text-[13px] text-gray-600 dark:text-gray-400 border-collapse">

             <thead className="bg-gray-50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-300 font-semibold text-[12px] border-b border-gray-200 dark:border-gray-600 ">

                            <tr>

                              <th className="px-6 py-4">Data</th>
                              <th className="px-6 py-4 w-1/3">Spotted</th>
                              <th className="px-6 py-4">
                                Informazioni Tecniche
                              </th>
                              <th className="px-6 py-4 text-center">
                                Sistema
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">

                            {detailRows.map((m) => (
                              <tr
                                key={m.id}
                                className="hover:bg-indigo-50 dark:hover:bg-indigo-900/40 transition-colors"
                              >

                                <td className="px-6 py-6 font-bold text-gray-800 dark:text-gray-200 whitespace-nowrap">

                                  {m.createdAt
                                    ? format(
                                        m.createdAt.toDate(),
                                        "dd/MM/yy HH:mm",
                                      )
                                    : "-"}
                                </td>
                                <td className="px-6 py-6">

                                  {m.lookingFor ? (
                                    <div className="bg-white dark:bg-gray-800 rounded-xl p-3 border border-gray-100 dark:border-gray-700 shadow-sm">

                                      <div className="font-bold text-gray-800 dark:text-gray-200 mb-1 leading-relaxed">
                                        "{m.lookingFor}"
                                      </div>
                                      <div className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 flex gap-3">

                                        {m.where && (
                                          <span className="flex items-center gap-1">
                                            <IcZona className="w-4 h-4 text-gray-600 dark:text-gray-400 " />
                                            {m.where}
                                          </span>
                                        )}
                                        {m.when && (
                                          <span className="flex items-center gap-1">
                                            <IcOra className="w-4 h-4 text-gray-600 dark:text-gray-400 " />
                                            {m.when}
                                          </span>
                                        )}
                                      </div>
                                      {m.instagram && (
                                        <div className="text-[12px] text-pink-600 font-semibold mt-2 pt-2 border-t border-gray-50 dark:border-gray-800 flex items-center gap-2">
                                          <IcInstagram className="w-4 h-4" /> @
                                          {m.instagram}
                                        </div>
                                      )}
                                    </div>
                                  ) : (
                                    <span className="text-gray-600 dark:text-gray-400 italic font-medium">
                                      Solo visualizzazione (Nessun messaggio)
                                    </span>
                                  )}
                                </td>
                                <td className="px-6 py-6 min-w-[200px]">

                                  <div className="flex flex-col gap-2">

                                    {m.deviceInfo?.location && (
                                      <div className="text-nota bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-3 py-2 rounded-lg flex items-center gap-2 w-max font-semibold">

                                        <IcZona className="w-4 h-4" />
                                        {m.deviceInfo.location.city},{" "}
                                        {m.deviceInfo.location.country}
                                      </div>
                                    )}
                                    {(() => {
                                      const adv = m.parsedAdvanced;
                                      const ip = adv?.network?.ip || adv?.n?.ip;
                                      if (!ip) return null;
                                      return (
                                        <div className="text-nota font-mono bg-amber-50 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-800 px-3 py-2 rounded-lg w-max font-semibold flex items-center gap-2">
                                          <IcDispositivo className="w-4 h-4" />
                                          IP: {ip}
                                        </div>
                                      );
                                    })()}
                                  </div>
                                </td>
                                <td className="px-6 py-6">

                                  <div className="flex flex-col items-center gap-2">

                                    <span className="text-nota bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-3 py-1 rounded-lg font-semibold w-24 text-center">
                                      {getPlatform(m)}
                                    </span>
                                    <span className="text-nota bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-3 py-1 rounded-lg font-semibold w-24 text-center">
                                      {getBrowser(m)}
                                    </span>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    {/* Mobile Cards View */}
                    <div className="md:hidden flex flex-col p-4 gap-4">

                      {detailRows.map((m) => (
                        <div
                          key={m.id}
                          className="flex flex-col p-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 shadow-sm gap-4"
                        >

                          <div className="flex flex-wrap items-center gap-2 border-b border-gray-100 dark:border-gray-700 pb-4">

                            <span className="mr-auto whitespace-nowrap text-[13px] font-semibold text-gray-800 dark:text-gray-200 flex items-center gap-2">

                              <IcOra className="w-4 h-4 text-gray-600 dark:text-gray-400 " />
                              {m.createdAt
                                ? format(
                                    m.createdAt.toDate(),
                                    "dd/MM/yyyy HH:mm",
                                  )
                                : "-"}
                            </span>
                            <div className="flex gap-2">

               <span className="text-nota bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-2 py-1 rounded-lg font-semibold whitespace-nowrap">
                                {getPlatform(m)}
                              </span>
               <span className="text-nota bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-2 py-1 rounded-lg font-semibold whitespace-nowrap">
                                {getBrowser(m)}
                              </span>
                            </div>
                          </div>
                          <div className="bg-gray-50 dark:bg-gray-900/60 p-4 rounded-xl border border-gray-100 dark:border-gray-700 ">

                            {m.lookingFor ? (
                              <div className="flex flex-col">

                                <div className="font-bold text-gray-900 dark:text-gray-100 text-[13px] leading-relaxed mb-3">
                                  "{m.lookingFor}"
                                </div>
                                <div className="text-nota font-semibold text-gray-600 dark:text-gray-400 flex flex-wrap gap-x-4 gap-y-2">

                                  {m.where && (
                                    <span className="flex items-center gap-2">
                                      <IcZona className="w-4 h-4" />
                                      {m.where}
                                    </span>
                                  )}
                                  {m.when && (
                                    <span className="flex items-center gap-2">
                                      <IcOra className="w-4 h-4" /> {m.when}
                                    </span>
                                  )}
                                </div>
                                {m.instagram && (
                                  <div className="text-nota bg-pink-50 dark:bg-pink-900/40 text-pink-700 dark:text-pink-300 border border-pink-100 dark:border-pink-800 px-3 py-2 rounded-xl font-semibold mt-4 self-start flex items-center gap-2">
                                    <IcInstagram className="w-4 h-4" /> @
                                    {m.instagram}
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="text-[12px] text-gray-600 dark:text-gray-400 italic font-semibold text-center py-2">
                                Visita senza account o messaggio
                              </div>
                            )}
                          </div>
                          {(m.deviceInfo?.location ||
                            (() => {
                              const adv = m.parsedAdvanced;
                              return adv?.network?.ip || adv?.n?.ip;
                            })()) && (
                            <div className="flex flex-wrap gap-2">

                              {m.deviceInfo?.location && (
                                <div className="text-nota bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 px-3 py-2 rounded-lg flex items-center gap-2 font-semibold">

                                  <IcZona className="w-4 h-4" />
                                  {m.deviceInfo.location.city},{" "}
                                  {m.deviceInfo.location.country}
                                </div>
                              )}
                              {(() => {
                                const adv = m.parsedAdvanced;
                                const ip = adv?.network?.ip || adv?.n?.ip;
                                if (!ip) return null;
                                return (
                                  <div className="text-nota font-mono bg-amber-50 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border border-amber-100 dark:border-amber-800 px-3 py-2 rounded-lg flex items-center gap-2 font-semibold">
                                    <IcDispositivo className="w-4 h-4" /> IP: {ip}
                                  </div>
                                );
                              })()}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {/* PROFILES VIEW */}
                {detailView.data.length > 0 && detailView.type === "profiles" && (
                  <div className="flex flex-col w-full">

                    <div className="hidden md:block p-8">

                      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 overflow-hidden shadow-sm">

                        <table className="w-full text-left text-[13px] text-gray-600 dark:text-gray-400 border-collapse">

             <thead className="bg-gray-50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-300 font-semibold text-[12px] border-b border-gray-200 dark:border-gray-600 ">

                            <tr>

                              <th className="px-6 py-4">
                                Identità Profilo
                              </th>
                              <th className="px-6 py-4 text-center">
                                Frequenza
                              </th>
                              <th className="px-6 py-4 w-1/2">
                                Cronologia Spotted Recenti
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">

                            {detailRows.map((p) => {
                              const userMessages =
                                messagesByProfileId.get(p.id) ?? [];
                              const searchMessages = userMessages.filter(
                                (m) => m.lookingFor,
                              );
                              return (
                                <tr
                                  key={p.id}
                                  className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                                >

                                  <td className="px-6 py-6">

                                    <div className="flex items-center gap-4">

                                      <div
                                        className="w-10 h-10 rounded-full flex flex-col items-center justify-center text-white font-bold shrink-0"
                                        style={{
                                          backgroundColor: computeProfileSlotColor((p as { profileIds?: string[] }).profileIds?.[0] ?? p.id),
                                        }}
                                      >

                                        <IcProfilo className="w-5 h-5" />
                                      </div>
                                      <div>

                                        <div className="font-bold text-gray-900 dark:text-gray-100 text-[15px]">
                                          {p.name || "Senza Nome"}
                                        </div>
                                        <div className="text-nota font-mono font-semibold text-gray-600 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 px-2 py-1 rounded-lg mt-2 inline-block">
                                          {p.id}
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-6 py-6 text-center">

                                    <span className="text-[13px] font-bold px-3 py-1 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600">

                                      {userMessages.length} accessi
                                      registrati
                                    </span>
                                  </td>
                                  <td className="px-6 py-6">

                                    {searchMessages.length > 0 ? (
                                      <div className="space-y-3 w-full">

                                        {searchMessages
                                          .slice(0, 3)
                                          .map((sm) => (
                                            <div
                                              key={sm.id}
                                              className="text-[12px] bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 p-3 rounded-xl border border-gray-200 dark:border-gray-600 font-semibold shadow-sm"
                                            >
                                              "{sm.lookingFor}"
                                            </div>
                                          ))}
                                        {searchMessages.length > 3 && (
                     <div className="text-nota font-semibold text-indigo-600 dark:text-indigo-400 px-2 pt-2 text-center w-full block">
                                            +{searchMessages.length - 3} spotted
                                            nascosti
                                          </div>
                                        )}
                                      </div>
                                    ) : (
                                      <span className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 px-3 py-2 rounded-lg border border-gray-100 dark:border-gray-700 block w-max">
                                        Nessuno spotted pubblicato
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <div className="md:hidden flex flex-col p-4 gap-4">

                      {detailRows.map((p) => {
                        const userMessages =
                          messagesByProfileId.get(p.id) ?? [];
                        const searchMessages = userMessages.filter(
                          (m) => m.lookingFor,
                        );
                        return (
                          <div
                            key={p.id}
                            className="flex flex-col p-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 shadow-sm gap-4"
                          >

                            <div className="flex items-center gap-4 pb-4 border-b border-gray-50 dark:border-gray-800">

                              <div
                                className="w-10 h-10 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                                style={{
                                  backgroundColor: computeProfileSlotColor((p as { profileIds?: string[] }).profileIds?.[0] ?? p.id),
                                }}
                              >

                                <IcProfilo className="w-5 h-5" />
                              </div>
                              <div className="min-w-0 flex-1">

                                <div className="font-bold text-gray-900 dark:text-gray-100 text-[15px] truncate">
                                  {p.name || "Senza Nome"}
                                </div>
                                <div className="text-nota font-semibold font-mono bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-600 text-gray-600 dark:text-gray-400 rounded-lg px-3 py-1 mt-2 truncate inline-block">
                                  {p.id}
                                </div>
                              </div>
                            </div>
                            <div className="flex flex-col bg-gray-50 dark:bg-gray-900/60 p-4 rounded-xl border border-gray-100 dark:border-gray-700 gap-3 text-center">

                              <span className="text-nota font-semibold text-gray-600 dark:text-gray-400 ">
                                Accessi Registrati
                              </span>
                              <span className="text-[26px] font-black text-indigo-600 dark:text-indigo-400 block">
                                {userMessages.length}
                              </span>
                            </div>
                            <div className="flex flex-col gap-3 pt-2">

                              <span className="text-nota font-semibold text-indigo-500 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-900/40 px-3 py-2 rounded-lg w-max border border-indigo-100 dark:border-indigo-800 ">
                                Ultimi Spotted
                              </span>
                              {searchMessages.length > 0 ? (
                                <div className="space-y-2 mt-1">

                                  {searchMessages.slice(0, 3).map((sm) => (
                                    <div
                                      key={sm.id}
                                      className="text-nota bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 p-4 rounded-xl border border-gray-200 dark:border-gray-600 shadow-sm font-semibold leading-relaxed"
                                    >
                                      "{sm.lookingFor}"
                                    </div>
                                  ))}
                                  {searchMessages.length > 3 && (
                                    <div className="text-nota text-indigo-600 dark:text-indigo-400 font-semibold text-center py-2">
                                      +{searchMessages.length - 3} spotted
                                      nascosti
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[12px] font-semibold text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-800/50 p-3 rounded-xl border border-gray-100 dark:border-gray-700 text-center block">
                                  Nessun messaggio spot
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
                {/* MACRO PROFILES VIEW */}
                {detailView.data.length > 0 && detailView.type === "macro" && (
                  <div className="flex flex-col w-full">

                    <div className="hidden md:block p-8">

                      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 overflow-hidden shadow-sm">

                        <table className="w-full text-left text-[13px] text-gray-600 dark:text-gray-400 border-collapse">

             <thead className="bg-gray-50 dark:bg-gray-800/50 text-gray-700 dark:text-gray-300 font-semibold text-[12px] border-b border-gray-200 dark:border-gray-600 ">

                            <tr>

                              <th className="px-6 py-4">
                                Macro Profilo Condiviso
                              </th>
                              <th className="px-6 py-4 w-1/2">
                                Profili Correlati e IP
                              </th>
                              <th className="px-6 py-4 text-right">
                                Ultima Acquisizione
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">

                            {detailRows.map((m) => {
                              const relatedMsgs = [
                                ...(m.profileIds ?? []).flatMap(
                                  (pid: string) => messagesByProfileId.get(pid) ?? [],
                                ),
                                ...(messagesByGroupId.get(m.id) ?? []),
                              ];
                              let mostRecentMsg: any = null;
                              const ips = new Set<string>();
                              relatedMsgs.forEach((msg) => {
                                if (
                                  msg.createdAt &&
                                  (!mostRecentMsg?.createdAt ||
                                    msg.createdAt.toMillis() >
                                      mostRecentMsg.createdAt.toMillis())
                                ) {
                                  mostRecentMsg = msg;
                                }
                                const adv = msg.parsedAdvanced || null;
                                const ip = adv
                                  ? adv.network?.ip || adv.n?.ip
                                  : null;
                                if (ip) ips.add(ip);
                              });
                              const uniqueIPs = Array.from(ips);
                              return (
                                <tr
                                  key={m.id}
                                  className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
                                >

                                  <td className="px-6 py-6">

                                    <div className="font-bold text-gray-900 dark:text-gray-100 text-[15px] mb-2 flex items-center gap-2">

                                      {m.name || "Profilo Senza Nome"}
                                    </div>
                                    {m.profileIds.length > 1 && (
                   <div className="text-nota font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/40 px-3 py-1 rounded-lg inline-block border border-purple-100 dark:border-purple-800 ">
                                        Unione di {m.profileIds.length} Profili
                                        Base
                                      </div>
                                    )}
                                  </td>
                                  <td className="px-6 py-6">

                                    <div className="flex flex-col gap-3">

                                      <div className="flex flex-wrap gap-2">

                                        {m.profileIds.map((pid: string) => (
                                          <span
                                            key={pid}
                                            className="text-nota font-semibold font-mono bg-white dark:bg-gray-800 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-600 shadow-sm text-gray-600 dark:text-gray-400 flex items-center gap-2"
                                          >

                                            <IcDispositivo className="w-4 h-4 text-gray-600 dark:text-gray-400 " />
                                            {pid.substring(0, 12)}...
                                          </span>
                                        ))}
                                      </div>
                                      {uniqueIPs.length > 0 && (
                                        <div className="flex flex-wrap gap-2 mt-1">

                                          {uniqueIPs.map((ip) => (
                                            <span
                                              key={ip}
                                              className="text-nota font-semibold font-mono bg-amber-50 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-3 py-1 sm:py-2 rounded-xl border border-amber-100 dark:border-amber-800 shadow-sm flex items-center gap-2"
                                            >

                                              <IcRete className="w-4 h-4 text-amber-500" />
                                              {ip}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-6 py-6 text-right">

                                    <span className="text-nota font-semibold text-gray-800 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 border border-gray-200 dark:border-gray-600 px-3 py-2 rounded-xl whitespace-nowrap">
                                      {mostRecentMsg?.createdAt
                                        ? format(
                                            mostRecentMsg.createdAt.toDate(),
                                            "dd/MM/yyyy HH:mm",
                                          )
                                        : "Sconosciuto"}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <div className="md:hidden flex flex-col p-4 gap-4">

                      {detailRows.map((m) => {
                        const relatedMsgs = [
                          ...(m.profileIds ?? []).flatMap(
                            (pid: string) => messagesByProfileId.get(pid) ?? [],
                          ),
                          ...(messagesByGroupId.get(m.id) ?? []),
                        ];
                        let mostRecentMsg: any = null;
                        const ips = new Set<string>();
                        relatedMsgs.forEach((msg) => {
                          if (
                            msg.createdAt &&
                            (!mostRecentMsg?.createdAt ||
                              msg.createdAt.toMillis() >
                                mostRecentMsg.createdAt.toMillis())
                          ) {
                            mostRecentMsg = msg;
                          }
                          const adv = msg.parsedAdvanced || null;
                          const ip = adv ? adv.network?.ip || adv.n?.ip : null;
                          if (ip) ips.add(ip);
                        });
                        const uniqueIPs = Array.from(ips);
                        return (
                          <div
                            key={m.id}
                            className="flex flex-col p-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 shadow-sm gap-4"
                          >

                            <div className="flex flex-col border-b border-gray-50 dark:border-gray-800 pb-4">

                              <div className="font-bold text-gray-900 dark:text-gray-100 text-[19px]">
                                {m.name || "Profilo Senza Nome"}
                              </div>
                              {m.profileIds.length > 1 && (
                                <div className="text-nota font-semibold text-purple-700 dark:text-purple-300 bg-purple-50 dark:bg-purple-900/40 px-3 py-2 rounded-lg inline-block w-max border border-purple-100 dark:border-purple-800 mt-3 ">
                                  Condivide {m.profileIds.length} Profili
                                </div>
                              )}
                            </div>
                            <div className="bg-gray-50 dark:bg-gray-800/50 p-4 flex flex-col gap-3 rounded-xl border border-gray-100 dark:border-gray-700 ">

                              <span className="text-nota font-semibold text-gray-600 dark:text-gray-400 flex items-center gap-2">
                                <IcTecnico className="w-4 h-4" /> Dispositivi
                                Collegati
                              </span>
                              <div className="flex flex-wrap gap-2">

                                {m.profileIds.map((pid: string) => (
                                  <span
                                    key={pid}
                                    className="text-nota font-semibold font-mono bg-white dark:bg-gray-800 px-3 py-2 rounded-xl border border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 shadow-sm flex items-center gap-1"
                                  >

                                    {pid.substring(0, 10)}...
                                  </span>
                                ))}
                              </div>
                              {uniqueIPs.length > 0 && (
                                <>

                                  <span className="text-nota font-semibold text-amber-600 flex items-center gap-2 mt-2">
                                    <IcRete className="w-4 h-4" /> IP
                                    Tracciati
                                  </span>
                                  <div className="flex flex-wrap gap-2">

                                    {uniqueIPs.map((ip) => (
                                      <span
                                        key={ip}
                                        className="text-nota font-semibold font-mono bg-amber-50 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 px-3 py-2 rounded-xl border border-amber-100 dark:border-amber-800 shadow-sm flex items-center gap-1"
                                      >

                                        {ip}
                                      </span>
                                    ))}
                                  </div>
                                </>
                              )}
                            </div>
                            <div className="flex items-center justify-between pt-2">

                              <span className="text-nota font-semibold text-gray-600 dark:text-gray-400 ">
                                Ultima acquisizione
                              </span>
                              <span className="text-[12px] font-semibold text-gray-800 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 shadow-sm px-3 py-2 rounded-xl flex items-center gap-2 whitespace-nowrap">

                                <IcOra className="w-4 h-4 text-gray-600 dark:text-gray-400 " />
                                {mostRecentMsg?.createdAt
                                  ? format(
                                      mostRecentMsg.createdAt.toDate(),
                                      "dd/MM/yyyy HH:mm",
                                    )
                                  : "-"}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* VISITS VIEW */}
                {detailView.type === "visits" && (
                  <div className="flex flex-col w-full">
                    <div className="hidden md:block p-8">
                      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 overflow-hidden shadow-sm">
                        <table className="min-w-full text-left border-collapse">
                          <thead>
                            <tr className="bg-gray-50 dark:bg-gray-900 border-b border-gray-100 dark:border-gray-700">
               <th className="px-6 py-4 text-[12px] font-semibold text-gray-600 dark:text-gray-400">
                                Date / Time
                              </th>
               <th className="px-6 py-4 text-[12px] font-semibold text-gray-600 dark:text-gray-400">
                                Status
                              </th>
               <th className="px-6 py-4 text-[12px] font-semibold text-gray-600 dark:text-gray-400">
                                Timings
                              </th>
               <th className="px-6 py-4 text-[12px] font-semibold text-gray-600 dark:text-gray-400">
                                Platform / Browser
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                            {detailRows.map((v) => (
                              <tr key={v.id} className="hover:bg-indigo-50 dark:hover:bg-indigo-900/40 transition-colors">
                                <td className="px-6 py-4">
                                  <div className="flex items-center gap-2">
                                    <IcOra className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                                    <span className="text-[13px] font-bold text-gray-800 dark:text-gray-200">
                                      {v.createdAt ? format(v.createdAt.toDate ? v.createdAt.toDate() : new Date(v.createdAt), "dd/MM/yyyy HH:mm") : "-"}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  {v.hasSubmitted ? (
                                    <span className="px-2 py-1 text-[12px] font-semibold bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 rounded-lg">Completato</span>
                                  ) : (
                                    <div className="flex flex-col gap-1">
                                      <span className="px-2 py-1 text-[12px] font-semibold bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 rounded-lg inline-block w-fit">Abbandonato</span>
                                      {v.exitField && v.exitField !== 'none' && <span className="text-[12px] text-gray-600 dark:text-gray-400">dopo {v.exitField.replace('fieldTime', '')}</span>}
                                    </div>
                                  )}
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex gap-2">
                                    <span className="text-[12px] font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-lg">W: {v.fieldTimeWhen || 0}s</span>
                                    <span className="text-[12px] font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-lg">D: {v.fieldTimeWhere || 0}s</span>
                                    <span className="text-[12px] font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-lg">C: {v.fieldTimeLookingFor || 0}s</span>
                                  </div>
                                </td>
                                <td className="px-6 py-4">
                                  <div className="flex flex-col">
                                    <span className="text-[13px] font-medium text-gray-900 dark:text-gray-100 space-x-1 flex items-center">
                                      {v.platform === "iOS" && <IcSchermo className="inline w-4 h-4 text-gray-600 dark:text-gray-400"/>}
                                      {v.platform === "Android" && <IcSchermo className="inline w-4 h-4 text-emerald-500"/>}
                                      {(v.platform === "Mac OS" || v.platform === "Windows") && <IcDispositivo className="inline w-4 h-4 text-indigo-500"/>}
                                      <span>{v.platform || "-"}</span>
                                    </span>
                                    <span className="text-[12px] text-gray-600 dark:text-gray-400">{v.browser || "-"}</span>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                    <div className="md:hidden flex flex-col p-4 gap-4">
                      {detailRows.map((v) => (
                        <div key={v.id} className="flex flex-col p-4 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-600 shadow-sm gap-4">
                          <div className="flex justify-between items-center bg-gray-50 dark:bg-gray-900 p-3 rounded-xl border border-gray-100 dark:border-gray-700">
                            <span className="text-[12px] font-semibold text-gray-600 flex items-center gap-2 dark:text-gray-400">
                              <IcOra className="w-4 h-4" />
                              {v.createdAt ? format(v.createdAt.toDate ? v.createdAt.toDate() : new Date(v.createdAt), "dd/MM/yyyy HH:mm") : "-"}
                            </span>
                            {v.hasSubmitted ? (
                              <span className="px-2 py-1 text-[12px] font-semibold bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 rounded-lg">Completato</span>
                            ) : (
                              <span className="px-2 py-1 text-[12px] font-semibold bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300 rounded-lg">Abbandonato</span>
                            )}
                          </div>
                          <div>
                            <span className="text-[12px] font-semibold text-gray-600 mb-1 block dark:text-gray-400">Timings (s)</span>
                            <div className="flex gap-2">
                              <span className="text-[12px] font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-lg">When: {v.fieldTimeWhen || 0}</span>
                              <span className="text-[12px] font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-lg">Where: {v.fieldTimeWhere || 0}</span>
                              <span className="text-[12px] font-mono bg-gray-100 dark:bg-gray-800 px-2 py-1 rounded-lg">Who: {v.fieldTimeLookingFor || 0}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {detailHasMore && (
                  <div className="flex flex-col items-center gap-2 py-8">
                    <span className="text-[12px] font-semibold text-gray-600 dark:text-gray-400">
                      {detailRows.length} di {detailView.data.length}
                    </span>
                    <button
                      onClick={() =>
                        setDetailVisible((v) => v + DETAIL_PAGE_SIZE)
                      }
                      className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-su-accento text-[13px] font-bold shadow-sm transition-colors"
                    >
                      Mostra altri {Math.min(
                        DETAIL_PAGE_SIZE,
                        detailView.data.length - detailRows.length,
                      )}
                    </button>
                  </div>
                )}
              </div>
            </Dettaglio>
        )}
      </AnimatePresence>,
      document.body
    )}
      {/* Questi due interruttori non sono statistiche: sono configurazione.
          Stavano al secondo e terzo posto della pagina, SOPRA i numeri,
          cioe' nel punto piu' visto, per due comandi che si toccano una
          volta l'anno. Ora stanno in fondo, dopo i dati. */}
      <div className="pt-4 border-t border-gray-200 dark:border-gray-700">
      <div className="flex flex-col gap-4">
        <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-100 dark:border-indigo-800 flex items-center justify-center shrink-0">
              <IcConfigurazione className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h3 className="text-[13px] font-bold text-gray-800 dark:text-gray-200">Tracciamento Accessi</h3>
              <p className="text-[12px] text-gray-600 dark:text-gray-400">Modalità per raccogliere analytics degli utenti.</p>
            </div>
          </div>
          <div className="flex items-center justify-between sm:justify-start gap-3">
            {/* Un'etichetta sola. Con due, una per lato, non si capisce
                quale sia lo stato e quale la destinazione: l'interruttore
                diceva "Solo Instagram [ ] Tutti i browser" e per leggerlo
                bisognava indovinare da che parte fosse acceso. */}
            <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-200">
              {trackAllBrowsers ? "Tutti i browser" : "Solo Instagram"}
            </span>
            <button 
              type="button" 
              role="switch" 
              aria-checked={trackAllBrowsers}
              disabled={loadingSettings}
              onClick={toggleTrackAllBrowsers}
              className={`relative after:absolute after:-inset-2.5 inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${trackAllBrowsers ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'}`}
            >
              <span className="sr-only">Raccogli da tutti i browser</span>
              <span aria-hidden="true" className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-150 ease-in-out ${trackAllBrowsers ? 'translate-x-5 dark:bg-gray-900' : 'translate-x-0 dark:bg-gray-400'}`}></span>
            </button>

          </div>
        </div>

        <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/40 border border-indigo-100 dark:border-indigo-800 flex items-center justify-center shrink-0">
              <IcConfigurazione className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h3 className="text-[13px] font-bold text-gray-800 dark:text-gray-200">Modalità Admin (Il tuo dispositivo)</h3>
              <p className="text-[12px] text-gray-600 dark:text-gray-400">Se attiva, il tuo dispositivo viene escluso dalle statistiche.</p>
            </div>
          </div>
          <div className="flex items-center justify-between sm:justify-start gap-3">
            <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-200">
              {isAdminTrackingIgnored
                ? "Il tuo dispositivo è escluso"
                : "Il tuo dispositivo viene contato"}
            </span>
            <button 
              type="button" 
              role="switch" 
              aria-checked={isAdminTrackingIgnored}
              onClick={toggleAdminTracking}
              className={`relative after:absolute after:-inset-2.5 inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150 ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 focus-visible:ring-offset-2 ${isAdminTrackingIgnored ? 'bg-indigo-600' : 'bg-gray-200 dark:bg-gray-700'}`}
            >
              <span className="sr-only">Ignora Admin</span>
              <span aria-hidden="true" className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-150 ease-in-out ${isAdminTrackingIgnored ? 'translate-x-5 dark:bg-gray-900' : 'translate-x-0 dark:bg-gray-400'}`}></span>
            </button>

          </div>
        </div>
      </div>

      {/* Analytics Sections */}
      </div>
    </div>
  );
};
