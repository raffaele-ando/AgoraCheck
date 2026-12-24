/*
 * La scheda di un profilo: scorre dal bordo destro e tiene quattro viste.
 *
 * Il titolo di ogni vista e' lo stesso della voce che la apre. Prima
 * «Timeline» apriva «Timeline Accessi & Messaggi» e «Log Raggruppamento»
 * apriva «Report di Analisi Gruppo»: due nomi per ogni posto.
 */
import { IcAttivita, IcChiudi, IcCopia, IcDispositivo, IcDocumento, IcInstagram, IcProfilo, IcScarica, IcTecnico } from "../ui/AcIcons";
import { parseUserAgent } from "../../utils/userAgent";
import Fatti from "./pezzi/Fatti";
import Finestra from "./pezzi/Finestra";
import StatoVuoto from "./pezzi/StatoVuoto";
import { TitoloSezione } from "./pezzi/Titoli";
import { dataBreve, dataPiena, nomeBrowser, quanti, SENZA_NOME, VUOTO } from "./pezzi/parole";

export type VistaProfilo = "timeline" | "identita" | "dettagli" | "log";

const VISTE = [
  { id: "timeline", nome: "Cronologia", Icona: IcAttivita },
  { id: "identita", nome: "Dispositivi", Icona: IcDispositivo },
  { id: "dettagli", nome: "Dati tecnici", Icona: IcTecnico },
  { id: "log", nome: "Perché sono uniti", Icona: IcDocumento },
] as const;

const RIQUADRO = "bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700";
const TITOLETTO = "text-[15px] font-semibold text-gray-900 dark:text-gray-100";
const TASTO =
  "shrink-0 min-h-11 md:min-h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-[13px] font-semibold text-gray-700 dark:text-gray-300 flex items-center justify-center gap-2";

/** Coppie nome e valore: il nome a sinistra, il valore che va a capo. */
const Voci = ({ voci }: { voci: [string, React.ReactNode][] }) => (
  <dl className="divide-y divide-gray-200 dark:divide-gray-700 text-[12px]">
    {voci.map(([nome, valore]) => (
      <div key={nome} className="py-2 grid grid-cols-[112px_minmax(0,1fr)] gap-3">
        <dt className="text-gray-600 dark:text-gray-400">{nome}</dt>
        <dd className="break-words text-gray-900 dark:text-gray-100">{valore || VUOTO}</dd>
      </div>
    ))}
  </dl>
);

/** «iPhone 14 · iOS 17.1 · Instagram 302.0»: il dispositivo in una riga. */
function dispositivoDi(userAgent?: string) {
  if (!userAgent) return "";
  const p = parseUserAgent(userAgent);
  if (!p) return "";
  const versione = p.instagram?.version ? ` ${p.instagram.version}` : "";
  return [...new Set([p.device, p.os, `${nomeBrowser(p.browser)}${versione}`])].filter(Boolean).join(" · ");
}
const luogoDi = (m: any) =>
  [m.deviceInfo?.location?.city, m.deviceInfo?.location?.country].filter(Boolean).join(", ");

export interface SchedaProfiloProps {
  macro: any;
  dati: any;
  profili: Record<string, any>;
  vista: VistaProfilo;
  onVista: (v: VistaProfilo) => void;
  colore: (pid: string) => string;
  iniziali: (nome?: string) => string | null;
  dispositivoDelMessaggio: (m: any) => string;
  onModifica: (pid: string) => void;
  onCopia: () => void;
  onScarica: () => void;
  onChiudi: () => void;
}

