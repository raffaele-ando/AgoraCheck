import { useCopia } from "./pezzi/strumenti";
import { useParole } from "./pezzi/parole";
import React, { useState, useEffect } from "react";
import { IcCopia, IcSpunta, IcLink } from "../ui/AcIcons";
import { LinkWidgetConfig, loadLinkConfigFromDB, DEFAULT_LINK_CONFIG } from "../../data/settings";
import { LOCATIONS, CITIES, formatCity, formatArea } from "../../data/locations";

export const LinkWidgetCard = ({ latestMessage }: { latestMessage?: any }) => {
  const t = useParole();
  const [config, setConfig] = useState<LinkWidgetConfig>(DEFAULT_LINK_CONFIG);
  const [copiedDomain, setCopiedDomain] = useState(false);
  const [copiedLabel, setCopiedLabel] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  
  const [selectedCity, setSelectedCity] = useState(CITIES[0] || "MILANO");
  const [selectedArea, setSelectedArea] = useState(LOCATIONS[CITIES[0]]?.[0] || "MILANO");
  const [selectedMode, setSelectedMode] = useState("spotted");

  useEffect(() => {
    loadLinkConfigFromDB().then((data) => {
      if (data) setConfig(data);
    });
  }, []);

  useEffect(() => {
    if (latestMessage) {
      if (latestMessage.type) setSelectedMode(latestMessage.type);
      if (latestMessage.city) {
         setSelectedCity(latestMessage.city);
         if (latestMessage.area) {
             setSelectedArea(latestMessage.area);
         } else {
             setSelectedArea(LOCATIONS[latestMessage.city]?.[0] || latestMessage.city);
         }
      } else if (latestMessage.area) {
         // Fallback if city is missing in db but area is present
         for (const [city, areas] of Object.entries(LOCATIONS)) {
           if (areas.includes(latestMessage.area.toUpperCase())) {
             setSelectedCity(city);
             setSelectedArea(latestMessage.area.toUpperCase());
             break;
           }
         }
      }
    }
  }, [latestMessage?.id, latestMessage?.type, latestMessage?.city, latestMessage?.area]);

  const copia = useCopia();
  const copyToClipboard = async (text: string, type: 'domain' | 'label' | 'url') => {
    if (!(await copia(text))) return;
    if (type === 'domain') {
      setCopiedDomain(true);
      setTimeout(() => setCopiedDomain(false), 2000);
    } else if (type === 'label') {
      setCopiedLabel(true);
      setTimeout(() => setCopiedLabel(false), 2000);
    } else {
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    }
  };

  const domainToUse = config.domain ? config.domain.replace(/^https?:\/\//, '') : "agora.theproject.world";
  const currentUrl = new URL(`https://${domainToUse}`);
  
  const fCity = formatCity(selectedCity);
  const fArea = formatArea(selectedArea, selectedCity);
  
  const citySlug = fCity.toLowerCase().replace(/\s+/g, '-');
  const areaSlug = fArea.toLowerCase().replace(/\s+/g, '-');
  const isTuttaLaCitta = fArea === "Tutta la città";
  
  currentUrl.pathname = isTuttaLaCitta 
    ? `/${citySlug}/${selectedMode}`
    : `/${citySlug}/${areaSlug}/${selectedMode}`;
  
  const generatedLink = currentUrl.toString();

  return (
    <div className="flex-1 w-full bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-6 shadow-sm next:p-4 next:rounded-xl next:dark:bg-gray-800 next:dark:border-gray-700 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between mb-2 next:hidden">
      <div className="flex items-center gap-3">
         <div className="w-10 h-10 rounded-full bg-indigo-50 dark:bg-indigo-900/40 flex items-center justify-center shrink-0">
           <IcLink className="h-5 w-5 text-indigo-500 dark:text-indigo-400" />
         </div>
         <div className="flex flex-col">
           <h3 className="text-[13px] font-bold text-gray-900 dark:text-gray-100 leading-tight">Widget Link di Instagram</h3>
           <p className="text-nota text-gray-500 dark:text-gray-400 mt-1">
             già compilato per la zona scelta
           </p>
         </div>
      </div>
      </div>
        
        <div className="flex flex-wrap items-center gap-2 mt-auto">
           <select 
              value={selectedMode} 
              onChange={e => setSelectedMode(e.target.value)}
              className="px-2 py-2 next:pl-3 next:pr-8 text-nota sm:text-[12px] font-semibold bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg outline-none flex-1 sm:flex-none text-gray-700 dark:text-gray-300 min-w-0 flex-1 transition-colors"
           >
             <option value="spotted">Spotted</option>
             <option value="sondaggio">Sondaggio</option>
           </select>
           
           <select 
              value={selectedCity} 
              onChange={e => {
                const newCity = e.target.value;
                setSelectedCity(newCity);
                if (LOCATIONS[newCity] && !LOCATIONS[newCity].includes(selectedArea)) {
                   setSelectedArea(LOCATIONS[newCity][0]);
                }
              }}
              className="px-2 py-2 next:pl-3 next:pr-8 text-nota sm:text-[12px] font-semibold bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg outline-none flex-1 sm:flex-none text-gray-700 dark:text-gray-300 min-w-0 flex-1 transition-colors"
           >
             {CITIES.map(c => <option key={c} value={c}>{formatCity(c)}</option>)}
           </select>
           
           <select 
              value={selectedArea} 
              onChange={e => setSelectedArea(e.target.value)}
              className="px-2 py-2 next:pl-3 next:pr-8 text-nota sm:text-[12px] font-semibold bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-lg outline-none flex-1 sm:flex-none text-gray-700 dark:text-gray-300 min-w-0 flex-1 next:max-lg:basis-full transition-colors"
           >
             {(LOCATIONS[selectedCity] || []).map(a => <option key={a} value={a}>{formatArea(a, selectedCity)}</option>)}
           </select>
        </div>
        
        {/* Le due copie vanno a capo se lo spazio non basta. Prima erano in
            una riga sola con larghezze massime fisse (150px + 120px + spazi):
            dentro la colonna laterale da 248 pixel la seconda usciva dal
            bordo destro e restava tagliata a meta'. */}
        <div className="flex flex-wrap items-center gap-2">
            <button
                onClick={() => copyToClipboard(generatedLink, 'url')}
                className={`flex items-center justify-center gap-2 px-3 py-2 min-w-0 flex-1 rounded-xl transition-all next:min-h-11 next:md:min-h-9 next:py-0 next:rounded-lg next:basis-full text-[12px] font-semibold border ${copiedUrl ? "bg-emerald-500 border-emerald-500 text-su-accento" : "bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 next:dark:hover:bg-indigo-700 border-transparent text-su-accento"}`}
                title={generatedLink}
            >
                <span className="truncate min-w-0">{generatedLink}</span>
                {copiedUrl ? <IcSpunta className="w-4 h-4 shrink-0" /> : <IcCopia className="w-4 h-4 shrink-0 text-indigo-200 next:text-su-accento" />}
            </button>
            
            <button
              onClick={() => copyToClipboard(config.tagline, 'label')}
              className={`flex items-center justify-center gap-2 px-3 py-2 min-w-0 flex-1 rounded-xl transition-all next:min-h-11 next:md:min-h-9 next:py-0 next:rounded-lg next:basis-full text-[12px] font-semibold border ${copiedLabel ? "bg-emerald-500 border-emerald-500 text-su-accento" : "bg-white hover:bg-gray-50 dark:bg-gray-800 dark:hover:bg-gray-750 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300"}`}
              title={t("Copia Sticker Label", "Copia l'etichetta")}
            >
              <span className="truncate min-w-0">{t(`"${config.tagline || "Label"}"`, `«${config.tagline || "Etichetta"}»`)}</span>
              {copiedLabel ? <IcSpunta className="w-4 h-4 shrink-0" /> : <IcCopia className="w-4 h-4 shrink-0 text-gray-400" />}
            </button>
        </div>
    </div>
  );
};
