import { useCallback, useEffect, useRef, useState } from "react";
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { ImageUp, Trash2 } from "lucide-react";
import { db } from "../../firebase";
import { clearLogoCache, Logo, updateLogoScalesCache } from "../../marchio/Logo";
import { Attesa, Bottone, Cursore, Riquadro, Tendina, Tondo } from "../../componenti";
import { uploadMedia } from "../../dati/caricaImmagini";
import { nomeZona, ZONE } from "../comune/parole";
import { useStrumenti } from "../comune/strumenti";
import { Salva, useSalvataggio } from "./Salva";

interface Caricato {
  id: string;
  dataUrl: string;
}
const BASE = ["default", "favicon", "brandmark_agora", ...ZONE.map((z) => `logo_${z}`)];
const nomeLogo = (id: string) =>
  id === "default"
    ? "Logo principale"
    : id === "favicon"
      ? "Icona del browser"
      : id === "brandmark_agora"
        ? "Simbolo Agorà"
        : nomeZona(id.replace(/^logo_/, ""));
/** Il nome scritto nel database: lo legge anche la dashboard precedente, e resta il suo. */
const nomeSalvato = (id: string) =>
  id === "default"
    ? "Logo Principale (Piattaforma Base)"
    : id === "favicon"
      ? "Favicon (Icona scheda browser)"
      : id === "brandmark_agora"
        ? "Brandmark Agorà (Quadrato)"
        : `Logo ${id.replace(/^logo_/, "")}`;

const NORMALI = { zoneScale: 1, agoraScale: 1, customLogoScale: 1, spacing: 8 };
const leggiGrandezze = async () => {
  const s = await getDoc(doc(db, "settings", "logo_scales"));
  return { ...NORMALI, ...(s.exists() ? (s.data() as Partial<typeof NORMALI>) : {}) };
};
const scriviGrandezze = async (g: typeof NORMALI) => {
  await setDoc(doc(db, "settings", "logo_scales"), g);
  updateLogoScalesCache(g);
};
const comeTesto = (f: File) =>
  new Promise<string>((si, no) => {
    const r = new FileReader();
    r.onload = () => si(String(r.result));
    r.onerror = no;
    r.readAsDataURL(f);
  });

