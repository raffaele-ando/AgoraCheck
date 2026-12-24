/*
 * Statistiche, disegno nuovo.
 *
 * Copia di Analytics.tsx con la gerarchia rifatta. File separato perche'
 * il disegno precedente deve restare confrontabile e intatto.
 */
import StatoVuoto from "./pezzi/StatoVuoto";
import DettaglioStatistiche, { type TipoDettaglio } from "./pezzi/DettaglioStatistiche";
import { TitoloSezione } from "./pezzi/Titoli";
import { giorno, numero } from "./pezzi/parole";
import { useStrumenti } from "./pezzi/strumenti";
import { daSotto, useFinestra, VELO } from "./pezzi/Finestra";
import React, { useMemo, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "motion/react";
import { db } from "../../firebase";
import { doc, getDoc, setDoc } from "firebase/firestore";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import { subDays, startOfDay } from "date-fns";
import {
  IcAttivita,
  IcChiudi,
  IcConfigurazione,
  IcFreccia,
  IcProfilo,
  IcRete,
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
  const [moto] = useState(daSotto);
  return (
    <motion.div
      {...VELO}
      className="ac-next fixed inset-0 bg-gray-900/40 backdrop-blur-sm z-[200] flex justify-center items-end md:items-center p-0 md:p-6"
      onClick={(e) => e.target === e.currentTarget && onChiudi()}
    >
      <motion.div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={nome}
        {...moto}
        className="outline-none bg-gray-50 dark:bg-gray-900 rounded-t-2xl md:rounded-2xl shadow-2xl w-full max-w-6xl h-[90vh] md:h-auto md:max-h-[85vh] flex flex-col overflow-hidden relative"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

/**
 * Quanti per ciascuno: una barra a testa, dalla piu' lunga.
 *
 * I sistemi operativi erano una ciambella e i browser delle barre, uno
 * accanto all'altro per dire la stessa cosa. Le lunghezze si confrontano a
 * occhio, gli angoli no. Il numero sta in fondo alla barra, quindi non serve
 * una scala da leggere sotto; e ogni riga e' un pulsante, da tastiera anche.
 */
function Barre({ titolo, dati, onScegli }: { titolo: string; dati: { name: string; value: number }[]; onScegli: (nome: string) => void }) {
  const max = Math.max(1, ...dati.map((d) => d.value));
  return (
    <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm">
      <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100 mb-2">{titolo}</h3>
      {dati.length === 0 ? (
        <StatoVuoto scena="eventi" compatto>Nessun dato</StatoVuoto>
      ) : (
        <ul>
          {[...dati].sort((a, b) => b.value - a.value).map((d) => (
            <li key={d.name}>
              <button
                onClick={() => onScegli(d.name)}
                className="group w-full min-h-11 -mx-2 px-2 box-content rounded-lg flex items-center gap-3 text-left text-[13px] hover:bg-gray-50 dark:hover:bg-gray-700/40"
              >
                <span className="w-28 sm:w-36 shrink-0 font-semibold text-gray-700 dark:text-gray-300 leading-tight">{d.name}</span>
                <span className="flex-1 min-w-0 flex items-center gap-2">
                  <span className="h-5 rounded-r-md bg-indigo-600 min-w-[2px]" style={{ width: `calc((100% - 3rem) * ${d.value / max})` }} />
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100">{d.value}</span>
                </span>
                <IcFreccia className="w-4 h-4 shrink-0 text-indigo-700 dark:text-indigo-400" />
              </button>
            </li>
          ))}
        </ul>
      )}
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

/** Un interruttore con accanto cosa succede adesso, non cosa succederebbe. */
function Interruttore({ nome, spiega, acceso, fermo, onCambia }: { nome: string; spiega: string; acceso: boolean; fermo?: boolean; onCambia: () => void }) {
  return (
    <label className="px-4 sm:px-6 py-4 flex items-center justify-between gap-4 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-gray-900 dark:text-gray-100">{nome}</span>
        <span className="block mt-1 text-[12px] text-gray-600 dark:text-gray-400">{spiega}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={acceso}
        aria-label={nome}
        disabled={fermo}
        onClick={onCambia}
        className={`relative after:absolute after:-inset-3 inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${acceso ? "bg-indigo-600" : "bg-gray-400 dark:bg-gray-600"}`}
      >
        <span aria-hidden="true" className={`pointer-events-none h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${acceso ? "translate-x-5" : "translate-x-0"}`} />
      </button>
    </label>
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
  const platform = m.deviceInfo?.platform || "";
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
    ? "Instagram"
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
  type: TipoDettaglio;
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
      title: spegnendo ? "Contare solo chi arriva da Instagram?" : "Contare tutti i browser?",
      consequence: spegnendo
        ? "Le visite da Safari, Chrome e dagli altri browser non verranno più registrate, per nessuno."
        : "Da adesso si registrano anche le visite che non arrivano da Instagram.",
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
        return { _date: d, date: giorno(d), views: 0, actions: 0 };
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

  /*
   * Ogni numero ha un nome, e la finestra che apre porta lo stesso. Prima
   * «Totale Avvistamenti» apriva «Messaggi in tutto», e «Totale Utenti
   * (Entrati)» contava le visite, non le persone.
   */
  const apri = (title: string, type: TipoDettaglio, data: any[]) => () => setDetailView({ title, type, data });
  const senzaDettagli = (m: any) => (!m.type || m.type === "spotted") && !m.when && !m.where;
  const visiteSicure: any[] = Array.isArray(visits) ? visits : [];
  const indicatori = {
    messaggi: [
      { nome: "Messaggi", valore: numero(stats.totalViews), apri: apri("Messaggi", "messages", messages) },
      {
        nome: "Spotted",
        valore: numero(stats.postMessages),
        apri: apri("Spotted", "messages", messages.filter((m) => (!m.type || m.type === "spotted") && (m.when || m.where))),
      },
      {
        nome: "Sondaggi",
        valore: numero(stats.sondaggioMessages),
        apri: apri("Sondaggi", "messages", messages.filter((m) => m.type === "sondaggio")),
      },
      {
        nome: "Ricerche",
        valore: numero(stats.ricercaMessages),
        apri: apri("Ricerche", "messages", messages.filter((m) => m.type === "ricerca" || senzaDettagli(m))),
      },
    ],
    persone: [
      { nome: "Profili", valore: numero(stats.identifiedUsers), apri: apri("Profili", "macro", macroProfiles) },
      {
        nome: "Dispositivi",
        valore: numero(stats.uniqueDevices),
        apri: apri("Dispositivi", "profiles", Object.entries(profiles).map(([id, doc]) => ({ id, ...doc }))),
      },
    ],
    visite: [
      { nome: "Visite", valore: numero(stats.totalVisits), apri: apri("Visite", "visits", visiteSicure) },
      {
        nome: "Conversione",
        valore: stats.conversionRate === null ? "—" : `${stats.conversionRate.replace(".", ",")}%`,
        apri: apri("Conversione", "visits", visiteSicure.filter((v) => v.hasSubmitted)),
      },
    ],
  };
  const messaggiDi = (r: any) => [
    ...(r.profileIds ?? [r.id]).flatMap((pid: string) => messagesByProfileId.get(pid) ?? []),
    ...(r.profileIds ? (messagesByGroupId.get(r.id) ?? []) : []),
  ];
  return (
    <div className="space-y-6 md:space-y-8 pb-8">

      {/* Qui stavano tre numeri in grande — conversione, visite, messaggi —
          che le schede sotto ripetevano uguali. Ogni numero sta una volta
          sola, nella sua sezione, dove si apre e si spiega. */}
      <div className="space-y-12">
        {/* SECTION 1: SPOTTED & MESSAGES */}
        <section className="space-y-6">
          <TitoloSezione Icona={IcAttivita} titolo="Attività">
            Nuovi e archiviati insieme, senza i profili esclusi dalle statistiche.
          </TitoloSezione>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-6">
            {indicatori.messaggi.map((k, i) => (
              <Indicatore key={k.nome} etichetta={k.nome} valore={k.valore} ordine={i} onClick={k.apri} />
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            <div className="lg:col-span-2 bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-3">
                  Andamento
                </h3>
                <span className="shrink-0 text-[12px] text-gray-600 dark:text-gray-400">
                  Ultimi 14 giorni
                </span>
              </div>
              <div className={`relative w-full ${stats.trafficData.some((d) => d.views || d.actions) ? "h-[200px] sm:h-[240px]" : ""}`}>
                {/* Una riga piatta sullo zero sembra un grafico rotto. */}
                {!stats.trafficData.some((d) => d.views || d.actions) ? (
                  <StatoVuoto scena="eventi" compatto className="h-full">Nessun dato</StatoVuoto>
                ) : isReady && (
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
                        <Area animationBegin={0} animationDuration={400} type="monotone" dataKey="views" name="Visite" stroke={colori[1]} strokeWidth={2} fillOpacity={1} fill="url(#colorViews)" />
                        <Area animationBegin={0} animationDuration={400} type="monotone" dataKey="actions" name="Messaggi" stroke={colori[0]} strokeWidth={2} fillOpacity={1} fill="url(#colorActions)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <Barre
              titolo="Sistema operativo"
              dati={stats.platformData}
              onScegli={(nome) => setDetailView({ title: `Messaggi da ${nome}`, type: "messages", data: messages.filter((m) => getPlatform(m) === nome) })}
            />
            <Barre
              titolo="Browser"
              dati={stats.browserData}
              onScegli={(nome) => setDetailView({ title: `Messaggi da ${nome}`, type: "messages", data: messages.filter((m) => getBrowser(m) === nome) })}
            />
          </div>
        </section>

        {/* SECTION 2: USERS & IDENTITIES */}
        <section className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <TitoloSezione Icona={IcProfilo} titolo="Persone">
            Quante persone diverse ci sono dietro ai messaggi, e da quanti dispositivi scrivono.
          </TitoloSezione>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:gap-6">
            {indicatori.persone.map((k, i) => (
              <Indicatore key={k.nome} etichetta={k.nome} valore={k.valore} ordine={i} onClick={k.apri} />
            ))}
          </div>
          </div>
        </section>

        {/* SECTION 3: VISITS & FORMS */}
        <section className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
          <TitoloSezione Icona={IcRete} titolo="Visite">
            Quanti aprono la bacheca, e quanti arrivano a mandare un messaggio.
            {stats.conversionRate === null && " Nessuna visita registrata: la conversione non si può calcolare."}
          </TitoloSezione>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:gap-6">
            {indicatori.visite.map((k, i) => (
              <Indicatore key={k.nome} etichetta={k.nome} valore={k.valore} ordine={i} onClick={k.apri} />
            ))}
          </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-6 items-start">
            {/* Abandonment Rate UI */}
            <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col flex-1">
              <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100 mb-2 flex items-center gap-3">
                Dove si fermano
              </h3>
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                <div className="flex justify-between items-center py-3">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">Quando</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.abandoned.when}</span>
                </div>
                <div className="flex justify-between items-center py-3">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">Dove</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.abandoned.where}</span>
                </div>
                <div className="flex justify-between items-center py-3">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">Messaggio</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.abandoned.lookingFor}</span>
                </div>
                <div className="flex justify-between items-center py-3">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">Prima di scrivere</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.abandoned.none}</span>
                </div>
              </div>
            </div>

            {/* Time spent UI */}
            <div className="bg-white dark:bg-gray-800 p-4 sm:p-6 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm flex flex-col flex-1">
              <h3 className="text-[15px] font-semibold text-gray-900 dark:text-gray-100 mb-2 flex items-center gap-3">
                Tempo medio per campo
              </h3>
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                <div className="flex justify-between items-center py-3">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">Quando</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.avgTimeWhen.replace(".", ",")} s</span>
                </div>
                <div className="flex justify-between items-center py-3">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">Dove</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.avgTimeWhere.replace(".", ",")} s</span>
                </div>
                <div className="flex justify-between items-center py-3">
                  <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">Messaggio</span>
                  <span className="font-bold tabular-nums text-gray-900 dark:text-gray-100 text-[19px]">{stats.avgTimeLookingFor.replace(".", ",")} s</span>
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
              <div className="flex items-center justify-between gap-4 px-4 md:px-6 py-3 md:py-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 z-20 shrink-0">
                <h2 className="min-w-0 text-[19px] leading-7 font-bold text-gray-900 dark:text-gray-100">
                  {detailView.title}{" "}
                  <span className="font-normal tabular-nums text-gray-600 dark:text-gray-400">{numero(detailView.data.length)}</span>
                </h2>
                <button
                  onClick={() => setDetailView(null)}
                  aria-label="Chiudi"
                  className="w-11 h-11 md:w-9 md:h-9 flex items-center justify-center bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-lg text-gray-600 dark:text-gray-300 shrink-0"
                >

                  <IcChiudi className="w-5 h-5" />
                </button>
              </div>
              {/* Content Body */}
              <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900 p-4 md:p-6">

                {detailView.data.length === 0 && (
                  <StatoVuoto scena="eventi" compatto>Nessun dato</StatoVuoto>
                )}
                {detailView.data.length > 0 && (
                  <DettaglioStatistiche
                    tipo={detailView.type}
                    righe={detailRows}
                    messaggiDi={messaggiDi}
                    sistema={getPlatform}
                    browser={getBrowser}
                  />
                )}
                {detailHasMore && (
                  <div className="flex flex-col items-center gap-2 py-8">
                    <span className="text-[12px] tabular-nums text-gray-600 dark:text-gray-400">
                      {numero(detailRows.length)} di {numero(detailView.data.length)}
                    </span>
                    <button
                      onClick={() =>
                        setDetailVisible((v) => v + DETAIL_PAGE_SIZE)
                      }
                      className="min-h-11 md:min-h-9 px-4 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 text-[13px] font-semibold"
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
      <section className="space-y-4">
        <TitoloSezione Icona={IcConfigurazione} titolo="Cosa si conta" />
        <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm divide-y divide-gray-200 dark:divide-gray-700">
          <Interruttore
            nome="Tutti i browser"
            spiega={trackAllBrowsers ? "Si registrano le visite da qualsiasi browser." : "Si registrano solo le visite che arrivano da Instagram."}
            acceso={trackAllBrowsers}
            fermo={loadingSettings}
            onCambia={toggleTrackAllBrowsers}
          />
          <Interruttore
            nome="Anche questo dispositivo"
            spiega={isAdminTrackingIgnored ? "Le tue visite da qui non si contano." : "Le tue visite da qui si contano come quelle degli altri."}
            acceso={!isAdminTrackingIgnored}
            onCambia={toggleAdminTracking}
          />
        </div>
      </section>
    </div>
  );
};
