/*
 * Una sezione delle Impostazioni: aperta su schermo largo, richiudibile
 * sul telefono.
 *
 * Misurate, le Impostazioni sono lunghe 4,2 schermate: cinque blocchi che
 * non hanno niente a che vedere l'uno con l'altro, impilati. Per arrivare
 * ai loghi si scorre attraverso i gruppi WhatsApp, gli eventi e gli
 * accessi — roba che non si stava cercando. E siccome i titoli passano
 * mentre si scorre, non si sa nemmeno quante sezioni ci siano.
 *
 * Chiuse, le cinque intestazioni stanno in una schermata: si vede cosa
 * c'e' e si apre quella che serve. Su schermo largo restano aperte,
 * perche' li' stanno affiancate su due colonne e il problema non c'e'.
 *
 * Quale sia aperta resta in memoria del browser: chi ci torna il giorno
 * dopo la ritrova com'era, invece di doverla riaprire ogni volta.
 */
import { useEffect, useState } from "react";
import { IcApri } from "../ui/AcIcons";
import { useParole } from "./pezzi/parole";

export interface SezioneProps {
  /** La chiave con cui si ricorda se era aperta. */
  id: string;
  titolo: React.ReactNode;
  /** Aperta al primo accesso, quando non c'e' niente in memoria. */
  apertaAllInizio?: boolean;
  /** Il filo del riquadro: l'ambra segnala la sezione che da' accessi. */
  bordo?: string;
  /**
   * I comandi della sezione (salva, aggiorna).
   *
   * Su schermo largo stanno accanto al titolo, com'erano. Sul telefono il
   * titolo e' l'intestazione richiudibile e un tasto dentro un tasto non
   * si puo' fare, quindi i comandi vanno in cima al contenuto.
   */
  azioni?: React.ReactNode;
  /**
   * Sul telefono, nella dashboard nuova, i comandi stanno in fondo e restano
   * a portata di pollice mentre si scorre la sezione. Serve a chi salva: in
   * cima, il tasto spariva appena si cominciava a compilare.
   */
  azioniInBasso?: boolean;
  children: React.ReactNode;
}

const MEMORIA = "ac-impostazioni-aperte";

function leggiMemoria(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(MEMORIA) || "{}");
  } catch {
    // Archiviazione bloccata (finestra anonima, cookie negati): si
    // riparte dai valori iniziali, che e' un peggioramento accettabile.
    return {};
  }
}

export default function Sezione({ id, titolo, apertaAllInizio = false, bordo = "border-gray-100 dark:border-gray-700", azioni, azioniInBasso = false, children }: SezioneProps) {
  const [stretto, setStretto] = useState(() => {
    try {
      return window.matchMedia("(max-width: 1023px)").matches;
    } catch {
      return false;
    }
  });
  useEffect(() => {
    const m = window.matchMedia("(max-width: 1023px)");
    const f = () => setStretto(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);

  const [aperta, setAperta] = useState(() => {
    const m = leggiMemoria();
    return id in m ? m[id] : apertaAllInizio;
  });

  const cambia = () => {
    setAperta((v) => {
      const nuovo = !v;
      try {
        localStorage.setItem(MEMORIA, JSON.stringify({ ...leggiMemoria(), [id]: nuovo }));
      } catch {
        /* niente memoria: funziona lo stesso, solo non se lo ricorda */
      }
      return nuovo;
    });
  };

  // Nella dashboard nuova se ne vede una per volta e il titolo lo mette la
  // pagina: qui resta il contenuto, col salvataggio che non scappa scorrendo.
  const nuova = useParole()(false, true);
  if (nuova)
    return (
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
        <div className="p-4 md:p-6">{children}</div>
        {azioni && (
          <div className="sticky z-10 bottom-[60px] md:bottom-0 flex justify-end px-4 md:px-6 py-3 rounded-b-xl bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 max-md:[&>div]:w-full max-md:[&_button]:flex-1">
            {azioni}
          </div>
        )}
      </div>
    );

  // Su schermo largo non c'e' niente da richiudere.
  if (!stretto) {
    return (
      <div className={`bg-white dark:bg-gray-800 rounded-xl next:rounded-2xl shadow-sm border ${bordo} p-6`}>
        {/* Titolo e comandi sulla stessa riga, e un po' d'aria sotto:
            prima del passaggio a Sezione il margine stava sul titolo, e
            senza non si staccava piu' dalla descrizione. */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-3 mb-3 next:min-h-9 next:mb-2">
          {titolo}
          {azioni}
        </div>
        {children}
      </div>
    );
  }

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl next:rounded-2xl shadow-sm border ${bordo} overflow-hidden next:overflow-clip`}>
      <button
        onClick={cambia}
        aria-expanded={aperta}
        className="w-full min-h-[56px] px-4 py-3 flex items-center justify-between gap-3 text-left"
      >
        <span className="min-w-0 flex-1">{titolo}</span>
        <IcApri
          className={`w-5 h-5 shrink-0 text-gray-600 dark:text-gray-400 transition-transform ${aperta ? "rotate-180" : ""}`}
        />
      </button>
      {aperta && (
        <div className={`ac-entra px-4 pb-5 ${azioniInBasso ? "next:pb-0 next:flex next:flex-col" : ""}`}>
          {azioni && (
            <div
              className={`flex justify-end mb-4 ${
                azioniInBasso
                  ? "next:order-last next:sticky next:z-10 next:bottom-14 next:md:bottom-0 next:-mx-4 next:mb-0 next:mt-4 next:px-4 next:py-3 next:bg-white next:dark:bg-gray-800 next:border-t next:border-gray-100 next:dark:border-gray-700 next:[&>div]:w-full next:[&_button]:flex-1"
                  : "next:float-right next:-mt-3 next:-mr-3 next:mb-0"
              }`}
            >
              {azioni}
            </div>
          )}
          <div className={azioniInBasso ? "min-w-0" : "contents"}>{children}</div>
        </div>
      )}
    </div>
  );
}
