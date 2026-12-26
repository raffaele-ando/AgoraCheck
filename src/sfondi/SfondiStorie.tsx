import { TIPI, nomeZona, useParole } from "./parole";
import { useSalvaDopo, useStrumenti } from "../dashboard/comune/strumenti";
import { Disegno } from "./StatoVuoto";
import React, { useState, useRef, useEffect, useLayoutEffect } from "react";
import { IcAggiungi, IcCarica, IcConfigurazione, IcImmagine, IcSpunta, IcTesto } from "./Icone";
import { motion } from "framer-motion";

type Modo = "spotted" | "sondaggio" | "risultati" | "risultati_sondaggio" | "ricerca";
export interface BoxConfig {
  top: number;
  left: number;
  width: number;
  height: number;
  fontSize: number;
  color: string;
  enabled: boolean;
  alignItems?: "flex-start" | "center" | "flex-end";
  justifyContent?: "flex-start" | "center" | "flex-end";
  textAlign?: "left" | "center" | "right";
}

export interface TemplateConfig {
  chi: BoxConfig;
  quando: BoxConfig;
  dove: BoxConfig;
  box4?: BoxConfig;
  box5?: BoxConfig;
}

export const DEFAULT_CONFIG: TemplateConfig = {
  chi: {
    top: 20,
    left: 10,
    width: 80,
    height: 25,
    fontSize: 60,
    color: "#000000",
    enabled: true,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    textAlign: "left",
  },
  quando: {
    top: 50,
    left: 10,
    width: 80,
    height: 15,
    fontSize: 40,
    color: "#000000",
    enabled: true,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    textAlign: "left",
  },
  dove: {
    top: 70,
    left: 10,
    width: 80,
    height: 15,
    fontSize: 40,
    color: "#000000",
    enabled: true,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    textAlign: "left",
  },
  box4: {
    top: 85,
    left: 10,
    width: 80,
    height: 10,
    fontSize: 30,
    color: "#000000",
    enabled: false,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    textAlign: "left",
  },
  box5: {
    top: 90,
    left: 10,
    width: 80,
    height: 10,
    fontSize: 30,
    color: "#000000",
    enabled: false,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    textAlign: "left",
  },
};

import { doc, setDoc, getDoc, deleteDoc, collection, getDocs } from "firebase/firestore";
import { db } from "../firebase";
import { uploadMedia } from "../dati/caricaImmagini";

const saveImageToDB = async (dataUrl: string, target: string, mode: string) => {
  try {
    const imgDoc = doc(db, "settings", `story_template_image_${target}_${mode}`);
    await setDoc(imgDoc, { bgImage: dataUrl });
  } catch (error) {
    console.warn("Error saving image to Firestore", error);
    throw error;
  }
};

export const loadImageFromDB = async (target: string, mode: string) => {
  try {
    const imgDoc = doc(db, "settings", `story_template_image_${target}_${mode}`);
    const snapshot = await getDoc(imgDoc);
    if (snapshot.exists()) {
      return snapshot.data().bgImage as string;
    }

    // Legacy fallback
    if (target === "DEFAULT" && mode === "spotted") {
      const oldDoc = doc(db, "settings", "story_template_image");
      const oldSnap = await getDoc(oldDoc);
      if (oldSnap.exists()) {
        return oldSnap.data().bgImage as string;
      }
    }

    return null;
  } catch (error) {
    console.warn("Error loading image from Firestore", error);
    return null;
  }
};

/**
 * Export-time template loader with a fallback chain:
 *   requested target -> intermediate levels (e.g. the city) -> DEFAULT
 *   (DEFAULT itself falls back to the legacy doc)
 *
 * The config editor deliberately uses loadImageFromDB (no fallback) so an admin
 * can see whether THIS target has its own template. The export, on the other
 * hand, must not dead-end: previously a message from a zone with no dedicated
 * template produced no background, which disabled the export button and made
 * the click do nothing at all.
 */
export const loadImageForExport = async (
  target: string,
  mode: string,
  intermediateTargets: string[] = [],
): Promise<{ url: string | null; usedTarget: string | null }> => {
  // Catena: zona richiesta -> città (o altri livelli intermedi) -> DEFAULT.
  // Prima si passava direttamente a DEFAULT, quindi un messaggio di una zona
  // priva di template ignorava il template della PROPRIA CITTÀ anche quando
  // esisteva, ripiegando su quello generico.
  const candidates = [target, ...intermediateTargets, "DEFAULT"].filter(
    (t, i, arr): t is string => !!t && arr.indexOf(t) === i,
  );

  for (const candidate of candidates) {
    const url = await loadImageFromDB(candidate, mode);
    if (url) return { url, usedTarget: candidate };
  }
  return { url: null, usedTarget: null };
};

const clearImageFromDB = async (target: string, mode: string) => {
  try {
    const imgDoc = doc(db, "settings", `story_template_image_${target}_${mode}`);
    await deleteDoc(imgDoc);
  } catch (error) {
    console.warn("Error clearing image from Firestore", error);
    throw error;
  }
};

const saveConfigToDB = async (config: TemplateConfig, mode: string) => {
  try {
    const configDoc = doc(db, "settings", `story_template_config_${mode}`);
    await setDoc(configDoc, { config });
  } catch (error) {
    console.warn("Error saving config to Firestore", error);
    throw error;
  }
};

