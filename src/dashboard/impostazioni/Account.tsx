import { ExternalLink, History, LogOut } from "lucide-react";
import { signOut } from "firebase/auth";
import { auth } from "../../firebase";
import { Faccia, Interruttore } from "../../ds";
import { useDati } from "../comune/contesto";
import { useTema } from "../telaio/tema";

export default function Account() {
  const { chiSono, completo } = useDati();
  const [scuro, cambia] = useTema();
  return (
    <div className="righe">
      <div className="riga"><Faccia nome={chiSono || null} chiave={chiSono} /><span className="mezzo"><b className="a-capo">{chiSono || "Senza account"}</b><small>{completo ? "Accesso completo" : "Accesso limitato: leggi, scarti ed elimini i messaggi"}</small></span></div>
      <Interruttore nome="Tema scuro" spiega={scuro ? "Acceso." : "Spento."} acceso={scuro} onCambia={cambia} />
      <a className="riga" href="/" target="_blank" rel="noopener"><ExternalLink size={20} aria-hidden /><span className="mezzo">Apri la bacheca pubblica</span></a>
      <a className="riga" href="?ui=classic"><History size={20} aria-hidden /><span className="mezzo">Apri la dashboard precedente</span></a>
      <button type="button" className="riga male" onClick={() => void signOut(auth)}><LogOut size={20} aria-hidden /><span className="mezzo">Esci</span></button>
    </div>
  );
}
