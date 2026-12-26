import { nomeZona, quanti, useParole } from "./parole";
import { useSalvaDopo, useStrumenti } from "../dashboard/comune/strumenti";
import { Disegno } from "./StatoVuoto";
import React, { useState, useRef, useEffect, useLayoutEffect, useMemo } from "react";
import {
  IcAllineaCentro,
  IcAllineaDestra,
  IcAllineaSinistra,
  IcAttesa,
  IcBrillante,
  IcDove,
  IcElimina,
  IcGiuAlBordo,
  IcImmagine,
  IcMeno,
  IcMessaggi,
  IcModello,
  IcQuando,
  IcScarica,
  IcSchermo,
  IcSpunta,
  IcSuAlBordo,
  IcZona,
} from "./Icone";
import { motion, AnimatePresence } from "motion/react";
import { toPng } from "html-to-image";
import { doc, setDoc, deleteDoc, collection, getDocs, writeBatch, deleteField } from "firebase/firestore";
import { db } from "../firebase";
import type { MessaggioFlusso } from "../messaggi/messaggi";
import { uploadMedia } from "../dati/caricaImmagini";
import { downloadDataUrl } from "../studio/download";
import { LOCATIONS } from "../dati/atenei";
import { ricomponi } from "../messaggi/ordineCarosello";
import SlideCarosello from "./SlideCarosello";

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

interface CarouselConfig {
  cerco: BoxConfig;
  quando: BoxConfig;
  dove: BoxConfig;
}

const DEFAULT_CAROUSEL_CONFIG: CarouselConfig = {
  cerco: {
    top: 25,
    left: 10,
    width: 80,
    height: 35,
    fontSize: 50,
    color: "#000000",
    enabled: true,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    textAlign: "left",
  },
  quando: {
    top: 65,
    left: 10,
    width: 80,
    height: 12,
    fontSize: 35,
    color: "#1e1b4b",
    enabled: true,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    textAlign: "left",
  },
  dove: {
    top: 78,
    left: 10,
    width: 80,
    height: 12,
    fontSize: 35,
    color: "#1e1b4b",
    enabled: true,
    alignItems: "flex-start",
    justifyContent: "flex-start",
    textAlign: "left",
  },
};

// Auto Scaling Text component optimized for Carousel templates
const CarouselAutoScalingText = ({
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
        overflow: "visible",
        border: showBorders
          ? isActive
            ? "1px solid var(--ac-segno, #6366f1)"
            : "1px dashed var(--ac-segno-tenue, rgba(99, 102, 241, 0.4))"
          : "none",
        backgroundColor: showBorders
          ? isActive
            ? "var(--ac-segno-velo, rgba(99, 102, 241, 0.05))"
            : "rgba(99, 102, 241, 0.02)"
          : "transparent",
        boxSizing: "border-box",
        zIndex: isActive ? 20 : 10,
        borderRadius: "4px",
        transition: "all 0.2s ease",
      }}
    >
      {showBorders && isActive && label && (
        <div
          style={{
            position: "absolute",
            top: -20,
            left: -1,
            fontSize: 10,
            fontWeight: "bold",
            color: "#fff",
            backgroundColor: "var(--ac-segno, #6366f1)",
            padding: "2px 8px",
            borderRadius: "4px 4px 4px 0",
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
          fontWeight: "bold",
          fontFamily: "Inter, sans-serif",
          whiteSpace: "pre-wrap",
          wordBreak: "break-word",
          lineHeight: "1.25",
          width: "100%",
        }}
      >
        {text}
      </div>
    </div>
  );
};

interface CarouselTemplateConfigProps {
  validatedMessages: MessaggioFlusso[];
  onUnvalidateMessage: (msgId: string) => Promise<void>;
  /**
   * "next" compatta l'intestazione: nel disegno nuovo il primo schermo deve
   * dire quante slide ci sono e cosa manca, non presentare lo strumento a
   * chi lo apre ogni settimana. "classic" lascia tutto com'era.
   */
  variant?: "classic" | "next";
}

