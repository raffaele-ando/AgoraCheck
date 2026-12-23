/*
 * Lo Studio: si scrive a sinistra, si guarda a destra, si scarica.
 *
 * E' una scheda della dashboard come le altre, non una pagina a se':
 * l'intestazione, il fondo e i margini li mette il guscio che la
 * contiene, e qui dentro c'e' solo il contenuto. Averla fuori voleva
 * dire tenere in piedi una seconda intestazione che doveva restare
 * uguale alla prima a mano.
 *
 * Tre regole che vengono da quello che non funzionava nei pannelli
 * esistenti:
 *
 * 1. L'anteprima e il file sono lo STESSO componente (`Tela`) a due
 *    ingrandimenti. Non c'e' un disegno per lo schermo e uno per la
 *    cattura, quindi non possono divergere.
 * 2. L'anteprima sta ferma mentre si scrive (`sticky`): scendendo nel
 *    modulo, nei pannelli vecchi usciva dallo schermo proprio mentre si
 *    regolava cio' che modificava.
 * 3. Il nodo da esportare vive fuori schermo a 1080, sempre montato. Non
 *    si costruisce al momento del clic: costruirlo li' vuol dire
 *    catturarlo prima che le immagini siano caricate, ed e' la ragione
 *    classica dei PNG con i buchi.
 *
 * L'aspetto non e' inventato qui: sono i mattoni gia' in uso altrove —
 * l'intestazione alta 54, il titolo da 26 nero, le schede bianche con
 * bordo e ombra leggera, le taglie 11/12/13. La prima versione l'avevo
 * scritta con classi decise sul momento, e si vedeva: una pagina con le
 * sue regole in mezzo a otto che ne seguivano un'altra.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import "../../studio/caratteri.css";
import Tela from "../../studio/Tela";
import Maschera, { CampoSingolo } from "../../studio/Maschera";
import { MODELLI } from "../../studio/modelli";
import { useSalvaDopo, useStrumenti } from "./pezzi/strumenti";
import { FORMATI, type Modello, type Valori } from "../../studio/tipi";
import { catturaSicura, nomeFile, scarica } from "../../studio/esporta";
import { IcAggiungi, IcAttesa, IcElimina, IcScarica, IcSelezione } from "../ui/AcIcons";

/* I mattoni del sistema, scritti una volta sola invece che a ogni riga. */
const SCHEDA =
  "bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm";
const TITOLETTO =
  "text-[13px] font-semibold text-gray-600 dark:text-gray-400";
const BOTTONE_PIENO =
  "min-h-11 md:min-h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-su-accento text-[13px] font-semibold disabled:opacity-50 disabled:cursor-not-allowed";
const BOTTONE_VUOTO =
  "min-h-11 md:min-h-9 px-4 rounded-lg border border-gray-200 dark:border-gray-600 text-[13px] font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors disabled:opacity-50";

/** I valori che cambiano a ogni scheda. */
/**
 * Come si chiama una scheda nell'elenco.
 *
 * Il suo contenuto, non il suo numero. Un carosello arriva a venti
 * spotted: una fila di venti bottoni numerati dice dove sei ma non cosa
 * c'e' dentro, e per ritrovare quello da correggere li devi aprire a uno
 * a uno. Il primo campo di testo pieno e' quasi sempre la cosa che lo
 * distingue.
 */
function etichettaScheda(m: Modello, v: Valori): string {
  const testi = m.campi.filter(
    (c) => c.ambito !== "progetto" && (c.tipo === "testo" || c.tipo === "paragrafo"),
  );
  // Il campo piu' lungo scritto e' quello che identifica la scheda: in uno
  // spotted e' il messaggio, non la data.
  let migliore = "";
  for (const c of testi) {
    const s = String(v[c.id] ?? "").trim();
    if (s.length > migliore.length) migliore = s;
  }
  return migliore.replace(/\s+/g, " ");
}

function valoriScheda(m: Modello): Valori {
  const v: Valori = {};
  for (const c of m.campi)
    if (c.ambito !== "progetto" && c.predefinito !== undefined) v[c.id] = c.predefinito;
  return v;
}

/** I valori che valgono per tutto il progetto, scritti una volta sola. */
function valoriProgetto(m: Modello): Valori {
  const v: Valori = {};
  for (const c of m.campi)
    if (c.ambito === "progetto" && c.predefinito !== undefined) v[c.id] = c.predefinito;
  return v;
}

