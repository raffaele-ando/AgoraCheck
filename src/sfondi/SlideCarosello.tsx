/*
 * Le slide del carosello: a sinistra le POSIZIONI, a destra i MESSAGGI.
 *
 * Sono due cose diverse e si comportano in modo diverso. Lo sfondo appartiene
 * alla posizione, perche' ha gia' stampato «1/20», «2/20»: non si muove mai.
 * Il messaggio invece si sposta: prima si sceglie l'aggancio piu' forte per la
 * copertina, poi si mette in ordine il resto.
 *
 * Prima erano due elenchi lontani e il legame fra i due stava nella testa di
 * chi guardava; e l'ordine, a parte la copertina, era quello di arrivo.
 *
 * Le due colonne restano allineate perche' ogni riga ha la stessa altezza
 * (`RIGA`): i messaggi scorrono davanti a sfondi fermi.
 */
import { useEffect, useState } from "react";
import { Reorder, useDragControls } from "motion/react";
import { IcApri, IcCarica, IcChiudi, IcDove, IcElimina, IcManiglia, IcQuando } from "./Icone";

const RIGA = "h-[156px] sm:h-[112px]";
const LIMITE = 20;

interface Messaggio {
  id: string;
  lookingFor?: string;
  when?: string;
  where?: string;
}

interface SlideCaroselloProps {
  messaggi: Messaggio[];
  sfondi: (string | null)[];
  /** Quante posizioni mostrare. */
  posizioni: number;
  selezionata: number;
  onSeleziona: (posizione: number) => void;
  onCarica: (posizione: number) => (e: React.ChangeEvent<HTMLInputElement>) => void;
  onTogliSfondo: (posizione: number) => void;
  /** Il nuovo ordine, chi si e' mosso e dove e' finito. Falso se non e' riuscito. */
  onRiordina: (ids: string[], mosso: string, posizione: number) => Promise<boolean>;
  onRimuovi: (id: string) => void;
}

export default function SlideCarosello(p: SlideCaroselloProps) {
  const veri = p.messaggi.map((m) => m.id);
  // L'ordine mentre si trascina; torna a quello vero appena arriva dal database.
  const [bozza, setBozza] = useState<string[] | null>(null);
  const chiave = veri.join("|");
  useEffect(() => setBozza(null), [chiave]);
  const ordine = bozza && bozza.length === veri.length ? bozza : veri;
  const perId = new Map(p.messaggi.map((m) => [m.id, m]));

  const conferma = async (nuovo: string[], mosso: string) => {
    if (nuovo.join("|") === chiave) return setBozza(null);
    setBozza(nuovo);
    if (!(await p.onRiordina(nuovo, mosso, nuovo.indexOf(mosso)))) setBozza(null);
  };
  const sposta = (id: string, a: number) => {
    const senza = ordine.filter((x) => x !== id);
    senza.splice(Math.max(0, Math.min(a, senza.length)), 0, id);
    conferma(senza, id);
  };

  return (
    <div className="grid grid-cols-[80px_minmax(0,1fr)] sm:grid-cols-[96px_minmax(0,1fr)]">
      <ol aria-label="Sfondi, in ordine di posizione">
        {Array.from({ length: p.posizioni }, (_, i) => (
          <li key={i} className={`${RIGA} flex items-center`}>
            <Posizione
              n={i}
              sfondo={p.sfondi[i]}
              scelta={p.selezionata === i}
              onSeleziona={() => p.onSeleziona(i)}
              onCarica={p.onCarica(i)}
              onTogli={() => p.onTogliSfondo(i)}
            />
          </li>
        ))}
      </ol>

      <Reorder.Group axis="y" values={ordine} onReorder={setBozza} aria-label="Messaggi, in ordine di pubblicazione">
        {ordine.map((id, i) => {
          const m = perId.get(id);
          if (!m) return null;
          return (
            <Riga
              key={id}
              m={m}
              i={i}
              ultimo={ordine.length - 1}
              scelta={p.selezionata === i}
              onSeleziona={() => p.onSeleziona(Math.min(i, LIMITE - 1))}
              onSposta={(a) => sposta(id, a)}
              onInizio={() => setBozza(ordine)}
              onFine={() => conferma(ordine, id)}
              onRimuovi={() => p.onRimuovi(id)}
            />
          );
        })}
      </Reorder.Group>
    </div>
  );
}

