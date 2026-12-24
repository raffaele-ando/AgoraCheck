import { useNonSalvato } from "./pezzi/strumenti";
import { nomeZona, useParole } from "./pezzi/parole";
import React, { useState, useEffect } from "react";
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
import { db } from "../../firebase";
import { readDocDataSafe } from "../../utils/firestoreRead";
import { IcAggiungi, IcBloccato, IcElimina, IcLink, IcMessaggi, IcPersone, IcQuando, IcSalva } from "../ui/AcIcons";
import { LogoSettings } from "./LogoSettings";
import Sezione from "./Sezione";
import { LOCATIONS } from "../../data/locations";
import {
  LinkWidgetConfig,
  DEFAULT_LINK_CONFIG,
  loadLinkConfigFromDB,
  saveLinkConfigToDB,
  loadWhatsappLinksFromDB,
  saveWhatsappLinksToDB,
  EventItemConfig,
  EventWidgetConfig,
  DEFAULT_EVENT_ITEM,
  DEFAULT_EVENT_WIDGET_CONFIG,
  loadEventWidgetConfigFromDB,
  saveEventWidgetConfigToDB,
} from "../../data/settings";

/** Indicatore riutilizzabile di stato di salvataggio. */
/** Neutro finche' non c'e' niente da salvare: cinque pulsanti arancioni insieme
 *  non dicevano quale aspettava davvero. Nella Classica restano com'erano. */
const tintaSalva = (salvato: boolean, daSalvare: boolean) =>
  salvato
    ? "bg-emerald-700 hover:bg-emerald-800 text-white"
    : daSalvare
      ? "bg-indigo-700 hover:bg-indigo-800 next:bg-indigo-600 next:hover:bg-indigo-700 text-su-accento"
      : `bg-indigo-700 hover:bg-indigo-800 text-su-accento ${NEUTRO}`;
const NEUTRO =
  "next:bg-white next:dark:bg-gray-800 next:hover:bg-gray-50 next:dark:hover:bg-gray-700 next:border next:border-gray-300 next:dark:border-gray-600 next:text-gray-700 next:dark:text-gray-300 next:shadow-none";

/** Il tasto che salva sta in fondo, l'errore in cima: lo si porta in vista
 *  una volta sola, quando compare. */
const mostraErrore = (el: HTMLDivElement | null) => el?.scrollIntoView({ block: "nearest" });

function DirtyBadge({ isDirty, isSaved }: { isDirty: boolean; isSaved: boolean }) {
  if (isSaved) {
    return (
      <span className="text-nota font-semibold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
        Salvato
      </span>
    );
  }
  if (!isDirty) return null;
  return (
    <span className="text-nota font-semibold text-amber-600 dark:text-amber-400 whitespace-nowrap flex items-center gap-1">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
      Modifiche non salvate
    </span>
  );
}

