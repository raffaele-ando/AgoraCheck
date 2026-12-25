/*
 * La barra in alto. Non e' piu' un menu di pagine tutte dello stesso peso: sul
 * tavolo porta gli atenei, che sono il modo in cui il lavoro e' diviso; cio' che
 * si apre di rado — profili, statistiche, impostazioni — sta in «⋯».
 */
import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "motion/react";
import Finestra from "../pezzi/Finestra";
import Menu from "../pezzi/Menu";
import { PAGINE, quanti } from "../pezzi/parole";
import { BORDATO, SOLO_ICONA } from "../pezzi/stili";
import { IcAltro, IcConfigurazione, IcFreccia, IcProfilo, IcStatistiche } from "../../ui/AcIcons";

/** Le schede, per poterle validare quando arrivano dall'indirizzo. */
export const SCHEDE_VALIDE = ["messages", "profiles", "analytics", "story_template", "carousel", "settings", "studio"] as const;
export type NextTab = (typeof SCHEDE_VALIDE)[number];
/** Messaggi e Studio sono due meta' dello stesso posto. */
export const sulTavolo = (t: NextTab) => t === "messages" || t === "studio";

export interface ComandiBarra {
  onTab: (t: NextTab) => void;
  completo: boolean;
  email?: string | null;
  totale: number | null;
  scuro: boolean;
  onTema: () => void;
  onEsci: () => void;
  logo: React.ReactNode;
  /** Profili che forse sono la stessa persona. */
  dubbi: number;
}

const TASTI = [
  { k: ["J", "K"], fa: "Messaggio dopo, messaggio prima" },
  { k: ["S"], fa: "Scegli", solo: true },
  { k: ["E"], fa: "Archivia" },
  { k: ["P"], fa: "Segna pubblicato", solo: true },
  { k: ["O"], fa: "Apri il messaggio" },
  { k: ["X"], fa: "Seleziona" },
  { k: ["/"], fa: "Cerca" },
  { k: ["Esc"], fa: "Torna indietro" },
];

export default function Barra({ c, onTavolo, children }: { c: ComandiBarra; /** Su una pagina che non e' il tavolo. */ onTavolo?: () => void; children?: React.ReactNode }) {
  const [tasti, setTasti] = useState(false);
  const mouse = typeof window !== "undefined" && window.matchMedia("(pointer: fine)").matches;
  return (
    <header className="sticky top-0 z-40 shrink-0 bg-gray-50 dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
      <div className="h-14 pl-5 pr-2 md:pl-14 md:pr-4 flex items-center gap-x-4 md:gap-x-8">
        <div className="shrink-0">{c.logo}</div>
        {onTavolo ? (
          <button type="button" onClick={onTavolo} className="min-h-11 inline-flex items-center gap-2 text-[15px] text-gray-900 dark:text-gray-100 hover:underline underline-offset-4">
            <IcFreccia className="w-4 h-4 rotate-180" />
            Torna ai messaggi
          </button>
        ) : (
          children
        )}
        <div className="ml-auto shrink-0">
          <Menu
            nome={c.dubbi ? `Altro, ${quanti(c.dubbi, "profilo da verificare", "profili da verificare")}` : "Altro"}
            verso="giu"
            className={`${SOLO_ICONA} relative`}
            testa={
              <p className="px-3 pt-2 pb-3 text-[13px] text-gray-600 dark:text-gray-400 break-words">
                {c.email}
                {c.totale !== null && <span className="block tabular-nums">{quanti(c.totale, "messaggio", "messaggi")} in tutto</span>}
              </p>
            }
            voci={[
              ...(c.completo
                ? [
                    { testo: PAGINE.profiles, Icona: IcProfilo, onClick: () => c.onTab("profiles"), coda: c.dubbi ? `${c.dubbi} da verificare` : undefined },
                    { testo: PAGINE.analytics, Icona: IcStatistiche, onClick: () => c.onTab("analytics") },
                    { testo: PAGINE.settings, Icona: IcConfigurazione, onClick: () => c.onTab("settings") },
                  ]
                : []),
              { testo: c.scuro ? "Tema chiaro" : "Tema scuro", onClick: c.onTema, stacca: c.completo },
              ...(mouse ? [{ testo: "Tasti rapidi", onClick: () => setTasti(true) }] : []),
              { testo: "Vai alla bacheca pubblica", onClick: () => (window.location.href = "/") },
              { testo: "Esci", onClick: c.onEsci },
            ]}
          >
            <IcAltro className="w-5 h-5" />
            {c.dubbi > 0 && <span aria-hidden="true" className="absolute top-2.5 right-2 w-1.5 h-1.5 rounded-full bg-gray-900 dark:bg-gray-100" />}
          </Menu>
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
                className="w-full max-w-sm bg-gray-50 dark:bg-gray-800 rounded-2xl shadow-xl p-6"
              >
                <h2 className="text-[18px] font-semibold text-gray-900 dark:text-gray-100">Tasti rapidi</h2>
                <dl className="mt-4 text-[15px] text-gray-900 dark:text-gray-100">
                  {TASTI.filter((t) => c.completo || !t.solo).map(({ k, fa }) => (
                    <div key={fa} className="flex items-center gap-3 py-2">
                      <dt className="w-20 flex gap-1">
                        {k.map((x) => (
                          <kbd key={x} className="min-w-6 h-6 px-1 rounded border border-gray-300 dark:border-gray-600 text-[13px] flex items-center justify-center">{x}</kbd>
                        ))}
                      </dt>
                      <dd>{fa}</dd>
                    </div>
                  ))}
                </dl>
                <button type="button" onClick={() => setTasti(false)} className={`${BORDATO} w-full mt-6`}>Chiudi</button>
              </Finestra>
            </div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </header>
  );
}
