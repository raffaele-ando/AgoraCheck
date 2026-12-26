/*
 * Messaggi: leggere e decidere. Due modi, ognuno col suo lavoro: uno alla
 * volta per smaltire i nuovi in fretta, l'elenco per cercare e confrontare.
 */
import { useState } from "react";
import { Layers, LayoutList, School } from "lucide-react";
import { Tendina, Viste } from "../../componenti";
import { ateneoDi } from "../../messaggi/messaggi";
import { useDati } from "../comune/contesto";
import { nomeAteneo } from "../comune/parole";
import Elenco from "./Elenco";
import UnoAllaVolta from "./UnoAllaVolta";
import "./messaggi.css";

export type Vista = "uno" | "elenco";
const MEMORIA = "ds-messaggi-vista";
const ricordata = (): Vista => {
  try {
    return localStorage.getItem(MEMORIA) === "elenco" ? "elenco" : "uno";
  } catch {
    return "uno";
  }
};
export default function Messaggi() {
  const { luogo, vai, nuovi } = useDati();
  const vista: Vista = luogo.resto[0] === "uno" || luogo.resto[0] === "elenco" ? luogo.resto[0] : ricordata();
  const [ateneo, setAteneo] = useState("");
  const scegli = (v: Vista) => {
    try {
      localStorage.setItem(MEMORIA, v);
    } catch {
      /* archiviazione bloccata: la prossima volta si riparte da «uno alla volta» */
    }
    vai({ posto: "messages", resto: [v] }, true);
  };
  const atenei = [...new Set(nuovi.map(ateneoDi).filter(Boolean))].sort();
  return (
    <div className="messaggi">
      <header className="sopra">
        <h1>Messaggi</h1>
        {vista === "uno" && atenei.length > 1 && (
          <Tendina
            icona={School}
            nome="Di quale ateneo"
            valore={ateneo}
            onCambia={setAteneo}
            detto={ateneo ? nomeAteneo(ateneo) : "Ateneo"}
          >
            <option value="">Tutti gli atenei</option>
            {atenei.map((a) => (
              <option key={a} value={a}>
                {nomeAteneo(a)}
              </option>
            ))}
          </Tendina>
        )}
        <Viste
          nome="Come leggere i messaggi"
          qui={vista}
          onScegli={scegli}
          voci={[
            { id: "uno", nome: "Uno alla volta", icona: Layers },
            { id: "elenco", nome: "Elenco", icona: LayoutList },
          ]}
        />
      </header>
      {vista === "uno" ? <UnoAllaVolta ateneo={ateneo} /> : <Elenco ateneo={ateneo} onAteneo={setAteneo} />}
    </div>
  );
}
