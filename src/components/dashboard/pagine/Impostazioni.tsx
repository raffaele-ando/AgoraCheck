/*
 * Impostazioni: l'indice, e una cosa per volta.
 *
 * Erano cinque riquadri su due colonne che non c'entravano l'uno con l'altro:
 * per toccarne uno si leggevano tutti. Ora si vede cosa c'e', raggruppato per
 * cio' che riguarda, e si apre quello che serve. Sul telefono come nelle
 * Impostazioni del telefono: elenco, poi sezione, e Indietro.
 */
import AppSettings, { type SezioneImpostazioni } from "../AppSettings";
import { useAperto } from "../pezzi/ListaDettaglio";
import { PAGINE } from "../pezzi/parole";
import { SOLO_ICONA } from "../pezzi/stili";
import { TestataPagina, TitoloPagina } from "../pezzi/Titoli";
import { useMedia } from "../pezzi/useMedia";
import { IcFreccia, IcImmagine, IcLink, IcMessaggi, IcPersone, IcQuando, IcStatistiche } from "../../ui/AcIcons";
import CosaSiConta from "./CosaSiConta";

type Voce = SezioneImpostazioni | "conteggi";
const GRUPPI: { nome: string; voci: { id: Voce; nome: string; dice: string; Icona: React.ComponentType<{ className?: string }> }[] }[] = [
  {
    nome: "Bacheca",
    voci: [
      { id: "loghi", nome: "Loghi", dice: "Il logo di ogni zona, e la sua grandezza", Icona: IcImmagine },
      { id: "eventi", nome: "Eventi", dice: "I riquadri degli eventi in bacheca", Icona: IcQuando },
      { id: "whatsapp", nome: "Gruppi WhatsApp", dice: "Il gruppo di ogni zona", Icona: IcMessaggi },
    ],
  },
  { nome: "Instagram", voci: [{ id: "link", nome: "Etichetta del link", dice: "Il testo dell'adesivo nelle storie", Icona: IcLink }] },
  {
    nome: "Dashboard",
    voci: [
      { id: "conteggi", nome: "Cosa si conta", dice: "Quali visite entrano nelle statistiche", Icona: IcStatistiche },
      { id: "accessi", nome: "Accessi", dice: "Chi può leggere i messaggi", Icona: IcPersone },
    ],
  },
];
const VOCI = GRUPPI.flatMap((g) => g.voci);

export default function Impostazioni({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const largo = useMedia("(min-width: 768px)");
  const { aperto, apri, chiudi } = useAperto("settings", largo);
  const qui = VOCI.find((v) => v.id === aperto) ?? (largo ? VOCI[0] : null);

  const indice = (
    <nav aria-label="Sezioni delle impostazioni" className="space-y-6">
      {GRUPPI.map((g) => (
        <div key={g.nome}>
          <h2 className="mb-1 px-3 max-md:px-0 text-[12px] font-semibold text-gray-600 dark:text-gray-400">{g.nome}</h2>
          <ul className="max-md:divide-y divide-gray-200 dark:divide-gray-700 max-md:border-y border-gray-200 dark:border-gray-700">
            {g.voci.map(({ id, nome, dice, Icona }) => (
              <li key={id}>
                <button
                  type="button"
                  onClick={() => apri(id)}
                  aria-current={qui?.id === id ? "true" : undefined}
                  className={`w-full flex items-center gap-3 text-left rounded-lg max-md:rounded-none px-3 max-md:px-0 max-md:py-3 md:min-h-10 pointer-coarse:min-h-11 ${
                    qui?.id === id ? "bg-gray-200/70 dark:bg-gray-700 text-gray-900 dark:text-gray-100" : "text-gray-800 dark:text-gray-200 md:hover:bg-gray-200/40 dark:md:hover:bg-gray-800"
                  }`}
                >
                  <Icona className="w-5 h-5 md:w-4 md:h-4 shrink-0 text-gray-600 dark:text-gray-400" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] md:text-[13px] font-semibold">{nome}</span>
                    <span className="md:hidden block text-[13px] text-gray-600 dark:text-gray-400">{dice}</span>
                  </span>
                  <IcFreccia className="md:hidden w-4 h-4 shrink-0 text-gray-600 dark:text-gray-400" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
  // Restano montate tutte: passando dall'una all'altra non si perde cio' che
  // non e' ancora salvato.
  const contenuto = (
    <div className={qui ? "" : "hidden"}>
      {largo && qui && (
        <div className="mb-5">
          <h2 className="text-[19px] leading-7 font-bold text-gray-900 dark:text-gray-100">{qui.nome}</h2>
        </div>
      )}
      {qui?.id === "eventi" && <p className="-mt-4 max-md:mt-0 mb-4 text-[13px] text-gray-600 dark:text-gray-400">{qui.dice}.</p>}
      <div className={qui?.id === "conteggi" ? "" : "hidden"}>
        <CosaSiConta />
      </div>
      <AppSettings isSuperAdmin={isSuperAdmin} solo={(qui && qui.id !== "conteggi" ? qui.id : "nessuna") as SezioneImpostazioni | "nessuna"} />
    </div>
  );

  if (!largo)
    return (
      <section aria-label={PAGINE.settings}>
        {qui ? (
          <div className="mb-4 flex items-center gap-1 -ml-3">
            <button type="button" onClick={chiudi} aria-label="Torna alle impostazioni" className={SOLO_ICONA}>
              <IcFreccia className="w-5 h-5 rotate-180" />
            </button>
            <TitoloPagina className="min-w-0">{qui.nome}</TitoloPagina>
          </div>
        ) : (
          <>
            <TestataPagina titolo={PAGINE.settings} />
            {indice}
          </>
        )}
        {contenuto}
      </section>
    );
  return (
    <section aria-label={PAGINE.settings}>
      <TestataPagina titolo={PAGINE.settings} />
      <div className="grid grid-cols-[208px_minmax(0,1fr)] lg:grid-cols-[240px_minmax(0,1fr)] gap-8 lg:gap-12 items-start">
        <div className="sticky top-20 -ml-3">{indice}</div>
        <div className="max-w-3xl">{contenuto}</div>
      </div>
    </section>
  );
}
