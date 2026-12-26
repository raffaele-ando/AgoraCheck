/*
 * I dati tecnici di un messaggio, con nomi che si leggono. Si vede solo cio'
 * che c'e': trenta trattini in colonna nascondevano i cinque dati veri.
 */
import type { Comportamento, Hardware, Messaggio, Rete, Software } from "../../messaggi/persone";
import { VUOTO } from "../comune/parole";

type Voce = [string, unknown, string?];

/** Vuoti e sinonimi di vuoto finiscono tutti nello stesso segno. */
const NIENTE = ["Unknown", "Sconosciuta", "Sconosciuto", "Nascosto/Non Supportato", "N/A", "undefined"];
/** Cio' che la bacheca salva in inglese quando il browser non risponde. */
const IN_ITALIANO: Record<string, string> = {
  "Blocked/Timeout": "Bloccato",
  "Blocked/Unsupported": "Bloccato",
  "Not Supported": "Non disponibile",
  Unspecified: "Non indicato",
  Suspended: "Sospeso",
  Error: "Errore",
  "N/A (Error)": "Errore",
};
const leggi = (v: unknown): string => {
  if (v === true) return "Sì";
  if (v === false) return "No";
  if (v === undefined || v === null || v === "" || NIENTE.includes(String(v))) return VUOTO;
  return typeof v === "object" ? JSON.stringify(v) : (IN_ITALIANO[String(v)] ?? String(v));
};
/** Un numero con la sua unita', o il trattino: mai «undefined ms». */
const con = (v: unknown, unita: string) => (leggi(v) === VUOTO ? VUOTO : `${v} ${unita}`);
const corta = (v: unknown) => (IN_ITALIANO[String(v)] ? leggi(v) : v ? `${String(v).slice(0, 10)}…` : VUOTO);
const PERMESSI: Record<string, string> = { granted: "concesso", denied: "negato", prompt: "da chiedere" };
const permesso = (v: unknown) => PERMESSI[String(v)] ?? leggi(v);

