import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, getDocs, setDoc } from "firebase/firestore";
import { Trash2, UserRoundPlus } from "lucide-react";
import { db } from "../../firebase";
import { Bottone, Campo, Faccia, Nota, Tondo } from "../../ds";
import { useStrumenti } from "../comune/strumenti";

export default function Accessi() {
  const { avvisa, chiedi } = useStrumenti();
  const [chi, setChi] = useState<string[] | null>(null);
  const [nuovo, setNuovo] = useState("");
  const [errore, setErrore] = useState("");
  useEffect(() => {
    getDocs(collection(db, "admins")).then((s) => setChi(s.docs.map((d) => d.id)), (e) => { console.error("Accessi non letti", e); setErrore("Non riesco a leggere chi ha accesso. Ricarica la pagina."); });
  }, []);
  const aggiungi = async () => {
    const email = nuovo.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return setErrore("Non sembra un indirizzo email: controlla che sia completo.");
    if (chi?.includes(email)) return setErrore("Questa email ha già accesso.");
    setErrore("");
    try {
      await setDoc(doc(db, "admins", email), { addedAt: new Date().toISOString() });
      setChi((l) => [...(l ?? []), email]);
      setNuovo("");
      avvisa(`${email} può entrare`, "ok");
    } catch (e) {
      console.error("Accesso non dato", e);
      setErrore("Non sono riuscito ad aggiungerlo. Forse il tuo account non ha i permessi: esci e rientra.");
    }
  };
  const togli = async (email: string) => {
    if (!(await chiedi({ kind: "attenzione", title: "Togliere l'accesso?", consequence: `${email} non potrà più leggere i messaggi.`, confirmLabel: "Togli l'accesso", classico: "Togliere l'accesso?" }))) return;
    try {
      await deleteDoc(doc(db, "admins", email));
      setChi((l) => l?.filter((x) => x !== email) ?? null);
      avvisa("Accesso tolto", "ok");
    } catch (e) {
      console.error("Accesso non tolto", e);
      avvisa("Non sono riuscito a togliere l'accesso. Riprova.", "error");
    }
  };
  return (
    <>
      <form className="scheda modulo" noValidate onSubmit={(e) => { e.preventDefault(); void aggiungi(); }}>
        <Campo nome="Email di chi aggiungi" type="email" autoComplete="off" valore={nuovo} onCambia={(v) => { setNuovo(v); setErrore(""); }} placeholder="nome@gmail.com" aiuto="Legge, scarta ed elimina i messaggi. Non vede post, persone, statistiche e impostazioni." />
        {errore && <Nota tipo="male">{errore}</Nota>}
        <Bottone invia tipo="lieve" icona={UserRoundPlus} disabled={!nuovo.trim()}>Dai l'accesso</Bottone>
      </form>
      {chi && (chi.length ? <div className="righe">{chi.map((e) => <div key={e} className="riga"><Faccia nome={e} chiave={e} /><span className="mezzo a-capo">{e}</span><Tondo icona={Trash2} nome={`Togli l'accesso a ${e}`} onClick={() => void togli(e)} /></div>)}</div> : <Nota>Per ora nessuno, oltre a te.</Nota>)}
    </>
  );
}
