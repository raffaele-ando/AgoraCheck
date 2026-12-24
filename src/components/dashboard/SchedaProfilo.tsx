/*
 * Una persona: chi e', cosa ha scritto, da quali dispositivi. Quattro viste.
 *
 * Il titolo di ogni vista e' lo stesso della voce che la apre. Prima
 * «Timeline» apriva «Timeline Accessi & Messaggi» e «Log Raggruppamento»
 * apriva «Report di Analisi Gruppo»: due nomi per ogni posto.
 */
import { IcAltro, IcCopia, IcDispositivo, IcFreccia, IcIncerta, IcInstagram, IcScarica, IcStatistiche, IcUnisci } from "../ui/AcIcons";
import { parseUserAgent } from "../../utils/userAgent";
import Fatti from "./pezzi/Fatti";
import Menu from "./pezzi/Menu";
import { BORDATO, PIENO, SOLO_ICONA } from "./pezzi/stili";
import StatoVuoto from "./pezzi/StatoVuoto";
import { dataBreve, dataPiena, nomeBrowser, NON_IDENTIFICATO, quanti, SENZA_NOME, VUOTO } from "./pezzi/parole";

export type VistaProfilo = "timeline" | "identita" | "dettagli" | "log";

const VISTE = [
  { id: "timeline", nome: "Messaggi" },
  { id: "identita", nome: "Dispositivi" },
  { id: "dettagli", nome: "Dati tecnici" },
  { id: "log", nome: "Perché sono uniti" },
] as const;

const RIQUADRO = "rounded-xl border border-gray-200 dark:border-gray-700";
const TITOLETTO = "text-[15px] font-semibold text-gray-900 dark:text-gray-100";
const TASTO =
  "shrink-0 min-h-11 md:min-h-9 pointer-coarse:min-h-11 px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-[13px] font-semibold text-gray-700 dark:text-gray-300 flex items-center justify-center gap-2";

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
  dispositivoDelMessaggio: (m: any) => string;
  onModifica: (pid: string) => void;
  onCopia: () => void;
  onScarica: () => void;
  /** A tutto schermo, sul telefono. */
  pieno: boolean;
  onMessaggio: (id: string) => void;
  onUnisci: () => void;
  onScollega: (pid: string) => void;
  onRiunisci: (pid: string) => void;
  /** Un dispositivo, o tutto il profilo. */
  onEscludi: (pid?: string) => void;
  onChiudi: () => void;
}

