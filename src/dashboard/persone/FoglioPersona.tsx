/* Una persona, sopra a qualunque pagina: cosa ha scritto, da quali dispositivi, e perche' si pensa che siano suoi. */
import { useMemo, useState } from "react";
import {
  AtSign,
  ChartNoAxesColumn,
  Copy,
  Download,
  MessageCircle,
  Merge,
  Pencil,
  Smartphone,
  Unlink,
  UserRound,
  Waypoints,
  type LucideIcon,
  Cpu,
} from "lucide-react";
import * as scrivi from "../../dati/profili";
import {
  Blocco,
  Bottone,
  Campo,
  Cerca,
  Domanda,
  Faccia,
  Foglio,
  Nota,
  Riga,
  Segno,
  Viste,
  Vuoto,
} from "../../componenti";
import {
  datiDi,
  INIZIO_DISPOSITIVO,
  profiloDi,
  rapporto,
  type DatiPersona,
  type Persona,
} from "../../messaggi/persone";
import { parseUserAgent } from "../../dispositivi/browser";
import { useDati } from "../comune/contesto";
import { dataPiena, quando, quanti, SENZA_NOME, statoVisto, VUOTO } from "../comune/parole";
import { useCopia, useStrumenti } from "../comune/strumenti";
import { conNome, nomeDi } from "./Persone";
import "./persone.css";

type Vista = "messaggi" | "dispositivi" | "perche" | "tecnici";
const VISTE: { id: Vista; nome: string; icona: LucideIcon }[] = [
  { id: "messaggi", nome: "Messaggi", icona: MessageCircle },
  { id: "dispositivi", nome: "Dispositivi", icona: Smartphone },
  { id: "perche", nome: "Perché sono uniti", icona: Waypoints },
  { id: "tecnici", nome: "Dati tecnici", icona: Cpu },
];
/** «iPhone 14 · iOS 17.1 · Instagram 302.0» */
function dispositivoDi(ua?: string) {
  const p = ua ? parseUserAgent(ua) : null;
  if (!p) return "";
  const b =
    p.browser === "Instagram In-App" ? "Instagram" : !p.browser || /sconosciut/i.test(p.browser) ? "" : p.browser;
  return [...new Set([p.device, p.os, `${b}${p.instagram?.version ? ` ${p.instagram.version}` : ""}`])]
    .filter(Boolean)
    .join(" · ");
}

export default function FoglioPersona() {
  const {
    luogo,
    persone: { persone, perProfilo },
    caricamento,
    chiudi,
  } = useDati();
  const id = luogo.p;
  if (!id) return null;
  // L'indirizzo puo' avere un dispositivo: le persone si uniscono e cambiano identificativo.
  const p =
    persone.find((x) => x.id === id) ??
    perProfilo.get(id) ??
    persone.find((x) => id.split("_").some((k) => x.profileIds.includes(k)));
  if (p) return <Aperta key={p.profileIds[0]} p={p} />;
  if (caricamento) return null;
  return (
    <Foglio titolo="Persona" indietro={!!luogo.m} onChiudi={chiudi}>
      <Vuoto icona={UserRound} titolo="Questa persona non c'è più">
        Forse è stata unita a un'altra, o i suoi messaggi sono stati eliminati.
      </Vuoto>
    </Foglio>
  );
}