function WhatsappSettings() {
  const t = useParole();
  const [links, setLinks] = useState<Record<string, string>>({});
  const [savedLinks, setSavedLinks] = useState<Record<string, string>>({});
  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [newZone, setNewZone] = useState("");
  const [tutte, setTutte] = useState(false);

  useEffect(() => {
    loadWhatsappLinksFromDB().then((data) => {
      setLinks(data);
      setSavedLinks(data);
    });
  }, []);

  const isDirty = JSON.stringify(links) !== JSON.stringify(savedLinks);
  useNonSalvato("whatsapp", isDirty, () => handleSave());

  const handleSave = async () => {
    setSaveError("");
    try {
      // Puliamo i link vuoti (tranne _title e _subtitle) e mettiamo il
      // protocollo a chi l'ha lasciato fuori incollando.
      const cleaned = Object.fromEntries(
        Object.entries(links)
          .filter(([k, v]) => (k.startsWith("_") ? true : v && v.trim() !== ""))
          .map(([k, v]) => {
            const t = (v || "").trim();
            return [k, k.startsWith("_") ? v : /^[\w-]+(\.[\w-]+)+\//.test(t) ? `https://${t}` : t];
          }),
      );
      // Questo indirizzo finisce su un pulsante della bacheca: se non e' un
      // collegamento, chi lo preme non arriva da nessuna parte.
      const sbagliati = Object.entries(cleaned)
        .filter(([k, v]) => !k.startsWith("_") && !/^https?:\/\/[^\s/]+\.[^\s]+$/.test(v))
        .map(([k]) => k);
      if (sbagliati.length > 0) {
        setSaveError(`Non sembrano indirizzi web: ${sbagliati.map((z) => t(z, nomeZona(z))).join(", ")}. Devono cominciare con https://`);
        return false;
      }
      await saveWhatsappLinksToDB(cleaned);
      setLinks(cleaned);
      setSavedLinks(cleaned);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2000);
      return true;
    } catch (e: any) {
      console.warn("Salvataggio non riuscito", e);
      setSaveError(t("Salvataggio non riuscito: " + (e?.message || "errore sconosciuto"), "Non sono riuscito a salvare. Controlla la connessione e riprova."));
      return false;
    }
  };

  const handleAddZone = () => {
     if (newZone.trim() && !links[newZone.trim().toUpperCase()]) {
        setLinks({ ...links, [newZone.trim().toUpperCase()]: "" });
        setNewZone("");
     }
  };

  const predefinedLocations = ["default", ...Object.entries(LOCATIONS).flatMap(([city, areas]) => [city, ...areas.filter(a => a !== city)])];
  // Aggiungiamo anche le zone custom che sono state salvate in precedenza (che non sono predefinite e non iniziano per _)
  const customLocations = Object.keys(links).filter(k => !k.startsWith("_") && !predefinedLocations.includes(k));
  const allLocations = [...predefinedLocations, ...customLocations];

  return (
    <Sezione
      id="whatsapp"
      titolo={
        <h3 className="text-[19px] font-bold flex items-center gap-2 text-gray-800 dark:text-gray-200">
          <IcMessaggi className="w-5 h-5 text-emerald-500 shrink-0 next:text-indigo-600" />
          {t("Gruppi WhatsApp per Zona", "Gruppi WhatsApp")}
        </h3>
      }
      azioniInBasso
      azioni={
        <div className="flex items-center gap-3">
          <DirtyBadge isDirty={isDirty} isSaved={isSaved} />
          <button
            onClick={handleSave}
            aria-label={t(undefined, "Salva i link dei gruppi")}
            className={`flex-shrink-0 flex items-center justify-center gap-2 px-4 next:max-md:px-3 next:whitespace-nowrap py-2 text-[13px] font-bold rounded-xl transition-all next:min-h-11 next:md:min-h-9 next:py-0 next:rounded-lg next:font-semibold ${tintaSalva(isSaved, isDirty)}`}
          >
            <IcSalva className="w-4 h-4" />
            {isSaved ? t("Salvato!", "Salvato") : t("Salva Link", "Salva")}
          </button>
        </div>
      }
    >
      {saveError && (
        <div ref={mostraErrore} className="scroll-mt-20 mb-4 text-[12px] font-semibold text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 p-3 rounded-lg border border-red-100 dark:border-red-800">
          {saveError}
        </div>
      )}
      <p className="text-[13px] text-gray-500 mb-6 font-medium leading-relaxed dark:text-gray-400">
        {t(
          `Associa il link di un gruppo WhatsApp a ciascuna zona (città o sotto-zona). Puoi usare "default" se non c'è una zona specifica.`,
          "Il link del gruppo WhatsApp di ogni zona. Dove manca, vale quello di «Tutte le altre zone».",
        )}
      </p>

      <div className="mb-6 space-y-3 bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700">
        <div>
           <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">{t("Titolo Widget", "Titolo")}</label>
           <input type="text" value={links["_title"] || ""} placeholder="Unisciti alla nostra Community di {zona}" onChange={e => setLinks({...links, _title: e.target.value})} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-emerald-500 transition-colors" />
        </div>
        <div>
           <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">{t("Sottotitolo Widget", "Sottotitolo")}</label>
           <input type="text" value={links["_subtitle"] || ""} placeholder="Entra nel Gruppo WhatsApp di {zona}" onChange={e => setLinks({...links, _subtitle: e.target.value})} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-emerald-500 transition-colors" />
           <p className="text-nota text-gray-400 mt-1">Usa <code className="next:text-gray-800 next:dark:text-gray-200 bg-gray-200 dark:bg-gray-800 px-1 rounded">{'{zona}'}</code> {t("in titolo o sottotitolo per inserire dinamicamente il nome della zona o toglilo per lasciarlo fisso.", "dove vuoi che compaia il nome della zona.")}</p>
        </div>
      </div>

      <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar next:pr-0 next:max-h-none next:overflow-visible">
        {allLocations.map((loc, i) => {
          const val = links[loc] || "";
          // Nella nuova si vedono le prime e quelle compilate: ventiquattro
          // campi quasi tutti vuoti scorrevano dentro un riquadro, con una
          // riga sempre tagliata a meta'.
          const inVista = tutte || i < 5 || !!val || !!savedLinks[loc] || customLocations.includes(loc);
          return (
            <div key={loc} className={`${inVista ? "" : "next:hidden"} flex flex-col sm:flex-row sm:items-center gap-2`}>
              <span className="text-[12px] font-medium text-gray-600 dark:text-gray-300 w-36 shrink-0">
                {t(loc, nomeZona(loc))}
              </span>
              <input
                type="text"
                aria-label={`Link del gruppo, ${nomeZona(loc)}`}
                placeholder={t("https://chat.whatsapp.com/...", "https://chat.whatsapp.com/…")}
                value={val}
                onChange={(e) => setLinks({ ...links, [loc]: e.target.value })}
                className="flex-1 px-3 py-2 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] font-medium text-gray-800 dark:text-gray-200 focus:outline-none focus:border-emerald-500 transition-colors"
              />
              {customLocations.includes(loc) && (
                 <button onClick={() => {
                   const newLinks = {...links};
                   delete newLinks[loc];
                   setLinks(newLinks);
                 }} aria-label={`Rimuovi ${nomeZona(loc)}`} className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg">
                   <IcElimina className="w-4 h-4" />
                 </button>
              )}
            </div>
          );
        })}
        
        {!tutte && (
          <button
            type="button"
            onClick={() => setTutte(true)}
            className="hidden next:flex items-center min-h-11 md:min-h-9 text-[13px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
          >
            Mostra tutte le {allLocations.length} zone
          </button>
        )}
        <div className="flex items-center gap-2 pt-2 border-t border-gray-200 dark:border-gray-700 mt-2">
            <input 
              type="text" 
              aria-label="Nome della nuova zona"
              placeholder={t("Aggiungi nome Nuova Zona (es. NAPOLI CENTRO)", "Nuova zona, per esempio Napoli Centro")} 
              value={newZone}
              onChange={(e) => setNewZone(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAddZone()}
              className="flex-1 px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-emerald-500 transition-colors"
            />
            <button onClick={handleAddZone} aria-label="Aggiungi zona" disabled={!newZone.trim()} className="next:disabled:opacity-50 next:min-h-11 next:md:min-h-9 px-3 py-2 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-bold text-[13px] rounded-lg flex items-center justify-center">
              <IcAggiungi className="w-4 h-4" />
            </button>
        </div>
      </div>
    </Sezione>
  );
}

function EventWidgetSettings() {
  const t = useParole();
  const [config, setConfig] = useState<EventWidgetConfig>(DEFAULT_EVENT_WIDGET_CONFIG);
  const [savedConfig, setSavedConfig] = useState<EventWidgetConfig>(DEFAULT_EVENT_WIDGET_CONFIG);
  const [isSaved, setIsSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    loadEventWidgetConfigFromDB().then(data => {
      const next = data && data.events ? data : { events: [] };
      setConfig(next);
      setSavedConfig(next);
    });
  }, []);

  const isDirty = JSON.stringify(config) !== JSON.stringify(savedConfig);
  useNonSalvato("eventi", isDirty, () => handleSave());

  const handleSave = async () => {
    setSaveError("");
    try {
      await saveEventWidgetConfigToDB(config);
      setSavedConfig(config);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2000);
      return true;
    } catch (e: any) {
      console.warn("Salvataggio non riuscito", e);
      setSaveError(t("Salvataggio non riuscito: " + (e?.message || "errore sconosciuto"), "Non sono riuscito a salvare. Controlla la connessione e riprova."));
      return false;
    }
  };

  const handleAddEvent = () => {
    setConfig({
      ...config,
      events: [
        ...config.events,
        {
          id: Math.random().toString(36).substring(7),
          enabled: true,
          targetLocation: "all",
          title: t("Nuovo Evento", "Nuovo evento"),
          subtitle: "",
          date: "",
          url: "",
          icon: "🪩",
          backgroundImage: ""
        }
      ]
    });
  };

  const handleUpdateEvent = (id: string, updates: Partial<EventItemConfig>) => {
    setConfig({
      ...config,
      events: config.events.map(ev => ev.id === id ? { ...ev, ...updates } : ev)
    });
  };

  const handleRemoveEvent = (id: string) => {
    setConfig({
      ...config,
      events: config.events.filter(ev => ev.id !== id)
    });
  };

  return (
    <Sezione
      id="eventi"
      titolo={
        <h3 className="text-[19px] font-bold flex items-center gap-2 text-gray-800 dark:text-gray-200">
          <span className="text-[19px] next:hidden">🪩</span>
          <IcQuando className="w-5 h-5 shrink-0 text-indigo-600 hidden next:block" />
          {t("Widget Eventi Multisala", "Eventi multisala")}
        </h3>
      }
      azioniInBasso
      azioni={
        <div className="flex items-center gap-3">
          <DirtyBadge isDirty={isDirty} isSaved={isSaved} />
          <button
            onClick={handleSave}
            aria-label={t(undefined, "Salva gli eventi")}
            className={`flex-shrink-0 flex items-center justify-center gap-2 px-4 next:max-md:px-3 next:whitespace-nowrap py-2 text-[13px] font-bold rounded-xl transition-all next:min-h-11 next:md:min-h-9 next:py-0 next:rounded-lg next:font-semibold ${tintaSalva(isSaved, isDirty)}`}
          >
            <IcSalva className="w-4 h-4" />
            {isSaved ? t("Salvato!", "Salvato") : t("Salva Eventi", "Salva")}
          </button>
        </div>
      }
    >
      {saveError && (
        <div ref={mostraErrore} className="scroll-mt-20 mb-4 text-[12px] font-semibold text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 p-3 rounded-lg border border-red-100 dark:border-red-800">
          {saveError}
        </div>
      )}

      <div className="space-y-6">
        {config.events.map((ev, index) => (
          <div key={ev.id} className="space-y-4 bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700 relative">
            <div className="flex items-center justify-between mb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={ev.enabled} onChange={e => handleUpdateEvent(ev.id, { enabled: e.target.checked })} className="w-4 h-4 text-[#DC5F00] rounded focus:ring-[#DC5F00] bg-gray-100 dark:bg-gray-700 border-gray-300 dark:border-gray-600" />
                <span className="text-[13px] font-bold text-gray-700 dark:text-gray-300">{t("Abilita questo evento", "Attivo")}</span>
              </label>
              <button onClick={() => handleRemoveEvent(ev.id)} aria-label={t(undefined, "Rimuovi evento")} className="next:min-h-11 next:md:min-h-0 text-red-500 hover:text-red-700 text-[12px] font-semibold transition-colors">
                {t("Rimuovi Evento", "Rimuovi")}
              </button>
            </div>
            
            <div>
               <label className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">{t("Città o Zona Destinazione", "Zona")}</label>
               <select value={ev.targetLocation} onChange={e => handleUpdateEvent(ev.id, { targetLocation: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#DC5F00] transition-colors">
                 <option value="all">{t("Tutti", "Tutte le zone")}</option>
                 {Object.entries(LOCATIONS).flatMap(([city, areas]) => [city, ...areas.filter(a => a !== city)]).map((zona) => (
                   <option key={zona} value={zona}>{t(zona, nomeZona(zona))}</option>
                 ))}
               </select>
               <span className="block mt-2 text-[12px] text-gray-500 dark:text-gray-400 next:hidden">

               </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
               <div className="flex-1">
                  <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">Titolo</label>
                  <input type="text" value={ev.title} onChange={e => handleUpdateEvent(ev.id, { title: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#DC5F00] transition-colors" />
               </div>
               <div className="flex-1">
                  <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">Sottotitolo</label>
                  <input type="text" value={ev.subtitle} onChange={e => handleUpdateEvent(ev.id, { subtitle: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#DC5F00] transition-colors" />
               </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-4">
                <div className="flex-1">
                   <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">{t("Data (es. Mar 17)", "Data")}</label>
                   <input type="text" placeholder={t(undefined, "Mar 17")} value={ev.date} onChange={e => handleUpdateEvent(ev.id, { date: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#DC5F00] transition-colors" />
                </div>
                <div className="flex-1">
                   <label className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">Icona</label>
                   <input type="text" value={ev.icon} onChange={e => handleUpdateEvent(ev.id, { icon: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#DC5F00] transition-colors" />
                </div>
            </div>
            <div>
               <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">{t("Link Navigazione", "Link")}</label>
               <input type="url" value={ev.url} onChange={e => handleUpdateEvent(ev.id, { url: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#DC5F00] transition-colors" />
            </div>
            <div>
               <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">{t("URL Immagine di Sfondo", "Indirizzo dell'immagine di sfondo")}</label>
               <input type="url" value={ev.backgroundImage} onChange={e => handleUpdateEvent(ev.id, { backgroundImage: e.target.value })} className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-lg text-[13px] text-gray-800 dark:text-gray-200 focus:outline-none focus:border-[#DC5F00] transition-colors" />
            </div>
          </div>
        ))}
        
        <button onClick={handleAddEvent} className="w-full py-3 next:min-h-11 next:md:min-h-9 next:py-0 next:border next:rounded-lg next:text-[13px] next:font-semibold next:text-gray-700 next:dark:text-gray-300 next:hover:border-gray-400 next:hover:text-gray-900 next:dark:hover:text-gray-100 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-xl text-gray-500 dark:text-gray-400 font-bold hover:bg-gray-50 dark:hover:bg-gray-700/50 hover:border-[#DC5F00]/50 hover:text-[#DC5F00] transition-all flex items-center justify-center gap-2">
          <IcAggiungi className="w-5 h-5 next:w-4 next:h-4" /> {t("Aggiungi Evento", "Aggiungi evento")}
        </button>
      </div>
    </Sezione>
  );
}

export type SezioneImpostazioni = "link" | "loghi" | "whatsapp" | "eventi" | "accessi";

export default function AppSettings({ isSuperAdmin, mockMode = false, solo }: { isSuperAdmin?: boolean; mockMode?: boolean; solo?: SezioneImpostazioni | "nessuna" }) {
  const t = useParole();
  const [linkConfig, setLinkConfig] = useState<LinkWidgetConfig>(DEFAULT_LINK_CONFIG);
  const [savedLinkConfig, setSavedLinkConfig] = useState<LinkWidgetConfig>(DEFAULT_LINK_CONFIG);
  const [isSaved, setIsSaved] = useState(false);
  const [linkSaveError, setLinkSaveError] = useState("");
  
  // Admins state
  const [admins, setAdmins] = useState<string[]>([]);
  const [newAdmin, setNewAdmin] = useState("");
  const [adminError, setAdminError] = useState("");

  useEffect(() => {
    loadSettings();
  }, [isSuperAdmin, mockMode]);

  const loadSettings = async () => {
    if (mockMode) {
      setAdmins(["admin@example.com", "moderator@example.com"]);
      return;
    }
    
    try {
      const config = await loadLinkConfigFromDB();
      setLinkConfig(config);
      setSavedLinkConfig(config);
      
      if (isSuperAdmin) {
        try {
          const adminsSnapshot = await getDocs(collection(db, "admins"));
          const adminList = adminsSnapshot.docs.map((d: any) => d.id);
          setAdmins(adminList);
        } catch (adminErr) {
          console.warn("Could not load admins", adminErr);
        }
      }
    } catch (e) {
      console.warn("Could not load settings", e);
    }
  };

  const isLinkDirty =
    JSON.stringify(linkConfig) !== JSON.stringify(savedLinkConfig);
  useNonSalvato("sticker", isLinkDirty, () => handleSaveLink());

  const handleSaveLink = async () => {
    setLinkSaveError("");
    try {
      await saveLinkConfigToDB(linkConfig);
      setSavedLinkConfig(linkConfig);
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2000);
      return true;
    } catch (e: any) {
      setLinkSaveError(
        t("Salvataggio non riuscito: " + (e?.message || "errore sconosciuto"), "Non sono riuscito a salvare. Controlla la connessione e riprova."),
      );
      return false;
    }
  };

  const handleAddAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAdminError("");
    const email = newAdmin.trim().toLowerCase();
    
    // La verifica precedente si limitava a includes("@"), quindi accettava
    // stringhe come "a@b" o "@" che non possono corrispondere ad alcun account.
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      setAdminError(t("Inserisci un indirizzo email valido.", "Non sembra un indirizzo email: controlla che sia completo."));
      return;
    }
    
    if (admins.includes(email)) {
      setAdminError(t("L'email è già un amministratore.", "Questa email ha già accesso."));
      return;
    }

    try {
      await setDoc(doc(db, "admins", email), { addedAt: new Date().toISOString() });
      setAdmins([...admins, email]);
      setNewAdmin("");
    } catch (e: any) {
      setAdminError(t("Errore durante l'aggiunta. Assicurati di avere i permessi.", "Non sono riuscito ad aggiungerlo. Forse il tuo account non ha i permessi: esci e rientra."));
    }
  };

  const [pendingRemoval, setPendingRemoval] = useState<string | null>(null);

  const handleRemoveAdmin = async (emailToRemove: string) => {
    // Conferma a due tempi nella riga stessa, invece di un confirm() bloccante.
    if (pendingRemoval !== emailToRemove) {
      setPendingRemoval(emailToRemove);
      setTimeout(
        () => setPendingRemoval((cur) => (cur === emailToRemove ? null : cur)),
        4000,
      );
      return;
    }
    setPendingRemoval(null);
    setAdminError("");
    try {
      await deleteDoc(doc(db, "admins", emailToRemove));
      setAdmins(admins.filter(a => a !== emailToRemove));
    } catch (e: any) {
      setAdminError(
        t("Rimozione non riuscita: " + (e?.message || "errore sconosciuto"), "Non sono riuscito a rimuovere l'accesso. Riprova."),
      );
    }
  };

  /*
   * Misurato: il contenuto stava in una colonna larga 768 pixel al centro di
   * 1440, con 336 pixel vuoti PER PARTE — il 47% della larghezza buttato — e
   * la pagina era alta 2598 pixel, cioe' due schermate e mezza di
   * scorrimento per riquadri che non hanno niente a che vedere l'uno con
   * l'altro. Sono blocchi indipendenti: vanno affiancati.
   */
  // Nella nuova il tasto sta in alto a destra, come nelle altre sezioni: era
  // l'unico largo quanto il campo e messo sotto.
  const salvaSticker = (
    <div className="flex items-center gap-3">
      <DirtyBadge isDirty={isLinkDirty} isSaved={isSaved} />
      <button
        onClick={handleSaveLink}
        aria-label="Salva l'etichetta"
        className={`shrink-0 flex items-center justify-center gap-2 px-4 max-md:px-3 whitespace-nowrap min-h-11 md:min-h-9 text-[13px] font-semibold rounded-lg transition-colors ${tintaSalva(isSaved, isLinkDirty)}`}
      >
        <IcSalva className="w-4 h-4" />
        {isSaved ? "Salvato" : "Salva"}
      </button>
    </div>
  );
  const sezioneLink = (
        <Sezione
          id="link"
          apertaAllInizio
          titolo={
            <h3 className="text-[19px] font-bold flex items-center gap-2 text-gray-800 dark:text-gray-200">
              <IcLink className="w-5 h-5 text-indigo-500 shrink-0 next:text-indigo-600" />
              {t("Widget Link di Instagram", "Link Instagram")}
            </h3>
          }
          azioniInBasso={t(false, true)}
          azioni={t(undefined, salvaSticker)}
        >
          <p className="text-[13px] text-gray-500 mb-6 font-medium leading-relaxed dark:text-gray-400">
            {t(
              "Personalizza l'etichetta del link (sticker link) che verrà usata all'interno della dashboard quando copierai il link automatico per i post.",
              "Il testo dell'adesivo che copi insieme al link, per le storie.",
            )}
          </p>

          <div className="space-y-4 max-w-sm next:max-w-none">
            <div>
              <label className="block text-[12px] font-semibold text-gray-600 dark:text-gray-300 mb-2">
                {t("Testo Sticker (Label)", "Etichetta")}
              </label>
              <input
                type="text"
                value={linkConfig.tagline}
                onChange={(e) => setLinkConfig({ ...linkConfig, tagline: e.target.value })}
                className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-600 rounded-xl text-[13px] font-bold text-gray-800 dark:text-gray-200 focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
            
            {linkSaveError && (
              <div className="text-[12px] font-semibold text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 p-3 rounded-lg border border-red-100 dark:border-red-800">
                {linkSaveError}
              </div>
            )}

            <div className="pt-2 flex items-center gap-3 next:hidden">
              <DirtyBadge isDirty={isLinkDirty} isSaved={isSaved} />
              <button
                onClick={handleSaveLink}
                className={`flex items-center justify-center flex-1 gap-2 px-4 py-2 text-[13px] font-bold rounded-xl transition-all next:min-h-11 next:md:min-h-9 next:py-0 next:rounded-lg next:font-semibold ${tintaSalva(isSaved, isLinkDirty)}`}
              >
                <IcSalva className="w-4 h-4" />
                {isSaved ? "Salvato!" : "Salva Testo"}
              </button>
            </div>
          </div>
        </Sezione>
  );
  const sezioneAccessi = isSuperAdmin ? (
          <Sezione
            id="accessi"
            bordo="border-amber-100 dark:border-amber-900/30 next:border-gray-100 next:dark:border-gray-700"
            titolo={
              <h3 className="text-[19px] font-bold flex items-center gap-2 text-gray-800 dark:text-gray-200">
                <IcPersone className="w-5 h-5 text-amber-500 shrink-0 next:text-indigo-600" />
                {t("Gestione Dashboard Limitata", "Accessi")}
              </h3>
            }
          >
            <p className="text-[13px] text-gray-500 mb-6 font-medium leading-relaxed max-w-lg next:max-w-none dark:text-gray-400">
              {t(
                <>Come <b>Super Admin</b>, puoi concedere ad altri l'accesso alla dashboard (visione dei messaggi base, nessuna visibilità di IP e telemetria, nessuna gestione degli admin). Aggiungi qui la loro email Gmail.</>,
                <>Chi aggiungi qui legge, archivia ed elimina i messaggi. Non vede dati tecnici, profili, statistiche e impostazioni.</>,
              )}
            </p>

            {adminError && (
              <div className="mb-4 text-[12px] font-semibold text-red-600 bg-red-50 dark:bg-red-900/30 dark:text-red-400 p-3 rounded-lg border border-red-100 dark:border-red-800 inline-block">
                {adminError}
              </div>
            )}

            <form onSubmit={handleAddAdmin} className="flex flex-col sm:flex-row gap-2 mb-6">
              <input
                type="email"
                aria-label="Email di chi aggiungi"
                placeholder={t("email@gmail.com", "nome@gmail.com")}
                value={newAdmin}
                onChange={(e) => setNewAdmin(e.target.value)}
                className="flex-1 max-w-sm next:max-w-none px-3 py-2 bg-gray-50 dark:bg-gray-900/50 border border-gray-200 dark:border-gray-600 rounded-xl text-[13px] font-bold text-gray-800 dark:text-gray-200 focus:outline-none focus:border-amber-500 transition-colors"
              />
              <button
                type="submit"
                className={`flex items-center justify-center gap-2 px-4 py-2 shadow-md shadow-amber-500/20 next:shadow-none ${tintaSalva(false, !!newAdmin.trim())} text-[13px] font-bold rounded-xl next:rounded-lg next:font-semibold next:min-h-11 next:md:min-h-9 next:py-0 transition-all w-full sm:w-auto`}
              >
                <IcAggiungi className="w-4 h-4" /> {t("Aggiungi Admin", "Aggiungi")}
              </button>
            </form>

            <div className="space-y-2">
              <div className="text-nota font-semibold uppercase tracking-wider text-gray-400 dark:text-gray-500 mb-3 border-b next:normal-case next:tracking-normal border-gray-100 dark:border-gray-700 pb-2">
                {t("Amministratori con Dashboard Limitata", "Chi ha accesso")}
              </div>
              
              {admins.length === 0 ? (
                <div className="text-[13px] font-medium text-gray-400 dark:text-gray-500 italic py-2 next:not-italic">
                  Per ora nessuno, oltre a te.
                </div>
              ) : (
                <div className="grid gap-2 grid-cols-1 sm:grid-cols-2">
                  {admins.map(adminEmail => (
                    <div key={adminEmail} className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-900/50 rounded-xl border border-gray-200 dark:border-gray-700 group">
                      <span className="text-[13px] font-bold text-gray-700 dark:text-gray-300 truncate pr-2">
                        {adminEmail}
                      </span>
                      <button
                        onClick={() => handleRemoveAdmin(adminEmail)}
                        className={`shrink-0 transition-colors text-[12px] font-semibold flex items-center gap-1 ${
                          pendingRemoval === adminEmail
                            ? "text-red-600"
                            : "text-gray-400 hover:text-red-500"
                        }`}
                        title="Rimuovi accesso"
                        aria-label={`Rimuovi accesso a ${adminEmail}`}
                      >
                        <IcElimina className="w-4 h-4" />
                        {pendingRemoval === adminEmail && <span>Conferma</span>}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Sezione>
        ) : (
          <div className="bg-amber-50 dark:bg-amber-900/20 rounded-xl border border-amber-100 dark:border-amber-800/50 p-6 flex flex-col items-center justify-center text-center">
            <IcBloccato className="w-10 h-10 text-amber-400 mb-3" />
            <h3 className="text-[15px] font-bold text-gray-800 dark:text-gray-200 mb-1">{t("Accesso Limitato", "Accesso limitato")}</h3>
            <p className="text-[13px] text-gray-500 max-w-sm dark:text-gray-400">
              {t("Non hai i permessi di Super Admin. Solo il Super Admin può aggiungere o rimuovere altri amministratori.", "Solo un super admin può dare o togliere l'accesso.")}
            </p>
          </div>
        );
  // La dashboard nuova ne mostra una per volta, e tiene montate le altre: cio'
  // che non e' ancora salvato non si perde passando di la'.
  if (solo)
    return (
      <>
        {(
          [
            ["link", sezioneLink],
            ["loghi", <LogoSettings />],
            ["whatsapp", <WhatsappSettings />],
            ["eventi", <EventWidgetSettings />],
            ["accessi", sezioneAccessi],
          ] as const
        ).map(([id, sezione]) => (
          <div key={id} className={solo === id ? "" : "hidden"}>
            {sezione}
          </div>
        ))}
      </>
    );
  return (
    <div className="w-full max-w-[1200px] mx-auto py-8 text-left">
      <h1 className="text-[26px] font-black tracking-tight text-gray-900 dark:text-gray-100">
        Impostazioni Dashboard
      </h1>
      
      <div className="columns-1 lg:columns-2 gap-6 [&>*]:mb-6 [&>*]:break-inside-avoid">
        {/* Link config */}
        {sezioneLink}

        {/* Logo Config */}
        <LogoSettings />

        {/* WhatsApp Config */}
        <WhatsappSettings />

        {/* Event Widget Config */}
        <EventWidgetSettings />

        {/* Admins Config */}
        {sezioneAccessi}
      </div>
    </div>
  );
}

