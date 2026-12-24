/*
 * L'intestazione della dashboard.
 *
 * Prima erano due piani per circa 130 pixel: logo, la scritta "DASHBOARD"
 * (che diceva dove sei a chi lo sapeva gia'), un contatore su cui non si
 * agisce, il bottone Selezione, tema, indirizzo di posta, esci — e sotto,
 * sei schede tutte dello stesso peso, benche' "Messaggi" si apra cento
 * volte al giorno e "Impostazioni" tre volte l'anno.
 *
 * Qui e' una riga sola: tre sezioni di lavoro e un menu per il resto.
 */
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { createPortal } from "react-dom";
import Finestra, { ENTRA, ESCE } from "./pezzi/Finestra";
import { BORDATO } from "./pezzi/stili";
import {
  IcConfigurazione,
  IcMessaggi,
  IcModello,
  IcProfilo,
  IcStatistiche,
} from "../ui/AcIcons";
import { PAGINE, STRUMENTI_STUDIO, quanti } from "./pezzi/parole";

/** Le schede, per poterle validare quando arrivano dall'indirizzo. */
export const SCHEDE_VALIDE = [
  "messages",
  "profiles",
  "analytics",
  "story_template",
  "carousel",
  "settings",
  "studio",
] as const;

export type NextTab = (typeof SCHEDE_VALIDE)[number];

export interface NextHeaderProps {
  activeTab: NextTab;
  onTab: (t: NextTab) => void;
  unreadCount: number;
  isSuperAdmin: boolean;
  email?: string | null;
  totalMessages: number | null;
  isDarkMode: boolean;
  onToggleTheme: () => void;
  onLogout: () => void;
  logo?: React.ReactNode;
}

/**
 * Prima fila: i posti dove si lavora. Lo Studio era in fondo al menu
 * Impostazioni, fra cose che si toccano due volte l'anno, e chi lo cercava
 * non lo trovava: fare un post e' un lavoro, non un'impostazione.
 *
 * L'ordine e' quello del lavoro: si legge, si compone, e poi si guarda chi ha
 * scritto e com'e' andata.
 */
const SEZIONI = [
  { tab: "messages" as const, label: PAGINE.messages, Icon: IcMessaggi },
  { tab: "studio" as const, label: PAGINE.studio, Icon: IcModello },
  { tab: "profiles" as const, label: PAGINE.profiles, Icon: IcProfilo },
  { tab: "analytics" as const, label: PAGINE.analytics, Icon: IcStatistiche },
];

const TASTI = [
  { k: ["J", "K"], fa: "Messaggio dopo, messaggio prima" },
  { k: ["S"], fa: "Scegli", solo: true },
  { k: ["E"], fa: "Archivia" },
  { k: ["P"], fa: "Segna pubblicato", solo: true },
  { k: ["X"], fa: "Seleziona" },
  { k: ["/"], fa: "Cerca" },
  { k: ["Esc"], fa: "Torna indietro" },
];

/** I tre strumenti dello Studio, nell'ordine in cui si usano di piu'. */
export const SCHEDE_STUDIO: { tab: NextTab; label: string }[] = [
  { tab: "studio", label: STRUMENTI_STUDIO.studio },
  { tab: "carousel", label: STRUMENTI_STUDIO.carousel },
  { tab: "story_template", label: STRUMENTI_STUDIO.story_template },
];

/** Vero se la scheda sta dentro la voce «Studio». */
export const nelloStudio = (t: NextTab) => SCHEDE_STUDIO.some((s) => s.tab === t);

