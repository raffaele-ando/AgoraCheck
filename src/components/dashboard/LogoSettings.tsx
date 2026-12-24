import { useNonSalvato } from "./pezzi/strumenti";
import { Disegno } from "./pezzi/StatoVuoto";
import { nomeZona, useParole } from "./pezzi/parole";
import React, { useState, useEffect } from "react";
import Sezione from "./Sezione";
import { IcCarica, IcElimina, IcImmagine, IcRicarica, IcSalva } from "../ui/AcIcons";
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc } from "firebase/firestore";
import { db } from "../../firebase";

export interface CustomLogo {
  id: string;
  name: string;
  dataUrl: string;
}

import { LOCATIONS } from "../../data/locations";
import { Logo, clearLogoCache, updateLogoScalesCache } from "../ui/Logo";
import { uploadMedia } from "../../utils/media";

const getBaseLogos = () => {
  const locations = ["default", ...Object.entries(LOCATIONS).flatMap(([city, areas]) => [city, ...areas.filter(a => a !== city)])];
  return [
    { id: "default", label: "Logo Principale (Piattaforma Base)" },
    { id: "favicon", label: "Favicon (Icona scheda browser)" },
    { id: "brandmark_agora", label: "Brandmark Agorà (Quadrato)" },
    ...locations.filter(l => l !== "default").map(l => ({ id: `logo_${l}`, label: `Logo ${l}` }))
  ];
};

/** Il nome a schermo nella dashboard nuova: quello salvato non cambia. */
const nomeLogo = (id: string, salvato: string) =>
  id === "default" ? "Logo principale"
  : id === "favicon" ? "Icona del browser"
  : id === "brandmark_agora" ? "Simbolo Agorà"
  : id.startsWith("logo_") ? `Logo ${nomeZona(id.slice(5))}`
  : salvato;

