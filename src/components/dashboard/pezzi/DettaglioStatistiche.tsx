/*
 * L'elenco dietro a un numero delle Statistiche.
 *
 * Era scritto due volte — una tabella per il computer e delle schede per il
 * telefono — per quattro tipi di dato: otto disegni, e in piu' punti
 * dicevano cose diverse («Accessi registrati» qui, «Frequenza» la'). Ora e'
 * una riga sola che si apre in colonne quando lo spazio c'e': a sinistra
 * cio' che si cerca, al centro il contorno, in fondo la data.
 */
import { IcInstagram, IcProfilo } from "../../ui/AcIcons";
import { computeProfileSlotColor } from "../../../utils/profiling";
import Fatti from "./Fatti";
import { dataPiena, nomeBrowser, NON_IDENTIFICATO, quanti, SENZA_NOME } from "./parole";

export type TipoDettaglio = "messages" | "profiles" | "macro" | "visits";

const RIGA =
  "px-4 md:px-6 py-4 grid gap-x-6 gap-y-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,280px)_140px] text-[12px] text-gray-600 dark:text-gray-400";
const FORTE = "text-[13px] leading-relaxed font-semibold text-gray-900 dark:text-gray-100 break-words";
const DATA = "tabular-nums whitespace-nowrap lg:text-right lg:leading-6";

const ipDi = (m: any) => m.parsedAdvanced?.network?.ip || m.parsedAdvanced?.n?.ip || null;

const Citazioni = ({ messaggi }: { messaggi: any[] }) =>
  messaggi.length === 0 ? (
    <span>Nessun messaggio</span>
  ) : (
    <ul className="space-y-1">
      {messaggi.slice(0, 3).map((m) => (
        <li key={m.id} className="line-clamp-2">«{m.lookingFor}»</li>
      ))}
      {messaggi.length > 3 && <li>e {quanti(messaggi.length - 3, "altro", "altri")}</li>}
    </ul>
  );

const Chi = ({ nome, id, sotto }: { nome: string; id: string; sotto: string }) => (
  <div className="flex items-start gap-3 min-w-0">
    <span
      aria-hidden="true"
      className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-white"
      style={{ backgroundColor: computeProfileSlotColor(id) }}
    >
      <IcProfilo className="w-4 h-4" />
    </span>
    <div className="min-w-0">
      <div className={FORTE}>{nome}</div>
      <div className="break-all">{sotto}</div>
    </div>
  </div>
);

const CAMPI: Record<string, string> = { when: "Quando", where: "Dove", lookingFor: "Messaggio", instagram: "Instagram" };
const campoDi = (v: string) => {
  const f = v.replace("fieldTime", "");
  return CAMPI[f.charAt(0).toLowerCase() + f.slice(1)] ?? f;
};

export default function DettaglioStatistiche({
  tipo,
  righe,
  messaggiDi,
  sistema,
  browser,
}: {
  tipo: TipoDettaglio;
  righe: any[];
  /** I messaggi di un dispositivo o di un profilo intero. */
  messaggiDi: (riga: any) => any[];
  sistema: (m: any) => string;
  browser: (m: any) => string;
}) {
  return (
    <ul className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 divide-y divide-gray-200 dark:divide-gray-700 overflow-hidden">
      {righe.map((r) => {
        if (tipo === "messages") {
          const luogo = [r.deviceInfo?.location?.city, r.deviceInfo?.location?.country].filter(Boolean).join(", ");
          return (
            <li key={r.id} className={RIGA}>
              <div className="min-w-0">
                <p className={r.lookingFor ? FORTE : ""}>{r.lookingFor ? `«${r.lookingFor}»` : "Solo una visita, nessun messaggio"}</p>
                <Fatti m={r} className="mt-1" />
                {r.instagram && (
                  <p className="mt-1 flex items-center gap-1 font-semibold text-purple-700 dark:text-purple-300">
                    <IcInstagram className="w-4 h-4" />@{r.instagram}
                  </p>
                )}
              </div>
              <div className="min-w-0 lg:leading-6 break-words">
                {[sistema(r), browser(r), luogo, ipDi(r)].filter(Boolean).join(" · ")}
              </div>
              <time className={DATA}>{dataPiena(r.createdAt)}</time>
            </li>
          );
        }
        if (tipo === "visits") {
          return (
            <li key={r.id} className={RIGA}>
              <div className="min-w-0">
                <p className={`${FORTE} ${r.hasSubmitted ? "!text-emerald-700 dark:!text-emerald-400" : ""}`}>
                  {r.hasSubmitted
                    ? "Ha mandato un messaggio"
                    : r.exitField && r.exitField !== "none"
                      ? `Si è fermata a «${campoDi(r.exitField)}»`
                      : "È uscita senza scrivere"}
                </p>
                <p className="mt-1 tabular-nums">
                  Quando {r.fieldTimeWhen || 0} s · Dove {r.fieldTimeWhere || 0} s · Messaggio {r.fieldTimeLookingFor || 0} s
                </p>
              </div>
              <div className="min-w-0 lg:leading-6">
                {[r.platform, nomeBrowser(r.browser)].filter(Boolean).join(" · ") || "Dispositivo non rilevato"}
              </div>
              <time className={DATA}>{dataPiena(r.createdAt)}</time>
            </li>
          );
        }
        const suoi = messaggiDi(r);
        const scritti = suoi.filter((m) => m.lookingFor);
        const ultimo = suoi.reduce((a: any, m) => (m.createdAt && (!a || m.createdAt.toMillis() > a.toMillis()) ? m.createdAt : a), null);
        const ip = [...new Set(suoi.map(ipDi).filter(Boolean))];
        const dispositivi: string[] = r.profileIds ?? [];
        return (
          <li key={r.id} className={RIGA}>
            {tipo === "profiles" ? (
              <Chi nome={r.name || SENZA_NOME} id={r.id} sotto={r.id} />
            ) : (
              <Chi
                nome={r.name || NON_IDENTIFICATO}
                id={dispositivi[0] ?? r.id}
                sotto={[quanti(dispositivi.length, "dispositivo", "dispositivi"), ...ip].join(" · ")}
              />
            )}
            <Citazioni messaggi={scritti} />
            <time className={DATA}>{dataPiena(ultimo)}</time>
          </li>
        );
      })}
    </ul>
  );
}