export default function Loghi() {
  const { avvisa, chiedi } = useStrumenti();
  const g = useSalvataggio("grandezze", NORMALI, leggiGrandezze, scriviGrandezze);
  const [posti, setPosti] = useState(BASE);
  const [loghi, setLoghi] = useState<Caricato[] | null>(null);
  const [quale, setQuale] = useState(BASE[0]!);
  const [carico, setCarico] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const leggi = useCallback(async () => {
    try {
      const w = await getDoc(doc(db, "settings", "whatsapp_links"));
      // Le zone aggiunte a mano fra i gruppi WhatsApp hanno anche loro un logo.
      const altre = w.exists()
        ? Object.keys(w.data()).filter((k) => !k.startsWith("_") && k !== "default" && !ZONE.includes(k))
        : [];
      setPosti([...BASE, ...altre.map((z) => `logo_${z}`)]);
      const s = await getDocs(collection(db, "logos"));
      setLoghi(s.docs.map((d) => ({ id: d.id, dataUrl: (d.data() as { dataUrl?: string }).dataUrl ?? "" })));
    } catch (e) {
      console.error("Loghi non letti", e);
      setLoghi([]);
    }
  }, []);
  useEffect(() => void leggi(), [leggi]);

  const cambia = (x: Partial<typeof NORMALI>) => {
    const v = { ...g.valore, ...x };
    g.setValore(v);
    updateLogoScalesCache(v);
  };
  const carica = async (f: File) => {
    setCarico(true);
    try {
      const nome = `${quale}.${f.name.split(".").pop() || "png"}`;
      let url = await uploadMedia(f, nome);
      if (!url) {
        const r = await fetch("/api/upload-github", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filename: nome, content: await comeTesto(f) }),
        });
        const risposta = (await r.json()) as { url?: string; error?: string };
        if (!r.ok || !risposta.url) throw new Error(risposta.error || "Caricamento non riuscito");
        url = risposta.url;
      }
      await setDoc(doc(db, "logos", quale), { name: nomeSalvato(quale), dataUrl: url });
      clearLogoCache();
      await leggi();
      avvisa("Logo caricato", "ok");
    } catch (e) {
      console.error("Logo non caricato", e);
      avvisa("Impossibile caricare il logo. Prova con un'immagine più leggera.", "error");
    } finally {
      setCarico(false);
    }
  };
  const elimina = async (l: Caricato) => {
    if (
      !(await chiedi({
        kind: "distruttivo",
        title: `Eliminare «${nomeLogo(l.id)}»?`,
        consequence: "La bacheca userà il logo predefinito.",
        confirmLabel: "Elimina",
        classico: "Eliminare il logo?",
      }))
    )
      return;
    try {
      await deleteDoc(doc(db, "logos", l.id));
      clearLogoCache();
      await leggi();
      avvisa("Logo eliminato", "ok");
    } catch (e) {
      console.error("Logo non eliminato", e);
      avvisa("Impossibile eliminare il logo. Riprova.", "error");
    }
  };
  const percento = (n: number) => `${Math.round(n * 100)}%`;
  return (
    <>
      <Riquadro titolo="Carica un logo" dice="Il nuovo logo compare subito su tutto il sito.">
        <Tendina piena nome="Quale logo" valore={quale} onCambia={setQuale} detto={nomeLogo(quale)}>
          {posti.map((p) => (
            <option key={p} value={p}>
              {nomeLogo(p)}
            </option>
          ))}
        </Tendina>
        <Bottone tipo="lieve" icona={ImageUp} occupato={carico} onClick={() => file.current?.click()}>
          {carico ? "Caricamento…" : "Scegli l'immagine"}
        </Bottone>
        <input
          ref={file}
          type="file"
          hidden
          accept="image/png, image/jpeg, image/svg+xml, image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void carica(f);
          }}
        />
      </Riquadro>
      {loghi === null ? (
        <Attesa righe={1} alta={160} dice="Caricamento dei loghi…" />
      ) : (
        loghi.length > 0 && (
          <div className="loghi">
            {loghi.map((l) => (
              <figure key={l.id} className="scheda">
                <span className="scacchi">
                  <img src={l.dataUrl} alt="" />
                </span>
                <figcaption>
                  <span className="una-riga">{nomeLogo(l.id)}</span>
                  <Tondo icona={Trash2} nome={`Elimina ${nomeLogo(l.id)}`} onClick={() => void elimina(l)} />
                </figcaption>
              </figure>
            ))}
          </div>
        )
      )}
      <Riquadro titolo="Grandezze sulla bacheca">
        <span className="scacchi grande" aria-hidden>
          <Logo forceTextFallback fallbackText="ANTEPRIMA" className="w-56 h-20" />
        </span>
        <div className="cursori">
          <Cursore
            nome="Nome della zona"
            detto={percento(g.valore.zoneScale)}
            valore={g.valore.zoneScale}
            min={0.5}
            max={2}
            passo={0.05}
            onCambia={(zoneScale) => cambia({ zoneScale })}
          />
          <Cursore
            nome="Scritta Agorà"
            detto={percento(g.valore.agoraScale)}
            valore={g.valore.agoraScale}
            min={0.5}
            max={2}
            passo={0.05}
            onCambia={(agoraScale) => cambia({ agoraScale })}
          />
          <Cursore
            nome="Distanza"
            detto={`${g.valore.spacing} px`}
            valore={g.valore.spacing}
            min={-20}
            max={40}
            passo={1}
            onCambia={(spacing) => cambia({ spacing })}
          />
          <Cursore
            nome="Logo caricato"
            detto={percento(g.valore.customLogoScale)}
            valore={g.valore.customLogoScale}
            min={0.5}
            max={2}
            passo={0.05}
            onCambia={(customLogoScale) => cambia({ customLogoScale })}
          />
        </div>
      </Riquadro>
      <Salva s={g} />
    </>
  );
}