export function LogoSettings() {
  const t = useParole();
  const [predefinedLogos, setPredefinedLogos] = useState(getBaseLogos());
  const [logos, setLogos] = useState<CustomLogo[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedSlot, setSelectedSlot] = useState(getBaseLogos()[0].id);
  const [saving, setSaving] = useState(false);
  
  const [scales, setScales] = useState({ zoneScale: 1, agoraScale: 1, customLogoScale: 1, spacing: 8 });
  const [savedScales, setSavedScales] = useState({ zoneScale: 1, agoraScale: 1, customLogoScale: 1, spacing: 8 });
  const [savingScales, setSavingScales] = useState(false);
  // Messaggi inline al posto degli alert(), che bloccano il thread e non
  // seguono il tema della pagina.
  const [statusMsg, setStatusMsg] = useState<{ text: string; kind: "ok" | "error" } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  const scalesDirty = JSON.stringify(scales) !== JSON.stringify(savedScales);
  useNonSalvato("grandezze", scalesDirty, () => saveScales());

  const flash = (text: string, kind: "ok" | "error") => {
    setStatusMsg({ text, kind });
    setTimeout(() => setStatusMsg(null), kind === "error" ? 6000 : 2500);
  };

  const loadLogos = async () => {
    setLoading(true);
    try {
      // Carica configurazioni whatsapp per scoprire zone custom
      const waDoc = await getDoc(doc(db, "settings", "whatsapp_links"));
      if (waDoc.exists()) {
         const data = waDoc.data();
         const defaultZones = ["default", ...Object.entries(LOCATIONS).flatMap(([city, areas]) => [city, ...areas.filter(a => a !== city)])];
         const customZones = Object.keys(data).filter(k => !k.startsWith("_") && !defaultZones.includes(k));
         
         if (customZones.length > 0) {
            setPredefinedLogos([
              ...getBaseLogos(),
              ...customZones.map(z => ({ id: `logo_${z}`, label: `Logo [CUSTOM] ${z}` }))
            ]);
         }
      }

      const snap = await getDocs(collection(db, "logos"));
      const loaded: CustomLogo[] = [];
      snap.forEach(d => {
        loaded.push({ id: d.id, name: d.data().name, dataUrl: d.data().dataUrl });
      });
      setLogos(loaded);
      
      const scalesSnap = await getDoc(doc(db, "settings", "logo_scales"));
      if (scalesSnap.exists()) {
        const sc = scalesSnap.data();
        const loaded = {
           zoneScale: sc.zoneScale ?? 1,
           agoraScale: sc.agoraScale ?? 1,
           customLogoScale: sc.customLogoScale ?? 1,
           spacing: sc.spacing ?? 8
        };
        setScales(loaded);
        setSavedScales(loaded);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogos();
  }, []);

  const saveScales = async () => {
    setSavingScales(true);
    try {
      await setDoc(doc(db, "settings", "logo_scales"), scales);
      updateLogoScalesCache(scales);
      setSavedScales(scales);
      setSavingScales(false);
      flash("Grandezze salvate", "ok");
      return true;
    } catch(err: any) {
      console.error(err);
      setSavingScales(false);
      flash(t("Errore nel salvataggio delle grandezze: " + (err?.message || ""), "Non sono riuscito a salvare le grandezze. Riprova."), "error");
      return false;
    }
  };

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!selectedSlot) {
      flash("Seleziona prima il tipo di logo da caricare.", "error");
      return;
    }

    setSaving(true);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      const dataUrl = ev.target?.result as string;
      const id = selectedSlot;
      const logoOption = predefinedLogos.find(l => l.id === id);
      const name = logoOption ? logoOption.label : id;
      
      try {
        const fileExt = file.name.split('.').pop() || 'png';

        // Prefer Cloudflare R2 (via the edge Worker) when configured; otherwise
        // fall back to the existing GitHub-backed upload endpoint.
        let finalUrl = await uploadMedia(file, `${id}.${fileExt}`);

        if (!finalUrl) {
          const githubFilename = `${id}.${fileExt}`;
          const response = await fetch('/api/upload-github', {
             method: 'POST',
             headers: { 'Content-Type': 'application/json' },
             body: JSON.stringify({ filename: githubFilename, content: dataUrl })
          });
          if (!response.ok) {
             const errData = await response.json();
             throw new Error(errData.error || "Errore durante l'upload");
          }
          finalUrl = (await response.json()).url;
        }

        await setDoc(doc(db, "logos", id), { name, dataUrl: finalUrl });
        clearLogoCache();
        loadLogos();
        flash("Logo caricato", "ok");
      } catch (err: any) {
        console.error(err);
        flash(t("Errore durante il salvataggio: " + err.message, "Non sono riuscito a caricare il logo. Prova con un'immagine più leggera."), "error");
      } finally {
        setSaving(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDelete = async (id: string) => {
    if (pendingDelete !== id) {
      setPendingDelete(id);
      setTimeout(() => setPendingDelete((cur) => (cur === id ? null : cur)), 4000);
      return;
    }
    setPendingDelete(null);
    try {
      await deleteDoc(doc(db, "logos", id));
      clearLogoCache();
      loadLogos();
      flash("Logo eliminato", "ok");
    } catch (e) {
      console.error(e);
      flash(t("Errore durante l'eliminazione del logo.", "Non sono riuscito a eliminare il logo. Riprova."), "error");
    }
  };

  return (
    <Sezione
      id="loghi"
      titolo={
        <h3 className="text-[19px] font-bold flex items-center gap-2 text-gray-800 dark:text-gray-200">
          <IcImmagine className="w-5 h-5 text-indigo-500 shrink-0 next:text-indigo-600" />
          {t("Gestione Loghi", "Loghi")}
        </h3>
      }
      azioni={t(
        <button onClick={loadLogos} className="w-11 h-11 sm:w-9 sm:h-9 flex items-center justify-center text-gray-400 hover:text-indigo-500 transition-colors" title="Aggiorna" aria-label="Aggiorna i loghi">
          <IcRicarica className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>,
        // Nella nuova si apre e si rilegge da sola: un pulsante senza parole non serve.
        null,
      )}
    >
      <p className="text-[13px] text-gray-500 mb-6 font-medium leading-relaxed dark:text-gray-400">
        {t("Seleziona quale logo o icona vuoi caricare. Le modifiche verranno applicate automaticamente su tutta la piattaforma (es. aggiornamento favicon).", "Le modifiche valgono subito su tutto il sito.")}
      </p>

      {statusMsg && (
        <div
          role="status"
          className={`mb-4 p-3 rounded-lg border text-[12px] font-semibold ${
            statusMsg.kind === "ok"
              ? "bg-emerald-50 dark:bg-emerald-900/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
              : "bg-red-50 dark:bg-red-900/30 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {/* Impostazioni scala loghi */}
      <div className="clear-both mb-6 p-4 next:p-0 next:bg-transparent next:dark:bg-transparent next:border-0 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl space-y-4">
        {/* A capo sul telefono: il titolo e' lungo e a 390 pixel passava
            SOTTO il tasto «Salva Grandezze», illeggibile. */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <h4 className="font-bold text-[13px] text-gray-800 dark:text-gray-200">{t("Grandezze Loghi/Scritte (Bacheca)", "Grandezze sulla bacheca")}</h4>
            <div className="flex items-center gap-2 shrink-0">
              {scalesDirty && !savingScales && (
                <span className="text-nota font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1 whitespace-nowrap">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  {t("Non salvate", "Modifiche non salvate")}
                </span>
              )}
              <button onClick={saveScales} aria-label={t(undefined, "Salva le grandezze")} disabled={savingScales} className={`px-4 min-h-[44px] sm:min-h-0 sm:py-1 next:sm:min-h-9 next:text-[13px] bg-indigo-700 hover:bg-indigo-800 ${scalesDirty ? "next:bg-indigo-600 next:hover:bg-indigo-700" : "next:bg-white next:dark:bg-gray-800 next:hover:bg-gray-50 next:dark:hover:bg-gray-700 next:border next:border-gray-300 next:dark:border-gray-600 next:text-gray-700 next:dark:text-gray-300"} disabled:opacity-60 text-su-accento text-[12px] font-semibold rounded-lg transition-colors`}>
                 {savingScales ? t("Salvataggio...", "Salvo…") : t<React.ReactNode>("Salva Grandezze", <span className="flex items-center gap-2"><IcSalva className="w-4 h-4" />Salva</span>)}
              </button>
            </div>
        </div>
        
        {/* Anteprima in tempo reale */}
        <div 
           className="rounded-xl border border-gray-200 dark:border-gray-700 p-4 flex flex-col items-center justify-center my-4 overflow-hidden relative" 
           style={{ 
             minHeight: "140px",
             backgroundColor: "transparent",
             backgroundImage: "linear-gradient(45deg, rgba(128,128,128,0.1) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.1) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.1) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.1) 75%)",
             backgroundSize: "20px 20px",
             backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px"
           }}
        >
           <div className="absolute top-2 left-2 text-nota font-semibold text-gray-500 uppercase tracking-wider next:normal-case next:tracking-normal next:dark:text-gray-400 bg-white/80 dark:bg-black/50 px-2 py-1 rounded backdrop-blur-sm">Anteprima</div>
           <div aria-hidden="true" className="contents">
             <Logo forceTextFallback={true} fallbackText="ANTEPRIMA" className="w-56 h-20 drop-shadow-sm" />
           </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 next:lg:grid-cols-2 gap-4 next:gap-x-6">
           <div className="next:relative">
              <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300 next:pr-11">{t("Scritta Automatica Zona", "Nome della zona")}</label>
              <input type="range" min="0.5" max="2" step="0.05" value={scales.zoneScale} onChange={(e) => {
                  const newScales = {...scales, zoneScale: parseFloat(e.target.value)};
                  setScales(newScales);
                  updateLogoScalesCache(newScales);
              }} className="w-full accent-indigo-600" />
              <div className="next:absolute next:top-0 next:right-0 next:mt-0 text-nota text-right font-mono text-gray-400 mt-1 next:font-sans next:tabular-nums">{Math.round(scales.zoneScale * 100)}%</div>
           </div>
           <div className="next:relative">
              <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300 next:pr-11">{t("Scritta/Logo Agorà (Sotto)", "Scritta Agorà")}</label>
              <input type="range" min="0.5" max="2" step="0.05" value={scales.agoraScale} onChange={(e) => {
                  const newScales = {...scales, agoraScale: parseFloat(e.target.value)};
                  setScales(newScales);
                  updateLogoScalesCache(newScales);
              }} className="w-full accent-indigo-600" />
              <div className="next:absolute next:top-0 next:right-0 next:mt-0 text-nota text-right font-mono text-gray-400 mt-1 next:font-sans next:tabular-nums">{Math.round(scales.agoraScale * 100)}%</div>
           </div>
           <div className="next:relative">
              <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300 next:pr-11">{t("Distanza Verticale", "Distanza")}</label>
              <input type="range" min="-20" max="40" step="1" value={scales.spacing} onChange={(e) => {
                  const newScales = {...scales, spacing: parseFloat(e.target.value)};
                  setScales(newScales);
                  updateLogoScalesCache(newScales);
              }} className="w-full accent-indigo-600" />
              <div className="next:absolute next:top-0 next:right-0 next:mt-0 text-nota text-right font-mono text-gray-400 mt-1 next:font-sans next:tabular-nums">{scales.spacing}{t("px", " px")}</div>
           </div>
           <div className="next:relative">
              <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300 next:pr-11">{t("Immagine Logo Personalizzato", "Logo caricato")}</label>
              <input type="range" min="0.5" max="2" step="0.05" value={scales.customLogoScale} onChange={(e) => {
                  const newScales = {...scales, customLogoScale: parseFloat(e.target.value)};
                  setScales(newScales);
                  updateLogoScalesCache(newScales);
              }} className="w-full accent-indigo-600" />
              <div className="next:absolute next:top-0 next:right-0 next:mt-0 text-nota text-right font-mono text-gray-400 mt-1 next:font-sans next:tabular-nums">{Math.round(scales.customLogoScale * 100)}%</div>
           </div>
        </div>
      </div>

      {/* Upload nuovo logo */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6 bg-gray-50 dark:bg-gray-900/50 p-4 rounded-xl border border-gray-200 dark:border-gray-700 next:p-0 next:pt-6 next:rounded-none next:bg-transparent next:dark:bg-transparent next:border-0 next:border-t">
        <div className="flex-1">
          <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">{t("Tipo Logo", "Logo da caricare")}</label>
          <select
            value={selectedSlot}
            onChange={(e) => setSelectedSlot(e.target.value)}
            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-[13px] font-bold focus:outline-none focus:border-indigo-500 transition-colors text-gray-900 dark:text-white"
          >
            {predefinedLogos.map((opt) => (
              <option key={opt.id} value={opt.id}>{t(opt.label, nomeLogo(opt.id, opt.label))}</option>
            ))}
          </select>
        </div>
        <div className="sm:w-auto self-end w-full">
           <label className={`w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 next:min-h-11 next:sm:min-h-9 next:py-0 next:shadow-none next:font-semibold ${saving ? 'bg-gray-400' : 'bg-indigo-600 hover:bg-indigo-700 next:bg-white next:dark:bg-gray-800 next:hover:bg-gray-50 next:dark:hover:bg-gray-700 next:border next:border-gray-300 next:dark:border-gray-600 next:text-gray-700 next:dark:text-gray-300'} text-su-accento shadow-md shadow-indigo-600/20 text-[13px] font-bold rounded-lg transition-all cursor-pointer`}>
              <IcCarica className="w-4 h-4" />
              {saving ? t("Caricamento...", "Carico…") : t("Carica Logo", "Carica")}
              <input type="file" accept="image/png, image/jpeg, image/svg+xml, image/webp" className="hidden" onChange={handleUpload} disabled={saving || !selectedSlot} />
           </label>
        </div>
      </div>

      {/* Lista loghi */}
      {loading ? (
        <div className="text-[13px] font-medium text-gray-400 dark:text-gray-500 italic py-4 text-center">
          {t("Caricamento loghi...", "Carico i loghi…")}
        </div>
      ) : logos.length === 0 ? (
        <div className="text-[13px] font-medium text-gray-400 dark:text-gray-500 italic py-4 text-center border-2 border-dashed border-gray-200 dark:border-gray-700 rounded-xl next:border next:border-gray-300 next:dark:border-gray-600 next:not-italic next:py-6">
          <Disegno scena="loghi" className="hidden next:block w-[90px] h-[66px] mx-auto mb-3" />
          {t("Nessun logo caricato. Aggiungine uno usando il modulo qui sopra.", "Nessun logo caricato")}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {logos.map(logo => (
            <div key={logo.id} className="border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-900 flex flex-col group">
              <div 
                className="p-3 aspect-video flex-1 flex items-center justify-center relative rounded-t-xl"
                style={{
                  backgroundColor: "transparent",
                  backgroundImage: "linear-gradient(45deg, rgba(128,128,128,0.1) 25%, transparent 25%), linear-gradient(-45deg, rgba(128,128,128,0.1) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(128,128,128,0.1) 75%), linear-gradient(-45deg, transparent 75%, rgba(128,128,128,0.1) 75%)",
                  backgroundSize: "16px 16px",
                  backgroundPosition: "0 0, 0 8px, 8px -8px, -8px 0px"
                }}
              >
                <img src={logo.dataUrl} alt={logo.name} className="max-w-full max-h-full object-contain drop-shadow-sm" />
              </div>
              <div className="p-2 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between">
                <span className="text-[12px] font-semibold text-gray-700 dark:text-gray-300 truncate pr-2" title={t(logo.name, nomeLogo(logo.id, logo.name))}>{t(logo.name, nomeLogo(logo.id, logo.name))}</span>
                <button
                  onClick={() => handleDelete(logo.id)}
                  className={`transition-colors p-1 text-[12px] font-semibold flex items-center gap-1 shrink-0 ${
                    pendingDelete === logo.id
                      ? "text-red-600"
                      : "text-gray-400 hover:text-red-500"
                  }`}
                  title="Elimina logo"
                  aria-label={t(`Elimina ${logo.name}`, `Elimina ${nomeLogo(logo.id, logo.name)}`)}
                >
                  <IcElimina className="w-3.5 h-3.5" />
                  {pendingDelete === logo.id && <span>Conferma</span>}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Sezione>
  );
}