const Blocco = ({ titolo, voci }: { titolo: string; voci: Voce[] }) => {
  const piene = voci.filter(([, v]) => leggi(v) !== VUOTO);
  if (!piene.length) return null;
  return (
    <section>
      <h4>{titolo}</h4>
      <dl className="voci">
        {piene.map(([nome, valore, intero]) => (
          <div key={nome}>
            <dt>{nome}</dt>
            <dd title={intero}>{leggi(valore)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
};

export default function DatiTecnici({ m }: { m: Messaggio }) {
  const d = m.deviceInfo ?? {};
  const base: Voce[] = [
    ["Piattaforma", d.platform],
    ["Schermo", d.screenResolution],
    ["Lingua", d.language],
    ["Fuso orario", d.timezone?.split("/")[1]?.replace("_", " ")],
    ["Browser", d.userAgent],
  ];
  const p = m.parsedAdvanced;
  const r: Rete = p?.network || p?.n || {};
  const h: Hardware = p?.hardware || p?.h || {};
  const s: Software = p?.software || p?.s || {};
  const c: Comportamento = p?.behavior || p?.b || {};
  const memoria = s.performanceMemory && typeof s.performanceMemory === "object" ? s.performanceMemory : null;
  const gl = h.detailedWebGL;
  const tempi = c.fieldDurations ? Object.entries(c.fieldDurations) : [];
  const carica = h.battery?.charging === true ? "in carica" : h.battery?.charging === false ? "a batteria" : "";
  return (
    <div className="blocchi">
      <Blocco titolo="Dispositivo" voci={base} />
      {p && (
        <>
          <Blocco
            titolo="Rete e posizione"
            voci={[
              ["Indirizzo IP", r.ip],
              ["Rete", r.netHint],
              ["Luogo", [r.city, r.region].filter(Boolean).join(", ")],
              ["Operatore", r.netProvider],
              ["Provenienza", r.referer],
              ["Connessione", r.connectionType],
              ["Velocità", con(r.downlink, "Mbit/s")],
              ["Latenza", con(r.rtt, "ms")],
              ["Risparmio dati", r.saveData],
            ]}
          />
          <Blocco
            titolo="Hardware"
            voci={[
              [
                "GPU",
                gl?.renderer || h.gpu,
                gl
                  ? `${leggi(gl.vendor)} · trama massima ${leggi(gl.maxTextureSize)} · ${leggi(gl.extensionsCount)} estensioni`
                  : undefined,
              ],
              ["Core del processore", h.cores],
              ["RAM", con(h.ram, "GB")],
              ["Schermo", h.screen],
              ["Densità", con(h.pixelRatio, "x")],
              ["Punti di tocco", h.maxTouchPoints],
              ["Camere e microfoni", h.mediaDeviceCount],
              ["Batteria", [leggi(h.battery?.level), carica].filter((x) => x && x !== VUOTO).join(", ")],
              ["Sensori", h.extraSensors],
              ...((h.inputDeviceCount ?? 0) > 0
                ? ([["Controller", `${h.inputDeviceCount}: ${h.inputDeviceIds?.join(", ") || VUOTO}`]] as Voce[])
                : []),
            ]}
          />
          <Blocco
            titolo="Comportamento"
            voci={[
              ["Tempo sul sito", con(c.sessionTimeSeconds, "s")],
              ["Pagina letta", con(c.maxScrollDepth, "%")],
              ["Clic", c.clicks],
              ["Clic ripetuti", c.repeatClicks],
              ["Distanza percorsa dal puntatore", con(c.pointerDistance, "px")],
              ["Tasti premuti", c.keyEvents],
              ["Tempo fra un tasto e l'altro", con(c.keyPaceMs, "ms")],
              ["Correzioni", c.corrections],
              [
                "Campi compilati",
                c.fieldDurations ? tempi.length : undefined,
                tempi.map(([k, v]) => `${k}: ${Number(v) / 1000} s`).join(", "),
              ],
              ["Uscite dal campo", c.blurCount],
              [
                "Incolla, copia, taglia",
                [c.pastes, c.copies, c.cuts].some((x) => x !== undefined)
                  ? `${c.pastes || 0}, ${c.copies || 0}, ${c.cuts || 0}`
                  : undefined,
              ],
              ["Compilazione automatica", c.fieldAutoFilled],
              ...(c.orientationSample
                ? ([
                    [
                      "Inclinazione",
                      `α ${leggi(c.orientationSample.alpha)}°, β ${leggi(c.orientationSample.beta)}°, γ ${leggi(c.orientationSample.gamma)}°`,
                    ],
                  ] as Voce[])
                : []),
            ]}
          />
          <Blocco
            titolo="Browser"
            voci={[
              ["Piattaforma", s.platform],
              ["Pagine nella cronologia", s.historyLength],
              ["Tema scuro", s.advancedMedia?.darkMode],
              ["Contrasto alto", s.advancedMedia?.highContrast],
              ["Meno movimento", s.advancedMedia?.reducedMotion],
              ["Colori", s.advancedMedia?.colorGamut],
              ["Automazione", s.automationSignal],
              ["Navigazione privata", s.incognito],
              [
                "Memoria usata",
                memoria ? `${memoria.usedJSHeapSize} di ${memoria.totalJSHeapSize}` : s.performanceMemory,
                memoria ? `Limite ${memoria.jsHeapSizeLimit}` : undefined,
              ],
              ["Archiviazione", s.storage],
              ["Lettore PDF", s.pdfViewerEnabled],
              ["Richiesta di non essere tracciato", s.doNotTrack],
            ]}
          />
          <Blocco
            titolo="Permessi"
            voci={[
              ["Posizione", permesso(s.permissions?.geolocation)],
              ["Notifiche", permesso(s.permissions?.notifications)],
              ["Camera", permesso(s.permissions?.camera)],
              ["Microfono", permesso(s.permissions?.microphone)],
              ["Leggere gli appunti", permesso(s.permissions?.["clipboard-read"])],
              ["Scrivere negli appunti", permesso(s.permissions?.["clipboard-write"])],
            ]}
          />
          <Blocco
            titolo="Impronte"
            voci={[
              ["Impronta grafica", corta(s.canvasSample), s.canvasSample],
              ["Impronta audio", corta(s.audioSample), s.audioSample],
              ["Impronta del layout", corta(s.layoutRectsSample), s.layoutRectsSample],
              ["Impronta di calcolo", s.mathSample],
              ["Caratteri", s.fontsDetected?.length, s.fontsDetected?.join(", ")],
              ["Estensioni", s.plugins ? `${s.plugins.split(",").slice(0, 3).join(", ")}…` : "", s.plugins],
            ]}
          />
        </>
      )}
    </div>
  );
}
