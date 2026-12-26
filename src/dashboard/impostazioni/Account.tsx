import { ExternalLink, History, LogOut } from "lucide-react";
import { signOut } from "firebase/auth";
import { auth } from "../../firebase";
import { Faccia, Interruttore, Riga } from "../../componenti";
import { useDati } from "../comune/contesto";
import { useTema } from "../telaio/tema";

export default function Account() {
  const { chiSono, completo } = useDati();
  const [scuro, cambia] = useTema();
  return (
    <div className="righe">
      <Riga ferma davanti={<Faccia nome={chiSono || null} chiave={chiSono} />}>
        <b className="a-capo">{chiSono || "Senza account"}</b>
        <small>{completo ? "Accesso completo" : "Accesso limitato: leggi, scarti ed elimini i messaggi"}</small>
      </Riga>
      <Interruttore nome="Tema scuro" spiega={scuro ? "Acceso." : "Spento."} acceso={scuro} onCambia={cambia} />
      <Riga icona={ExternalLink} fuori href="/">
        Apri la bacheca pubblica
      </Riga>
      <Riga icona={History} href="?ui=classic">
        Apri la dashboard precedente
      </Riga>
      <Riga icona={LogOut} male onClick={() => void signOut(auth)}>
        Esci
      </Riga>
    </div>
  );
}