/** Un carosello di Instagram porta al massimo venti immagini, e la barra venti segni. */
const MASSIMO_SCHEDE = 20;

/*
 * Le bozze: una per modello, in questo browser.
 *
 * Cambiare modello per dare un'occhiata, o ricaricare la pagina, cancellava
 * venti spotted gia' scritti. Le immagini si tengono finche' c'e' posto: se
 * non ci stanno si salva il testo, che e' la parte che costa rifare.
 */
interface Bozza { variante: string; schede: Valori[]; progetto: Valori }
interface Bozze { modello: string; bozze: Record<string, Bozza> }
const CHIAVE_BOZZE = "ac-studio-bozze";
const leggiBozze = (): Bozze => {
  try {
    const b = JSON.parse(localStorage.getItem(CHIAVE_BOZZE) || "null");
    if (b?.bozze) return b;
  } catch { /* archiviazione bloccata: si riparte da capo */ }
  return { modello: MODELLI[0].id, bozze: {} };
};
const scriviBozze = (b: Bozze) => {
  const senzaImmagini = (v: Valori): Valori =>
    Object.fromEntries(Object.entries(v).filter(([, x]) => !(typeof x === "string" && x.startsWith("data:"))));
  try {
    localStorage.setItem(CHIAVE_BOZZE, JSON.stringify(b));
  } catch {
    try {
      const leggere = Object.fromEntries(
        Object.entries(b.bozze).map(([k, x]) => [
          k,
          { ...x, schede: x.schede.map(senzaImmagini), progetto: senzaImmagini(x.progetto) },
        ]),
      );
      localStorage.setItem(CHIAVE_BOZZE, JSON.stringify({ ...b, bozze: leggere }));
    } catch { /* niente bozze: il resto funziona */ }
  }
};
const daBozza = (m: Modello, b?: Bozza): Bozza => ({
  variante: m.varianti?.some((v) => v.id === b?.variante) ? b!.variante : m.varianti?.[0]?.id ?? "",
  schede: b?.schede?.length ? b.schede.map((x) => ({ ...valoriScheda(m), ...x })) : [valoriScheda(m)],
  progetto: { ...valoriProgetto(m), ...b?.progetto },
});