export default function SchedaProfilo(p: SchedaProfiloProps) {
  const { macro, dati, profili } = p;
  const nomeDi = (pid: string) => profili[pid]?.name || SENZA_NOME;
  const viste = VISTE.filter((v) => v.id !== "log" || macro.profileIds.length > 1);
  // Un profilo di un dispositivo solo non ha niente da spiegare.
  const vista = viste.some((v) => v.id === p.vista) ? p.vista : "timeline";

  const testata = (sotto?: React.ReactNode, destra?: React.ReactNode) =>
    (sotto || destra) && (
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 basis-60 flex-1 text-[13px] text-gray-600 dark:text-gray-400">{sotto}</p>
        {destra}
      </div>
    );
  const senzaNome = !macro.name || macro.name === NON_IDENTIFICATO;
  // Il nome sta su un dispositivo: si cambia quello che ce l'ha gia'.
  const daNominare = macro.profileIds.find((pid: string) => profili[pid]?.name === macro.name) ?? macro.profileIds[0];
  const esclusi = macro.profileIds.some((pid: string) => profili[pid]?.ignoredFromAnalytics);
  const azione = "min-h-11 md:min-h-9 pointer-coarse:min-h-11 text-[13px] font-semibold text-gray-700 dark:text-gray-300 hover:underline";

  return (
    <div className="h-full flex flex-col">
      <div className={`shrink-0 flex items-start gap-1 ${p.pieno ? "pl-1 pr-4 pt-1" : "pl-6 pr-4 pt-4"}`}>
        {p.pieno && (
          <button type="button" onClick={p.onChiudi} aria-label="Torna all'elenco" className={SOLO_ICONA}>
            <IcFreccia className="w-5 h-5 rotate-180" />
          </button>
        )}
        <div className={`min-w-0 ${p.pieno ? "pt-2" : ""}`}>
          <h2 data-testo="" className="text-[19px] leading-6 font-bold break-words text-gray-900 dark:text-gray-100">{macro.name}</h2>
          <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-400">
            {quanti(dati.messages.length, "messaggio", "messaggi")} · {quanti(macro.profileIds.length, "dispositivo", "dispositivi")}
            {esclusi && " · fuori dalle statistiche"}
          </p>
          {macro.isLegacyIdentity && (
            <p className="mt-1 flex items-start gap-1 text-[13px] text-amber-800 dark:text-amber-300">
              <IcIncerta className="w-4 h-4 mt-0.5 shrink-0" />
              Identità incerta: viene da dati vecchi, e potrebbe unire persone diverse con lo stesso telefono.
            </p>
          )}
        </div>
      </div>
      <nav
        aria-label="Viste del profilo"
        className={`shrink-0 mt-3 flex gap-4 border-b border-gray-200 dark:border-gray-700 overflow-x-auto hide-scrollbar ${p.pieno ? "px-4" : "px-6"}`}
        onClick={(e) => (e.target as HTMLElement).closest("button")?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" })}
      >
        {viste.map(({ id, nome }) => (
          <button
            key={id}
            type="button"
            onClick={() => p.onVista(id)}
            aria-current={vista === id ? "true" : undefined}
            className={`h-11 whitespace-nowrap text-[13px] font-semibold border-b-2 ${
              vista === id ? "border-gray-900 dark:border-gray-100 text-gray-900 dark:text-gray-100" : "border-transparent text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
            }`}
          >
            {nome}
          </button>
        ))}
      </nav>
      <div className="min-h-0 flex-1 flex flex-col">
        <div data-scorre="" className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${p.pieno ? "px-4 py-4" : "p-6"}`}>
          {vista === "timeline" && (macro.instagrams.length > 0 || macro.possibleAliases.length > 0) && (
            <dl className="mb-6 grid grid-cols-[96px_minmax(0,1fr)] gap-x-4 gap-y-2 text-[13px] [&>dt]:text-gray-600 dark:[&>dt]:text-gray-400">
              {macro.instagrams.length > 0 && (
                <>
                  <dt className="pt-3 md:pt-1.5">Instagram</dt>
                  <dd className="flex flex-wrap gap-x-4">
                    {macro.instagrams.map((t: string) => (
                      <a key={t} href={`https://instagram.com/${t}`} target="_blank" rel="noopener noreferrer" className="min-h-11 md:min-h-8 pointer-coarse:min-h-11 inline-flex items-center font-semibold break-all text-purple-700 dark:text-purple-300 hover:underline">
                        @{t}
                      </a>
                    ))}
                  </dd>
                </>
              )}
              {macro.possibleAliases.length > 0 && (
                <>
                  <dt>Possibili alias</dt>
                  <dd className="text-gray-900 dark:text-gray-100">{macro.possibleAliases.join(", ")}</dd>
                </>
              )}
            </dl>
          )}
          {vista === "timeline" && (
            <>
              {testata()}
              {dati.messages.length === 0 ? (
                <StatoVuoto scena="eventi" compatto>Nessun messaggio</StatoVuoto>
              ) : (
                <ol className="divide-y divide-gray-200 dark:divide-gray-700">
                  {dati.messages.map((msg: any, i: number) => {
                    // Il dispositivo si dice quando cambia, non a ogni riga.
                    const contorno = [dispositivoDi(msg.deviceInfo?.userAgent), luogoDi(msg)].filter(Boolean).join(" · ");
                    const prima = dati.messages[i - 1];
                    const uguale =
                      !!prima && contorno === [dispositivoDi(prima.deviceInfo?.userAgent), luogoDi(prima)].filter(Boolean).join(" · ");
                    return (
                      <li key={msg.id} className="py-4 first:pt-0">
                        <div className="text-[12px] tabular-nums text-gray-600 dark:text-gray-400">{dataPiena(msg.createdAt)}</div>
                        <p className={`mt-1 text-[15px] leading-relaxed break-words ${msg.lookingFor ? "text-gray-900 dark:text-gray-100" : "text-gray-600 dark:text-gray-400"}`}>
                          {msg.lookingFor ? (
                            <button type="button" data-testo="" onClick={() => p.onMessaggio(msg.id)} title="Apri il messaggio" className="text-left whitespace-pre-wrap pointer-coarse:py-2.5 pointer-coarse:-my-2.5 hover:underline decoration-gray-400 underline-offset-4">
                              {msg.lookingFor}
                            </button>
                          ) : (
                            "Solo una visita, nessun messaggio"
                          )}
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
                        <button type="button" onClick={() => p.onModifica(pid)} className={TASTO}>
                          Modifica
                        </button>
                      </div>
                      {(macro.profileIds.length > 1 || profili[pid]?.excludeFromAutoGrouping || profili[pid]?.linkedToProfileId) && (
                        <div className="mt-1 flex flex-wrap gap-x-4">
                          {macro.profileIds.length > 1 ? (
                            <>
                              <button type="button" onClick={() => p.onScollega(pid)} className={azione}>
                                Scollega
                              </button>
                              <button type="button" onClick={() => p.onEscludi(pid)} className={azione}>
                                {profili[pid]?.ignoredFromAnalytics ? "Riammetti nelle statistiche" : "Escludi dalle statistiche"}
                              </button>
                            </>
                          ) : (
                            <button type="button" onClick={() => p.onRiunisci(pid)} className={azione}>
                              Raggruppa in automatico
                            </button>
                          )}
                        </div>
                      )}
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
                                <span className="min-w-0 text-[13px] leading-relaxed break-words text-gray-900 dark:text-gray-100"><span data-testo="">«{m.lookingFor}»</span></span>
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
      <footer className={`shrink-0 flex items-center justify-end gap-2 border-t border-gray-200 dark:border-gray-700 ${p.pieno ? "px-3 pt-2 pb-[max(8px,env(safe-area-inset-bottom))]" : "px-4 py-3"}`}>
        <Menu
          nome="Altro"
          className={SOLO_ICONA}
          voci={[{ testo: esclusi ? "Riammetti nelle statistiche" : "Escludi dalle statistiche", Icona: IcStatistiche, onClick: () => p.onEscludi() }]}
        >
          <IcAltro className="w-5 h-5" />
        </Menu>
        <div className={`flex gap-2 ${p.pieno ? "flex-1 [&>button]:flex-1 [&>button]:px-2" : "[&>button]:min-w-36"}`}>
          <button type="button" onClick={p.onUnisci} className={BORDATO}>
            <IcUnisci className="w-4 h-4" />
            Unisci con…
          </button>
          <button type="button" onClick={() => p.onModifica(daNominare)} className={senzaNome ? PIENO : BORDATO}>
            {senzaNome ? "Dai un nome" : "Modifica"}
          </button>
        </div>
      </footer>
    </div>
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