export default function NextHeader({
  activeTab,
  onTab,
  unreadCount,
  isSuperAdmin,
  email,
  totalMessages,
  isDarkMode,
  onToggleTheme,
  onLogout,
  logo,
}: NextHeaderProps) {
  const [menu, setMenu] = useState<null | "account">(null);
  const [tasti, setTasti] = useState(false);
  const testata = useRef<HTMLElement>(null);
  // Da tastiera un menu si apre, si percorre con le frecce e si lascia con
  // Esc, tornando al pulsante che l'ha aperto.
  useEffect(() => {
    if (!menu) return;
    const aperto = document.activeElement as HTMLElement | null;
    const voci = () => [
      ...(testata.current?.querySelectorAll<HTMLElement>('[role="menu"] button, [role="menu"] a') ?? []),
    ];
    const tasto = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setMenu(null);
        aperto?.focus();
      } else if (e.key === "Tab") setMenu(null);
      else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        e.stopImmediatePropagation();
        const v = voci();
        const qui = v.indexOf(document.activeElement as HTMLElement);
        const n =
          e.key === "Home" ? 0
          : e.key === "End" ? v.length - 1
          : e.key === "ArrowDown" ? (qui + 1) % v.length
          : (qui <= 0 ? v.length : qui) - 1;
        v[n]?.focus();
      }
    };
    window.addEventListener("keydown", tasto, true);
    return () => window.removeEventListener("keydown", tasto, true);
  }, [menu]);
  return (
    <header ref={testata} className="sticky top-0 z-40 -mx-4 md:-mx-8 px-4 md:px-8 mb-6 bg-gray-50/90 dark:bg-gray-900/90 backdrop-blur border-b border-gray-200 dark:border-gray-700">
      <div className="h-14 flex items-center gap-3 sm:gap-6">
        <div className="shrink-0">
          {logo ?? (
            <span className="font-bold tracking-[0.18em] text-[13px]">AGORÀ</span>
          )}
        </div>

        {/*
          Sul telefono queste tre voci non ci sono: sono le stesse della
          barra in fondo, che le mostra con l'etichetta invece che con la
          sola icona. Averle tutte e due voleva dire spendere 54 pixel —
          il 6% dello schermo, su ogni schermata — per ripetere una
          navigazione che c'e' gia', e senza le parole.
        */}
        <nav className="hidden md:flex items-center gap-1">
          {SEZIONI.filter((s) => isSuperAdmin || s.tab === "messages").map(
            ({ tab, label, Icon }) => {
              const qui = activeTab === tab || (tab === "studio" && nelloStudio(activeTab));
              return (
              <button
                key={tab}
                onClick={() => onTab(tab)}
                aria-current={qui ? "page" : undefined}
                className={`h-9 px-3 text-[13px] font-semibold rounded-lg flex items-center gap-2 transition-colors ${
                  qui
                    ? "bg-gray-200/70 dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                    : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{label}</span>
                {tab === "messages" && unreadCount > 0 && (
                  <span
                    className={`tabular-nums text-nota font-semibold min-w-5 h-5 px-1 inline-flex items-center justify-center rounded-full ${
                      qui
                        ? "bg-indigo-600 text-su-accento"
                        : "bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                    }`}
                  >
                    {unreadCount}
                  </span>
                )}
              </button>
              );
            },
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {/* Porta dritta alle Impostazioni, e si chiama come loro: lo Studio e' in
              prima fila, e una tendina con una voce sola e' un clic in piu'.
              Sul telefono sta nella barra in fondo. */}
          {isSuperAdmin && (
            <button
              onClick={() => onTab("settings")}
              aria-current={activeTab === "settings" ? "page" : undefined}
              className={`hidden md:flex h-9 px-3 text-[13px] font-semibold rounded-lg items-center gap-2 transition-colors ${
                activeTab === "settings"
                  ? "bg-gray-200/70 dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
              }`}
            >
              <IcConfigurazione className="w-4 h-4" />
              {PAGINE.settings}
            </button>
          )}

          <div className="relative">
            <button
              onClick={() => setMenu(menu === "account" ? null : "account")}
              aria-expanded={menu === "account"}
              aria-haspopup="menu"
              aria-label="Il tuo account"
              className="w-11 h-11 md:w-9 md:h-9 rounded-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-[13px] font-semibold flex items-center justify-center shrink-0"
            >
              {(email || "?").slice(0, 2).toUpperCase()}
            </button>
            {menu === "account" && (
                <div className="fixed inset-0 z-[70]" onClick={() => setMenu(null)} />
            )}
            <AnimatePresence>
            {menu === "account" && (
                <motion.div
                  role="menu"
                  // Nasce dal suo pulsante e ci rientra.
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1, transition: ENTRA }}
                  exit={{ opacity: 0, scale: 0.96, pointerEvents: "none", transition: ESCE }}
                  className="origin-top-right absolute right-0 mt-2 w-64 z-[80] bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl p-2"
                >
                  <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-700 mb-2">
                    <div className="text-[12px] text-gray-600 dark:text-gray-400 truncate">
                      {email}
                    </div>
                    {isSuperAdmin && (
           <span className="mt-1 block text-[12px] font-semibold text-gray-900 dark:text-gray-100">
                        Super admin
                      </span>
                    )}
                  </div>
                  <div className="px-3 py-2 flex items-center gap-2">
                    <span className="text-[13px] font-semibold text-gray-700 dark:text-gray-300">
                      Tema
                    </span>
                    <button
                      onClick={onToggleTheme}
                      className="ml-auto h-11 md:h-9 px-3 rounded-lg text-[13px] font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                    >
                      {isDarkMode ? "Scuro" : "Chiaro"}
                    </button>
                  </div>
                  <a
                    href="/"
                    className="w-full flex items-center min-h-11 md:min-h-9 text-left px-3 py-2 rounded-lg text-[13px] font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    Vai alla bacheca pubblica
                  </a>
                  {/* Con la tastiera vera, e basta: su un telefono non servono. */}
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMenu(null);
                      setTasti(true);
                    }}
                    className="hidden pointer-fine:flex w-full items-center min-h-11 md:min-h-9 text-left px-3 py-2 rounded-lg text-[13px] font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                  >
                    Tasti rapidi
                  </button>
                  {totalMessages !== null && (
                    <div className="px-3 py-2 text-[12px] tabular-nums text-gray-600 dark:text-gray-400">
                      {quanti(totalMessages, "messaggio", "messaggi")} in tutto
                    </div>
                  )}
                  <div className="mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
                    <button
                      role="menuitem"
                      onClick={onLogout}
                      className="w-full min-h-11 md:min-h-9 text-left px-3 py-2 rounded-lg text-[13px] font-semibold text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30"
                    >
                      Esci
                    </button>
                  </div>
                </motion.div>
            )}
            </AnimatePresence>
          </div>
        </div>
      </div>
      {createPortal(
        <AnimatePresence>
          {tasti && (
            <div className="ac-next">
              <Finestra
                nome="Tasti rapidi"
                onChiudi={() => setTasti(false)}
                sfondo="fixed inset-0 z-[999] bg-gray-900/60 flex items-center justify-center p-4"
                className="w-full max-w-sm bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-xl p-6"
              >
                <h2 className="text-[19px] font-bold text-gray-900 dark:text-gray-100">Tasti rapidi</h2>
                <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-400">Valgono nella pagina Messaggi.</p>
                <dl className="mt-4 text-[13px] text-gray-900 dark:text-gray-100">
                  {TASTI.filter((t) => isSuperAdmin || !t.solo).map(({ k, fa }) => (
                    <div key={fa} className="flex items-center gap-3 py-2 border-b border-gray-200 dark:border-gray-700">
                      <dt className="w-20 flex gap-1">
                        {k.map((x) => (
                          <kbd key={x} className="min-w-6 h-6 px-1 rounded border border-gray-300 dark:border-gray-600 text-[12px] flex items-center justify-center">{x}</kbd>
                        ))}
                      </dt>
                      <dd>{fa}</dd>
                    </div>
                  ))}
                </dl>
                <button onClick={() => setTasti(false)} className={`${BORDATO} w-full mt-6`}>Chiudi</button>
              </Finestra>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </header>
  );
}