export default function StudioPanel() {
  const { avvisa } = useStrumenti();
  const bozzeRef = useRef<Bozze>(null as unknown as Bozze);
  bozzeRef.current ??= leggiBozze();
  const [modello, setModello] = useState<Modello>(
    () => MODELLI.find((m) => m.id === bozzeRef.current.modello) ?? MODELLI[0],
  );
  const [iniziale] = useState(() => daBozza(modello, bozzeRef.current.bozze[modello.id]));
  const [variante, setVariante] = useState<string>(iniziale.variante);
  const [schede, setSchede] = useState<Valori[]>(iniziale.schede);
  const [progetto, setProgetto] = useState<Valori>(iniziale.progetto);
  const [attiva, setAttiva] = useState(0);
  const [riquadri, setRiquadri] = useState(false);
  const [lavoro, setLavoro] = useState<string>("");
  /** I campi che non entrano nel loro riquadro, per la scheda aperta. */
  const [stretti, setStretti] = useState<string[]>([]);
  const segnala = useCallback((campo: string, entra: boolean) => {
    setStretti((s) => (entra ? (s.includes(campo) ? s.filter((x) => x !== campo) : s) : s.includes(campo) ? s : [...s, campo]));
  }, []);

  const fmt = FORMATI[modello.formato] ?? FORMATI.storia;
  // La tela riceve un insieme solo: i valori del progetto stanno sotto,
  // quelli della scheda sopra. Cosi' il modello non deve sapere da dove
  // arriva ciascun valore — dichiara l'ambito e basta.
  const valoriDi = (i: number): Valori => ({ ...progetto, ...(schede[i] ?? {}) });
  const valori = valoriDi(attiva);
  const campiProgetto = modello.campi.filter((c) => c.ambito === "progetto");
  const campiScheda = modello.campi.filter((c) => c.ambito !== "progetto");

  // Il nodo a piena risoluzione, uno per scheda, fuori schermo.
  const nodi = useRef<(HTMLDivElement | null)[]>([]);

  const cambiaModello = (id: string) => {
    const m = MODELLI.find((x) => x.id === id);
    if (!m) return;
    const b = daBozza(m, bozzeRef.current.bozze[m.id]);
    setModello(m);
    setVariante(b.variante);
    setSchede(b.schede);
    setProgetto(b.progetto);
    setAttiva(0);
    setStretti([]);
  };

  const salvaBozza = useSalvaDopo<Bozze>((b) => scriviBozze(b));
  useEffect(() => {
    const b = { modello: modello.id, bozze: { ...bozzeRef.current.bozze, [modello.id]: { variante, schede, progetto } } };
    bozzeRef.current = b;
    salvaBozza(b, "bozze");
  }, [modello, variante, schede, progetto, salvaBozza]);

  const scritto = schede.length > 1 || schede.some((v) => campiScheda.some((c) => c.tipo !== "colore" && v[c.id] && v[c.id] !== c.predefinito));
  const ricomincia = () => {
    const prima = { schede, attiva };
    setSchede([valoriScheda(modello)]);
    setAttiva(0);
    avvisa("Bozza svuotata", "ok", {
      label: "Annulla",
      run: () => {
        if (bozzeRef.current.modello !== modello.id) {
          bozzeRef.current.bozze[modello.id] = { ...bozzeRef.current.bozze[modello.id], schede: prima.schede };
          scriviBozze(bozzeRef.current);
          return;
        }
        setSchede(prima.schede);
        setAttiva(prima.attiva);
      },
    });
  };

  const cambia = (campo: string, v: string | number | boolean) =>
    setSchede((s) => s.map((x, i) => (i === attiva ? { ...x, [campo]: v } : x)));

  const cambiaProgetto = (campo: string, v: string | number | boolean) =>
    setProgetto((p) => ({ ...p, [campo]: v }));

  const aggiungiScheda = () => {
    if (schede.length >= MASSIMO_SCHEDE) return;
    setSchede((s) => [...s, valoriScheda(modello)]);
    setAttiva(schede.length);
  };

  const togliScheda = (i: number) => {
    if (schede.length === 1) return;
    setSchede((s) => s.filter((_, k) => k !== i));
    setAttiva((a) => (a >= i && a > 0 ? a - 1 : a));
    const tolta = schede[i];
    if (!etichettaScheda(modello, tolta)) return;
    const id = modello.id;
    avvisa(`Scheda ${i + 1} tolta`, "ok", {
      label: "Annulla",
      run: () => {
        const rimetti = (s: Valori[]) => [...s.slice(0, i), tolta, ...s.slice(i)];
        if (bozzeRef.current.modello !== id) {
          const b = bozzeRef.current.bozze[id];
          if (b) b.schede = rimetti(b.schede);
          scriviBozze(bozzeRef.current);
          return;
        }
        setSchede(rimetti);
        setAttiva(i);
      },
    });
  };

  const esporta = async (tutte: boolean) => {
    const indici = tutte ? schede.map((_, i) => i) : [attiva];
    for (const i of indici) {
      const nodo = nodi.current[i];
      if (!nodo) continue;
      setLavoro(tutte ? `Scheda ${i + 1} di ${indici.length}…` : "Preparo il file…");
      try {
        const png = await catturaSicura(nodo, modello);
        scarica(png, nomeFile(modello, modello.multiplo ? i : undefined));
      } catch (e) {
        console.error("esportazione fallita", e);
        // Il messaggio stava DENTRO al pulsante, che restava spento per
        // sempre: per riprovare bisognava ricaricare la pagina.
        setLavoro("");
        avvisa("Non sono riuscito a creare il file. Riprova.", "error");
        return;
      }
    }
    setLavoro("");
    avvisa(indici.length === 1 ? "Immagine scaricata" : `${indici.length} immagini scaricate`, "ok");
  };

  // Una storia e un quadrato non possono avere la stessa larghezza, o la
  // storia esce dallo schermo in altezza.
  // Sul telefono l'anteprima sta appiccicata in alto accanto ai tasti,
  // quindi dev'essere piccola: presa tutta la larghezza mangerebbe meta'
  // schermo e non resterebbe spazio per scrivere.
  const [finestra, setFinestra] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const f = () => setFinestra({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  const [stretto, setStretto] = useState(() => {
    try { return window.innerWidth < 768; } catch { return false; }
  });
  useEffect(() => {
    const m = window.matchMedia("(max-width: 767px)");
    const f = () => setStretto(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  const largaAnteprima = useMemo(() => {
    const alto = fmt.altezza / fmt.larghezza > 1.5;
    if (stretto) return alto ? 112 : 140;
    // Su schermo largo l'anteprima e' il lavoro, non una figurina: prende
    // tutta l'altezza che resta sotto l'intestazione, coi suoi tasti.
    const altezza = Math.min(Math.max(finestra.h - 345, 400), 720);
    const larga = Math.round((altezza * fmt.larghezza) / fmt.altezza);
    return Math.min(larga, finestra.w < 1024 ? 330 : 460);
  }, [fmt, stretto, finestra]);

  return (
    <div className="w-full text-left">

      <div>
        {/* Titolo di pagina come in Carosello e in Impostazioni: 26 nero,
            una riga sotto che dice cosa fa senza ripetere il titolo. */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-[26px] font-black tracking-tight text-gray-900 dark:text-gray-100">Studio</h1>
            <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-300">{modello.descrizione}</p>
          </div>
        </div>

        {/*
          Sul telefono l'anteprima sta SOPRA il modulo e resta in vista
          mentre si scrive (`order` e `sticky`). Prima stava sotto, e
          scrivendo non si vedeva il risultato: in un programma che serve
          a comporre un'immagine e' il difetto piu' grave possibile — si
          scriveva alla cieca e si scorreva in fondo a ogni parola.
          Su schermo largo ci stanno affiancate e l'ordine torna quello
          naturale, il modulo a sinistra.
        */}
        {/*
          Colonna flessibile sul telefono, griglia su schermo largo.
          Non e' un vezzo: dentro una griglia il riquadro appiccicato
          puo' scorrere solo dentro la propria riga, che e' alta quanto
          lui — quindi non si attacca affatto. In una colonna flessibile
          il riferimento e' tutta la colonna, ed e' alta quanto la
          pagina.
        */}
        <div className="flex flex-col md:grid md:grid-cols-[minmax(0,1fr)_auto] gap-4 lg:gap-6 md:items-start">
          <div className="min-w-0 space-y-4 order-2 md:order-1">
            {/* Il modello: una scheda sua, perche' e' la scelta che
                determina tutte le altre. Bottoni e non un menu a tendina —
                sono tre o quattro, e si vedono tutti in una volta. */}
            <div className={`${SCHEDA} p-4 md:p-6`}>
              {/*
                Sul telefono modello e variante sono due menu a tendina.
                A bottoni erano otto riquadri su cinque righe: trecento
                pixel spesi per due scelte che si fanno una volta e poi non
                si toccano piu', messe sopra i campi che invece si
                riempiono a ogni spotted. Su schermo largo restano bottoni,
                perche' li' lo spazio c'e' e vederli tutti aiuta.
              */}
              <div className="md:hidden space-y-4">
                <label className="block">
                  <span className={`${TITOLETTO} block mb-2`}>Modello</span>
                  <select
                    value={modello.id}
                    onChange={(e) => cambiaModello(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700/40 text-[13px] font-semibold text-gray-900 dark:text-gray-100"
                  >
                    {MODELLI.map((m) => (
                      <option key={m.id} value={m.id}>{m.nome}</option>
                    ))}
                  </select>
                </label>
                {modello.varianti && modello.varianti.length > 1 && (
                  <label className="block">
                    <span className={`${TITOLETTO} block mb-2`}>Variante</span>
                    <select
                      value={variante}
                      onChange={(e) => setVariante(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-700/40 text-[13px] font-semibold text-gray-900 dark:text-gray-100"
                    >
                      {modello.varianti.map((v) => (
                        <option key={v.id} value={v.id}>{v.nome}</option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
              <div className="hidden md:block">
              <h2 className={`${TITOLETTO} mb-2`}>Modello</h2>
              <div className="flex flex-wrap gap-2">
                {MODELLI.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => cambiaModello(m.id)}
                    aria-pressed={modello.id === m.id}
                    className={`h-9 px-3 rounded-lg text-[13px] font-semibold border transition-colors ${
                      modello.id === m.id
                        ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300"
                        : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                    }`}
                  >
                    {m.nome}
                  </button>
                ))}
              </div>

              </div>
              {/* Variante e ateneo si scelgono una volta: stanno su una riga,
                  cosi' il messaggio si scrive senza scorrere. */}
              <div className="mt-4 grid gap-4 lg:grid-cols-2 lg:items-end">
                {modello.varianti && modello.varianti.length > 1 && (
                  <div className="hidden md:block">
                    <h2 className={`${TITOLETTO} mb-2`}>Variante</h2>
                    <div className="flex flex-wrap gap-2">
                      {modello.varianti.map((v) => (
                        <button
                          key={v.id}
                          onClick={() => setVariante(v.id)}
                          aria-pressed={variante === v.id}
                          className={`h-9 px-3 rounded-lg text-[13px] font-semibold border transition-colors ${
                            variante === v.id
                              ? "border-indigo-600 bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300"
                              : "border-gray-200 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                          }`}
                        >
                          {v.nome}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                {campiProgetto.map((c) => (
                  <CampoSingolo key={c.id} campo={c} valori={progetto} onCambia={cambiaProgetto} />
                ))}
              </div>
            </div>

                        {/* Cio' che cambia a ogni scheda. */}
            <div className={`${SCHEDA} p-4 md:p-6`}>
              {/*
                L'elenco delle schede, con dentro cio' che contengono.
                In fila verticale e non a bottoni numerati: un carosello
                arriva a venti schede, e una fila di numeri dice dove sei
                ma non cosa c'e' dentro — quella da correggere la ritrovi
                solo aprendole a una a una.
              */}
              {modello.multiplo && (
                <div className="mb-4 pb-4 border-b border-gray-100 dark:border-gray-700">
                  <div className="flex items-center justify-between gap-3">
                  <h2 className={TITOLETTO}>
                    {schede.length === 1 ? "1 scheda" : `${schede.length} schede`}
                  </h2>
                  <button
                    onClick={aggiungiScheda}
                    disabled={schede.length >= MASSIMO_SCHEDE}
                    className="disabled:opacity-60 disabled:cursor-not-allowed shrink-0 min-h-11 md:min-h-9 px-3 rounded-lg border border-dashed border-gray-300 dark:border-gray-600 text-[13px] font-semibold text-gray-600 dark:text-gray-400 hover:border-indigo-400 hover:text-indigo-600 flex items-center justify-center gap-2 transition-colors"
                  >
                    <IcAggiungi className="w-4 h-4" />
                    {schede.length >= MASSIMO_SCHEDE ? "Venti schede: il massimo di Instagram" : "Aggiungi una scheda"}
                  </button>
                  </div>
                  {schede.length > 1 && (
                  <ol className="mt-3 space-y-1">
                    {schede.map((v, i) => {
                      const et = etichettaScheda(modello, { ...progetto, ...v });
                      return (
                        <li key={i} className="flex items-center gap-1">
                          <button
                            onClick={() => setAttiva(i)}
                            aria-current={attiva === i ? "true" : undefined}
                            className={`flex-1 min-w-0 text-left min-h-11 md:min-h-9 px-3 rounded-lg text-[13px] flex items-center gap-3 transition-colors ${
                              attiva === i
                                ? "bg-indigo-50 dark:bg-indigo-900/40 text-indigo-700 dark:text-indigo-300"
                                : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700"
                            }`}
                          >
                            <span className="tabular-nums font-bold shrink-0 w-5">{i + 1}</span>
                            <span className={`truncate ${et ? "font-semibold" : "text-gray-600 dark:text-gray-400"}`}>
                              {et || "vuota"}
                            </span>
                          </button>
                          {schede.length > 1 && (
                            <button
                              onClick={() => togliScheda(i)}
                              aria-label={`Togli la scheda ${i + 1}`}
                              className="shrink-0 w-11 h-11 md:w-9 md:h-9 rounded-lg flex items-center justify-center text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/30 transition-colors"
                            >
                              <IcElimina className="w-4 h-4" />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                  )}
                </div>
              )}
              <Maschera campi={campiScheda} valori={valori} onCambia={cambia} stretti={stretti} />
              {scritto && (
                <div className="mt-6 pt-4 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between gap-3 text-[12px] text-gray-600 dark:text-gray-400">
                  <span>Bozza salvata in questo browser</span>
                  <button onClick={ricomincia} className="min-h-11 md:min-h-9 px-3 rounded-lg text-[13px] font-semibold text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700">
                    Ricomincia
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="order-1 md:order-2 sticky top-14 md:top-20 z-20 justify-self-stretch md:justify-self-start -mx-4 md:mx-0 px-4 md:px-0 pt-2 pb-3 md:p-0 bg-gray-50/95 dark:bg-gray-900/95 backdrop-blur md:bg-transparent md:backdrop-blur-none">
            <div className={`${SCHEDA} p-3 md:p-4 flex md:block items-center md:items-stretch gap-3`}>
              <Tela modello={modello} valori={valori} variante={variante} larghezza={largaAnteprima} indice={attiva} mostraRiquadri={riquadri} onNonEntra={segnala} />
              {/* Sul telefono il tasto Scarica sta qui, accanto
                  all'anteprima: nella riga del titolo usciva dallo
                  schermo appena si cominciava a scrivere. */}
              <div className="md:hidden flex-1 min-w-0 flex flex-col gap-2">
                <button onClick={() => esporta(false)} disabled={!!lavoro} className={`${BOTTONE_PIENO} w-full flex items-center justify-center gap-2`}>
                  {lavoro ? <IcAttesa className="w-4 h-4 animate-spin" /> : <IcScarica className="w-4 h-4" />}
                  {lavoro || "Scarica"}
                </button>
                {modello.multiplo && schede.length > 1 && (
                  <button onClick={() => esporta(true)} disabled={!!lavoro} className={`${BOTTONE_VUOTO} w-full`}>
                    Tutte ({schede.length})
                  </button>
                )}
                <span className="text-nota tabular-nums text-gray-600 dark:text-gray-400">
                  {fmt.nome} · {fmt.larghezza}×{fmt.altezza}
                </span>
              </div>
              {/* I tasti stanno QUI e non nella riga del titolo: il
                  riquadro dell'anteprima e' appiccicato, la riga del
                  titolo no — e scorrendo per scrivere il tasto Scarica
                  usciva dallo schermo proprio mentre serviva. L'azione
                  sta con la cosa su cui agisce. */}
              <div className="hidden md:flex mt-3 gap-2">
                <button onClick={() => esporta(false)} disabled={!!lavoro} className={`${BOTTONE_PIENO} flex-1 flex items-center justify-center gap-2`}>
                  {lavoro ? <IcAttesa className="w-4 h-4 animate-spin" /> : <IcScarica className="w-4 h-4" />}
                  {lavoro || "Scarica"}
                </button>
                {modello.multiplo && schede.length > 1 && (
                  <button onClick={() => esporta(true)} disabled={!!lavoro} className={BOTTONE_VUOTO}>
                    Tutte ({schede.length})
                  </button>
                )}
              </div>
              <div className="hidden md:flex mt-3 items-center justify-between gap-4 text-nota">
                <span className="tabular-nums text-gray-600 dark:text-gray-400">
                  {fmt.nome} · {fmt.larghezza}×{fmt.altezza}
                </span>
                <button
                  onClick={() => setRiquadri((r) => !r)}
                  className="relative after:absolute after:-inset-y-3.5 after:inset-x-0 flex items-center gap-2 font-semibold text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 transition-colors"
                >
                  <IcSelezione className="w-4 h-4" />
                  {riquadri ? "Nascondi i riquadri" : "Mostra i riquadri"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/*
        I nodi veri da catturare: 1080 di larghezza, fuori dallo schermo.
        Non `display:none` — un nodo senza dimensioni farebbe misurare il
        testo adattivo su un'altezza di zero, e uscirebbe un file con le
        scritte rimpicciolite fino a sparire.
      */}
      <div aria-hidden style={{ position: "fixed", left: "-20000px", top: 0, pointerEvents: "none" }}>
        {schede.map((_, i) => (
          <Tela
            key={i}
            modello={modello}
            valori={valoriDi(i)}
            indice={i}
            variante={variante}
            larghezza={fmt.larghezza}
            tela={(n: HTMLDivElement | null) => {
              nodi.current[i] = n;
            }}
          />
        ))}
      </div>
    </div>
  );
}
