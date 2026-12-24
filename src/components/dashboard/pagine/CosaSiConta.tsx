/*
 * Quali visite entrano nelle statistiche. Stava in fondo alle Statistiche, ma
 * non e' un dato: e' una scelta che si fa una volta, e sta fra le Impostazioni.
 */
import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../../firebase";
import { useStrumenti } from "../pezzi/strumenti";

const leggiQui = () => {
  try {
    return localStorage.getItem("IGNORE_ANALYTICS") !== "false";
  } catch {
    return true;
  }
};

/** Un interruttore con accanto cosa succede adesso, non cosa succederebbe. */
function Interruttore({ nome, spiega, acceso, fermo, onCambia }: { nome: string; spiega: string; acceso: boolean; fermo?: boolean; onCambia: () => void }) {
  return (
    <label className="py-4 flex items-center justify-between gap-6 cursor-pointer">
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-gray-900 dark:text-gray-100">{nome}</span>
        <span className="block mt-1 text-[13px] text-gray-600 dark:text-gray-400">{spiega}</span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={acceso}
        aria-label={nome}
        disabled={fermo}
        onClick={onCambia}
        className={`relative after:absolute after:-inset-3 inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent disabled:opacity-50 ${acceso ? "bg-indigo-600" : "bg-gray-400 dark:bg-gray-600"}`}
      >
        <span aria-hidden="true" className={`pointer-events-none h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-150 ${acceso ? "translate-x-5" : ""}`} />
      </button>
    </label>
  );
}

export default function CosaSiConta() {
  const { avvisa, chiedi } = useStrumenti();
  const [tutti, setTutti] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [escluso, setEscluso] = useState(leggiQui);
  useEffect(() => {
    getDoc(doc(db, "settings", "analytics"))
      .then((s) => {
        setTutti(!!(s.exists() && s.data()?.trackAllBrowsers));
        setPronto(true);
      })
      .catch((e) => console.warn("Scelta non letta", e));
  }, []);

  const cambiaBrowser = async () => {
    const si = await chiedi({
      kind: "attenzione",
      title: tutti ? "Contare solo chi arriva da Instagram?" : "Contare tutti i browser?",
      consequence: tutti
        ? "Le visite da Safari, Chrome e dagli altri browser non verranno più registrate, per nessuno."
        : "Da adesso si registrano anche le visite che non arrivano da Instagram.",
      confirmLabel: tutti ? "Solo Instagram" : "Tutti i browser",
      classico: "Procedo?",
    });
    if (!si) return;
    setTutti(!tutti);
    try {
      await setDoc(doc(db, "settings", "analytics"), { trackAllBrowsers: !tutti }, { merge: true });
    } catch (e) {
      console.error(e);
      setTutti(tutti);
      avvisa("Non sono riuscito a salvare la scelta", "error");
    }
  };

  return (
    <div className="divide-y divide-gray-200 dark:divide-gray-700 border-y border-gray-200 dark:border-gray-700">
      <Interruttore
        nome="Tutti i browser"
        spiega={tutti ? "Si registrano le visite da qualsiasi browser." : "Si registrano solo le visite che arrivano da Instagram."}
        acceso={tutti}
        fermo={!pronto}
        onCambia={cambiaBrowser}
      />
      <Interruttore
        nome="Anche questo dispositivo"
        spiega={escluso ? "Le tue visite da qui non si contano." : "Le tue visite da qui si contano come quelle degli altri."}
        acceso={!escluso}
        onCambia={() => {
          setEscluso(!escluso);
          try {
            localStorage.setItem("IGNORE_ANALYTICS", escluso ? "false" : "true");
          } catch {
            /* archiviazione bloccata: vale finche' la pagina resta aperta */
          }
        }}
      />
    </div>
  );
}