function Aperta({ p }: { p: Persona }) {
  const {
    luogo,
    chiudi,
    recenti,
    persone: { profili },
    apri,
  } = useDati();
  const { avvisa } = useStrumenti();
  const copia = useCopia();
  const [vista, setVista] = useState<Vista>("messaggi");
  const [cambia, setCambia] = useState<string | null>(null);
  const [unisce, setUnisce] = useState(false);
  const dati = useMemo(() => datiDi(p, recenti), [p, recenti]);
  const fuori = p.profileIds.some((id) => profili[id]?.ignoredFromAnalytics);
  // Il nome sta su un dispositivo: si cambia quello che ce l'ha gia'.
  const daNominare = p.profileIds.find((id) => profili[id]?.name) ?? p.profileIds[0]!;
  const prova = async (fai: () => Promise<unknown>, fatto: string, no: string) => {
    try {
      const come = await fai();
      avvisa(
        fatto,
        "ok",
        typeof come === "function"
          ? {
              label: "Annulla",
              run: () =>
                void (come as () => Promise<void>)().catch(() => avvisa("Impossibile annullare. Riprova.", "error")),
            }
          : undefined,
        "persone",
      );
    } catch (e) {
      console.error(no, e);
      avvisa(`${no} Riprova.`, "error");
    }
  };
  const comeSiChiama = (id: string) =>
    profili[id]?.name ||
    dispositivoDi(dati.messages.find((m) => profiloDi(m) === id)?.deviceInfo?.userAgent) ||
    "un dispositivo senza nome";
  const perche = () => rapporto(p, profili, dataPiena);
  const viste = VISTE.filter((v) => v.id !== "perche" || p.profileIds.length > 1);
  const qui = viste.some((v) => v.id === vista) ? vista : "messaggi";
  return (
    <Foglio
      titolo="Chi ha scritto"
      indietro={!!luogo.m}
      onChiudi={chiudi}
      piede={
        <>
          <Bottone largo icona={Merge} onClick={() => setUnisce(true)}>
            Unisci con…
          </Bottone>
          <Bottone largo tipo={conNome(p) ? "tenue" : "pieno"} icona={Pencil} onClick={() => setCambia(daNominare)}>
            {conNome(p) ? "Modifica" : "Dai un nome"}
          </Bottone>
        </>
      }
    >
      <header className="chi-grande">
        <Faccia grande nome={conNome(p) ? p.name : null} chiave={p.profileIds[0]!} />
        <div>
          <h3 className="a-capo">{nomeDi(p)}</h3>
          <p>
            {quanti(dati.messages.length, "messaggio", "messaggi")},{" "}
            {quanti(p.profileIds.length, "dispositivo", "dispositivi")}
          </p>
          {p.possibleAliases.length > 0 && <p>Forse {p.possibleAliases.join(", ")}</p>}
        </div>
      </header>
      {p.isLegacyIdentity && (
        <Nota>Potrebbero essere persone diverse: nei dati più vecchi due telefoni uguali sembrano lo stesso.</Nota>
      )}
      {p.instagrams.length > 0 && (
        <div className="righe">
          {p.instagrams.map((t) => (
            <Riga key={t} icona={AtSign} aCapo fuori href={`https://instagram.com/${t}`}>
              {t}
            </Riga>
          ))}
        </div>
      )}
      <Viste stile="linguette" nome="Cosa vedere" qui={qui} onScegli={setVista} voci={viste} />
      {qui === "messaggi" &&
        (dati.messages.length ? (
          <div className="righe">
            {dati.messages.map((m) => (
              <Riga
                key={m.id}
                className="messaggio-suo"
                disabled={!m.lookingFor}
                dopo={m.lookingFor && <Segno stato={statoVisto(m)} />}
                onClick={() => apri({ m: m.id, p: null })}
              >
                <span className="a-capo quattro-righe">{m.lookingFor || "Solo una visita, nessun messaggio"}</span>
                <small>
                  {quando(m.createdAt)}
                  {m.resolution ? `. ${m.resolution}` : ""}
                </small>
              </Riga>
            ))}
          </div>
        ) : (
          <Vuoto icona={MessageCircle} titolo="Nessun messaggio" />
        ))}
      {qui === "dispositivi" && (
        <>
          {p.profileIds.map((id) => {
            const suoi = dati.messages.filter((m) => profiloDi(m) === id && m.lookingFor);
            const x = profili[id];
            return (
              <section key={id} className="scheda dispositivo">
                <Smartphone size={24} aria-hidden />
                <div>
                  <h4 className="a-capo">{x?.name || dispositivoDi(suoi[0]?.deviceInfo?.userAgent) || SENZA_NOME}</h4>
                  <small className="a-capo">
                    {[
                      x?.name && dispositivoDi(suoi[0]?.deviceInfo?.userAgent),
                      quanti(suoi.length, "messaggio", "messaggi"),
                      x?.ignoredFromAnalytics && "escluso dalle statistiche",
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </small>
                  <small className="codice a-capo">{id}</small>
                </div>
                <div className="comandi-dispositivo">
                  <Bottone icona={Pencil} onClick={() => setCambia(id)}>
                    Modifica
                  </Bottone>
                  {p.profileIds.length > 1 ? (
                    <>
                      <Bottone
                        icona={Unlink}
                        onClick={() =>
                          void prova(
                            () => scrivi.scollega(id, profili),
                            "Dispositivo separato",
                            "Impossibile separare il dispositivo.",
                          )
                        }
                      >
                        Separa da questa persona
                      </Bottone>
                      <Bottone
                        icona={ChartNoAxesColumn}
                        onClick={() =>
                          void prova(
                            () => scrivi.escludi([id], !x?.ignoredFromAnalytics),
                            x?.ignoredFromAnalytics ? "Ora conta nelle statistiche" : "Ora non conta nelle statistiche",
                            "Impossibile salvare.",
                          )
                        }
                      >
                        {x?.ignoredFromAnalytics ? "Includi nelle statistiche" : "Escludi dalle statistiche"}
                      </Bottone>
                    </>
                  ) : (
                    (x?.excludeFromAutoGrouping || x?.linkedToProfileId) && (
                      <Bottone
                        icona={Merge}
                        onClick={() =>
                          void prova(() => scrivi.riunisci(id), "Unione automatica attiva", "Impossibile salvare.")
                        }
                      >
                        Consenti l'unione automatica
                      </Bottone>
                    )
                  )}
                </div>
              </section>
            );
          })}
          <div className="righe">
            <Riga
              icona={ChartNoAxesColumn}
              onClick={() =>
                void prova(
                  () => scrivi.escludi(p.profileIds, !fuori),
                  fuori ? "Ora conta nelle statistiche" : "Ora non conta nelle statistiche",
                  "Impossibile salvare.",
                )
              }
            >
              {fuori ? "Includi questa persona nelle statistiche" : "Escludi questa persona dalle statistiche"}
            </Riga>
          </div>
        </>
      )}
      {qui === "perche" && (
        <>
          {Object.entries(p.linkReasons).map(([coppia, motivi]) => {
            const [a = "", b = ""] = coppia.split("|");
            return (
              <Blocco
                key={coppia}
                minore
                titolo={
                  <>
                    {comeSiChiama(a)} e {comeSiChiama(b)}
                  </>
                }
              >
                <ul className="motivi">
                  {motivi.map((r) => (
                    <li key={r} className="a-capo">
                      {r}
                    </li>
                  ))}
                </ul>
              </Blocco>
            );
          })}
          <div className="due-bottoni">
            <Bottone icona={Copy} onClick={() => void copia(perche(), "Copiato")}>
              Copia
            </Bottone>
            <Bottone
              icona={Download}
              onClick={() => {
                const url = URL.createObjectURL(new Blob([perche()], { type: "text/plain" }));
                Object.assign(document.createElement("a"), {
                  href: url,
                  download: `perche-${p.profileIds[0]}.txt`,
                }).click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
              }}
            >
              Scarica
            </Bottone>
          </div>
        </>
      )}
      {qui === "tecnici" && <Tecnici p={p} dati={dati} />}
      {cambia && <ModificaDispositivo id={cambia} onChiudi={() => setCambia(null)} />}
      {unisce && <Unisci p={p} onChiudi={() => setUnisce(false)} />}
    </Foglio>
  );
}
function Tecnici({ p, dati }: { p: Persona; dati: DatiPersona }) {
  const {
    persone: { profili },
  } = useDati();
  const Voci = ({ voci }: { voci: [string, unknown][] }) => (
    <dl className="voci">
      {voci.map(([n, v]) => (
        <div key={n}>
          <dt>{n}</dt>
          <dd>{v ? String(v) : VUOTO}</dd>
        </div>
      ))}
    </dl>
  );
  const segnali = dati.hardwareSignals.map((s) =>
    s.startsWith(INIZIO_DISPOSITIVO)
      ? `${dispositivoDi(s.slice(INIZIO_DISPOSITIVO.length)) || "Dispositivo non riconosciuto"}: ${s.slice(INIZIO_DISPOSITIVO.length)}`
      : s,
  );
  return (
    <div className="tecnici">
      <div className="blocchi">
        <section>
          <h4>Quando</h4>
          <Voci
            voci={[
              ["Prima volta", dataPiena(dati.oldest)],
              ["Ultima volta", dataPiena(dati.newest)],
            ]}
          />
        </section>
        {segnali.length > 0 && (
          <section>
            <h4>Dispositivi</h4>
            <ul>
              {segnali.map((s) => (
                <li key={s} className="a-capo">
                  {s}
                </li>
              ))}
            </ul>
          </section>
        )}
        {dati.ipAddresses.length + dati.netHints.length > 0 && (
          <section>
            <h4>Rete</h4>
            <Voci
              voci={[
                ["Indirizzi IP", dati.ipAddresses.join(", ")],
                ["Altri segnali", dati.netHints.join(", ")],
              ]}
            />
          </section>
        )}
        {dati.automationSignals.length + dati.permissionsList.length + dati.storageInfo.length > 0 && (
          <section>
            <h4>Browser</h4>
            <ul>
              {[...dati.automationSignals, ...dati.permissionsList, ...dati.storageInfo].map((s) => (
                <li key={s} className="a-capo">
                  {s}
                </li>
              ))}
            </ul>
          </section>
        )}
        {p.profileIds.map((id) => {
          const f = p.compFootprints[id];
          const voci = f
            ? (
                [
                  ["Sessione", f.clientMark],
                  ["Schermo", f.screen],
                  ["GPU", f.gpu],
                  ["Core del processore", f.cores],
                  ["Impronta grafica", f.canvas],
                  ["Impronta audio", f.audio],
                  ["Impronta del layout", f.rects],
                  ["Impronta di calcolo", f.math],
                  ["Impronta completa", f.seed],
                ] as [string, unknown][]
              ).filter(([, x]) => x && /[^-\s]/.test(String(x)))
            : [];
          return voci.length ? (
            <section key={id}>
              <h4 className="a-capo">{profili[id]?.name || id}</h4>
              <Voci voci={voci} />
            </section>
          ) : null;
        })}
      </div>
    </div>
  );
}
function ModificaDispositivo({ id, onChiudi }: { id: string; onChiudi: () => void }) {
  const {
    persone: { profili },
    recenti,
  } = useDati();
  const { avvisa } = useStrumenti();
  const p = profili[id];
  const [t, setT] = useState({
    nome: p?.name ?? "",
    alias: p?.possibleAliases?.join(", ") ?? "",
    instagram: (p?.customInstagrams ?? (p?.instagram ? [p.instagram] : [])).join(", "),
  });
  const [salvo, setSalvo] = useState(false);
  return (
    <Domanda titolo="Chi è?" dice="Il nome compare accanto a tutti i suoi messaggi." onChiudi={onChiudi}>
      <form
        className="modulo"
        onSubmit={(e) => {
          e.preventDefault();
          setSalvo(true);
          scrivi.salvaProfilo(id, t, profili, recenti).then(
            () => {
              avvisa("Salvato", "ok");
              onChiudi();
            },
            (x) => {
              console.error("Persona non salvata", x);
              setSalvo(false);
              avvisa("Impossibile salvare. Riprova.", "error");
            },
          );
        }}
      >
        <Campo
          autoFocus
          nome="Nome"
          valore={t.nome}
          onCambia={(nome) => setT({ ...t, nome })}
          placeholder="Ragazzo coi capelli ricci"
        />
        <Campo
          nome="Potrebbe essere"
          valore={t.alias}
          onCambia={(alias) => setT({ ...t, alias })}
          placeholder="Mario Rossi, Luigi Bianchi"
          aiuto="Nomi non ancora sicuri, separati da virgola."
        />
        <Campo
          nome="Instagram"
          valore={t.instagram}
          onCambia={(instagram) => setT({ ...t, instagram })}
          placeholder="mario.rossi, luigi99"
          autoCapitalize="none"
          autoCorrect="off"
          aiuto="Nomi utente separati da virgola, senza @."
        />
        <footer>
          <Bottone tipo="nudo" onClick={onChiudi}>
            Annulla
          </Bottone>
          <Bottone invia tipo="pieno" occupato={salvo}>
            Salva
          </Bottone>
        </footer>
      </form>
    </Domanda>
  );
}
function Unisci({ p, onChiudi }: { p: Persona; onChiudi: () => void }) {
  const {
    persone: { persone, profili },
  } = useDati();
  const { avvisa } = useStrumenti();
  const [cerca, setCerca] = useState("");
  const [presi, setPresi] = useState<string[]>([]);
  const q = cerca.trim().toLowerCase().replace(/^@/, "");
  const lista = persone.filter(
    (x) => x.id !== p.id && (!q || [x.name, ...x.instagrams, ...x.profileIds].join(" ").toLowerCase().includes(q)),
  );
  const vai = async () => {
    const altre = persone.filter((x) => presi.includes(x.id));
    try {
      const come = await scrivi.unisci(p, altre, profili);
      avvisa(
        `${quanti(altre.length, "persona unita", "persone unite")} a «${nomeDi(p)}»`,
        "ok",
        { label: "Annulla", run: () => void come().catch(() => avvisa("Impossibile annullare. Riprova.", "error")) },
        "persone",
      );
      onChiudi();
    } catch (e) {
      console.error("Unione non riuscita", e);
      avvisa("Impossibile unire le persone. Riprova.", "error");
    }
  };
  return (
    <Domanda
      titolo={`Unisci altre persone a «${nomeDi(p)}»`}
      dice="Le persone scelte prendono questo nome."
      onChiudi={onChiudi}
      piede={
        <>
          <Bottone tipo="nudo" onClick={onChiudi}>
            Annulla
          </Bottone>
          <Bottone tipo="pieno" icona={Merge} disabled={!presi.length} onClick={() => void vai()}>
            {presi.length ? `Unisci ${quanti(presi.length, "persona", "persone")}` : "Unisci"}
          </Bottone>
        </>
      }
    >
      <Cerca valore={cerca} onCambia={setCerca} testo="Cerca un nome o @instagram" />
      <div className="da-scegliere">
        {lista.slice(0, 50).map((x) => (
          <Riga
            key={x.id}
            role="checkbox"
            aria-checked={presi.includes(x.id)}
            davanti={<Faccia nome={conNome(x) ? x.name : null} chiave={x.profileIds[0]!} />}
            dopo={<i aria-hidden />}
            onClick={() => setPresi((l) => (l.includes(x.id) ? l.filter((k) => k !== x.id) : [...l, x.id]))}
          >
            <b className="una-riga">{nomeDi(x)}</b>
            <small className="una-riga">
              {x.instagrams[0] ? `@${x.instagrams[0]}, ` : ""}
              {quanti(x.msgCount, "messaggio", "messaggi")}
            </small>
          </Riga>
        ))}
        {!lista.length && <p>Nessuna persona trovata.</p>}
        {lista.length > 50 && <p>Altre {lista.length - 50} non sono in elenco. Cercale per nome.</p>}
      </div>
    </Domanda>
  );
}