export default function CarouselTemplateConfig({
  validatedMessages = [],
  onUnvalidateMessage = async () => {},
  variant = "classic",
}: CarouselTemplateConfigProps) {
  const [carouselBgs, setCarouselBgs] = useState<(string | null)[]>(Array(20).fill(null));
  const [mostraTutteLeCaselle, setMostraTutteLeCaselle] = useState(false);
  const [slideDimensions, setSlideDimensions] = useState<Record<number, { width: number; height: number }>>({});

  useEffect(() => {
    carouselBgs.forEach((bg, idx) => {
      if (bg && !slideDimensions[idx]) {
        const img = new Image();
        img.onload = () => {
          setSlideDimensions((prev) => ({ ...prev, [idx]: { width: img.width, height: img.height } }));
        };
        img.src = bg;
      }
    });
  }, [carouselBgs]);

  const [config, setConfig] = useState<CarouselConfig>(DEFAULT_CAROUSEL_CONFIG);
  const { avvisa, chiedi } = useStrumenti();
  const t = useParole();
  const [previewScale, setPreviewScale] = useState(0.25);
  const [activeTab, setActiveTab] = useState<keyof CarouselConfig>("cerco");
  const [savedStatus, setSavedStatus] = useState(false);
  const [selectedSlideIndex, setSelectedSlideIndex] = useState<number>(0);
  const [isLoading, setIsLoading] = useState(true);
  const [targetZone, setTargetZone] = useState<string>("");

  const localValidatedMessages = useMemo(() => {
    const safeMsgs = validatedMessages || [];
    if (!targetZone) return safeMsgs;
    return safeMsgs.filter((m) => {
      const filterLower = targetZone.trim().toLowerCase();
      const matchCity = m.city && m.city.trim().toLowerCase() === filterLower;
      const matchArea = m.area && m.area.trim().toLowerCase() === filterLower;
      const matchWhere = m.where && m.where.trim().toLowerCase() === filterLower;
      return matchCity || matchArea || matchWhere;
    });
  }, [validatedMessages, targetZone]);

  // States for Batch Export
  const [exportProgress, setExportProgress] = useState<{
    isOpen: boolean;
    currentStep: number;
    totalSteps: number;
    statusText: string;
  }>({
    isOpen: false,
    currentStep: 0,
    totalSteps: 20,
    statusText: "",
  });

  // State for rendering hidden content during export
  const [activeExportMessage, setActiveExportMessage] = useState<MessaggioFlusso | null>(null);
  const [activeExportBg, setActiveExportBg] = useState<string | null>(null);
  const [activeExportIndex, setActiveExportIndex] = useState<number>(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const captureBatchRef = useRef<HTMLDivElement>(null);
  const zonaRef = useRef(targetZone);
  zonaRef.current = targetZone;

  // Load configuration and backgrounds
  useEffect(() => {
    const loadAllData = async () => {
      setIsLoading(true);
      try {
        const snap = await getDocs(collection(db, "settings"));

        // Populate backgrounds
        const bgs = Array(20).fill(null);
        const bgPrefix = targetZone ? `carousel_bg_${targetZone}_` : "carousel_bg_";

        snap.docs.forEach((doc) => {
          if (doc.id.startsWith(bgPrefix)) {
            const numPart = doc.id.replace(bgPrefix, "");
            if (/^\d+$/.test(numPart)) {
              const idx = parseInt(numPart, 10);
              if (idx >= 0 && idx < 20) {
                bgs[idx] = doc.data().bgImage;
              }
            }
          }
        });
        setCarouselBgs(bgs);

        // Populate text config
        const configId = targetZone ? `carousel_config_${targetZone}` : "carousel_config";
        const configDoc = snap.docs.find((d) => d.id === configId);
        if (configDoc && configDoc.data().config) {
          setConfig(configDoc.data().config);
        } else {
          setConfig(DEFAULT_CAROUSEL_CONFIG);
        }
      } catch (err) {
        console.warn("Could not load carousel settings from DB", err);
      } finally {
        setIsLoading(false);
      }
    };
    loadAllData();
  }, [targetZone]);

  // Resize listener to scale preview correctly
  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        const { width } = entries[0].contentRect;
        const targetWidth = slideDimensions[selectedSlideIndex]?.width || 1080;
        setPreviewScale(width / targetWidth);
      }
    });

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    return () => observer.disconnect();
    // `isLoading` serve: finche' carica, il riquadro non esiste ancora, e
    // senza rifarlo dopo nessuno lo misurava piu' — la scala restava al
    // valore iniziale e il foglio non riempiva la cornice.
  }, [slideDimensions, selectedSlideIndex, isLoading]);

  // Copia sincrona: due modifiche nello stesso gestore devono comporsi.
  const configRef = useRef(config);
  useEffect(() => {
    configRef.current = config;
  }, [config]);

  /**
   * Salvataggio ritardato: prima ogni tick di uno slider produceva una scrittura
   * su Firestore, quindi decine di scritture per un singolo trascinamento.
   */
  const scheduleSave = useSalvaDopo<CarouselConfig>(async (next, zone) => {
    try {
      const configId = zone ? `carousel_config_${zone}` : "carousel_config";
      await setDoc(doc(db, "settings", configId), { config: next });
      setSavedStatus(true);
      setTimeout(() => setSavedStatus(false), 1500);
    } catch (e) {
      console.warn("Error saving carousel config", e);
      avvisa(
        t("Non sono riuscito a salvare la posizione dei testi", "Impossibile salvare la posizione dei testi. Riprova."),
        "error",
      );
    }
  });

  /**
   * Applica una modifica al riquadro attivo.
   *
   * Accetta un OGGETTO: i pulsanti di allineamento devono aggiornare
   * `textAlign` e `justifyContent` insieme. Con la firma precedente le due
   * chiamate consecutive partivano entrambe dallo stesso `config` stantio,
   * quindi la seconda annullava la prima e il testo non si allineava.
   */
  const handleConfigChange = (patch: Partial<BoxConfig>) => {
    const prev = configRef.current;
    const activeBoxConfig = prev[activeTab] || DEFAULT_CAROUSEL_CONFIG[activeTab];
    const newConfig = {
      ...prev,
      [activeTab]: { ...activeBoxConfig, ...patch },
    } as CarouselConfig;
    configRef.current = newConfig;
    setConfig(newConfig);
    scheduleSave(newConfig, targetZone);
  };

  // Set message as the first / cover slide of the carousel
  const handleSetFirstSlide = async (msgId: string) => {
    try {
      const targetMsg = localValidatedMessages.find((m) => m.id === msgId);
      const isCurrentlyFirst = targetMsg?.isFirstSlideOfCarousel;

      // Un solo batch atomico invece di N updateDoc sequenziali: prima, se la
      // scrittura falliva a metà, due messaggi potevano restare entrambi cover.
      const changes = localValidatedMessages.filter((m) => {
        const isFirst = m.id === msgId && !isCurrentlyFirst;
        return !!m.isFirstSlideOfCarousel !== isFirst;
      });
      if (changes.length > 0) {
        const batch = writeBatch(db);
        for (const m of changes) {
          const isFirst = m.id === msgId && !isCurrentlyFirst;
          batch.update(doc(db, "messages", m.id), {
            isFirstSlideOfCarousel: isFirst,
          });
        }
        await batch.commit();
      }
      setSavedStatus(true);
      setTimeout(() => setSavedStatus(false), 1500);
    } catch (e) {
      console.warn("Error setting first slide:", e);
      avvisa(t("Errore nell'impostare la prima slide.", "Impossibile cambiare la copertina. Riprova."), "error");
    }
  };

  /*
   * Riordina i messaggi. Gli sfondi restano dove sono: hanno stampato il
   * numero della loro posizione.
   *
   * Un batch solo, e solo su chi cambia. `Annulla` riporta a prima della
   * serie: spostando un messaggio di cinque posti con la freccia si fanno
   * cinque passi, ma il ripensamento e' uno.
   */
  const serie = useRef<{
    prima: { id: string; carouselOrder?: number; isFirstSlideOfCarousel?: boolean }[];
    scade: number;
  } | null>(null);
  const riordina = async (visibili: string[], _mosso: string, posizione: number) => {
    const tutti = validatedMessages || [];
    const ordine = ricomponi(
      tutti.map((m) => m.id),
      visibili,
    );
    const perId = new Map(tutti.map((m) => [m.id, m]));
    const batch = writeBatch(db);
    ordine.forEach((id, i) => {
      const m = perId.get(id)!;
      if (m.carouselOrder !== i || !!m.isFirstSlideOfCarousel !== (i === 0))
        batch.update(doc(db, "messages", id), { carouselOrder: i, isFirstSlideOfCarousel: i === 0 });
    });
    if (!serie.current || Date.now() > serie.current.scade)
      serie.current = { prima: tutti.map((m) => ({ ...m })), scade: 0 };
    serie.current.scade = Date.now() + 8000;
    const { prima } = serie.current;
    // L'anteprima segue il messaggio nella sua posizione nuova.
    setSelectedSlideIndex(Math.min(posizione, 19));
    try {
      await batch.commit();
      avvisa(
        posizione === 0 ? "È la nuova copertina" : `Spostato in posizione ${posizione + 1}`,
        "ok",
        {
          label: "Annulla",
          run: () => {
            serie.current = null;
            const indietro = writeBatch(db);
            for (const m of prima)
              indietro.update(doc(db, "messages", m.id), {
                carouselOrder: m.carouselOrder ?? deleteField(),
                isFirstSlideOfCarousel: !!m.isFirstSlideOfCarousel,
              });
            indietro.commit().catch((e) => {
              console.warn("Undo reorder failed", e);
              avvisa(t("Non sono riuscito ad annullare", "Impossibile annullare. Riprova."), "error");
            });
          },
        },
        "ordine-carosello",
      );
      return true;
    } catch (e) {
      console.warn("Reorder failed", e);
      serie.current = null;
      avvisa(t("Non sono riuscito a salvare l'ordine", "Impossibile salvare l'ordine. Riprova."), "error");
      return false;
    }
  };

  // Upload background slide image
  const handleImageUpload = (index: number) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (readerEvent) => {
        const dataUrl = readerEvent.target?.result as string;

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
            const r2 = await uploadMedia(compressedUrl, `carousel_${targetZone || "default"}_${index}.jpg`);
            const toStore = r2 || compressedUrl;

            // Save local state
            // Dalla copia di ADESSO, non da quella di quando si e' scelto il
            // file: due sfondi caricati di seguito si cancellavano a vicenda.
            if (zonaRef.current === targetZone)
              setCarouselBgs((prev) => prev.map((x, i) => (i === index ? toStore : x)));

            try {
              const bgId = targetZone ? `carousel_bg_${targetZone}_${index}` : `carousel_bg_${index}`;
              const bgDoc = doc(db, "settings", bgId);
              await setDoc(bgDoc, { bgImage: toStore });
              setSavedStatus(true);
              setTimeout(() => setSavedStatus(false), 1500);
            } catch (err) {
              console.warn("Could not save image to Firestore", err);
              avvisa(
                t(
                  "Errore durante il salvataggio. L'immagine è troppo grande.",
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

  // Remove background slide image
  const handleRemoveImage = async (index: number) => {
    const testo = `Sei sicuro di voler rimuovere lo sfondo per il post ${index + 1}?`;
    const si = await chiedi({
      kind: "attenzione",
      title: "Togliere lo sfondo?",
      consequence: `La slide ${index + 1} resta senza sfondo.`,
      confirmLabel: "Togli",
      classico: testo,
    });
    if (!si) return;
    const prima = carouselBgs[index];
    const metti = (v: string | null) => setCarouselBgs((prev) => prev.map((x, i) => (i === index ? v : x)));
    metti(null);
    try {
      const bgId = targetZone ? `carousel_bg_${targetZone}_${index}` : `carousel_bg_${index}`;
      await deleteDoc(doc(db, "settings", bgId));
      setSavedStatus(true);
      setTimeout(() => setSavedStatus(false), 1500);
    } catch (err) {
      console.warn("Error deleting document", err);
      metti(prima);
      avvisa(t("Non sono riuscito a rimuovere lo sfondo", "Impossibile togliere lo sfondo. Riprova."), "error");
    }
  };

  // Sequential batch exporter
  const handleBatchExport = async () => {
    if (localValidatedMessages.length === 0) return;

    // Warn user about browser settings if downloading up to 20 files
    const countToExport = Math.min(20, localValidatedMessages.length);

    // Le slide senza sfondo venivano esportate su fondo bianco senza alcun
    // avviso: si scopriva il problema solo guardando i PNG scaricati.
    const missingBg: number[] = [];
    for (let i = 0; i < countToExport; i++) {
      if (!carouselBgs[i]) missingBg.push(i + 1);
    }
    const warning = missingBg.length
      ? `\n\nAttenzione: ${missingBg.length} slide non hanno uno sfondo (${missingBg.join(", ")}) e verranno generate su fondo bianco.`
      : "";
    const testo = `Inizierai lo scaricamento sequenziale di ${countToExport} immagini per il carosello. Se richiesto dal browser, acconsenti al download di file multipli.`;
    const si = await chiedi({
      kind: "neutro",
      title: `Scaricare ${quanti(countToExport, "slide", "slide")}?`,
      consequence:
        countToExport === 1
          ? "Il browser scarica un'immagine."
          : `Il browser scarica ${countToExport} immagini, una dopo l'altra. Se chiede di scaricare più file, consenti.`,
      note: missingBg.length ? `Senza sfondo, quindi bianche: slide ${missingBg.join(", ")}.` : undefined,
      confirmLabel: `Scarica ${countToExport}`,
      classico: testo + warning,
    });
    if (!si) return;

    setExportProgress({
      isOpen: true,
      currentStep: 0,
      totalSteps: countToExport,
      statusText: t("Inizializzazione esportatore carosello...", ""),
    });

    try {
      // Loop with delay to let layout redraw
      for (let i = 0; i < countToExport; i++) {
        const msg = localValidatedMessages[i];
        const bg = carouselBgs[i]; // Corresponding slide background template

        setExportProgress((prev) => ({
          ...prev,
          currentStep: i + 1,
          statusText: t(`Generazione Post ${i + 1} di ${countToExport}...`, ""),
        }));

        // Render this combination in our hidden capture zone
        setActiveExportIndex(i);
        setActiveExportMessage(msg);
        setActiveExportBg(bg);

        // Wait a small frame for styling/scaling computation to settle
        await new Promise((resolve) => setTimeout(resolve, 350));

        if (captureBatchRef.current) {
          const dataUrl = await toPng(captureBatchRef.current, {
            cacheBust: true,
            // Il nodo è già renderizzato alla risoluzione nativa della slide
            // (1080px o quella dell'immagine di sfondo), quindi 1 è corretto:
            // il commento precedente diceva "High resolution" suggerendo il
            // contrario.
            pixelRatio: 1,
            // Allow cross-origin (R2 / GitHub) backgrounds without tainting.
            fetchRequestInit: { mode: "cors", credentials: "omit" },
            style: {
              transform: "scale(1)",
              transformOrigin: "top left",
            },
          });

          // Trigger download (anchor must be in the DOM; blob avoids the
          // silent failure of very large data: URLs).
          downloadDataUrl(dataUrl, `carosello-post-${i + 1}_${Date.now()}.png`);
        }
      }

      setExportProgress((prev) => ({
        ...prev,
        statusText: t("Tutte le immagini sono state generate con successo!", "Fatto"),
      }));
      setTimeout(() => {
        setExportProgress((prev) => ({ ...prev, isOpen: false }));
      }, 2500);
    } catch (err) {
      console.warn("Batch Export failed", err);
      avvisa(t("Esportazione interrotta per un errore. Riprova.", "Il download si è interrotto. Riprova."), "error");
      setExportProgress((prev) => ({ ...prev, isOpen: false }));
    } finally {
      setActiveExportMessage(null);
      setActiveExportBg(null);
    }
  };

  const activeBox = config[activeTab] || DEFAULT_CAROUSEL_CONFIG[activeTab];
  const activeSlideImage = carouselBgs[selectedSlideIndex];

  // Dummy preview text that corresponds to the active tab or defaults
  const previewTextForField = (field: keyof CarouselConfig): string | undefined => {
    if (localValidatedMessages.length > 0) {
      // Il messaggio della slide scelta, non sempre il primo: l'anteprima
      // della terza slide mostrava il testo della prima.
      const firstMsg = (variant === "next" && localValidatedMessages[selectedSlideIndex]) || localValidatedMessages[0];
      if (field === "cerco") return firstMsg.lookingFor || t("Cerco esempio...", "Messaggio");
      if (field === "quando") return firstMsg.when || "Oggi pomeriggio alle 16";
      if (field === "dove") return firstMsg.where || "In biblioteca centrale";
    }
    if (field === "cerco")
      return "Cerco la ragazza con la camicia rosa che leggeva un romanzo sulle panchine del chiostro alle 14:00.";
    if (field === "quando") return "Oggi, Mercoledì ore 14:00";
    if (field === "dove") return "Chiostro di Giurisprudenza";
    return undefined;
  };

  return (
    <div className="w-full max-w-screen-2xl mx-auto pb-12">
      {/* EXPORT OVERLAY LOADER (Same as before, minimal tweaks) */}
      <AnimatePresence>
        {exportProgress.isOpen && (
          <div className="fixed inset-0 z-[3000] bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl text-center space-y-6"
            >
              <div className="relative w-20 h-20 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 border-4 border-indigo-100 dark:border-indigo-950 rounded-full"></div>
                <div className="absolute inset-0 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                <IcBrillante className="w-8 h-8 text-indigo-500 animate-pulse" />
              </div>
              <div>
                <h3 className="text-[19px] font-bold text-gray-900 dark:text-white">
                  {t("Generatore Carosello", "Creazione delle immagini")}
                </h3>
                <p className="text-[13px] font-semibold text-indigo-600 dark:text-indigo-400 mt-1">
                  {t("Post", "Slide")} {exportProgress.currentStep} di {exportProgress.totalSteps}
                </p>
                <p className="text-[12px] text-gray-500 dark:text-gray-400 mt-3">{exportProgress.statusText}</p>
              </div>

              {/* Mini progress bar */}
              <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-2.5 overflow-hidden">
                <div
                  className="bg-indigo-600 h-full transition-all duration-150 rounded-full"
                  style={{ width: `${(exportProgress.currentStep / exportProgress.totalSteps) * 100}%` }}
                ></div>
              </div>
              <div className="text-nota text-gray-400 dark:text-gray-500">
                {t("Non chiudere la finestra e consenti i download multipli se richiesto.", "Non chiudere la pagina.")}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* HIDDEN CAPTURE WORKSPACE REQUIRED FOR BATCH TO PNG */}
      {activeExportMessage && (
        <div style={{ position: "absolute", top: -9999, left: -9999, overflow: "hidden" }}>
          <div
            ref={captureBatchRef}
            style={{
              width: slideDimensions[activeExportIndex]?.width || 1080,
              height: slideDimensions[activeExportIndex]?.height || 1440,
              position: "relative",
              backgroundColor: "#ffffff",
              overflow: "hidden",
            }}
          >
            {activeExportBg && (
              <img
                src={activeExportBg}
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  zIndex: 0,
                }}
                alt=""
              />
            )}
            <div style={{ position: "absolute", inset: 0, zIndex: 10 }}>
              <CarouselAutoScalingText text={activeExportMessage.lookingFor || ""} config={config.cerco} />
              <CarouselAutoScalingText text={activeExportMessage.when || ""} config={config.quando} />
              <CarouselAutoScalingText text={activeExportMessage.where || ""} config={config.dove} />
            </div>
          </div>
        </div>
      )}

      {/* Intestazione compatta del disegno nuovo: quante slide, cosa manca,
          e i due comandi. Al posto di un riquadro da 260 pixel che spiegava
          lo strumento a chi lo apre ogni settimana. */}
      {variant === "next" && (
        <div className="mb-6 flex flex-col gap-3 sm:gap-4 sm:flex-row sm:items-center sm:justify-between min-h-9">
          <div className="min-w-0">
            <p className="text-[13px] text-gray-600 dark:text-gray-300">
              <span className="font-semibold tabular-nums">{localValidatedMessages.length}</span> slide{" "}
              {localValidatedMessages.length === 1 ? "pronta" : "pronte"}
              {targetZone ? ` per ${nomeZona(targetZone)}` : ""}
              {localValidatedMessages.length > 20 && (
                <span className="text-amber-700 dark:text-amber-400">
                  {" "}
                  ·{" "}
                  {localValidatedMessages.length - 20 === 1
                    ? "1 resta"
                    : `${localValidatedMessages.length - 20} restano`}{" "}
                  fuori: un post su Instagram ha al massimo 20 slide
                </span>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <select
              value={targetZone}
              onChange={(e) => setTargetZone(e.target.value)}
              aria-label="Filtra per zona"
              className="grow sm:grow-0 min-w-0 h-9 px-3 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-600 rounded-lg text-[13px] font-semibold text-gray-900 dark:text-gray-100 outline-none focus:border-indigo-600"
            >
              <option value="">Tutte le zone</option>
              {Object.entries(LOCATIONS)
                .flatMap(([city, areas]) => [city, ...areas.filter((a) => a !== city)])
                .map((zone) => (
                  <option key={zone} value={zone}>
                    {nomeZona(zone)}
                  </option>
                ))}
            </select>
            <button
              onClick={handleBatchExport}
              disabled={localValidatedMessages.length === 0}
              className="shrink-0 h-11 md:h-9 px-4 bg-indigo-700 hover:bg-indigo-800 next:bg-indigo-600 next:hover:bg-indigo-700 text-su-accento disabled:opacity-40 disabled:cursor-not-allowed font-semibold text-[13px] rounded-lg transition-colors flex items-center gap-2"
            >
              <IcScarica className="w-4 h-4" />
              {localValidatedMessages.length > 20
                ? `Scarica 20 di ${localValidatedMessages.length}`
                : `Scarica ${localValidatedMessages.length || ""}`}
            </button>
          </div>
        </div>
      )}
      {variant === "classic" && (
        <>
          <div className="relative overflow-hidden bg-white dark:bg-[#09090b] next:dark:bg-gray-800 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-8 mb-8 group">
            <div className="absolute top-0 right-0 w-[40rem] h-[40rem] bg-indigo-500/10 dark:bg-indigo-500/5 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/4 pointer-events-none"></div>

            <div className="relative z-10 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-2 rounded-full bg-indigo-50 dark:bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[12px] font-semibold uppercase tracking-widest mb-4 border border-indigo-100 dark:border-indigo-500/20">
                <IcBrillante className="w-3.5 h-3.5" />
                <span>Editor Multimessaggio</span>
              </div>
              <h2 className="text-[26px] sm:text-[44px] font-black text-gray-900 dark:text-white tracking-tight leading-tight mb-3">
                Carosello Instagram
              </h2>
              <p className="text-[13px] sm:text-[19px] text-gray-500 dark:text-gray-400 font-medium leading-relaxed mb-6">
                Personalizza il layout, carica gli sfondi e genera il carosello pronto per i social con un clic.
              </p>

              <div className="max-w-xs">
                <label className="block text-nota font-semibold uppercase text-gray-400 dark:text-gray-500 tracking-wider mb-2">
                  Seleziona la Zona del Carosello
                </label>
                <div className="relative">
                  <IcZona className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <select
                    value={targetZone}
                    onChange={(e) => setTargetZone(e.target.value)}
                    className="w-full pl-9 pr-4 py-3 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl text-[13px] font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none appearance-none"
                  >
                    <option value="">Tutte le Zone</option>
                    {Object.entries(LOCATIONS)
                      .flatMap(([city, areas]) => [city, ...areas.filter((a) => a !== city)])
                      .map((zone) => (
                        <option key={zone} value={zone}>
                          {zone}
                        </option>
                      ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-col items-center sm:items-end gap-4 shrink-0">
              <div className="bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-4 rounded-2xl flex items-center justify-between gap-6 shadow-sm min-w-[240px]">
                <div>
                  <div className="text-nota font-semibold uppercase text-gray-400 dark:text-gray-500 tracking-wider mb-1">
                    Post Pronti per zona
                  </div>
                  {localValidatedMessages.length > 20 ? (
                    <div className="text-[13px] font-bold text-amber-700 dark:text-amber-400">
                      {localValidatedMessages.length - 20} oltre il limite di 20: escono le prime in ordine di data, le
                      altre restano fuori
                    </div>
                  ) : (
                    <div className="text-[13px] font-bold text-gray-900 dark:text-white">Ne entrano al massimo 20</div>
                  )}
                </div>
                <div className="w-14 h-14 bg-white dark:bg-black next:dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 flex items-center justify-center font-black text-[26px] text-indigo-600 dark:text-indigo-400 shadow-sm">
                  {localValidatedMessages.length}
                </div>
              </div>

              <button
                onClick={handleBatchExport}
                disabled={localValidatedMessages.length === 0}
                className="w-full px-8 py-4 bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-gray-100 text-white dark:text-gray-900 disabled:opacity-30 disabled:cursor-not-allowed font-bold rounded-2xl shadow-lg transition-transform active:scale-95 flex items-center justify-center gap-3 text-[13px] uppercase tracking-wider"
              >
                <IcScarica className="w-5 h-5" />
                <span>
                  {localValidatedMessages.length > 20
                    ? `Esporta 20 di ${localValidatedMessages.length}`
                    : `Esporta ${localValidatedMessages.length} ${localValidatedMessages.length === 1 ? "slide" : "slide"}`}
                </span>
              </button>
            </div>
          </div>
        </>
      )}

      {isLoading ? (
        <div className="py-32 flex flex-col items-center justify-center text-gray-400">
          <IcAttesa className="w-8 h-8 animate-spin text-indigo-500 shrink-0 mb-4" />
          <span className="text-[13px] font-semibold tracking-wide uppercase">Inizializzazione Workspace...</span>
        </div>
      ) : (
        <div className="flex flex-col xl:flex-row items-start gap-8 next:gap-6">
          {/* LEFT: STICKY LIVE EDITOR & CONTROLS */}
          <div className="w-full xl:w-[480px] shrink-0 xl:sticky xl:top-[6rem] flex flex-col gap-6 next:max-xl:order-2">
            {/* Editor Canvas */}
            <div className="bg-white dark:bg-[#09090b] next:dark:bg-gray-800 border border-gray-200 dark:border-gray-800 rounded-2xl overflow-hidden flex flex-col shadow-sm">
              <div className="px-6 py-6 next:py-4 next:max-md:px-4 bg-gray-50 dark:bg-gray-900/50 next:bg-transparent next:dark:bg-transparent border-b border-gray-200 dark:border-gray-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <IcSchermo className="w-4 h-4 text-gray-400 next:hidden" />
                  <span className="text-[12px] font-semibold text-gray-500 dark:text-gray-400 next:text-[15px] next:text-gray-900 next:dark:text-gray-100">
                    {t("Layout Preview", "Anteprima, slide")} {selectedSlideIndex + 1}
                  </span>
                </div>
                <AnimatePresence>
                  {savedStatus && (
                    <motion.span
                      initial={{ opacity: 0, scale: 0.8 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-nota bg-emerald-100 dark:bg-emerald-500/20 next:bg-transparent next:dark:bg-transparent font-semibold text-emerald-700 dark:text-emerald-400 px-3 py-1 next:p-0 rounded-lg"
                    >
                      Salvato
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>

              {/* Scaleable Phone frame preview */}
              <div className="p-8 flex items-center justify-center bg-gray-100/50 next:bg-gray-100 next:dark:bg-gray-900 dark:bg-[#09090b] min-h-[500px] next:min-h-0 next:p-6">
                <div className="w-full max-w-[280px] mx-auto flex items-center justify-center relative">
                  {/* Device Frame decoration */}
                  <div className="next:hidden absolute -inset-4 bg-white dark:bg-gray-900 rounded-2xl shadow-xl border border-gray-200/80 dark:border-gray-800 z-0"></div>

                  <div
                    className="relative w-full bg-white rounded-xl overflow-hidden border border-gray-100 dark:border-gray-800 z-10 dark:bg-black"
                    style={{
                      aspectRatio:
                        (slideDimensions[selectedSlideIndex]?.width || 1080) /
                        (slideDimensions[selectedSlideIndex]?.height || 1440),
                    }}
                    ref={containerRef}
                  >
                    <div
                      style={{
                        width: slideDimensions[selectedSlideIndex]?.width || 1080,
                        height: slideDimensions[selectedSlideIndex]?.height || 1440,
                        transform: `scale(${previewScale})`,
                        transformOrigin: "top left",
                        position: "absolute",
                        top: 0,
                        left: 0,
                        backgroundColor: "#fff",
                        overflow: "hidden",
                      }}
                    >
                      {activeSlideImage && (
                        <img
                          src={activeSlideImage}
                          alt="Background"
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
                        <CarouselAutoScalingText
                          text={previewTextForField("cerco") || ""}
                          config={config.cerco}
                          showBorders={true}
                          isActive={activeTab === "cerco"}
                          label={t("Cerco", "Messaggio")}
                        />
                        <CarouselAutoScalingText
                          text={previewTextForField("quando") || ""}
                          config={config.quando}
                          showBorders={true}
                          isActive={activeTab === "quando"}
                          label="Quando"
                        />
                        <CarouselAutoScalingText
                          text={previewTextForField("dove") || ""}
                          config={config.dove}
                          showBorders={true}
                          isActive={activeTab === "dove"}
                          label="Dove"
                        />
                      </div>
                    </div>
                    {!activeSlideImage && (
                      <div className="hidden next:flex absolute inset-x-0 top-0 flex-col items-center text-center pt-3 text-[#5c5348]">
                        <Disegno
                          scena="sfondo"
                          className="w-[72px] h-[53px] next:max-[359px]:w-[56px] next:max-[359px]:h-[41px]"
                        />
                        <span className="text-[12px] font-medium mt-1">Nessuno sfondo</span>
                      </div>
                    )}
                    {!activeSlideImage && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400 p-6 text-center bg-gray-50/50 dark:bg-gray-950/50 backdrop-blur-sm next:hidden">
                        <IcImmagine className="w-12 h-12 mb-3 opacity-20" />
                        <span className="text-[13px] font-bold text-gray-500 dark:text-gray-400">Sfondo Assente</span>
                        <span className="text-nota mt-1 text-gray-400 font-medium">
                          Seleziona uno sfondo dalla griglia a destra.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Editing Controls */}
              <div className="bg-white dark:bg-gray-900 next:dark:bg-gray-800 border-t border-gray-200 dark:border-gray-800 p-6 space-y-6 next:p-4 next:sm:p-6">
                {/* Tabs */}
                <div className="flex bg-gray-100 dark:bg-gray-800/50 next:dark:bg-gray-900 p-2 rounded-xl next:p-0.5 next:rounded-lg">
                  {(["cerco", "quando", "dove"] as (keyof CarouselConfig)[]).map((tab) => (
                    <button
                      key={tab}
                      onClick={() => setActiveTab(tab)}
                      className={`flex-1 text-[12px] font-semibold py-3 rounded-xl transition-all capitalize next:normal-case tracking-wide next:tracking-normal next:text-[13px] next:min-h-11 next:md:min-h-8 next:py-0 next:rounded-md ${activeTab === tab ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 dark:text-indigo-400 next:text-gray-900 next:dark:text-gray-100" : "text-gray-500 hover:text-gray-900 dark:hover:text-gray-200"}`}
                    >
                      {tab === "cerco"
                        ? t("Cerco (Testo)", "Messaggio")
                        : t(tab as string, tab === "quando" ? "Quando" : "Dove")}
                    </button>
                  ))}
                </div>

                <div className="space-y-6">
                  {/* Position Sliders */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-[12px] font-semibold text-gray-900 dark:text-white capitalize">
                      <span>Posizione</span>
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-nota font-semibold text-gray-500 dark:text-gray-400">
                            {t("Asse X", "Da sinistra")}
                          </label>
                          <span className="text-nota font-mono font-semibold text-indigo-600 next:font-sans next:tabular-nums next:text-gray-600 next:dark:text-gray-300 dark:text-indigo-400">
                            {activeBox.left}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={activeBox.left}
                          onChange={(e) => handleConfigChange({ left: Number(e.target.value) })}
                          className="w-full accent-indigo-600 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer next:bg-transparent"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-nota font-semibold text-gray-500 dark:text-gray-400">
                            {t("Asse Y", "Dall'alto")}
                          </label>
                          <span className="text-nota font-mono font-semibold text-indigo-600 next:font-sans next:tabular-nums next:text-gray-600 next:dark:text-gray-300 dark:text-indigo-400">
                            {activeBox.top}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          value={activeBox.top}
                          onChange={(e) => handleConfigChange({ top: Number(e.target.value) })}
                          className="w-full accent-indigo-600 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer next:bg-transparent"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Size Sliders */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-[12px] font-semibold text-gray-900 dark:text-white capitalize">
                      <span>Dimensioni</span>
                    </div>
                    <div className="grid grid-cols-2 gap-6">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-nota font-semibold text-gray-500 dark:text-gray-400">Larghezza</label>
                          <span className="text-nota font-mono font-semibold text-indigo-600 next:font-sans next:tabular-nums next:text-gray-600 next:dark:text-gray-300 dark:text-indigo-400">
                            {activeBox.width}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="100"
                          value={activeBox.width}
                          onChange={(e) => handleConfigChange({ width: Number(e.target.value) })}
                          className="w-full accent-indigo-600 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer next:bg-transparent"
                        />
                      </div>
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="text-nota font-semibold text-gray-500 dark:text-gray-400">Altezza</label>
                          <span className="text-nota font-mono font-semibold text-indigo-600 next:font-sans next:tabular-nums next:text-gray-600 next:dark:text-gray-300 dark:text-indigo-400">
                            {activeBox.height}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="100"
                          value={activeBox.height}
                          onChange={(e) => handleConfigChange({ height: Number(e.target.value) })}
                          className="w-full accent-indigo-600 h-1.5 bg-gray-200 rounded-lg appearance-none cursor-pointer next:bg-transparent"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="h-px bg-gray-100 dark:bg-gray-800 w-full" />

                  {/* Typography & Color */}
                  <div className="grid grid-cols-2 gap-6 next:items-end">
                    <div>
                      <label className="block text-nota font-semibold text-gray-500 dark:text-gray-400 mb-2">
                        {t("Dimensione Base Font (px)", "Grandezza massima del testo")}
                      </label>
                      <input
                        type="number"
                        min="16"
                        max="250"
                        value={activeBox.fontSize}
                        onChange={(e) => handleConfigChange({ fontSize: Number(e.target.value) })}
                        className="w-full px-4 py-3 next:px-3 next:font-normal bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl text-[13px] font-bold text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-nota font-semibold text-gray-500 dark:text-gray-400 mb-2">
                        {t("Colore Testo", "Colore")}
                      </label>
                      <div className="flex items-center gap-2 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-xl p-2 pl-3 next:p-0 next:pl-3 next:pr-1 next:h-11 next:md:h-9 next:rounded-lg next:overflow-hidden next:bg-white next:dark:bg-gray-900 next:border-[#9c8d78] next:dark:border-[#7d6e60]">
                        <span className="text-[12px] font-mono font-semibold next:font-sans next:font-normal next:tabular-nums next:text-[13px] text-gray-600 dark:text-gray-300 flex-1">
                          {activeBox.color.toUpperCase()}
                        </span>
                        <input
                          type="color"
                          value={activeBox.color}
                          onChange={(e) => handleConfigChange({ color: e.target.value })}
                          className="w-8 h-8 next:max-md:w-11 next:max-md:h-11 rounded-lg cursor-pointer shrink-0 border-0 p-0"
                          style={{ backgroundColor: "transparent" }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Alignments (Buttons instead of selects for better UX) */}
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <label className="block text-nota font-semibold text-gray-500 dark:text-gray-400 mb-2">
                        {t("Allineamento Testo", "Allineamento")}
                      </label>
                      <div className="flex items-center p-1 bg-gray-100 dark:bg-gray-800/60 next:dark:bg-gray-900 rounded-xl next:p-0.5 next:rounded-lg">
                        <button
                          aria-label="A sinistra"
                          onClick={() => {
                            handleConfigChange({
                              textAlign: "left",
                              justifyContent: "flex-start",
                            });
                          }}
                          className={`flex-1 py-2 flex justify-center rounded-lg transition-all next:items-center next:min-h-11 next:md:min-h-8 next:py-0 next:rounded-md ${activeBox.textAlign === "left" || !activeBox.textAlign ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 next:text-gray-900 next:dark:text-gray-100" : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"}`}
                        >
                          <IcAllineaSinistra className="w-4 h-4" />
                        </button>
                        <button
                          aria-label="Al centro"
                          onClick={() => {
                            handleConfigChange({
                              textAlign: "center",
                              justifyContent: "center",
                            });
                          }}
                          className={`flex-1 py-2 flex justify-center rounded-lg transition-all next:items-center next:min-h-11 next:md:min-h-8 next:py-0 next:rounded-md ${activeBox.textAlign === "center" ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 next:text-gray-900 next:dark:text-gray-100" : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"}`}
                        >
                          <IcAllineaCentro className="w-4 h-4" />
                        </button>
                        <button
                          aria-label="A destra"
                          onClick={() => {
                            handleConfigChange({
                              textAlign: "right",
                              justifyContent: "flex-end",
                            });
                          }}
                          className={`flex-1 py-2 flex justify-center rounded-lg transition-all next:items-center next:min-h-11 next:md:min-h-8 next:py-0 next:rounded-md ${activeBox.textAlign === "right" ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 next:text-gray-900 next:dark:text-gray-100" : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"}`}
                        >
                          <IcAllineaDestra className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-nota font-semibold text-gray-500 dark:text-gray-400 mb-2">
                        {t("Posizione Verticale", "Posizione verticale")}
                      </label>
                      <div className="flex items-center p-1 bg-gray-100 dark:bg-gray-800/60 next:dark:bg-gray-900 rounded-xl next:p-0.5 next:rounded-lg">
                        <button
                          aria-label="In alto"
                          onClick={() => handleConfigChange({ alignItems: "flex-start" })}
                          className={`flex-1 py-2 flex justify-center rounded-lg transition-all next:items-center next:min-h-11 next:md:min-h-8 next:py-0 next:rounded-md ${activeBox.alignItems === "flex-start" || !activeBox.alignItems ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 next:text-gray-900 next:dark:text-gray-100" : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"}`}
                        >
                          <IcSuAlBordo className="w-4 h-4" />
                        </button>
                        <button
                          aria-label="Al centro"
                          onClick={() => handleConfigChange({ alignItems: "center" })}
                          className={`flex-1 py-2 flex justify-center rounded-lg transition-all next:items-center next:min-h-11 next:md:min-h-8 next:py-0 next:rounded-md ${activeBox.alignItems === "center" ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 next:text-gray-900 next:dark:text-gray-100" : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"}`}
                        >
                          <IcMeno className="w-4 h-4" />
                        </button>
                        <button
                          aria-label="In basso"
                          onClick={() => handleConfigChange({ alignItems: "flex-end" })}
                          className={`flex-1 py-2 flex justify-center rounded-lg transition-all next:items-center next:min-h-11 next:md:min-h-8 next:py-0 next:rounded-md ${activeBox.alignItems === "flex-end" ? "bg-white dark:bg-gray-700 shadow-sm text-indigo-600 next:text-gray-900 next:dark:text-gray-100" : "text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"}`}
                        >
                          <IcGiuAlBordo className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* RIGHT: SCROLLABLE LISTS (TEMPLATES & MESSAGES) */}
          <div className="flex-1 w-full space-y-8 min-w-0 next:space-y-6">
            {/* INSTRUCTIONS */}
            <div className="next:hidden bg-indigo-50/50 dark:bg-indigo-900/10 border border-indigo-100 dark:border-indigo-900/40 p-6 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center gap-6 relative overflow-hidden">
              <div className="w-12 h-12 next:w-10 next:h-10 bg-white dark:bg-indigo-900/50 rounded-xl flex items-center justify-center shrink-0 shadow-sm next:shadow-none border border-indigo-100 dark:border-indigo-800">
                <IcModello className="w-6 h-6 next:w-5 next:h-5 text-indigo-600 dark:text-indigo-400" />
              </div>
              <div className="text-[13px] text-gray-700 dark:text-gray-300 font-medium">
                <span className="font-bold text-indigo-900 dark:text-indigo-200">Layout Carosello:</span> Carica fino a
                20 sfondi numerati qui sotto. L'ordine degli sfondi corrisponderà all'ordine dei messaggi convalidati.
                Ogni testo verrà sovrapposto automaticamente.
              </div>
            </div>

            {variant === "next" && (
              <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-2xl shadow-sm p-4 sm:p-6">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-[15px] font-bold text-gray-900 dark:text-gray-100">Ordine delle slide</h2>
                    <p className="text-[13px] text-gray-600 dark:text-gray-400 mt-1">
                      Puoi spostare i messaggi. Gli sfondi restano al loro posto, perché sono numerati.
                    </p>
                  </div>
                  <span className="shrink-0 leading-6 text-[12px] tabular-nums whitespace-nowrap text-gray-600 dark:text-gray-400">
                    {quanti(carouselBgs.filter(Boolean).length, "sfondo", "sfondi")} su{" "}
                    {Math.min(20, Math.max(1, localValidatedMessages.length))}
                  </span>
                </div>
                {localValidatedMessages.length === 0 && (
                  <div className="mb-6 py-8 flex flex-col items-center text-center">
                    <Disegno scena="messaggi" />
                    <h3 className="mt-4 text-[15px] font-bold text-gray-900 dark:text-gray-100">
                      Nessuna slide{targetZone ? ` per ${nomeZona(targetZone)}` : ""}
                    </h3>
                    <p className="mt-1 max-w-sm text-[13px] text-gray-600 dark:text-gray-400">
                      In «Messaggi», premi «Tieni» sui messaggi da pubblicare.
                    </p>
                  </div>
                )}
                <SlideCarosello
                  messaggi={localValidatedMessages}
                  sfondi={carouselBgs}
                  posizioni={
                    mostraTutteLeCaselle
                      ? 20
                      : Math.max(
                          carouselBgs.reduce((n, b, i) => (b ? i + 1 : n), 0),
                          Math.min(20, localValidatedMessages.length) || 1,
                        )
                  }
                  selezionata={selectedSlideIndex}
                  onSeleziona={setSelectedSlideIndex}
                  onCarica={handleImageUpload}
                  onTogliSfondo={handleRemoveImage}
                  onRiordina={riordina}
                  onRimuovi={onUnvalidateMessage}
                />
                {localValidatedMessages.length > 20 && (
                  <p className="mt-4 pt-4 border-t border-gray-200 dark:border-gray-700 text-[13px] text-gray-600 dark:text-gray-400">
                    Nel post entrano le prime 20 slide. Le altre restano per il prossimo.
                  </p>
                )}
                {!mostraTutteLeCaselle && localValidatedMessages.length < 20 && (
                  <button
                    onClick={() => setMostraTutteLeCaselle(true)}
                    className="mt-2 min-h-11 md:min-h-9 text-[13px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                  >
                    Mostra tutte le 20 posizioni
                  </button>
                )}
              </div>
            )}

            {variant === "classic" && (
              <>
                {/* BACKGROUNDS GRID */}
                <div className="bg-white dark:bg-[#09090b] next:dark:bg-gray-800 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 shadow-sm next:p-4 next:sm:p-6">
                  <div className="flex items-center justify-between mb-8 next:mb-6 next:gap-3">
                    <div>
                      <h3 className="text-[19px] font-bold text-gray-900 dark:text-white tracking-tight">
                        Galleria Sfondi
                      </h3>
                      <p className="text-[13px] text-gray-500 dark:text-gray-400 mt-1 font-medium">
                        Formato verticale (3:4) raccomandato.
                      </p>
                    </div>
                    <div className="px-4 py-2 next:px-3 next:py-0 next:leading-7 next:whitespace-nowrap next:dark:bg-gray-700 next:dark:text-gray-300 bg-gray-100 dark:bg-gray-800 rounded-full text-[12px] font-semibold text-gray-600 dark:text-gray-400">
                      {carouselBgs.filter(Boolean).length}/{Math.min(20, Math.max(1, localValidatedMessages.length))}{" "}
                      Inseriti
                    </div>
                  </div>

                  {/* Si mostrano le caselle che servono davvero, non sempre venti.
                  Con sei messaggi convalidati, quattordici riquadri "VUOTO"
                  riempivano uno schermo intero per dire che non c'era niente
                  da vedere — e facevano sembrare incompleto un lavoro finito. */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-4">
                    {Array(
                      mostraTutteLeCaselle
                        ? 20
                        : Math.min(
                            20,
                            Math.max(
                              carouselBgs.filter(Boolean).length,
                              Math.min(20, localValidatedMessages.length) || 1,
                            ),
                          ),
                    )
                      .fill(null)
                      .map((_, index) => {
                        const image = carouselBgs[index];
                        const isSelected = selectedSlideIndex === index;

                        return (
                          <motion.div
                            key={index}
                            layout
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget || (e.key !== "Enter" && e.key !== " ")) return;
                              e.preventDefault();
                              setSelectedSlideIndex(index);
                            }}
                            onClick={() => setSelectedSlideIndex(index)}
                            className={`relative w-full aspect-[3/4] rounded-2xl next:rounded-xl bg-gray-50 dark:bg-gray-900 border-2 overflow-hidden cursor-pointer group flex flex-col justify-between p-3 transition-all ${
                              isSelected
                                ? "border-indigo-500 shadow-lg shadow-indigo-500/20 next:shadow-none"
                                : "border-gray-200 dark:border-gray-800 hover:border-indigo-300 dark:hover:border-indigo-700/50"
                            }`}
                          >
                            {/* Preview Render */}
                            {image ? (
                              <>
                                <img src={image} className="absolute inset-0 w-full h-full object-cover z-0" alt="" />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent z-10 opacity-60 group-hover:opacity-80 transition-opacity" />

                                {/* Badge Number */}
                                <div className="relative z-20 bg-indigo-600 text-su-accento w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-semibold shadow-md">
                                  {index + 1}
                                </div>

                                {/* Actions */}
                                <div className="relative z-20 flex justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleRemoveImage(index);
                                    }}
                                    aria-label="Rimuovi"
                                    className="p-2 bg-red-500/90 text-white hover:bg-red-600 backdrop-blur-md rounded-xl transition-all shadow-sm"
                                    title="Rimuovi"
                                  >
                                    <IcElimina className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="z-10 bg-gray-200 dark:bg-gray-800 text-gray-500 dark:text-gray-400 next:text-gray-700 next:dark:text-gray-300 w-6 h-6 rounded-full flex items-center justify-center text-[12px] font-semibold">
                                  {index + 1}
                                </div>

                                <div className="flex-1 flex flex-col items-center justify-center text-gray-400 py-3">
                                  <IcImmagine className="w-8 h-8 opacity-20 mb-2 next:w-6 next:h-6 next:opacity-100 next:mb-1" />
                                  <span className="text-nota font-semibold text-center text-gray-400">Vuoto</span>
                                </div>

                                <label className="relative z-20 bg-white dark:bg-gray-800 font-semibold text-gray-900 dark:text-gray-200 border border-gray-200 dark:border-gray-700 text-nota text-center py-2 rounded-xl next:rounded-lg next:py-0 next:leading-[44px] next:md:leading-8 next:shadow-none cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors shadow-sm">
                                  <span>Carica</span>
                                  <input
                                    type="file"
                                    accept="image/png, image/jpeg"
                                    className="hidden"
                                    onChange={handleImageUpload(index)}
                                  />
                                </label>
                              </>
                            )}
                          </motion.div>
                        );
                      })}
                  </div>
                  {!mostraTutteLeCaselle &&
                    localValidatedMessages.length < 20 &&
                    carouselBgs.filter(Boolean).length < 20 && (
                      <button
                        onClick={() => setMostraTutteLeCaselle(true)}
                        className="mt-4 next:min-h-11 next:md:min-h-0 text-[13px] font-semibold text-indigo-700 dark:text-indigo-300 hover:underline"
                      >
                        Mostra tutte le 20 caselle
                      </button>
                    )}
                </div>

                {/* MESSAGES LIST */}
                <div className="bg-white dark:bg-[#09090b] next:dark:bg-gray-800 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 shadow-sm next:p-4 next:sm:p-6">
                  <div className="flex items-center justify-between mb-8 next:mb-6 next:gap-3">
                    <div>
                      <h3 className="text-[19px] font-bold text-gray-900 dark:text-white tracking-tight flex items-center gap-3">
                        <IcMessaggi className="w-6 h-6 text-gray-400 next:w-5 next:h-5 next:text-indigo-600" />
                        Messaggi Assegnati
                      </h3>
                      <p className="text-[13px] text-gray-500 dark:text-gray-400 mt-1 font-medium">
                        Ordinati per data di approvazione.
                      </p>
                    </div>
                  </div>

                  {localValidatedMessages.length === 0 ? (
                    <div className="py-16 border-2 border-dashed border-gray-200 dark:border-gray-800/80 rounded-2xl flex flex-col items-center justify-center text-center p-6 bg-gray-50/50 dark:bg-gray-900/30">
                      <IcSpunta className="w-10 h-10 text-gray-300 dark:text-gray-700 mb-4 next:hidden" />
                      <Disegno scena="messaggi" className="hidden next:block w-[120px] h-[88px] mb-4" />
                      <span className="text-[15px] font-bold text-gray-900 dark:text-white">
                        Nessun post convalidato{targetZone ? ` per ${targetZone}` : ""}
                      </span>
                      <span className="text-[13px] text-gray-500 dark:text-gray-400 mt-2 max-w-sm">
                        Per popolare il carosello, vai nella scheda "Messaggi" e clicca su "Aggiungi al Carosello".
                      </span>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <AnimatePresence>
                        {localValidatedMessages.slice(0, 20).map((msg, idx) => (
                          <motion.div
                            key={msg.id}
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="flex flex-col sm:flex-row sm:items-center justify-between p-4 bg-gray-50 dark:bg-gray-900/40 rounded-xl border border-gray-200 dark:border-gray-800 gap-4 hover:shadow-md transition-shadow group"
                          >
                            <div className="flex items-start sm:items-center gap-4 min-w-0">
                              <div className="w-10 h-10 next:w-8 next:h-8 next:rounded-lg next:shadow-none bg-white dark:bg-black next:dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl flex items-center justify-center font-bold text-[13px] shrink-0 shadow-sm">
                                {idx + 1}
                              </div>
                              <div className="min-w-0">
                                <p className="text-[13px] font-bold text-gray-900 dark:text-white truncate lg:max-w-md group-hover:whitespace-normal group-hover:line-clamp-2 transition-all">
                                  "{msg.lookingFor}"
                                </p>
                                <div className="flex flex-wrap items-center gap-2 text-[12px] text-gray-500 dark:text-gray-400 font-semibold mt-2">
                                  {msg.when && (
                                    <span className="bg-gray-200 dark:bg-gray-800 px-3 py-1 rounded-lg next:inline-flex next:items-center next:gap-1 next:bg-transparent next:dark:bg-transparent next:p-0 next:font-normal">
                                      <span className="next:hidden">🗓️ </span>
                                      <IcQuando className="hidden next:block w-4 h-4 shrink-0" />
                                      {msg.when}
                                    </span>
                                  )}
                                  {msg.where && (
                                    <span className="bg-gray-200 dark:bg-gray-800 px-3 py-1 rounded-lg next:inline-flex next:items-center next:gap-1 next:bg-transparent next:dark:bg-transparent next:p-0 next:font-normal">
                                      <span className="next:hidden">📍 </span>
                                      <IcDove className="hidden next:block w-4 h-4 shrink-0" />
                                      {msg.where}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0 sm:ml-auto w-full sm:w-auto mt-2 sm:mt-0">
                              {msg.isFirstSlideOfCarousel ? (
                                <button
                                  onClick={() => handleSetFirstSlide(msg.id)}
                                  className="flex-1 sm:flex-none justify-center text-[12px] font-semibold bg-indigo-100 dark:bg-indigo-900/50 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-red-50 hover:text-red-700 hover:border-red-200 dark:hover:bg-red-900/40 dark:hover:text-red-400 dark:hover:border-red-800 transition-all px-4 py-2 rounded-xl flex items-center gap-2 group next:min-h-11 next:md:min-h-9 next:py-0 next:rounded-lg next:text-[13px]"
                                >
                                  <IcBrillante className="w-3.5 h-3.5 group-hover:hidden" />
                                  <span className="group-hover:hidden">Cover</span>
                                  <span className="hidden group-hover:block">Rimuovi</span>
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleSetFirstSlide(msg.id)}
                                  className="flex-1 sm:flex-none justify-center text-[12px] font-semibold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 hover:text-gray-900 dark:hover:bg-gray-700 dark:hover:text-white px-4 py-2 rounded-xl transition-all shadow-sm next:min-h-11 next:md:min-h-9 next:py-0 next:rounded-lg next:shadow-none next:text-[13px]"
                                >
                                  Imposta Cover
                                </button>
                              )}

                              <button
                                onClick={async () => {
                                  await onUnvalidateMessage(msg.id);
                                }}
                                aria-label="Rimuovi dal Carosello"
                                className="p-2 next:w-11 next:h-11 next:md:w-9 next:md:h-9 next:p-0 next:flex next:items-center next:justify-center next:rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 rounded-xl transition-all border border-transparent hover:border-red-200 dark:hover:border-red-800/50"
                                title="Rimuovi dal Carosello"
                              >
                                <IcElimina className="w-4 h-4" />
                              </button>
                            </div>
                          </motion.div>
                        ))}
                      </AnimatePresence>

                      {validatedMessages.length > 20 && (
                        <div className="p-4 mt-6 text-center text-[13px] font-semibold text-gray-500 bg-gray-50 dark:bg-gray-800/40 rounded-xl border border-gray-200 dark:border-gray-700/50">
                          I primi 20 messaggi verranno esportati. Attualmente ne hai convalidati{" "}
                          <span className="font-bold text-gray-900 dark:text-white">{validatedMessages.length}</span>.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
