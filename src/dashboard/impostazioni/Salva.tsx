/* Il salvataggio, uguale in ogni pannello: compare quando c'e' qualcosa da salvare. */
import { useEffect, useRef, useState } from "react";
import { RotateCcw, Save } from "lucide-react";
import { Avanti, Bottone, Nota } from "../../componenti";
import { useNonSalvato, useStrumenti } from "../comune/strumenti";

/** `leggi` dal database, `scrivi` di nuovo. `controlla` puo' correggere, o dire cosa non va. */
export function useSalvataggio<T>(
  id: string,
  vuoto: T,
  leggi: () => Promise<T>,
  scrivi: (v: T) => Promise<unknown>,
  controlla?: (v: T) => { ok: T } | { male: string },
) {
  const { avvisa } = useStrumenti();
  const [valore, setValore] = useState(vuoto);
  const [salvato, setSalvato] = useState(vuoto);
  const [letto, setLetto] = useState(false);
  const [errore, setErrore] = useState("");
  const [occupato, setOccupato] = useState(false);
  const prima = useRef(leggi);
  useEffect(() => {
    prima.current().then(
      (v) => {
        setValore(v);
        setSalvato(v);
        setLetto(true);
      },
      (e) => {
        console.error(`Impostazioni non lette: ${id}`, e);
        setErrore("Impossibile leggere queste impostazioni. Ricarica la pagina.");
      },
    );
  }, [id]);
  const sporco = JSON.stringify(valore) !== JSON.stringify(salvato);
  const salva = async (): Promise<boolean> => {
    setErrore("");
    const c = controlla?.(valore);
    if (c && "male" in c) {
      setErrore(c.male);
      return false;
    }
    const v = c ? c.ok : valore;
    setOccupato(true);
    try {
      await scrivi(v);
      setValore(v);
      setSalvato(v);
      avvisa("Salvato", "ok", undefined, id);
      return true;
    } catch (e) {
      console.error(`Impostazioni non salvate: ${id}`, e);
      setErrore("Impossibile salvare. Controlla la connessione e riprova.");
      return false;
    } finally {
      setOccupato(false);
    }
  };
  useNonSalvato(id, sporco, salva);
  return {
    valore,
    setValore,
    letto,
    sporco,
    errore,
    occupato,
    salva: () => void salva(),
    scarta: () => {
      setValore(salvato);
      setErrore("");
    },
  };
}
export function Salva({
  s,
}: {
  s: { sporco: boolean; errore: string; occupato: boolean; salva: () => void; scarta: () => void };
}) {
  return (
    <>
      {s.errore && <Nota tipo="male">{s.errore}</Nota>}
      {s.sporco && (
        <Avanti>
          <Bottone tipo="nudo" icona={RotateCcw} onClick={s.scarta}>
            Annulla le modifiche
          </Bottone>
          <Bottone tipo="pieno" grande icona={Save} occupato={s.occupato} onClick={s.salva}>
            Salva
          </Bottone>
        </Avanti>
      )}
    </>
  );
}
