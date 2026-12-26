/* Il colore delle slide di ogni ateneo: uno per post, uguale su ogni dispositivo. */
import { useEffect, useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../firebase";
import { readDocDataSafe } from "./letturaSicura";

export function useColori(attivo: boolean) {
  const [colori, setColori] = useState<Record<string, string>>({});
  useEffect(() => {
    if (attivo)
      void readDocDataSafe<{ varianti?: Record<string, string> }>(["settings", "studio"]).then(
        (d) => d?.varianti && setColori(d.varianti),
      );
  }, [attivo]);
  const cambia = (ateneo: string, variante: string) => {
    const chiave = ateneo || "-";
    setColori((x) => ({ ...x, [chiave]: variante }));
    setDoc(doc(db, "settings", "studio"), { varianti: { [chiave]: variante } }, { merge: true }).catch((e) =>
      console.error("Colore non salvato", e),
    );
  };
  return { coloreDi: (ateneo: string) => colori[ateneo || "-"] ?? "crema", cambia };
}
