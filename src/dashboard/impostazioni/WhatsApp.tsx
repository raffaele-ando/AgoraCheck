import { useState } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { Bottone, Campo, Riquadro, Tondo } from "../../componenti";
import { loadWhatsappLinksFromDB, saveWhatsappLinksToDB } from "../../dati/impostazioni";
import { nomeZona, ZONE } from "../comune/parole";
import { Salva, useSalvataggio } from "./Salva";

type Link = Record<string, string>;
const NOTE = ["default", ...ZONE];
/** Mette il protocollo a chi l'ha lasciato fuori incollando, e toglie i vuoti. */
function controlla(l: Link): { ok: Link } | { male: string } {
  const ok = Object.fromEntries(
    Object.entries(l)
      .filter(([k, v]) => k.startsWith("_") || v?.trim())
      .map(([k, v]) => {
        const t = (v ?? "").trim();
        return [k, k.startsWith("_") ? v : /^[\w-]+(\.[\w-]+)+\//.test(t) ? `https://${t}` : t];
      }),
  );
  // Finisce su un pulsante della bacheca: se non e' un collegamento, chi lo preme non arriva da nessuna parte.
  const sbagliati = Object.entries(ok)
    .filter(([k, v]) => !k.startsWith("_") && !/^https?:\/\/[^\s/]+\.[^\s]+$/.test(v))
    .map(([k]) => nomeZona(k));
  return sbagliati.length
    ? { male: `Questi link non sono validi: ${sbagliati.join(", ")}. Devono cominciare con https://` }
    : { ok };
}
export default function WhatsApp() {
  const s = useSalvataggio<Link>("whatsapp", {}, loadWhatsappLinksFromDB, saveWhatsappLinksToDB, controlla);
  const [tutte, setTutte] = useState(false);
  const [nuova, setNuova] = useState("");
  const metti = (k: string, v: string) => s.setValore({ ...s.valore, [k]: v });
  const aggiunte = Object.keys(s.valore).filter((k) => !k.startsWith("_") && !NOTE.includes(k));
  const zone = [...NOTE.filter((z, i) => tutte || i < 5 || s.valore[z]), ...aggiunte];
  const aggiungi = () => {
    const z = nuova.trim().toUpperCase();
    if (z && !(z in s.valore)) metti(z, "");
    setNuova("");
  };
  return (
    <>
      <Riquadro titolo="Testo sulla bacheca">
        <Campo
          nome="Titolo"
          valore={s.valore._title ?? ""}
          onCambia={(v) => metti("_title", v)}
          placeholder="Gruppo WhatsApp"
        />
        <Campo
          nome="Sottotitolo"
          valore={s.valore._subtitle ?? ""}
          onCambia={(v) => metti("_subtitle", v)}
          placeholder="Entra nel gruppo WhatsApp {zona}"
          aiuto={
            <>
              Scrivi <b>{"{zona}"}</b> dove vuoi il nome della zona. Compare così: «di PoliMi».
            </>
          }
        />
      </Riquadro>
      <Riquadro titolo="Il link di ogni zona" dice="Le zone senza link usano quello di «Tutte le altre zone».">
        {zone.map((z) => (
          <div key={z} className="con-cestino">
            <Campo
              nome={nomeZona(z)}
              inputMode="url"
              valore={s.valore[z] ?? ""}
              onCambia={(v) => metti(z, v)}
              placeholder="https://chat.whatsapp.com/…"
            />
            {aggiunte.includes(z) && (
              <Tondo
                icona={Trash2}
                nome={`Elimina ${nomeZona(z)}`}
                onClick={() => s.setValore(Object.fromEntries(Object.entries(s.valore).filter(([k]) => k !== z)))}
              />
            )}
          </div>
        ))}
        {!tutte && (
          <Bottone icona={ChevronDown} onClick={() => setTutte(true)}>
            Mostra tutte le {NOTE.length + aggiunte.length} zone
          </Bottone>
        )}
        <form
          className="con-cestino"
          onSubmit={(e) => {
            e.preventDefault();
            aggiungi();
          }}
        >
          <Campo nome="Aggiungi una zona" valore={nuova} onCambia={setNuova} placeholder="Napoli Centro" />
          <Bottone invia icona={Plus} disabled={!nuova.trim()}>
            Aggiungi
          </Bottone>
        </form>
      </Riquadro>
      <Salva s={s} />
    </>
  );
}