export default function SchedaProfilo(p: SchedaProfiloProps) {
  const { macro, dati, profili } = p;
  const nomeDi = (pid: string) => profili[pid]?.name || SENZA_NOME;
  const viste = VISTE.filter((v) => v.id !== "log" || macro.profileIds.length > 1);
  // Un profilo di un dispositivo solo non ha niente da spiegare.
  const vista = viste.some((v) => v.id === p.vista) ? p.vista : "timeline";
  const qui = viste.find((v) => v.id === vista)!;

  const testata = (sotto?: React.ReactNode, destra?: React.ReactNode) => (
    <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
      <TitoloSezione Icona={qui.Icona} titolo={qui.nome}>{sotto}</TitoloSezione>
      {destra}
    </div>
  );

  return (
    <Finestra
      nome={macro.name}
      onChiudi={p.onChiudi}
      sfondo="fixed inset-0 bg-black/20 backdrop-blur-[2px] flex justify-end z-[1000]"
      className="bg-white dark:bg-gray-800 w-full max-w-3xl h-full shadow-2xl relative flex flex-col overflow-hidden border-l border-gray-200 dark:border-gray-700"
      lato
    >
      <div className="px-4 md:px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center text-white shrink-0 font-semibold text-[13px]"
            style={{ backgroundColor: p.colore(macro.profileIds[0]) }}
            aria-hidden="true"
          >
            {p.iniziali(macro.name) ?? <IcProfilo className="w-5 h-5" />}
          </div>
          <div className="min-w-0">
            <h2 className="text-[19px] leading-6 font-bold text-gray-900 dark:text-gray-100 break-words">{macro.name}</h2>
            <div className="text-[12px] text-gray-600 dark:text-gray-400">
              {quanti(macro.profileIds.length, "dispositivo", "dispositivi")} · {quanti(dati.messages.length, "messaggio", "messaggi")}
            </div>
          </div>
        </div>
        <button
          onClick={p.onChiudi}
          title="Chiudi"
          aria-label="Chiudi"
          className="shrink-0 w-11 h-11 md:w-9 md:h-9 flex items-center justify-center bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-600 dark:text-gray-300 rounded-lg"
        >
          <IcChiudi className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
        <nav
          aria-label="Viste del profilo"
          className="md:w-52 shrink-0 bg-gray-50 dark:bg-gray-900 border-b md:border-b-0 md:border-r border-gray-200 dark:border-gray-700 p-2 md:p-4 flex flex-row md:flex-col gap-1 overflow-x-auto hide-scrollbar"
          // Una voce mezza nascosta si porta in vista da sola.
          onClick={(e) =>
            (e.target as HTMLElement)
              .closest("button")
              ?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })
          }
        >
          {viste.map(({ id, nome, Icona }) => (
            <button
              key={id}
              onClick={() => p.onVista(id)}
              aria-current={vista === id ? "page" : undefined}
              className={`flex items-center gap-2 min-h-11 md:min-h-9 px-3 rounded-lg font-semibold text-[13px] whitespace-nowrap text-left transition-colors ${
                vista === id
                  ? "bg-gray-200/70 dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
              }`}
            >
              <Icona className="hidden md:block w-4 h-4 shrink-0" />
              {nome}
            </button>
          ))}
        </nav>

        <div className="flex-1 overflow-y-auto bg-gray-50 dark:bg-gray-900 p-4 md:p-6">
          {vista === "timeline" && (
            <>
              {testata()}
              {dati.messages.length === 0 ? (
                <StatoVuoto scena="eventi" compatto>Nessun messaggio</StatoVuoto>
              ) : (
                <ol className={`${RIQUADRO} divide-y divide-gray-200 dark:divide-gray-700`}>
                  {dati.messages.map((msg: any, i: number) => {
                    // Il dispositivo si dice quando cambia, non a ogni riga.
                    const contorno = [dispositivoDi(msg.deviceInfo?.userAgent), luogoDi(msg)].filter(Boolean).join(" · ");
                    const prima = dati.messages[i - 1];
                    const uguale =
                      !!prima && contorno === [dispositivoDi(prima.deviceInfo?.userAgent), luogoDi(prima)].filter(Boolean).join(" · ");
                    return (
                      <li key={msg.id} className="p-4">
                        <div className="text-[12px] tabular-nums text-gray-600 dark:text-gray-400">{dataPiena(msg.createdAt)}</div>
                        <p className={`mt-1 text-[13px] leading-relaxed break-words ${msg.lookingFor ? "text-gray-900 dark:text-gray-100" : "text-gray-600 dark:text-gray-400"}`}>
                          {msg.lookingFor ? `«${msg.lookingFor}»` : "Solo una visita, nessun messaggio"}
                        </p>
                        <Fatti m={msg} className="mt-2" />
                        {msg.instagram && (
                          <p className="mt-2 flex items-center gap-1 text-[12px] font-semibold text-purple-700 dark:text-purple-300">
                            <IcInstagram className="w-4 h-4" />@{msg.instagram}
                          </p>
                        )}
                        {msg.resolution && (
                          <p className="mt-2 text-[12px] whitespace-pre-wrap text-emerald-800 dark:text-emerald-300">
                            <span className="font-semibold">Esito:</span> {msg.resolution}
                          </p>
                        )}
                        {contorno && !uguale && (
                          <p className="mt-2 flex items-start gap-1 text-[12px] text-gray-600 dark:text-gray-400">
                            <IcDispositivo className="w-4 h-4 shrink-0" />
                            {contorno}
                          </p>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </>
          )}

          {vista === "identita" && (
            <>
              {testata()}
              <div className="space-y-4">
                {macro.profileIds.map((pid: string) => {
                  const suoi = dati.messages.filter((m: any) => p.dispositivoDelMessaggio(m) === pid && m.lookingFor);
                  return (
                    <section key={pid} className={`${RIQUADRO} p-4`}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className={`${TITOLETTO} break-words`}>{nomeDi(pid)}</h3>
                          <p className="mt-1 text-[12px] font-mono break-all text-gray-600 dark:text-gray-400">{pid}</p>
                        </div>
                        <button onClick={() => p.onModifica(pid)} className={TASTO}>
                          Modifica
                        </button>
                      </div>
                      {suoi.length === 0 ? (
                        <p className="mt-3 text-[12px] text-gray-600 dark:text-gray-400">Nessun messaggio</p>
                      ) : (
                        <>
                          <p className="mt-4 text-[12px] font-semibold text-gray-600 dark:text-gray-400">
                            {quanti(suoi.length, "messaggio", "messaggi")}
                          </p>
                          <ul className="mt-1 divide-y divide-gray-200 dark:divide-gray-700">
                            {suoi.map((m: any) => (
                              <li key={m.id} className="py-2 flex items-baseline justify-between gap-4">
                                <span className="min-w-0 text-[13px] leading-relaxed break-words text-gray-900 dark:text-gray-100">«{m.lookingFor}»</span>
                                <time className="shrink-0 text-[12px] tabular-nums text-gray-600 dark:text-gray-400">{dataBreve(m.createdAt)}</time>
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </section>
                  );
                })}
              </div>
            </>
          )}

          {vista === "dettagli" && (
            <>
              {testata()}
              <div className="space-y-4">
                <section className={`${RIQUADRO} px-4 py-2`}>
                  <Voci
                    voci={[
                      ["Prima volta", dataPiena(dati.oldest)],
                      ["Ultima volta", dataPiena(dati.newest)],
                    ]}
                  />
                </section>
                <Gruppo titolo="Dispositivi" vuoto={dati.hardwareSignals.length === 0}>
                  {dati.hardwareSignals.map((s: string) => {
                    if (!s.startsWith("Browser/Device: ")) return <p key={s} className="break-words">{s}</p>;
                    const ua = s.replace("Browser/Device: ", "");
                    return (
                      <div key={s}>
                        <p className="text-gray-900 dark:text-gray-100">{dispositivoDi(ua) || "Dispositivo non riconosciuto"}</p>
                        <p className="mt-1 font-mono break-words">{ua}</p>
                      </div>
                    );
                  })}
                </Gruppo>
                <Gruppo titolo="Rete" vuoto={dati.ipAddresses.length + dati.netHints.length === 0}>
                  <Voci
                    voci={[
                      ["Indirizzi IP", dati.ipAddresses.join(", ")],
                      ["Altri segnali", dati.netHints.join(", ")],
                    ]}
                  />
                </Gruppo>
                <Gruppo
                  titolo="Browser"
                  vuoto={dati.automationSignals.length + dati.permissionsList.length + dati.storageInfo.length === 0}
                >
                  {[...dati.automationSignals, ...dati.permissionsList, ...dati.storageInfo].map((s: string) => (
                    <p key={s} className="break-words">{s}</p>
                  ))}
                </Gruppo>
              </div>
            </>
          )}

          {vista === "log" && (
            <>
              {testata(
                "I segnali che collegano questi dispositivi alla stessa persona.",
                <div className="flex gap-2">
                  <button onClick={p.onCopia} className={TASTO}>
                    <IcCopia className="w-4 h-4" /> Copia
                  </button>
                  <button onClick={p.onScarica} className={TASTO}>
                    <IcScarica className="w-4 h-4" /> Scarica
                  </button>
                </div>,
              )}
              <div className="space-y-4">
                <Gruppo titolo="Motivi" vuoto={Object.keys(macro.linkReasons || {}).length === 0}>
                  {Object.entries(macro.linkReasons || {}).map(([coppia, motivi]) => {
                    const [a, b] = coppia.split("|");
                    return (
                      <div key={coppia}>
                        <p className="font-semibold text-gray-900 dark:text-gray-100 break-words">
                          {profili[a]?.name || a} e {profili[b]?.name || b}
                        </p>
                        <ul className="mt-1 list-disc pl-4 space-y-1">
                          {(motivi as string[]).map((r) => (
                            <li key={r}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </Gruppo>
                {macro.profileIds.map((pid: string) => {
                  const f = macro.compFootprints?.[pid];
                  const voci = ([
                          ["Sessione", f?.clientMark],
                          ["Schermo", f?.screen],
                          ["GPU", f?.gpu],
                          ["Core CPU", f?.cores],
                          ["Canvas", f?.canvas],
                          ["Audio", f?.audio],
                          ["Riquadri", f?.rects],
                          ["Calcolo", f?.math],
                          ["Browser", f?.userAgent],
                          ["Impronta", f?.seed],
                  ] as [string, string][]).filter(([, x]) => x && /[^-\s]/.test(String(x)));
                  return (
                    <Gruppo key={pid} titolo={profili[pid]?.name || pid} vuoto={voci.length === 0}>
                      <Voci voci={voci} />
                    </Gruppo>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </Finestra>
  );
}

const Gruppo = ({ titolo, vuoto, children }: { titolo: string; vuoto: boolean; children: React.ReactNode }) => (
  <section className={`${RIQUADRO} p-4`}>
    <h3 className={`${TITOLETTO} break-words`}>{titolo}</h3>
    <div className="mt-2 space-y-3 text-[12px] leading-relaxed text-gray-600 dark:text-gray-400">
      {vuoto ? <p>Nessun dato</p> : children}
    </div>
  </section>
);
