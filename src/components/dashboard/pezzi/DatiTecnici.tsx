/*
 * I dati tecnici di un messaggio, con nomi che si leggono.
 *
 * Erano sigle da sviluppatore in maiuscolo («FOC/BLR/PST/CP/CT», «TCH/MEDIA»,
 * «CLK/RAGE»), quattro valori per riga separati da barre. I dati sono gli
 * stessi, nessuno in meno: ognuno ha la sua voce, e quello che non c'e' e'
 * sempre lo stesso trattino.
 */
import { VUOTO } from "./parole";

type Voce = [string, unknown, string?];

/** Vuoti e sinonimi di vuoto finiscono tutti nello stesso segno. */
const NIENTE = ["Unknown", "Sconosciuta", "Sconosciuto", "Nascosto/Non Supportato", "N/A", "undefined"];
const leggi = (v: unknown): string => {
  if (v === true) return "Sì";
  if (v === false) return "No";
  if (v === undefined || v === null || v === "" || NIENTE.includes(String(v))) return VUOTO;
  return typeof v === "object" ? JSON.stringify(v) : String(v);
};
/** Un numero con la sua unita', o il trattino: mai «undefined ms». */
const con = (v: unknown, unita: string) => (leggi(v) === VUOTO ? VUOTO : `${v} ${unita}`);
const corta = (v: unknown) => (v ? `${String(v).slice(0, 10)}…` : VUOTO);
const PERMESSI: Record<string, string> = { granted: "concesso", denied: "negato", prompt: "da chiedere" };
const permesso = (v: unknown) => PERMESSI[String(v)] ?? leggi(v);

/** Solo cio' che c'e': trenta trattini in colonna nascondevano i cinque dati veri. */
const Blocco = ({ titolo, voci }: { titolo: string; voci: Voce[] }) => {
  const piene = voci.filter(([, v]) => leggi(v) !== VUOTO);
  if (piene.length === 0) return null;
  return (
  <section className="min-w-0">
    <h4 className="text-[13px] font-semibold text-gray-900 dark:text-gray-100">{titolo}</h4>
    <dl className="mt-1">
      {piene.map(([nome, valore, intero]) => (
        <div key={nome} className="py-1 grid grid-cols-[120px_minmax(0,1fr)] gap-3">
          <dt className="text-gray-600 dark:text-gray-400">{nome}</dt>
          <dd className="break-words text-gray-900 dark:text-gray-100" title={intero}>{leggi(valore)}</dd>
        </div>
      ))}
    </dl>
  </section>
  );
};

export default function DatiTecnici({ msg, avanzati }: { msg: any; avanzati: any }) {
  const d = msg.deviceInfo ?? {};
  const base: Voce[] = [
    ["Piattaforma", d.platform],
    ["Schermo", d.screenResolution],
    ["Lingua", d.language],
    ["Fuso orario", d.timezone?.split("/")[1]?.replace("_", " ")],
    ["Browser", d.userAgent],
  ];
  const p = avanzati;
  const r = p?.network || p?.n || {};
  const h = p?.hardware || p?.h || {};
  const s = p?.software || p?.s || {};
  const c = p?.behavior || p?.b || {};
  const memoria = s.performanceMemory && typeof s.performanceMemory === "object" ? s.performanceMemory : null;
  const gl = h.detailedWebGL;
  const tempi = c.fieldDurations ? Object.entries(c.fieldDurations) : [];
  const carica = h.battery?.charging === true ? "in carica" : h.battery?.charging === false ? "a batteria" : "";
  return (
    <div className="grid gap-x-8 gap-y-4 md:grid-cols-2 text-[12px] leading-relaxed">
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
              ["Ritardo", con(r.rtt, "ms")],
              ["Risparmio dati", r.saveData],
            ]}
          />
          <Blocco
            titolo="Hardware"
            voci={[
              ["GPU", gl?.renderer || h.gpu, gl ? `${leggi(gl.vendor)} · trama massima ${leggi(gl.maxTextureSize)} · ${leggi(gl.extensionsCount)} estensioni` : undefined],
              ["Core CPU", h.cores],
              ["RAM", con(h.ram, "GB")],
              ["Schermo", h.screen],
              ["Densità", con(h.pixelRatio, "x")],
              ["Punti di tocco", h.maxTouchPoints],
              ["Camere e microfoni", h.mediaDeviceCount],
              ["Batteria", [leggi(h.battery?.level), carica].filter((x) => x && x !== VUOTO).join(", ")],
              ["Sensori", h.extraSensors],
              ...(h.inputDeviceCount > 0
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
              ["Strada del puntatore", con(c.pointerDistance, "px")],
              ["Tasti premuti", c.keyEvents],
              ["Ritmo dei tasti", con(c.keyPaceMs, "ms")],
              ["Correzioni", c.corrections],
              ["Campi compilati", c.fieldDurations ? tempi.length : undefined, tempi.map(([k, v]) => `${k}: ${Number(v) / 1000} s`).join(", ")],
              ["Uscite dal campo", c.blurCount],
              ["Incolla, copia, taglia", [c.pastes, c.copies, c.cuts].some((x) => x !== undefined) ? `${c.pastes || 0}, ${c.copies || 0}, ${c.cuts || 0}` : undefined],
              ["Compilazione automatica", c.fieldAutoFilled],
              ...(c.orientationSample
                ? ([["Inclinazione", `α ${leggi(c.orientationSample.alpha)}°, β ${leggi(c.orientationSample.beta)}°, γ ${leggi(c.orientationSample.gamma)}°`]] as Voce[])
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
              ["Memoria usata", memoria ? `${memoria.usedJSHeapSize} di ${memoria.totalJSHeapSize}` : s.performanceMemory, memoria ? `Limite ${memoria.jsHeapSizeLimit}` : undefined],
              ["Archiviazione", s.storage],
              ["Lettore PDF", s.pdfViewerEnabled],
              ["Non tracciare", s.doNotTrack],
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
              ["Canvas", corta(s.canvasSample), s.canvasSample],
              ["Audio", corta(s.audioSample), s.audioSample],
              ["Riquadri", corta(s.layoutRectsSample), s.layoutRectsSample],
              ["Calcolo", s.mathSample],
              ["Caratteri", s.fontsDetected?.length, s.fontsDetected?.join(", ")],
              ["Estensioni", s.plugins ? `${s.plugins.split(",").slice(0, 3).join(", ")}…` : "", s.plugins],
            ]}
          />
        </>
      )}
    </div>
  );
}
