import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDocs, setDoc } from "firebase/firestore";
import { Trash2, UserRoundPlus } from "lucide-react";
import { db } from "../../firebase";
import { Bottone, Campo, Faccia, Nota, Riga, Riquadro, Tondo } from "../../componenti";
import { useStrumenti } from "../comune/strumenti";

export default function Accessi() {
  const { avvisa, chiedi } = useStrumenti();
  const [chi, setChi] = useState<string[] | null>(null);
  const [nuovo, setNuovo] = useState("");
  const [errore, setErrore] = useState("");
  useEffect(() => {
    getDocs(collection(db, "admins")).then(
      (s) => setChi(s.docs.map((d) => d.id)),
      (e) => {
        console.error("Accessi non letti", e);
        setErrore("Impossibile leggere l'elenco degli accessi. Ricarica la pagina.");
      },
    );
  }, []);
  const aggiungi = async () => {
    const email = nuovo.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))
      return setErrore("L'indirizzo email non è completo. Controllalo e riprova.");
    if (chi?.includes(email)) return setErrore("Questa email ha già accesso.");
    setErrore("");
    try {
      await setDoc(doc(db, "admins", email), { addedAt: new Date().toISOString() });
      setChi((l) => [...(l ?? []), email]);
      setNuovo("");
      avvisa(`${email} può accedere`, "ok");
    } catch (e) {
      console.error("Accesso non dato", e);
      setErrore("Impossibile dare l'accesso. Esci, accedi di nuovo e riprova.");
    }
  };
  const togli = async (email: string) => {
    if (
      !(await chiedi({
        kind: "attenzione",
        title: "Togliere l'accesso?",
        consequence: `${email} non potrà più leggere i messaggi.`,
        confirmLabel: "Togli l'accesso",
        classico: "Togliere l'accesso?",
      }))
    )
      return;
    try {
      await deleteDoc(doc(db, "admins", email));
      setChi((l) => l?.filter((x) => x !== email) ?? null);
      avvisa("Accesso tolto", "ok");
    } catch (e) {
      console.error("Accesso non tolto", e);
      avvisa("Impossibile togliere l'accesso. Riprova.", "error");
    }
  };
  return (
    <>
      <Riquadro onInvia={() => void aggiungi()}>
        <Campo
          nome="Email della persona da aggiungere"
          type="email"
          autoComplete="off"
          valore={nuovo}
          onCambia={(v) => {
            setNuovo(v);
            setErrore("");
          }}
          placeholder="nome@gmail.com"
          aiuto="Può leggere, scartare ed eliminare i messaggi. Non vede post, persone, statistiche e impostazioni."
        />
        {errore && <Nota tipo="male">{errore}</Nota>}
        <Bottone invia tipo="lieve" icona={UserRoundPlus} disabled={!nuovo.trim()}>
          Dai l'accesso
        </Bottone>
      </Riquadro>
      {chi &&
        (chi.length ? (
          <div className="righe">
            {chi.map((e) => (
              <Riga
                key={e}
                ferma
                aCapo
                davanti={<Faccia nome={e} chiave={e} />}
                dopo={<Tondo icona={Trash2} nome={`Togli l'accesso a ${e}`} onClick={() => void togli(e)} />}
              >
                {e}
              </Riga>
            ))}
          </div>
        ) : (
          <Nota>Nessun altro ha accesso.</Nota>
        ))}
    </>
  );
}
