/*
 * Il catalogo: ogni componente del sistema, in ogni stato, coi due temi
 * affiancati. Chi aggiunge un pezzo lo aggiunge qui, e vede subito se somiglia
 * agli altri.
 */
import { useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Archive,
  AtSign,
  Check,
  ChartNoAxesColumn,
  CircleCheck,
  Download,
  EllipsisVertical,
  Inbox,
  Layers,
  LayoutList,
  Plus,
  Star,
  Trash2,
  X,
} from "lucide-react";
import * as Ds from "../../src/componenti";
import "../../src/index.css";
import "../../src/componenti/componenti.css";
import "../../src/dashboard/telaio/telaio.css";

const { Bottone, Tondo } = Ds;
const Gruppo = ({ nome, children }: { nome: string; children: React.ReactNode }) => (
  <section className="blocco">
    <h3>{nome}</h3>
    <div className="due-bottoni" style={{ alignItems: "center" }}>
      {children}
    </div>
  </section>
);
function Tutto() {
  const [vista, setVista] = useState<"uno" | "due">("uno");
  const [stato, setStato] = useState<Ds.StatoVisto>("nuovo");
  const [testo, setTesto] = useState("");
  const [acceso, setAcceso] = useState(true);
  const [n, setN] = useState(40);
  const [filtro, setFiltro] = useState("");
  return (
    <div className="pagina" style={{ overflowY: "auto", height: "100%" }}>
      <h1>Catalogo</h1>
      <Gruppo nome="Pulsanti">
        {(["pieno", "lieve", "tenue", "nudo", "pericolo"] as const).map((t) => (
          <Bottone key={t} tipo={t} icona={t === "pericolo" ? Trash2 : Check}>
            {t}
          </Bottone>
        ))}
        <Bottone grande tipo="pieno" icona={Download}>
          grande
        </Bottone>
        <Bottone disabled icona={X}>
          spento
        </Bottone>
        <Bottone occupato>Slide 3 di 20…</Bottone>
      </Gruppo>
      <Gruppo nome="Solo icona">
        <Tondo icona={X} nome="Chiudi" />
        <Tondo rialzato icona={Plus} nome="Aggiungi" />
        <Tondo disabled icona={Star} nome="Spento" />
      </Gruppo>
      <Gruppo nome="Stati">
        {(Object.keys(Ds.STATI) as Ds.StatoVisto[]).map((s) => (
          <Ds.Segno key={s} stato={s} />
        ))}
      </Gruppo>
      <Gruppo nome="Persone">
        {["Sara M.", "Marco B.", "Luca", null].map((x, i) => (
          <Ds.Faccia key={i} nome={x} chiave={`${x}${i}`} grande={i === 0} />
        ))}
      </Gruppo>
      <Gruppo nome="Viste">
        <Ds.Viste
          nome="Vista"
          qui={vista}
          onScegli={setVista}
          voci={[
            { id: "uno", nome: "Uno alla volta", icona: Layers },
            { id: "due", nome: "Elenco", icona: LayoutList },
          ]}
        />
      </Gruppo>
      <Ds.Viste
        stile="linguette"
        nome="Stato"
        qui={stato}
        onScegli={setStato}
        voci={(Object.keys(Ds.STATI) as Ds.StatoVisto[]).map((id) => ({
          id,
          nome: Ds.STATI[id].piu,
          icona: Ds.STATI[id].icona,
          quanti: 12,
          tinta: id,
        }))}
      />
      <Ds.Filtri
        nome="Ateneo"
        qui={filtro}
        onScegli={setFiltro}
        voci={[
          { id: "", nome: "Tutti" },
          { id: "a", nome: "PoliMi" },
          { id: "b", nome: "Bocconi" },
        ]}
      />
      <Ds.Cerca valore={testo} onCambia={setTesto} testo="Cerca" />
      <Ds.Campo nome="Campo" valore={testo} onCambia={setTesto} placeholder="Un esempio" aiuto="Una riga che aiuta." />
      <Ds.Campo
        nome="A più righe"
        righe={2}
        valore="Ragazza con la felpa gialla che studiava in Biblioteca Centrale"
        onCambia={() => {}}
      />
      <Ds.Tendina piena nome="Tendina" valore="a" onCambia={() => {}} detto="PoliMi">
        <option value="a">PoliMi</option>
      </Ds.Tendina>
      <Ds.Cursore nome="Cursore" valore={n} detto={`${n}%`} min={0} max={100} passo={1} onCambia={setN} />
      <div className="righe">
        <Ds.Interruttore
          nome="Interruttore"
          spiega={acceso ? "Acceso." : "Spento."}
          acceso={acceso}
          onCambia={() => setAcceso(!acceso)}
        />
        <Ds.Interruttore disabled nome="Spento" spiega="Non si può cambiare." acceso={false} onCambia={() => {}} />
      </div>
      <div className="righe">
        <Ds.Riga icona={ChartNoAxesColumn} grande freccia onClick={() => {}}>
          <b>Una riga che porta altrove</b>
          <small>Con una spiegazione.</small>
        </Ds.Riga>
        <Ds.Riga
          davanti={<Ds.Faccia nome="Sara M." chiave="sara" />}
          dopo={<Ds.Segno stato="tenuto" />}
          onClick={() => {}}
        >
          Una persona
        </Ds.Riga>
        <Ds.Riga icona={AtSign} aCapo fuori href="https://instagram.com/">
          un collegamento
        </Ds.Riga>
        <Ds.Riga ferma icona={Star}>
          Una riga ferma
        </Ds.Riga>
        <Ds.Riga icona={Trash2} male onClick={() => {}}>
          Elimina
        </Ds.Riga>
      </div>
      <Ds.Riquadro titolo="Riquadro" dice="Una scheda con dei campi.">
        <Ds.Campo nome="Campo" valore={testo} onCambia={setTesto} />
      </Ds.Riquadro>
      <Ds.Blocco titolo="Blocco">
        <p>Un titolo col suo contenuto.</p>
      </Ds.Blocco>
      <div className="copertine">
        <Ds.CartaVuota icona={Plus} titolo="Carta vuota" dice="Qui nasce qualcosa" onClick={() => {}} />
      </div>
      <Ds.Avanza fatte={14} su={20} />
      <Ds.Nota>Una nota.</Ds.Nota>
      <Ds.Nota tipo="bene">Si sono trovati.</Ds.Nota>
      <Ds.Nota tipo="male">Impossibile salvare. Riprova.</Ds.Nota>
      <Gruppo nome="Menu">
        <Ds.Menu
          voci={[
            { nome: "Segna come pubblicati", icona: CircleCheck, fai: () => {} },
            { nome: "Archivio", icona: Archive, coda: "Da finire", fai: () => {} },
            { nome: "Elimina", icona: Trash2, pericolo: true, stacca: true, fai: () => {} },
          ]}
        >
          <Tondo icona={EllipsisVertical} nome="Altro" />
        </Ds.Menu>
      </Gruppo>
      <Ds.Vuoto icona={Inbox} titolo="Hai letto tutto" azioni={<Bottone tipo="pieno">Vai ai post</Bottone>}>
        Quando arriva un messaggio lo trovi qui.
      </Ds.Vuoto>
      <Ds.Avanti>
        <Bottone tipo="pieno" grande icona={Check}>
          Il passo dopo
        </Bottone>
      </Ds.Avanti>
      <Ds.Attesa righe={1} alta={80} dice="Caricamento…" />
    </div>
  );
}
function Tema({ scuro }: { scuro: boolean }) {
  const [radice, setRadice] = useState<HTMLElement | null>(null);
  return (
    <div className={scuro ? "dark-theme" : ""} style={{ flex: 1, minWidth: 0 }}>
      <div className="ds" ref={setRadice}>
        <Ds.Radice.Provider value={radice}>
          <Tutto />
        </Ds.Radice.Provider>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <div style={{ display: "flex" }}>
    <Tema scuro={false} />
    <Tema scuro />
  </div>,
);