/** Una posizione: il numero, lo sfondo, e come metterlo o toglierlo. */
function Posizione({
  n,
  sfondo,
  scelta,
  onSeleziona,
  onCarica,
  onTogli,
}: {
  n: number;
  sfondo: string | null | undefined;
  scelta: boolean;
  onSeleziona: () => void;
  onCarica: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onTogli: () => void;
}) {
  const cornice = `block w-[72px] h-[96px] rounded-lg overflow-hidden ${
    scelta ? "outline outline-2 outline-offset-2 outline-indigo-600" : ""
  }`;
  const numero = (
    <span className="absolute top-1 left-1 min-w-5 h-5 px-1 rounded-full bg-gray-900 text-white dark:bg-gray-100 dark:text-gray-900 text-nota font-semibold tabular-nums flex items-center justify-center pointer-events-none">
      {n + 1}
    </span>
  );
  if (!sfondo)
    return (
      <label
        className={`relative ${cornice} border border-dashed border-gray-400 dark:border-gray-500 bg-gray-50 dark:bg-gray-900 text-gray-700 dark:text-gray-300 cursor-pointer hover:border-indigo-600 focus-within:outline focus-within:outline-2 focus-within:outline-indigo-600`}
      >
        {numero}
        <span className="h-full pt-4 flex flex-col items-center justify-center gap-1 text-nota font-semibold">
          <IcCarica className="w-4 h-4" />
          Carica
        </span>
        <input
          type="file"
          accept="image/png, image/jpeg"
          className="sr-only"
          aria-label={`Carica lo sfondo ${n + 1}`}
          onChange={onCarica}
        />
      </label>
    );
  return (
    <div className="relative">
      <button onClick={onSeleziona} aria-label={`Mostra la slide ${n + 1}`} aria-pressed={scelta} className={cornice}>
        <img src={sfondo} alt="" className="w-full h-full object-cover" />
      </button>
      {numero}
      {/* Sempre in vista: compariva solo col mouse sopra, e su un telefono
          uno sfondo sbagliato non si toglieva piu'. */}
      <button
        onClick={onTogli}
        aria-label={`Togli lo sfondo ${n + 1}`}
        title="Togli lo sfondo"
        className="absolute -top-2 -right-2 after:absolute after:-inset-2 w-7 h-7 rounded-full border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:text-red-700 dark:hover:text-red-400 flex items-center justify-center shadow-sm"
      >
        <IcChiudi className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function Riga({
  m,
  i,
  ultimo,
  scelta,
  onSeleziona,
  onSposta,
  onInizio,
  onFine,
  onRimuovi,
}: {
  m: Messaggio;
  i: number;
  ultimo: number;
  scelta: boolean;
  onSeleziona: () => void;
  onSposta: (a: number) => void;
  onInizio: () => void;
  onFine: () => void;
  onRimuovi: () => void;
}) {
  const presa = useDragControls();
  const [trascino, setTrascino] = useState(false);
  const fuori = i >= LIMITE;
  const tasto =
    "shrink-0 w-11 max-[359px]:w-9 h-11 sm:w-9 sm:h-9 rounded-lg flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 disabled:opacity-30 disabled:pointer-events-none";
  return (
    <Reorder.Item
      value={m.id}
      dragListener={false}
      dragControls={presa}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onDragStart={() => {
        setTrascino(true);
        onInizio();
      }}
      onDrag={(e) => {
        // Vicino ai bordi la pagina scorre: con venti slide la prima
        // posizione e' spesso fuori dallo schermo.
        const y = (e as PointerEvent).clientY;
        if (y < 140) window.scrollBy(0, -14);
        else if (y > window.innerHeight - 120) window.scrollBy(0, 14);
      }}
      onDragEnd={() => {
        setTrascino(false);
        onFine();
      }}
      className={`${RIGA} relative py-1 ${trascino ? "z-20" : ""}`}
    >
      <div
        onClick={onSeleziona}
        className={`relative h-full rounded-xl px-0 max-[359px]:pl-2 sm:px-2 flex items-center gap-1 sm:gap-2 cursor-pointer ${
          trascino
            ? "bg-white dark:bg-gray-700 shadow-xl"
            : scelta
              ? "bg-indigo-50 dark:bg-indigo-900/40"
              : "hover:bg-gray-50 dark:hover:bg-gray-700/40"
        } ${fuori ? "opacity-60" : ""}`}
      >
        <button
          onPointerDown={(e) => presa.start(e)}
          onClick={(e) => e.stopPropagation()}
          aria-label="Trascina per spostare"
          title="Trascina per spostare"
          tabIndex={-1}
          className={`shrink-0 self-stretch w-6 max-[359px]:hidden sm:w-8 flex items-center justify-center touch-none rounded-lg text-gray-600 dark:text-gray-400 ${
            trascino ? "cursor-grabbing" : "cursor-grab"
          }`}
        >
          <IcManiglia className="w-5 h-5" />
        </button>

        <div className="min-w-0 flex-1 h-full flex flex-col sm:flex-row sm:items-center justify-center gap-1 sm:gap-4">
          <div className="min-w-0 flex-1 pr-11 sm:pr-0 flex flex-col justify-center">
            <p
              className="text-[13px] leading-snug font-semibold text-gray-900 dark:text-gray-100 line-clamp-3"
              title={m.lookingFor}
            >
              {m.lookingFor}
            </p>
            {(m.when || m.where) && (
              <p className="mt-1 flex gap-3 min-w-0 text-[12px] text-gray-600 dark:text-gray-400">
                {m.when && (
                  <span className="min-w-0 flex items-center gap-1">
                    <IcQuando className="w-4 h-4 shrink-0" />
                    <span className="truncate">{m.when}</span>
                  </span>
                )}
                {m.where && (
                  <span className="min-w-0 flex items-center gap-1">
                    <IcDove className="w-4 h-4 shrink-0" />
                    <span className="truncate">{m.where}</span>
                  </span>
                )}
              </p>
            )}
          </div>

          <div className="shrink-0 flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
            {i === 0 ? (
              <span className="px-3 h-6 mr-1 rounded-full bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 text-nota font-semibold inline-flex items-center">
                Copertina
              </span>
            ) : (
              <button
                onClick={() => onSposta(0)}
                aria-label="Usa come copertina"
                className="h-11 sm:h-9 px-2 sm:px-3 mr-1 rounded-lg border border-gray-200 bg-white dark:bg-gray-800 text-[13px] font-semibold text-gray-700 dark:text-gray-300 whitespace-nowrap max-[359px]:whitespace-normal max-[359px]:w-[68px] max-[359px]:text-[12px] leading-tight"
              >
                <span className="max-sm:hidden">Usa come copertina</span>
                <span className="sm:hidden">In copertina</span>
              </button>
            )}
            <button
              onClick={() => onSposta(i - 1)}
              disabled={i === 0}
              aria-label="Sposta su"
              title="Sposta su"
              className={tasto}
            >
              <IcApri className="w-4 h-4 rotate-180" />
            </button>
            <button
              onClick={() => onSposta(i + 1)}
              disabled={i === ultimo}
              aria-label="Sposta giù"
              title="Sposta giù"
              className={tasto}
            >
              <IcApri className="w-4 h-4" />
            </button>
            <button
              onClick={onRimuovi}
              aria-label="Togli dal post"
              title="Togli dal post"
              className={`${tasto} max-sm:absolute max-sm:top-1 max-sm:right-0 sm:ml-3 hover:text-red-700 dark:hover:text-red-400`}
            >
              <IcElimina className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </Reorder.Item>
  );
}
