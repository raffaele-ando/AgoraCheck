/* Quali visite entrano nelle statistiche. */
import { useEffect, useState } from "react";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../firebase";
import { Interruttore } from "../../componenti";
import { useStrumenti } from "../comune/strumenti";

const leggiQui = () => {
  try {
    return localStorage.getItem("IGNORE_ANALYTICS") !== "false";
  } catch {
    return true;
  }
};
export default function VisiteDaContare() {
  const { avvisa, chiedi } = useStrumenti();
  const [tutti, setTutti] = useState(false);
  const [pronto, setPronto] = useState(false);
  const [escluso, setEscluso] = useState(leggiQui);
  useEffect(() => {
    getDoc(doc(db, "settings", "analytics"))
      .then((s) => {
        setTutti(!!(s.exists() && (s.data() as { trackAllBrowsers?: boolean }).trackAllBrowsers));
        setPronto(true);
      })
      .catch((e) => console.warn("Scelta non letta", e));
  }, []);
  const cambiaBrowser = async () => {
    const si = await chiedi({
      kind: "attenzione",
      title: tutti ? "Contare solo chi arriva da Instagram?" : "Contare tutti i browser?",
      consequence: tutti
        ? "Le visite da Safari, Chrome e dagli altri browser non vengono più registrate."
        : "Da adesso si registrano anche le visite che non arrivano da Instagram.",
      confirmLabel: tutti ? "Solo Instagram" : "Tutti i browser",
      classico: "Procedo?",
    });
    if (!si) return;
    setTutti(!tutti);
    try {
      await setDoc(doc(db, "settings", "analytics"), { trackAllBrowsers: !tutti }, { merge: true });
    } catch (e) {
      console.error("Scelta non salvata", e);
      setTutti(tutti);
      avvisa("Impossibile salvare la scelta. Riprova.", "error");
    }
  };
  return (
    <div className="righe">
      <Interruttore
        nome="Tutti i browser"
        spiega={
          tutti
            ? "Si registrano le visite da qualsiasi browser."
            : "Si registrano solo le visite che arrivano da Instagram."
        }
        acceso={tutti}
        disabled={!pronto}
        onCambia={() => void cambiaBrowser()}
      />
      <Interruttore
        nome="Conta questo dispositivo"
        spiega={
          escluso
            ? "Le visite da questo dispositivo non contano."
            : "Le visite da questo dispositivo contano come le altre."
        }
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