export const loadConfigFromDB = async (mode: string) => {
  try {
    const configDoc = doc(db, "settings", `story_template_config_${mode}`);
    const snapshot = await getDoc(configDoc);
    if (snapshot.exists() && snapshot.data().config) {
      return snapshot.data().config as TemplateConfig;
    }

    // Legacy fallback
    if (mode === "spotted") {
      const oldDoc = doc(db, "settings", "story_template_config");
      const oldSnap = await getDoc(oldDoc);
      if (oldSnap.exists() && oldSnap.data().config) {
        return oldSnap.data().config as TemplateConfig;
      }
    }
  } catch (error) {
    console.warn("Error loading config from Firestore", error);
  }
  return null;
};

export const AutoScalingText = ({
  text,
  config,
  showBorders,
  isActive,
  label,
}: {
  text: string;
  config: BoxConfig;
  showBorders?: boolean;
  isActive?: boolean;
  label?: string;
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [currentSize, setCurrentSize] = useState(config.fontSize);

  /**
   * Adatta il testo al riquadro in UN SOLO passaggio di layout.
   *
   * Prima la riduzione avveniva di 2px per render, incatenando setTimeout(0):
   * un testo lungo richiedeva decine di cicli asincroni. L'esportazione, che
   * attendeva un tempo fisso, poteva quindi catturare l'immagine mentre il
   * testo si stava ancora rimpicciolendo, producendo PNG con testo tagliato.
   * Misurando e correggendo qui, al termine di questo effetto la dimensione è
   * già quella definitiva.
   */
  useLayoutEffect(() => {
    const container = containerRef.current;
    const textEl = textRef.current;
    if (!container || !textEl) {
      setCurrentSize(config.fontSize);
      return;
    }
    let size = config.fontSize;
    textEl.style.fontSize = `${size}px`;
    let guard = 0;
    while (
      guard++ < 300 &&
      size > 12 &&
      (textEl.scrollHeight > container.clientHeight || textEl.scrollWidth > container.clientWidth)
    ) {
      size -= 2;
      textEl.style.fontSize = `${size}px`;
    }
    setCurrentSize(size);
  }, [text, config.fontSize, config.width, config.height, config.enabled, config.textAlign, config.alignItems]);

  if (!config.enabled || !text) return null;

  return (
    <div
      ref={containerRef}
      style={{
        position: "absolute",
        top: `${config.top}%`,
        left: `${config.left}%`,
        width: `${config.width}%`,
        height: `${config.height}%`,
        display: "flex",
        alignItems: config.alignItems || "flex-start",
        justifyContent: config.justifyContent || "flex-start",
        overflow: "visible", // let it temporarily overflow during calculation
        border: showBorders
          ? isActive
            ? "2px dashed var(--ac-segno, #4f46e5)"
            : "1px dashed rgba(0,0,0,0.3)"
          : "none",
        backgroundColor: showBorders
          ? isActive
            ? "var(--ac-segno-velo, rgba(79, 70, 229, 0.1))"
            : "rgba(0,0,0,0.05)"
          : "transparent",
        boxSizing: showBorders ? "border-box" : "content-box",
        zIndex: 10,
      }}
    >
      {showBorders && label && (
        <div
          style={{
            position: "absolute",
            top: -20,
            left: 0,
            fontSize: 12,
            fontWeight: "bold",
            color: isActive ? "var(--ac-segno, #4f46e5)" : "var(--ac-segno-quieto, rgba(0,0,0,0.5))",
            backgroundColor: "white",
            padding: "0 4px",
            borderRadius: 4,
            whiteSpace: "nowrap",
          }}
        >
          {label}
        </div>
      )}
      <div
        ref={textRef}
        style={{
          color: config.color,
          fontSize: `${currentSize}px`,
          textAlign: config.textAlign || "left",
          fontWeight: "bold", // Force Bold
          fontFamily: "Inter, sans-serif",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          lineHeight: "1.2",
          width: "100%",
        }}
      >
        {text}
      </div>
    </div>
  );
};

import { LOCATIONS } from "../dati/atenei";

/** I cinque modelli, coi nomi del menu e non con la chiave del database. */
const MODELLI_STORIA = [
  ["spotted", "Spotted"],
  ["ricerca", "Ricerca"],
  ["sondaggio", "Sondaggio"],
  ["risultati", TIPI.risultati],
  ["risultati_sondaggio", TIPI.risultati_sondaggio],
] as const;

export default function StoryTemplateConfig() {
  const t = useParole();
  const { avvisa } = useStrumenti();
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null);
  const [config, setConfig] = useState<TemplateConfig>(DEFAULT_CONFIG);
  const [previewScale, setPreviewScale] = useState(0.25);
  const [activeTab, setActiveTab] = useState<keyof TemplateConfig>("chi");
  const [isDBReady, setIsDBReady] = useState(false);
  const [savedStatus, setSavedStatus] = useState(false);

  const [selectedMode, setSelectedMode] = useState<Modo>("spotted");
  const [selectedTarget, setSelectedTarget] = useState<string>("DEFAULT");

  const containerRef = useRef<HTMLDivElement>(null);
  const zonaRef = useRef("");
  zonaRef.current = `${selectedTarget}|${selectedMode}`;

  useEffect(() => {
    setIsDBReady(false);
    setBackgroundImage(null);
    setConfig(DEFAULT_CONFIG);
    setActiveTab("chi");

    const loadData = async () => {
      try {
        const img = await loadImageFromDB(selectedTarget, selectedMode);
        setBackgroundImage(img || null);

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

  // Copia sincrona della configurazione: due chiamate consecutive nello stesso
  // gestore devono comporsi, non sovrascriversi (vedi handleConfigChange).
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  /**
   * Salvataggio ritardato.
   *
   * Prima ogni singolo `onChange` di uno slider scriveva su Firestore: trascinare
   * "Posizione Y" da 20 a 80 produceva decine di scritture in un secondo.
   */
  const scheduleSave = useSalvaDopo<TemplateConfig>((next, mode) => {
    saveConfigToDB(next, mode)
      .then(() => {
        setSavedStatus(true);
        setTimeout(() => setSavedStatus(false), 2000);
      })
      .catch((err) => {
        console.warn("Salvataggio configurazione fallito", err);
        avvisa(
          t(
            "Non sono riuscito a salvare la posizione dei testi",
            "Impossibile salvare la posizione dei testi. Riprova.",
          ),
          "error",
        );
      });
  });

  /**
   * Applica una modifica al riquadro attivo.
   *
   * Accetta un OGGETTO di proprietà e non più una singola coppia chiave/valore:
   * l'allineamento orizzontale deve aggiornare `textAlign` e `justifyContent`
   * insieme. Con la vecchia firma le due chiamate consecutive partivano
   * entrambe dallo stesso `config` stantio, quindi la seconda annullava la
   * prima e il testo restava allineato come prima.
   */
  const handleConfigChange = (patch: Partial<BoxConfig>) => {
    const prev = configRef.current;
    const activeConfig = prev[activeTab] || DEFAULT_CONFIG[activeTab];
    const newConfig = {
      ...prev,
      [activeTab]: { ...activeConfig, ...patch },
    } as TemplateConfig;
    configRef.current = newConfig;
    setConfig(newConfig);
    scheduleSave(newConfig, selectedMode);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const dataUrl = e.target?.result as string;

        // Compress image using canvas before saving
        const img = new Image();
        img.onload = async () => {
          const canvas = document.createElement("canvas");
          let width = img.width;
          let height = img.height;
          const maxWidth = 1080;

          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressedUrl = canvas.toDataURL("image/jpeg", 0.7);
            // Prefer R2 (stores a small URL in Firestore instead of a big dataURL).
            const r2 = await uploadMedia(compressedUrl, `story_${selectedTarget}_${selectedMode}.jpg`);
            const toStore = r2 || compressedUrl;
            setBackgroundImage(toStore);
            try {
              await saveImageToDB(toStore, selectedTarget, selectedMode);
              setSavedStatus(true);
              setTimeout(() => setSavedStatus(false), 2000);
            } catch (err) {
              console.warn("Could not save image to Firestore", err);
              avvisa(
                t(
                  "Errore durante il salvataggio o immagine ancora troppo grande per il database.",
                  "Impossibile salvare lo sfondo. Prova con un'immagine più leggera.",
                ),
                "error",
              );
            }
          }
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
  };

  const clearTemplate = async () => {
    const prima = backgroundImage;
    const [zona, modo] = [selectedTarget, selectedMode];
    setBackgroundImage(null);
    try {
      await clearImageFromDB(zona, modo);
      setSavedStatus(true);
      setTimeout(() => setSavedStatus(false), 2000);
      avvisa(
        t("Sfondo rimosso", "Sfondo tolto"),
        "ok",
        prima
          ? {
              label: "Annulla",
              run: () => {
                saveImageToDB(prima, zona, modo)
                  .then(() => setBackgroundImage((c) => (zonaRef.current === `${zona}|${modo}` ? prima : c)))
                  .catch(() => avvisa(t("Non sono riuscito ad annullare", "Impossibile annullare. Riprova."), "error"));
              },
            }
          : undefined,
      );
    } catch (err) {
      console.warn("Rimozione sfondo fallita", err);
      setBackgroundImage(prima);
      avvisa(t("Non sono riuscito a rimuovere lo sfondo", "Impossibile togliere lo sfondo. Riprova."), "error");
    }
  };

  const activeBox = (config[activeTab] || DEFAULT_CONFIG[activeTab]) as BoxConfig;

  // Flattiamo le options per il target: DEFAULT + tutte le aree e città
  const targetOptions = Array.from(
    new Set([
      "DEFAULT",
      ...Object.entries(LOCATIONS).flatMap(([city, areas]) => [city, ...areas.filter((a) => a !== city)]),
    ]),
  );

  const getTabsForMode = () => {
    if (selectedMode === "spotted") return ["chi", "quando", "dove"] as const;
    if (selectedMode === "ricerca") return ["chi"] as const;
    if (selectedMode === "sondaggio" || selectedMode === "risultati_sondaggio")
      return ["chi", "quando", "dove", "box4", "box5"] as const;
    return ["chi", "quando", "dove"] as const; // risultati
  };

  const getLabelForModeAndTab = (tab: keyof TemplateConfig) => {
    if (selectedMode === "ricerca") {
      if (tab === "chi") return t("Testo Ricerca", "Messaggio");
    }
    if (selectedMode === "spotted") {
      if (tab === "chi") return t("Cosa/Chi", "Messaggio");
      if (tab === "quando") return "Quando";
      if (tab === "dove") return "Dove";
    }
    if (selectedMode === "sondaggio") {
      if (tab === "chi") return "Domanda";
      if (tab === "quando") return "Opzione 1";
      if (tab === "dove") return "Opzione 2";
      if (tab === "box4") return "Opzione 3";
      if (tab === "box5") return "Opzione 4";
    }
    if (selectedMode === "risultati") {
      if (tab === "chi") return t("Testo Spotted", "Messaggio");
      if (tab === "quando") return t("Esito (Trovato/a)", "Esito");
      if (tab === "dove") return t("Extra / Dettagli", "Dettagli");
    }
    if (selectedMode === "risultati_sondaggio") {
      if (tab === "chi") return "Domanda";
      if (tab === "quando") return t("Esito Opzione 1", "Esito 1");
      if (tab === "dove") return t("Esito Opzione 2", "Esito 2");
      if (tab === "box4") return t("Esito Opzione 3", "Esito 3");
      if (tab === "box5") return t("Esito Opzione 4", "Esito 4");
    }
    return tab;
  };

  const [viewMode, setViewMode] = useState<"editor" | "gallery">("editor");
  const [galleryData, setGalleryData] = useState<
    { target: string; mode: string; hasImage: boolean; imgUrl?: string; config?: TemplateConfig }[]
  >([]);

  const loadGallery = async () => {
    try {
      const snap = await getDocs(collection(db, "settings"));
      const savedDocs = snap.docs.filter((d) => d.id.startsWith("story_template_image_"));
      const docMap = new Map(savedDocs.map((d) => [d.id, d.data().bgImage]));

      const configMap = new Map<string, TemplateConfig>();
      for (const mode of ["spotted", "sondaggio", "risultati", "risultati_sondaggio", "ricerca"]) {
        const configDoc = snap.docs.find((d) => d.id === `story_template_config_${mode}`);
        if (configDoc && configDoc.data().config) {
          configMap.set(mode, configDoc.data().config);
        } else if (mode === "spotted") {
          const legacyConfig = snap.docs.find((d) => d.id === `story_template_config`);
          if (legacyConfig && legacyConfig.data().config) {
            configMap.set(mode, legacyConfig.data().config);
          }
        }
      }

      const allCombinations: {
        target: string;
        mode: string;
        hasImage: boolean;
        imgUrl?: string;
        config?: TemplateConfig;
      }[] = [];
      for (const target of targetOptions) {
        for (const mode of ["spotted", "sondaggio", "risultati", "risultati_sondaggio", "ricerca"]) {
          const docId = `story_template_image_${target}_${mode}`;
          const bgImage = docMap.get(docId) || null;

          let hasImage = !!bgImage;
          let imgUrl = bgImage;

          if (!hasImage && target === "DEFAULT" && mode === "spotted") {
            const legacyDoc = snap.docs.find((d) => d.id === "story_template_image");
            if (legacyDoc) {
              hasImage = true;
              imgUrl = legacyDoc.data().bgImage;
            }
          }

          const config = configMap.get(mode) || DEFAULT_CONFIG;

          allCombinations.push({ target, mode, hasImage, imgUrl, config });
        }
      }
      setGalleryData(allCombinations);
    } catch (e) {
      console.warn("Could not load gallery items", e);
    }
  };

  useEffect(() => {
    if (viewMode === "gallery") {
      loadGallery();
    }
  }, [viewMode]);

  return (
    <div className="w-full max-w-7xl mx-auto space-y-4 next:max-w-none">
      {/* Descrizione a sinistra, comandi a destra: la stessa riga dei tre
          strumenti dello Studio. Il riepilogo e' un pulsante che si accende:
          due file di linguette uguali, una sopra l'altra, si confondevano. */}
      <div className="hidden next:flex items-center justify-between gap-4 min-h-11 md:min-h-9 next:mb-6">
        <p className="min-w-0 text-[13px] text-gray-600 dark:text-gray-300">
          {viewMode === "gallery"
            ? "Gli sfondi caricati, per zona e per modello."
            : "Sfondi e posizione dei testi delle storie."}
        </p>
        <div className="shrink-0 flex items-center gap-3">
          {savedStatus && (
            <span className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-400">Salvato</span>
          )}
          <button
            onClick={() => setViewMode(viewMode === "gallery" ? "editor" : "gallery")}
            aria-pressed={viewMode === "gallery"}
            className={`min-h-11 md:min-h-9 px-3 rounded-lg border text-[13px] font-semibold transition-colors ${
              viewMode === "gallery"
                ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300"
                : "border-gray-200 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
            }`}
          >
            Riepilogo
          </button>
        </div>
      </div>
      <div className="flex bg-gray-100 dark:bg-gray-800 p-1 rounded-xl w-fit next:hidden">
        <button
          onClick={() => setViewMode("editor")}
          className={`px-4 py-2 text-[13px] font-bold rounded-lg transition-colors ${viewMode === "editor" ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 dark:text-indigo-400" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}
        >
          Editor Template
        </button>
        <button
          onClick={() => setViewMode("gallery")}
          className={`px-4 py-2 text-[13px] font-bold rounded-lg transition-colors ${viewMode === "gallery" ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 dark:text-indigo-400" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}
        >
          Riepilogo Template
        </button>
      </div>

      {viewMode === "gallery" && (
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 next:dark:bg-gray-800 next:dark:border-gray-700 p-6 next:max-md:p-4">
          <h2 className="text-[19px] font-bold mb-4 dark:text-white next:hidden">Stato Template Salvati</h2>
          {/* Zone per righe, modelli per colonne: si vede con uno sguardo cosa
               manca e dove. Erano settantacinque riquadri alti 400 pixel. */}
          <div className="hidden next:block overflow-x-auto -mx-4 sm:mx-0">
            <table className="w-full min-w-[480px] text-[13px]">
              <thead>
                <tr className="text-[12px] text-gray-600 dark:text-gray-400">
                  <th
                    scope="col"
                    className="sticky left-0 z-10 bg-white dark:bg-gray-800 text-left font-semibold px-4 sm:pl-0 py-2"
                  >
                    Zona
                  </th>
                  {MODELLI_STORIA.map(([m, nome]) => (
                    <th key={m} scope="col" className="font-semibold px-2 py-2 align-bottom">
                      {nome}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700 border-t border-gray-200 dark:border-gray-700">
                {[...new Set(galleryData.map((x) => x.target))].map((zona) => (
                  <tr key={zona}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 bg-white dark:bg-gray-800 text-left font-semibold px-4 sm:pl-0 text-gray-900 dark:text-gray-100"
                    >
                      {nomeZona(zona)}
                    </th>
                    {MODELLI_STORIA.map(([m, nome]) => {
                      const x = galleryData.find((d) => d.target === zona && d.mode === m);
                      return (
                        <td key={m} className="p-1 text-center">
                          <button
                            onClick={() => {
                              setSelectedTarget(zona);
                              setSelectedMode(m as Modo);
                              setViewMode("editor");
                            }}
                            aria-label={`${x?.hasImage ? "Apri" : "Aggiungi"} ${nome}, ${nomeZona(zona)}`}
                            className="group inline-flex items-center justify-center min-w-11 min-h-11 rounded-lg text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 hover:text-gray-900 dark:hover:text-gray-100"
                          >
                            {x?.hasImage && x.imgUrl ? (
                              <img
                                src={x.imgUrl}
                                alt=""
                                className="w-10 h-[71px] object-cover rounded border border-gray-200 dark:border-gray-600"
                              />
                            ) : (
                              <IcAggiungi className="w-4 h-4" />
                            )}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 next:hidden">
            {galleryData.map((item) => (
              <div
                key={`${item.target}-${item.mode}`}
                className="border border-gray-200 dark:border-gray-800 rounded-xl overflow-hidden flex flex-col bg-gray-50 dark:bg-gray-800/50 next:dark:bg-gray-900 hover:border-indigo-300 hover:shadow-md transition-all"
              >
                <div className="p-2 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between bg-white dark:bg-gray-900 next:dark:bg-gray-800">
                  <div className="flex-1 truncate">
                    <div className="text-nota sm:text-[12px] font-semibold text-gray-500 uppercase tracking-widest next:tracking-normal truncate dark:text-gray-400">
                      {item.target}
                    </div>
                    <div className="text-nota sm:text-[13px] font-semibold capitalize truncate">{item.mode}</div>
                  </div>
                  {item.hasImage ? (
                    <IcSpunta className="w-4 h-4 text-emerald-500 ml-1 shrink-0" />
                  ) : (
                    <div className="w-4 h-4 rounded-full border-2 border-dashed border-gray-300 dark:border-gray-600 ml-1 shrink-0" />
                  )}
                </div>
                <div
                  className="p-3 flex items-center justify-center flex-1"
                  role="button"
                  tabIndex={0}
                  aria-label={`Apri il template ${item.target} ${item.mode}`}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter" && e.key !== " ") return;
                    e.preventDefault();
                    e.currentTarget.click();
                  }}
                  onClick={() => {
                    setSelectedTarget(item.target);
                    setSelectedMode(item.mode as Modo);
                    setViewMode("editor");
                  }}
                >
                  {item.hasImage && item.imgUrl ? (
                    <div
                      className="relative w-full aspect-[9/16] bg-black/5 rounded flex-shrink-0 overflow-hidden border border-gray-200 dark:border-gray-700 cursor-pointer"
                      title="Clicca per modificare"
                    >
                      <img src={item.imgUrl} className="w-full h-full object-cover" alt="" />
                      <div className="absolute inset-0 pointer-events-none">
                        {item.config &&
                          (item.mode === "sondaggio" || item.mode === "risultati_sondaggio"
                            ? ["chi", "quando", "dove", "box4", "box5"]
                            : item.mode === "ricerca"
                              ? ["chi"]
                              : ["chi", "quando", "dove"]
                          ).map((key) => {
                            const boxCnf = (item.config as unknown as Record<string, BoxConfig | undefined>)[key];
                            if (!boxCnf || !boxCnf.enabled) return null;
                            return (
                              <div
                                key={key}
                                style={{
                                  position: "absolute",
                                  top: `${boxCnf.top}%`,
                                  left: `${boxCnf.left}%`,
                                  width: `${boxCnf.width}%`,
                                  height: `${boxCnf.height}%`,
                                  border: "1px dashed var(--ac-segno-tenue, rgba(79, 70, 229, 0.4))",
                                  backgroundColor: "var(--ac-segno-velo, rgba(79, 70, 229, 0.1))",
                                }}
                              />
                            );
                          })}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-gray-400 aspect-[9/16] w-full border border-dashed border-gray-300 dark:border-gray-700 rounded cursor-pointer hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
                      <IcImmagine className="w-6 h-6 mb-1 opacity-50 next:opacity-100" />
                      <span className="text-nota font-semibold text-center">Aggiungi</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {viewMode === "editor" && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 next:dark:bg-gray-800 next:dark:border-gray-700 overflow-hidden next:overflow-clip flex flex-col md:flex-row"
        >
          {/* Left Side: Preview */}
          {/* L'anteprima e' un telefono alto 560 pixel e largo 315: teneva
            meta' dello schermo (660px) dentro un riquadro grigio quasi
            tutto vuoto, mentre i comandi — che sono una dozzina — stavano
            nell'altra meta'. Ora l'anteprima prende lo stretto necessario
            e lo spazio va dove si lavora. */}
          <div className="w-full md:w-[400px] shrink-0 bg-gray-100 dark:bg-black/50 next:dark:bg-gray-900 p-6 flex flex-col items-center justify-center next:md:justify-start relative border-b md:border-b-0 md:border-r border-gray-200 dark:border-gray-800 overflow-hidden next:md:overflow-visible next:max-md:sticky next:max-md:top-14 next:max-md:z-20 next:max-md:p-3 next:max-md:rounded-t-2xl next:md:w-[368px]">
            <div className="w-full max-w-[320px] mx-auto flex items-center justify-center mb-4 next:mb-0 next:max-md:max-w-[124px] next:md:sticky next:md:top-20">
              <div
                className="relative w-full aspect-[9/16] bg-white rounded-xl shadow-lg border border-gray-200 dark:border-gray-800 overflow-hidden dark:bg-gray-900"
                ref={containerRef}
              >
                <div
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
                    {getTabsForMode().map((tab) => {
                      const boxCnf = config[tab] || DEFAULT_CONFIG[tab];
                      return (
                        <AutoScalingText
                          key={tab}
                          text={getLabelForModeAndTab(tab)}
                          config={boxCnf as BoxConfig}
                          showBorders={true}
                          isActive={activeTab === tab}
                          label={getLabelForModeAndTab(tab)}
                        />
                      );
                    })}
                  </div>
                </div>
                {!backgroundImage && isDBReady && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400 next:justify-start next:pt-4 next:text-[#5c5348]">
                    <IcImmagine className="w-12 h-12 mb-2 opacity-50 next:hidden" />
                    <Disegno
                      scena="sfondo"
                      className="hidden next:md:block w-[90px] h-[66px] mb-1 next:max-[359px]:w-[56px] next:max-[359px]:h-[41px]"
                    />
                    <span className="text-[12px] font-medium px-4 text-center leading-snug next:max-md:hidden">
                      {t("Nessuno sfondo caricato", "Nessuno sfondo")}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Right Side: Controls */}
          <div className="flex-1 flex flex-col max-h-full">
            <div className="p-6 border-b border-gray-200 dark:border-gray-800 flex justify-between items-center bg-white dark:bg-gray-900 next:hidden">
              <div>
                <h2 className="text-[19px] font-bold text-gray-900 dark:text-white flex items-center gap-2">
                  <IcConfigurazione className="w-6 h-6 text-indigo-500 next:w-5 next:h-5 next:text-indigo-600" />
                  Impostazioni Template
                </h2>
                <p className="text-[13px] text-gray-500 dark:text-gray-400">
                  Sfondi per Target e Configurazioni per Modalità
                </p>
              </div>
              {savedStatus && (
                <span className="flex items-center gap-1 text-[12px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-lg">
                  <IcSpunta className="w-4 h-4" /> Salvato
                </span>
              )}
            </div>

            <div className="p-6 next:max-md:p-4 space-y-6 flex-1 overflow-y-auto">
              {/* Mode and Target Selectors */}
              <div className="grid grid-cols-2 next:max-lg:grid-cols-1 gap-4">
                <div>
                  <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">
                    {t("Modalità (Stile Testi)", "Modello")}
                  </label>
                  <select
                    value={selectedMode}
                    onChange={(e) => setSelectedMode(e.target.value as Modo)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-[13px] font-bold text-gray-800 dark:text-gray-200"
                  >
                    <option value="spotted">Spotted</option>
                    <option value="ricerca">{t("Ricerca (Solo testo)", TIPI.ricerca)}</option>
                    <option value="sondaggio">Sondaggio</option>
                    <option value="risultati">{t("Risultati Spotted", TIPI.risultati)}</option>
                    <option value="risultati_sondaggio">{t("Risultati Sondaggio", TIPI.risultati_sondaggio)}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-gray-600 mb-2 dark:text-gray-300">
                    {t("Ateneo/Zona (Sfondo)", "Zona")}
                  </label>
                  <select
                    value={selectedTarget}
                    onChange={(e) => setSelectedTarget(e.target.value)}
                    className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-[13px] font-bold text-gray-800 dark:text-gray-200"
                  >
                    {targetOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {t(opt === "DEFAULT" ? "Generico (Default)" : opt, nomeZona(opt))}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <p className="hidden next:block next:!mt-3 text-[12px] leading-relaxed text-gray-600 dark:text-gray-400">
                Lo sfondo vale solo per questa zona. La posizione dei testi vale per tutte le zone con lo stesso
                modello.
              </p>
              <div className="next:hidden flex items-start gap-2 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-nota leading-relaxed">
                <span className="font-bold shrink-0">!</span>
                <span>
                  Lo <b>sfondo</b> è specifico per la zona selezionata, ma la{" "}
                  <b>posizione dei testi è condivisa da tutte le zone</b> con la stessa modalità: spostando un riquadro
                  qui lo si sposta ovunque.
                </span>
              </div>

              <hr className="border-gray-100 dark:border-gray-800" />

              {/* Background Template */}
              <div className="space-y-3">
                <label className="text-[13px] next:text-[15px] font-semibold text-gray-700 dark:text-gray-300 next:text-gray-900 next:dark:text-gray-100 flex items-center gap-2">
                  <IcImmagine className="w-4 h-4 next:hidden" />{" "}
                  {t(`Sfondo (${selectedTarget} - ${selectedMode})`, "Sfondo")}
                </label>

                <div className="flex items-center gap-3">
                  <label className="flex-1 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-900/30 dark:hover:bg-indigo-800/40 border border-indigo-200 dark:border-indigo-700 text-indigo-700 dark:text-indigo-300 font-medium px-4 py-3 rounded-xl next:min-h-11 next:md:min-h-9 next:py-0 next:rounded-lg next:text-[13px] next:font-semibold next:bg-white next:dark:bg-gray-800 next:border-gray-300 next:dark:border-gray-600 next:text-gray-800 next:dark:text-gray-200 cursor-pointer transition-colors flex items-center justify-center gap-2">
                    <IcCarica className="w-5 h-5 next:w-4 next:h-4" />
                    <span>{t("Carica Sfondo PNG/JPG", backgroundImage ? "Cambia sfondo" : "Carica sfondo")}</span>
                    <input type="file" accept="image/png, image/jpeg" className="hidden" onChange={handleImageUpload} />
                  </label>
                  {backgroundImage && (
                    <button
                      onClick={clearTemplate}
                      className="p-3 next:min-h-11 next:md:min-h-9 next:py-0 next:text-[13px] next:rounded-lg text-red-500 bg-red-50 hover:bg-red-100 dark:bg-red-900/20 dark:hover:bg-red-900/40 rounded-xl transition-colors"
                      title={t("Rimuovi sfondo", "Togli lo sfondo")}
                    >
                      <span className="font-bold">{t("Rimuovi", "Togli")}</span>
                    </button>
                  )}
                </div>
              </div>

              <hr className="border-gray-100 dark:border-gray-800" />

              {/* Box Selector */}
              <div className="space-y-4">
                <label className="text-[13px] next:text-[15px] font-semibold text-gray-700 dark:text-gray-300 next:text-gray-900 next:dark:text-gray-100 flex items-center gap-2">
                  <IcTesto className="w-4 h-4 next:hidden" /> {t("Selezione Riquadro Testo", "Testi")}
                </label>

                <div className="flex bg-gray-100 dark:bg-gray-800 next:dark:bg-gray-900 p-1 rounded-xl overflow-x-auto next:p-0.5 next:rounded-lg">
                  {getTabsForMode().map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`flex-1 min-w-[80px] text-[12px] sm:text-[13px] font-semibold capitalize next:normal-case py-2 px-2 sm:px-3 rounded-lg transition-colors whitespace-nowrap next:py-0 next:min-h-11 next:md:min-h-8 next:rounded-md ${activeTab === tab ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 dark:text-indigo-400 next:text-gray-900 next:dark:text-gray-100" : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"}`}
                    >
                      {getLabelForModeAndTab(tab)}
                    </button>
                  ))}
                </div>

                {/* Box Settings */}
                <div className="p-4 next:max-md:p-3 bg-gray-50 dark:bg-gray-800/50 next:dark:bg-gray-900/60 rounded-xl space-y-4 border border-gray-100 dark:border-gray-700/50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[13px] font-bold text-gray-800 dark:text-gray-200 capitalize next:normal-case">
                      {t("Box: ", "Riquadro: ")}
                      {t(getLabelForModeAndTab(activeTab), String(getLabelForModeAndTab(activeTab)).toLowerCase())}
                    </span>
                    <label className="flex items-center gap-2 cursor-pointer next:relative next:after:absolute next:after:-inset-y-3.5 next:after:inset-x-0">
                      <input
                        type="checkbox"
                        checked={activeBox.enabled}
                        onChange={(e) => handleConfigChange({ enabled: e.target.checked })}
                        className="next:relative next:z-10 rounded border-gray-300 dark:border-gray-700 text-indigo-600 shadow-sm focus:border-indigo-300 focus:ring focus:ring-indigo-200 focus:ring-opacity-50"
                      />
                      <span className="text-[12px] font-semibold text-gray-600 dark:text-gray-400">Attivo</span>
                    </label>
                  </div>

                  <div
                    className={`space-y-4 transition-opacity ${activeBox.enabled ? "opacity-100" : "opacity-40 pointer-events-none"}`}
                  >
                    <div className="grid grid-cols-2 gap-4 next:items-end">
                      <div className="next:relative">
                        <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400 next:pr-8">
                          {t("Dall'alto (Y %)", "Dall'alto")}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={activeBox.top}
                          onChange={(e) => handleConfigChange({ top: Number(e.target.value) })}
                          className="w-full accent-indigo-600"
                        />
                        <div className="next:absolute next:top-0 next:right-0 next:mt-0 text-right text-[12px] text-gray-400 font-mono mt-1 next:font-sans next:tabular-nums">
                          {activeBox.top}%
                        </div>
                      </div>
                      <div className="next:relative">
                        <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400 next:pr-8">
                          {t("Da sinistra (X %)", "Da sinistra")}
                        </label>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={activeBox.left}
                          onChange={(e) => handleConfigChange({ left: Number(e.target.value) })}
                          className="w-full accent-indigo-600"
                        />
                        <div className="next:absolute next:top-0 next:right-0 next:mt-0 text-right text-[12px] text-gray-400 font-mono mt-1 next:font-sans next:tabular-nums">
                          {activeBox.left}%
                        </div>
                      </div>
                      <div className="next:relative">
                        <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400 next:pr-8">
                          {t("Larghezza Box (%)", "Larghezza")}
                        </label>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={activeBox.width}
                          onChange={(e) => handleConfigChange({ width: Number(e.target.value) })}
                          className="w-full accent-indigo-600"
                        />
                        <div className="next:absolute next:top-0 next:right-0 next:mt-0 text-right text-[12px] text-gray-400 font-mono mt-1 next:font-sans next:tabular-nums">
                          {activeBox.width}%
                        </div>
                      </div>
                      <div className="next:relative">
                        <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400 next:pr-8">
                          {t("Altezza Box (%)", "Altezza")}
                        </label>
                        <input
                          type="range"
                          min="5"
                          max="100"
                          value={activeBox.height}
                          onChange={(e) => handleConfigChange({ height: Number(e.target.value) })}
                          className="w-full accent-indigo-600"
                        />
                        <div className="next:absolute next:top-0 next:right-0 next:mt-0 text-right text-[12px] text-gray-400 font-mono mt-1 next:font-sans next:tabular-nums">
                          {activeBox.height}%
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 next:items-end next:pt-4 pt-2 border-t border-gray-200 dark:border-gray-700">
                      <div>
                        <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">
                          {t("Dimensione Base Font (px)", "Grandezza massima del testo")}
                        </label>
                        <input
                          type="number"
                          min="16"
                          max="250"
                          value={activeBox.fontSize}
                          onChange={(e) => handleConfigChange({ fontSize: Number(e.target.value) })}
                          className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-[13px] text-gray-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">
                          {t("Colore Testo", "Colore")}
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={activeBox.color}
                            onChange={(e) => handleConfigChange({ color: e.target.value })}
                            className="w-10 h-10 next:w-11 next:h-11 next:md:w-9 next:md:h-9 p-1 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg cursor-pointer"
                          />
                          <input
                            type="text"
                            value={activeBox.color.toUpperCase()}
                            onChange={(e) => handleConfigChange({ color: e.target.value })}
                            className="flex-1 min-w-0 w-full px-3 next:max-md:px-2 next:font-sans next:tabular-nums py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-[13px] font-mono text-gray-900 dark:text-white"
                          />
                        </div>
                      </div>
                      <div className="col-span-2 grid grid-cols-2 gap-4 next:items-end mt-2">
                        <div>
                          <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">
                            {t("Allineamento Orizzontale", "Allineamento")}
                          </label>
                          <select
                            value={activeBox.textAlign || "left"}
                            onChange={(e) => {
                              const align = e.target.value as BoxConfig["textAlign"];
                              handleConfigChange({
                                textAlign: align,
                                justifyContent:
                                  align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start",
                              });
                            }}
                            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-[13px] text-gray-900 dark:text-white"
                          >
                            <option value="left">{t("Sinistra", "A sinistra")}</option>
                            <option value="center">{t("Centro", "Al centro")}</option>
                            <option value="right">{t("Destra", "A destra")}</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-[12px] font-semibold text-gray-500 mb-1 dark:text-gray-400">
                            {t("Allineamento Verticale", "Posizione verticale")}
                          </label>
                          <select
                            value={activeBox.alignItems || "flex-start"}
                            onChange={(e) =>
                              handleConfigChange({ alignItems: e.target.value as BoxConfig["alignItems"] })
                            }
                            className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-[13px] text-gray-900 dark:text-white"
                          >
                            <option value="flex-start">{t("In Alto", "In alto")}</option>
                            <option value="center">{t("Al Centro", "Al centro")}</option>
                            <option value="flex-end">{t("In Basso", "In basso")}</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[12px] text-gray-500 mt-4 text-center next:text-left dark:text-gray-400">
                {t(
                  "Queste impostazioni vengono salvate automaticamente per essere utilizzate all'esportazione di un messaggio specifico.",
                  "Le modifiche si salvano in automatico.",
                )}
              </p>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}
