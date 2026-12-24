import { TIPI, nomeZona, useParole } from "./pezzi/parole";
import { useStrumenti } from "./pezzi/strumenti";
import { ENTRA, ESCE, useFinestra, VELO } from "./pezzi/Finestra";
import React, { useState, useRef, useEffect } from "react";
import { IcChiudi, IcImmagine, IcScarica } from "../ui/AcIcons";
import { toPng } from "html-to-image";
import { downloadDataUrl } from "../../utils/download";
import { motion } from "framer-motion";
import {
  TemplateConfig,
  DEFAULT_CONFIG,
  loadImageFromDB,
  loadImageForExport,
  loadConfigFromDB,
  AutoScalingText,
} from "./StoryTemplateConfig";

interface StoryExportBetaProps {
  message: {
    lookingFor: string;
    when?: string;
    where?: string;
    type?: string;
    area?: string;
    city?: string;
    pollOptions?: string[];
  };
  onClose: () => void;
}

export default function StoryExportBeta({ message, onClose }: StoryExportBetaProps) {
  const defaultTarget = message.area || message.city || "DEFAULT";
  const defaultMode = (message.type === "sondaggio" ? "sondaggio" : message.type === "ricerca" ? "ricerca" : (!message.when && !message.where && message.type !== "sondaggio" ? "ricerca" : "spotted"));
  
  const [selectedMode, setSelectedMode] = useState<"spotted" | "sondaggio" | "risultati" | "risultati_sondaggio" | "ricerca">(defaultMode as any);
  const [selectedTarget, setSelectedTarget] = useState<string>(defaultTarget);
  
  // Add manual override text for additional boxes
  const [chiText, setChiText] = useState(message.lookingFor || "");
  const [quandoText, setQuandoText] = useState(message.when || "");
  const [doveText, setDoveText] = useState(message.where || "");
  const [box4Text, setBox4Text] = useState((message.pollOptions && message.pollOptions.length > 0) ? message.pollOptions[0] : "");
  const [box5Text, setBox5Text] = useState((message.pollOptions && message.pollOptions.length > 1) ? message.pollOptions[1] : "");

  const [backgroundImage, setBackgroundImage] = useState<string | null>(null);
  const [config, setConfig] = useState<TemplateConfig>(DEFAULT_CONFIG);
  const [isExporting, setIsExporting] = useState(false);
  const [previewScale, setPreviewScale] = useState(0.25);
  const [isDBReady, setIsDBReady] = useState(false);
  const [templateSource, setTemplateSource] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsDBReady(false);
    setBackgroundImage(null);
    const loadData = async () => {
      try {
        const { url, usedTarget } = await loadImageForExport(
          selectedTarget,
          selectedMode,
          // Livello intermedio: se la zona non ha un template proprio si prova
          // quello della città prima di ripiegare su quello generico.
          message.city && message.city !== selectedTarget ? [message.city] : [],
        );
        setBackgroundImage(url);
        setTemplateSource(usedTarget);

        const savedConfig = await loadConfigFromDB(selectedMode);
        if (savedConfig) {
          setConfig(savedConfig);
        } else {
          setConfig(DEFAULT_CONFIG);
        }
      } catch (err) {
        console.warn("Could not load data from DB", err);
      } finally {
        setIsDBReady(true);
      }
    };
    loadData();
  }, [selectedMode, selectedTarget]);

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        const { width } = entries[0].contentRect;
        setPreviewScale(width / 1080);
      }
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    return () => observer.disconnect();
  }, []);

  const { avvisa } = useStrumenti();
  const t = useParole();
  const handleExport = async () => {
    if (!captureRef.current) return;
    // Senza sfondo si esporta lo stesso, col fondo neutro: e' quello che
    // l'avviso qui sopra promette, e prima il pulsante si rifiutava.
    setIsExporting(true);
    try {
      const dataUrl = await toPng(captureRef.current, {
        cacheBust: true,
        pixelRatio: 1,
        // Cross-origin background images (R2 / GitHub) would otherwise taint the
        // canvas and make the export throw a SecurityError.
        fetchRequestInit: { mode: "cors", credentials: "omit" },
        style: {
          transform: "scale(1)",
          transformOrigin: "top left",
        },
      });
      const ok = downloadDataUrl(dataUrl, `agora-story-${Date.now()}.png`);
      avvisa(ok ? "Immagine scaricata" : "Il browser ha bloccato il download. Riprova.", ok ? "ok" : "error");
    } catch (err) {
      console.error("Error exporting image", err);
      avvisa(t("Errore durante l'esportazione. Se l'immagine di sfondo viene da un dominio esterno, ricaricala dalla sezione Template.", "Non sono riuscito a creare l'immagine. Ricarica lo sfondo in Studio, «Template storia», e riprova."), "error");
    } finally {
      setIsExporting(false);
    }
  };

  const finestra = useFinestra<HTMLDivElement>({ esc: () => !isExporting && onClose() });

  return (
    <motion.div
      {...VELO}
      className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[2000] flex items-center justify-center p-4 next:max-sm:items-end next:max-sm:p-0"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isExporting) onClose();
      }}
    >
      <motion.div
        ref={finestra}
        role="dialog"
        aria-modal="true"
        aria-label={t("Esporta storia", "Scarica storia")}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1, transition: ENTRA }}
        exit={{ opacity: 0, scale: 0.96, transition: ESCE }}
        className="outline-none bg-white dark:bg-gray-900 next:dark:bg-gray-800 w-full max-w-sm rounded-2xl next:max-sm:max-w-none next:max-sm:rounded-b-none shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="p-4 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center bg-white dark:bg-gray-900 next:dark:bg-gray-800 next:dark:border-gray-700 shrink-0">
          <h2 className="text-[19px] font-bold text-gray-900 dark:text-white">
            {t("Esporta Storia", "Scarica storia")}
          </h2>
          <button
            onClick={onClose}
            aria-label="Chiudi"
            className="p-2 next:bg-gray-100 next:dark:bg-gray-700 next:w-11 next:h-11 next:md:w-9 next:md:h-9 next:p-0 next:flex next:items-center next:justify-center next:rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 rounded-full transition-colors text-gray-500 dark:text-gray-400"
          >
            <IcChiudi className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto w-full flex flex-col">
          <div className="bg-white dark:bg-gray-900 next:dark:bg-gray-800 p-4 border-b border-gray-100 dark:border-gray-800 shrink-0">
            <div className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-gray-600 mb-1 dark:text-gray-400">
                  {t("Stile Esportazione", "Modello")}
                </label>
                <select 
                  value={selectedMode} 
                  onChange={e => setSelectedMode(e.target.value as any)}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border-none next:border-solid next:border rounded-lg text-[13px] font-bold text-gray-900 dark:text-white"
                >
                  <option value="spotted">Spotted</option>
                  <option value="ricerca">Ricerca</option>
                  <option value="sondaggio">Sondaggio</option>
                  <option value="risultati">{t("Risultati Spotted", TIPI.risultati)}</option>
                  <option value="risultati_sondaggio">{t("Risultati Sondaggio", TIPI.risultati_sondaggio)}</option>
                </select>
                {/* L'avviso sullo sfondo mancante era una postilla in 10px
                    rossi accanto a un'etichetta. E' la cosa piu' importante
                    della finestra: decide come viene l'immagine. */}
                {isDBReady && templateSource && templateSource !== selectedTarget && (
                  <p className="mt-2 text-[12px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                    {t(
                      `Template «${templateSource}»: nessuno per «${selectedTarget}».`,
                      `${nomeZona(selectedTarget)} non ha uno sfondo suo: uso quello di «${nomeZona(templateSource)}».`,
                    )}
                  </p>
                )}
                {isDBReady && !templateSource && (
                  <p className="mt-2 text-[12px] text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950 border border-amber-200 dark:border-amber-800 rounded-lg px-3 py-2">
                    {t(
                      `Nessun template per «${selectedTarget}»: l'immagine userà il fondo neutro.`,
                      `Nessuno sfondo${selectedTarget === "DEFAULT" ? "" : ` per ${nomeZona(selectedTarget)}`}: l'immagine esce su fondo bianco.`,
                    )}
                  </p>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-2 mt-2">
                <div className="col-span-2">
                  <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">{selectedMode === "spotted" ? t("Cosa/Chi", "Messaggio") : selectedMode === "ricerca" ? t("Testo Ricerca", "Messaggio") : selectedMode === "risultati" ? t("Testo Spotted", "Messaggio") : "Domanda"}</label>
                  <textarea 
                    value={chiText} 
                    onChange={e => setChiText(e.target.value)} 
                    rows={2}
                    className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-800 rounded next:px-3 next:border next:rounded-lg next:bg-white next:dark:bg-gray-900 text-[13px] resize-none text-gray-900 dark:text-white"
                  />
                </div>
                {selectedMode !== "ricerca" && (
                  <>
                    <div>
                      <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">{selectedMode === "spotted" ? "Quando" : selectedMode === "risultati" ? t("Esito (Trovato/a)", "Esito") : selectedMode === "risultati_sondaggio" ? t("Esito Opzione 1", "Esito 1") : "Opzione 1"}</label>
                      <input type="text" value={quandoText} onChange={e => setQuandoText(e.target.value)} className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-800 rounded next:px-3 next:border next:rounded-lg next:bg-white next:dark:bg-gray-900 text-[13px] text-gray-900 dark:text-white"/>
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">{selectedMode === "spotted" ? "Dove" : selectedMode === "risultati" ? t("Extra / Dettagli", "Dettagli") : selectedMode === "risultati_sondaggio" ? t("Esito Opzione 2", "Esito 2") : "Opzione 2"}</label>
                      <input type="text" value={doveText} onChange={e => setDoveText(e.target.value)} className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-800 rounded next:px-3 next:border next:rounded-lg next:bg-white next:dark:bg-gray-900 text-[13px] text-gray-900 dark:text-white"/>
                    </div>
                  </>
                )}
              </div>
              
              {(selectedMode === "sondaggio" || selectedMode === "risultati_sondaggio") && (
                <div className="grid grid-cols-2 gap-2 mt-2">
                  <div>
                    <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">{selectedMode === "risultati_sondaggio" ? t("Esito Opz 3", "Esito 3") : "Opzione 3"}</label>
                    <input type="text" value={box4Text} onChange={e => setBox4Text(e.target.value)} placeholder={t("Opz 3...", undefined)} className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-800 rounded next:px-3 next:border next:rounded-lg next:bg-white next:dark:bg-gray-900 text-[13px] text-gray-900 dark:text-white"/>
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">{selectedMode === "risultati_sondaggio" ? t("Esito Opz 4", "Esito 4") : "Opzione 4"}</label>
                    <input type="text" value={box5Text} onChange={e => setBox5Text(e.target.value)} placeholder={t("Opz 4...", undefined)} className="w-full px-2 py-1 bg-gray-50 dark:bg-gray-800 rounded next:px-3 next:border next:rounded-lg next:bg-white next:dark:bg-gray-900 text-[13px] text-gray-900 dark:text-white"/>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="bg-gray-100 dark:bg-black/50 p-4 flex flex-col items-center justify-center relative flex-1 min-h-[300px] next:flex-none next:dark:bg-gray-900">
            <div className="w-full max-w-[220px] next:max-md:max-w-[176px] mx-auto flex items-center justify-center">
               <div className="relative w-full aspect-[9/16] bg-white rounded-xl shadow-lg border border-gray-200 dark:border-gray-800 overflow-hidden dark:bg-gray-900" ref={containerRef}>
                  <div
                  ref={captureRef}
                  style={{
                    width: 1080,
                    height: 1920,
                    transform: `scale(${previewScale})`,
                    transformOrigin: "top left",
                    position: "absolute",
                    top: 0,
                    left: 0,
                    backgroundColor: "#fff",
                    overflow: "hidden",
                  }}
                >
                  {backgroundImage && (
                    <img 
                      src={backgroundImage} 
                      alt="background" 
                      style={{
                        position: "absolute",
                        top: 0,
                        left: 0,
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        zIndex: 0,
                      }} 
                    />
                  )}
                  <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
                    {config.chi && <AutoScalingText text={chiText} config={config.chi} />}
                    {selectedMode !== "ricerca" && config.quando && <AutoScalingText text={quandoText} config={config.quando} />}
                    {selectedMode !== "ricerca" && config.dove && <AutoScalingText text={doveText} config={config.dove} />}
                    {(selectedMode === "sondaggio" || selectedMode === "risultati_sondaggio") && config.box4 && <AutoScalingText text={box4Text} config={config.box4} />}
                    {(selectedMode === "sondaggio" || selectedMode === "risultati_sondaggio") && config.box5 && <AutoScalingText text={box5Text} config={config.box5} />}
                  </div>
                </div>
                {!backgroundImage && isDBReady && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400 p-4 text-center bg-gray-50 dark:bg-gray-800/50 next:top-auto next:p-0 next:pb-4 next:bg-transparent next:dark:bg-transparent next:text-[#5c5348]">
                    <IcImmagine className="w-12 h-12 mb-2 opacity-30 next:hidden" />
                                        <span className="text-[13px] font-medium mb-2 next:hidden">Nessun template configurato</span>
                    <span className="text-[12px] px-4 text-center">{t("Impostane uno nella sezione Template Storia.", "Nessuno sfondo")}</span>
                  </div>
                )}
             </div>
          </div>
        </div>
        </div>

        <div className="p-4 border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 next:dark:bg-gray-800 next:dark:border-gray-700 shrink-0">
          <button
            onClick={handleExport}
            disabled={isExporting}
            className="w-full py-4 next:py-0 next:h-11 next:rounded-lg next:text-[13px] bg-indigo-700 hover:bg-indigo-800 next:bg-indigo-600 next:hover:bg-indigo-700 text-su-accento font-semibold rounded-xl transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isExporting ? (
              <>{t("Esportazione in corso...", "Creo l'immagine…")} <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /></>
            ) : (
              <><IcScarica className="w-5 h-5 next:w-4 next:h-4" /> {t("Scarica Immagine Pronta", "Scarica")}</>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
