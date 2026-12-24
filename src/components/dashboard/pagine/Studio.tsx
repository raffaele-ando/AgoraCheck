/*
 * Studio: dai messaggi scelti al post pubblicato.
 *
 * Si apre sul lavoro in corso — un carosello per ateneo, gia' pieno — e non su
 * un elenco di strumenti. Sotto, cio' che si fa da zero; in fondo, i due
 * strumenti con gli sfondi caricati, che aspettano di essere finiti.
 */
import { useEffect, useMemo, useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "../../../firebase";
import "../../../studio/caratteri.css";
import Tela from "../../../studio/Tela";
import { MODELLI, modelloPerId } from "../../../studio/modelli";
import { FORMATI, type Modello, type Valori } from "../../../studio/tipi";
import { ateneoDi, caroselli, MASSIMO_SLIDE, statoDi, tipoDi } from "../../../flusso/messaggi";
import { valoriDi, type ConSlide } from "../../../flusso/slide";
import { readDocDataSafe } from "../../../utils/firestoreRead";
import LinkInstagram from "../pezzi/LinkInstagram";
import { nomeAteneo, PAGINE, quanti, STRUMENTI_STUDIO } from "../pezzi/parole";
import StatoVuoto from "../pezzi/StatoVuoto";
import { TestataPagina } from "../pezzi/Titoli";
import { IcFreccia } from "../../ui/AcIcons";
import CaroselloAteneo from "../studio/CaroselloAteneo";
import Libero, { modelliConBozza } from "../studio/Libero";
import StoriaMessaggio from "../studio/StoriaMessaggio";

export interface StudioProps {
  messaggi: ConSlide[];
  caricamento: boolean;
  chiSono: string;
  /** Dove si e' dentro lo Studio: vuoto, `carosello/POLIMI`, `storia/<id>`, `risultati/<id>`, `nuovo/<modello>`. */
  dove: string;
  onVai: (dove: string) => void;
  onMessaggi: (id?: string) => void;
  onStrumento: (quale: "carousel" | "story_template") => void;
  onCerca: (id: string) => void;
}

/** Il colore scelto per ogni ateneo: uguale su ogni dispositivo. */
function useVarianti() {
  const [v, setV] = useState<Record<string, string>>({});
  useEffect(() => {
    readDocDataSafe<{ varianti?: Record<string, string> }>(["settings", "studio"]).then((d) => d?.varianti && setV(d.varianti));
  }, []);
  const cambia = (chiave: string, variante: string) => {
    setV((x) => ({ ...x, [chiave]: variante }));
    setDoc(doc(db, "settings", "studio"), { varianti: { [chiave]: variante } }, { merge: true }).catch((e) => console.error("Colore non salvato", e));
  };
  return [v, cambia] as const;
}

/** Un modello con dentro qualcosa, per riconoscerlo dalla faccia. */
const esempio = (m: Modello): Valori =>
  Object.fromEntries(m.campi.map((c) => [c.id, c.predefinito ?? c.esempio ?? ""]).concat(m.id.includes("sondaggio") ? [["opzione1", "Bovisa"], ["opzione2", "Città Studi"], ["voti1", 38], ["voti2", 62]] : []));

export default function Studio(p: StudioProps) {
  const [varianti, setVariante] = useVarianti();
  const [cosa, ...resto] = p.dove.split("/");
  const quale = decodeURIComponent(resto.join("/"));
  const gruppi = useMemo(() => caroselli(p.messaggi), [p.messaggi]);
  const casa = () => p.onVai("");

  const gruppo = cosa === "carosello" ? gruppi.find((g) => (g.ateneo || "-") === quale) : undefined;
  const messaggio = cosa === "storia" || cosa === "risultati" ? p.messaggi.find((m) => m.id === quale) : undefined;
  const modello = cosa === "nuovo" ? modelloPerId(quale) : undefined;
  const perso = !!cosa && !p.caricamento && !gruppo && !messaggio && !modello;
  useEffect(() => {
    if (!perso) return;
    if (cosa === "storia" || cosa === "risultati") p.onCerca(quale);
    else casa();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [perso, cosa, quale]);

  if (gruppo)
    return (
      <CaroselloAteneo
        key={gruppo.ateneo}
        ateneo={gruppo.ateneo}
        slide={gruppo.slide}
        chiSono={p.chiSono}
        variante={varianti[gruppo.ateneo || "-"] ?? "crema"}
        onVariante={(v) => setVariante(gruppo.ateneo || "-", v)}
        onIndietro={casa}
        onMessaggi={() => p.onMessaggi()}
        onMessaggio={p.onMessaggi}
      />
    );
  if (messaggio) {
    const a = ateneoDi(messaggio) || "-";
    return (
      <StoriaMessaggio
        key={messaggio.id}
        m={messaggio}
        risultati={cosa === "risultati"}
        chiSono={p.chiSono}
        variante={varianti[a] ?? "crema"}
        onVariante={(v) => setVariante(a, v)}
        onIndietro={casa}
        onMessaggio={p.onMessaggi}
        onCambia={() => p.onVai(`${cosa === "risultati" ? "storia" : "risultati"}/${encodeURIComponent(messaggio.id)}`)}
      />
    );
  }
  if (modello) return <Libero key={modello.id} modello={modello} onIndietro={casa} />;

  const sondaggi = p.messaggi.filter((m) => statoDi(m) === "scelto" && tipoDi(m) === "sondaggio");
  return <Inizio {...p} gruppi={gruppi} sondaggi={sondaggi} varianti={varianti} />;
}

function Inizio({ gruppi, sondaggi, varianti, ...p }: StudioProps & { gruppi: { ateneo: string; slide: ConSlide[] }[]; sondaggi: ConSlide[]; varianti: Record<string, string> }) {
  const [bozze] = useState(() => modelliConBozza(MODELLI));
  const carosello = modelloPerId("spotted-carosello")!;
  const sondaggio = modelloPerId("sondaggio")!;
  const titolo = "text-[19px] leading-7 font-bold text-gray-900 dark:text-gray-100";
  return (
    <section aria-label={PAGINE.studio}>
      <TestataPagina titolo={PAGINE.studio}>
        <div className="ml-auto">
          <LinkInstagram zona={p.messaggi[0]} />
        </div>
      </TestataPagina>

      <h2 className={titolo}>Da pubblicare</h2>
      {p.caricamento ? (
        <div aria-hidden="true" className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="ac-skeleton h-[154px] rounded-xl" />
          ))}
        </div>
      ) : gruppi.length + sondaggi.length === 0 ? (
        <StatoVuoto className="mt-4" scena="messaggi" titolo="Niente da pubblicare" azione={{ testo: "Vai ai messaggi", onClick: () => p.onMessaggi() }}>
          Scegli dei messaggi: ogni ateneo ha il suo carosello, che si compila da solo.
        </StatoVuoto>
      ) : (
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {gruppi.map(({ ateneo, slide }) => {
            const pronte = slide.filter((m) => m.downloadedAt).length;
            const oltre = slide.length - MASSIMO_SLIDE;
            return (
              <Lavoro
                key={ateneo || "-"}
                nome={nomeAteneo(ateneo)}
                quanto={`Carosello, ${quanti(Math.min(slide.length, MASSIMO_SLIDE), "slide", "slide")}${oltre > 0 ? ` e ${oltre} per il prossimo` : ""}`}
                passo={
                  !ateneo
                    ? "Dì di che ateneo sono"
                    : pronte
                      ? `${pronte === slide.length ? "Scaricato" : `${quanti(pronte, "scaricata", "scaricate")}`}: da segnare pubblicato`
                      : "Da sistemare e scaricare"
                }
                pronto={pronte > 0}
                onApri={() => p.onVai(`carosello/${encodeURIComponent(ateneo || "-")}`)}
              >
                <Tela modello={carosello} valori={valoriDi(slide[0])} variante={varianti[ateneo || "-"] ?? "crema"} larghezza={90} indice={0} />
              </Lavoro>
            );
          })}
          {sondaggi.map((m) => (
            <Lavoro
              key={m.id}
              nome={m.lookingFor ?? "Sondaggio"}
              quanto={`Sondaggio, ${nomeAteneo(ateneoDi(m))}`}
              passo={m.downloadedAt ? "Scaricato: da segnare pubblicato" : "Da sistemare e scaricare"}
              pronto={!!m.downloadedAt}
              onApri={() => p.onVai(`storia/${encodeURIComponent(m.id)}`)}
            >
              <Tela modello={sondaggio} valori={valoriDi(m)} variante={varianti[ateneoDi(m) || "-"] ?? "crema"} larghezza={68} />
            </Lavoro>
          ))}
        </ul>
      )}

      <h2 className={`${titolo} mt-12`}>Da zero</h2>
      <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-400">
        Per una storia da un messaggio, apri il messaggio e tocca «Crea storia».
      </p>
      <ul className="mt-4 grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-x-4 gap-y-6">
        {MODELLI.map((m) => {
          const f = FORMATI[m.formato];
          return (
            <li key={m.id}>
              <button type="button" onClick={() => p.onVai(`nuovo/${m.id}`)} className="group w-full h-full flex flex-col text-left">
                <span aria-hidden="true" className="h-[176px] w-full rounded-lg bg-gray-200/50 dark:bg-gray-800 group-hover:bg-gray-200 dark:group-hover:bg-gray-700 flex items-center justify-center">
                  <span className="rounded overflow-hidden shadow-md">
                    <Tela modello={m} valori={esempio(m)} variante={m.varianti?.[0]?.id} larghezza={Math.round((152 * f.larghezza) / f.altezza)} />
                  </span>
                </span>
                <span className="mt-2 text-[13px] leading-snug font-semibold text-gray-900 dark:text-gray-100 group-hover:underline">{m.nome}</span>
                {bozze.has(m.id) && <span className="text-[12px] text-gray-600 dark:text-gray-400">Bozza da finire</span>}
              </button>
            </li>
          );
        })}
      </ul>

      <h2 className={`${titolo} mt-12`}>Archivio</h2>
      <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-400">Gli strumenti coi tuoi sfondi, da finire.</p>
      <ul className="mt-2 max-w-xl divide-y divide-gray-200 dark:divide-gray-700">
        {(["carousel", "story_template"] as const).map((t) => (
          <li key={t}>
            <button type="button" onClick={() => p.onStrumento(t)} className="w-full min-h-12 flex items-center justify-between gap-4 text-left text-[13px] font-semibold text-gray-800 dark:text-gray-200 hover:underline">
              {STRUMENTI_STUDIO[t]}
              <IcFreccia className="w-4 h-4 shrink-0 text-gray-600 dark:text-gray-400" />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Una cosa da pubblicare: che faccia ha, a che punto e', e qual e' il passo dopo. */
function Lavoro({ nome, quanto, passo, pronto, onApri, children }: { nome: string; quanto: string; passo: string; pronto: boolean; onApri: () => void; children: React.ReactNode }) {
  return (
    <li>
      <button type="button" onClick={onApri} className="w-full h-full flex gap-4 p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 hover:border-gray-400 dark:hover:border-gray-500 text-left">
        <span aria-hidden="true" className="shrink-0 self-start rounded overflow-hidden border border-gray-200 dark:border-gray-700">
          {children}
        </span>
        <span className="min-w-0 flex-1 flex flex-col">
          <span className="text-[19px] leading-snug font-bold text-gray-900 dark:text-gray-100 line-clamp-3 break-words">{nome}</span>
          <span className="mt-1 text-[13px] text-gray-600 dark:text-gray-400">{quanto}</span>
          <span className={`mt-auto pt-3 text-[13px] font-semibold ${pronto ? "text-indigo-700 dark:text-indigo-400" : "text-gray-800 dark:text-gray-200"}`}>{passo}</span>
        </span>
      </button>
    </li>
  );
}
