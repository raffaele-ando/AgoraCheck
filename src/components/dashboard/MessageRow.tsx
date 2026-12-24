/*
 * Una riga della lista messaggi.
 *
 * Vive in un file suo per una ragione pratica: cosi' si puo' renderizzare
 * da sola, con dati finti e senza Firebase, e fotografarla per confrontarla
 * col disegno. Finche' stava dentro le 5000 righe della pagina, dietro il
 * controllo d'accesso, l'unico modo di vederla era chiedere a qualcun altro
 * di aprirla — ed e' cosi' che si finisce a "riprodurre a memoria" un
 * disegno che si ha sottomano.
 */
import { useCopia } from "./pezzi/strumenti";
import DatiTecnici from "./pezzi/DatiTecnici";
import Fatti from "./pezzi/Fatti";
import { dataBreve, nomeZona, NON_IDENTIFICATO, quanti, TIPI } from "./pezzi/parole";
import { LOCATIONS } from "../../data/locations";
import {
  IcAlias,
  IcArchivia,
  IcCarosello,
  IcElimina,
  IcInstagram,
  IcProfilo,
  IcStoria,
  IcApri,
  IcImpronta,
} from "../ui/AcIcons";

export interface MessageRowProps {
  msg: any;
  isSelected: boolean;
  /** La riga che ha il fuoco da tastiera: J e K la spostano. */
  isFocused?: boolean;
  isSelectMode: boolean;
  /** Apre la riga, o la richiude se era gia' aperta. */
  onToggleAperta: () => void;
  isSuperAdmin: boolean;
  displayName: string;
  profileId: string;
  profileColor: string;
  msgMacro: any;
  profiles: Record<string, any>;
  macroProfiles: any[];
  editingMessageId: string | null;
  locationInputCity: string;
  locationInputArea: string;
  resolutionInput: string;
  toggleSelection: (id: string) => void;
  setViewingMacroId: (id: string | null) => void;
  setEditingProfileId: (id: string | null) => void;
  setEditingMessageId: (id: string | null) => void;
  setLocationInputCity: (v: string) => void;
  setLocationInputArea: (v: string) => void;
  setResolutionInput: (v: string) => void;
  saveMessageLocation: (id: string) => void;
  saveMessageResolution: (id: string) => void;
  handleUngroupDevice: (id: string) => void;
  handleDeleteMessage: (id: string) => void;
  toggleArchiveStatus: (id: string, current: boolean) => void;
  setExportingMessage: (m: any) => void;
  toggleCarousel: (m: any) => void;
  getProfileInstagrams: (pid: string) => { tags: string[] };
  parseAdvancedInfo: (m: any) => any;
  getProfileInitials: (name?: string) => string | null;
}

/** I dati avanzati, o niente: uno salvato male non deve rompere la riga. */
const leggiAvanzati = (msg: any, leggi: (m: any) => any) => {
  try {
    return msg.advancedInfo ? leggi(msg) : null;
  } catch (e) {
    console.warn("Dati tecnici illeggibili", msg.id, e);
    return null;
  }
};

export default function MessageRow(props: MessageRowProps) {
  const {
    msg,
    isSelected,
  isFocused = false,
    isSelectMode,
    onToggleAperta,
    isSuperAdmin,
    displayName,
    profileId,
    profileColor,
    msgMacro,
    profiles,
    macroProfiles,
    editingMessageId,
    locationInputCity,
    locationInputArea,
    resolutionInput,
    toggleSelection,
    setViewingMacroId,
    setEditingProfileId,
    setEditingMessageId,
    setLocationInputCity,
    setLocationInputArea,
    setResolutionInput,
    saveMessageLocation,
    saveMessageResolution,
    handleUngroupDevice,
    handleDeleteMessage,
    toggleArchiveStatus,
    setExportingMessage,
    toggleCarousel,
    getProfileInstagrams,
    parseAdvancedInfo,
    getProfileInitials,
  } = props;

  /*
   * La riga e' CHIUSA finche' non la si apre.
   *
   * Misurata sulla dashboard vera, una riga era alta in media 238 pixel
   * (da 174 a 367): su uno schermo da 1080 ne entravano quattro. Per
   * decidere se un messaggio va archiviato bastano il nome, il testo e la
   * data: il resto serve solo su quello che stai guardando davvero.
   *
   * Si apre toccandola (o con J/K), e non piu' al passaggio del mouse. Il
   * mouse non esiste sul telefono, quindi li' una riga non si apriva
   * affatto e Archivia non si raggiungeva; e su schermo largo la lista
   * cambiava altezza sotto il puntatore a ogni riga attraversata. Il
   * passaggio del mouse accende i comandi, che hanno gia' il loro posto.
   */
  const copia = useCopia();
  // Mentre si sceglie le righe restano corte: servono a scorrere e a
  // spuntare, e aperte tutte insieme ne entravano due per schermo.
  const aperta = isFocused && !isSelectMode;
  const soloDaAperta = aperta ? "ac-entra" : "hidden";
  const accesi = aperta
    ? ""
    : "opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto focus-visible:opacity-100";

  return (
    <article
      key={msg.id}
      id={`ac-msg-${msg.id}`}
      className={`relative isolate group flex gap-3 py-4 sm:py-5 cursor-pointer before:absolute before:-z-10 before:inset-y-0 before:-inset-x-4 md:before:-left-8 md:before:-right-4 ${
        isSelected
          ? "before:bg-indigo-50 dark:before:bg-indigo-900/40"
          : aperta && !isSelectMode
            ? "before:bg-white dark:before:bg-gray-800"
            : "hover:before:bg-white/60 dark:hover:before:bg-gray-800/60"
      }`}
      onClick={(e) => {
        if (isSelectMode) return toggleSelection(msg.id);
        // Un comando dentro la riga e' un comando, non un tocco sulla riga:
        // aprendo «Dettagli tecnici» la riga si richiudeva.
        if ((e.target as HTMLElement).closest("a, button, input, select, textarea, label, details")) return;
        // Chi sta selezionando del testo non sta aprendo la riga.
        if (window.getSelection()?.toString()) return;
        onToggleAperta();
      }}
    >
      {/* La casella sta nel margine della pagina, non in una colonna sua:
          quella colonna, vuota quasi sempre, spingeva nome e testo 32 pixel
          a destra di tutto il resto. Sul telefono il margine non basta, e
          compare in riga solo mentre si sceglie. */}
      <div
        className={`${isSelectMode ? "flex" : "hidden md:flex"} shrink-0 items-center h-8 md:absolute md:-left-6`}
        onClick={(e) => e.stopPropagation()}
      >
        <input
          type="checkbox"
          checked={isSelected}
          onChange={() => toggleSelection(msg.id)}
          aria-label={`Seleziona il messaggio di ${displayName}`}
          className={
            isSelected || isSelectMode
              ? ""
              : "opacity-0 group-hover:opacity-100 focus:opacity-100"
          }
        />
      </div>

      {/* Il cerchio del profilo, lo stesso delle schede Profili. Porta
          addosso il pallino del non letto. */}
      <div className="relative shrink-0">
      {!msg.isArchived && (
        <span
          className="absolute top-0 right-0 z-10 w-2 h-2 rounded-full bg-indigo-600 ring-2 ring-gray-50 dark:ring-gray-900"
          title="Nuovo"
        />
      )}
      {isSuperAdmin ? (
        <button
          onClick={(e) => {
            e.stopPropagation();
            if (isSelectMode) return;
            const target = macroProfiles.find((m) =>
              m.profileIds.includes(profileId),
            );
            if (target) setViewingMacroId(target.id);
            else setEditingProfileId(profileId);
          }}
          title="Apri il profilo"
          className="relative after:absolute after:-inset-1.5 md:after:hidden shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-white text-nota font-semibold hover:opacity-85 transition-opacity"
          style={{ backgroundColor: profileColor }}
        >
          {getProfileInitials(displayName) ?? (
            <IcProfilo className="w-4 h-4" />
          )}
        </button>
      ) : (
        <div className="shrink-0 w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-600 flex items-center justify-center text-white">
          <IcProfilo className="w-4 h-4" />
        </div>
      )}
      </div>

      {/* La colonna del contenuto si ferma a 74 caratteri. Prima era
          flex-1 e basta: si stirava fino al bordo (891px), il testo andava
          a capo a un centinaio di caratteri — oltre il limite di
          leggibilita' — e fra l'ultima pastiglia e i comandi restava una
          fascia morta di circa 257 pixel su OGNI riga. */}
      <div className="min-w-0 flex-1 max-w-[74ch]">
        <div className="flex items-baseline gap-2 mb-1">
          <span
            className={`text-[13px] font-bold truncate ${
              displayName === NON_IDENTIFICATO
                ? "text-gray-600 dark:text-gray-400"
                : "text-gray-900 dark:text-gray-100"
            }`}
          >
            {isSuperAdmin ? displayName : NON_IDENTIFICATO}
          </span>
          {msg.profileGroupId && !isSelectMode && isSuperAdmin && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleUngroupDevice(msg.id);
              }}
              className="text-nota font-semibold text-gray-600 dark:text-gray-400 hover:text-red-600 hover:underline shrink-0"
            >
              Rimuovi dal gruppo
            </button>
          )}
          {(msg.type === "sondaggio" ||
            msg.type === "ricerca" ||
            ((!msg.type || msg.type === "spotted") && !msg.when && !msg.where)) && (
      <span className="text-nota font-semibold text-gray-600 dark:text-gray-400 shrink-0">
              {msg.type === "sondaggio" ? TIPI.sondaggio : TIPI.ricerca}
            </span>
          )}
          <span className="ml-auto text-[12px] tabular-nums text-gray-600 dark:text-gray-400 shrink-0">
            {dataBreve(msg.createdAt)}
          </span>
        </div>
      {/* Core Content */}
      <div className={aperta ? "mb-4" : ""}>
        <p
          // Raggiungibile e apribile anche da tastiera.
          role="button"
          tabIndex={0}
          aria-expanded={isSelectMode ? undefined : aperta}
          onKeyDown={(e) => {
            if (e.key !== "Enter" && e.key !== " ") return;
            e.preventDefault();
            e.stopPropagation();
            if (isSelectMode) toggleSelection(msg.id);
            else onToggleAperta();
          }}
          className={`text-gray-900 dark:text-gray-100 whitespace-pre-wrap break-words text-[15px] leading-relaxed max-w-[62ch] ${
            aperta ? "" : "line-clamp-2"
          }`}
        >

          {msg.lookingFor}
        </p>
        {msg.type === "sondaggio" && msg.pollOptions && msg.pollOptions.length > 0 && (
          <div className={`mt-4 space-y-2 ${soloDaAperta}`}>
             {msg.pollOptions.map((opt: string, i: number) => (
               <div key={i} className="px-4 py-3 bg-gray-50 dark:bg-gray-800/80 rounded-xl border border-gray-200 dark:border-gray-700 text-[13px] md:text-[15px] text-gray-700 dark:text-gray-200 flex items-center gap-3 shadow-sm">
                  <div className="w-6 h-6 rounded-full bg-purple-100 dark:bg-purple-900/60 text-purple-600 dark:text-purple-400 flex items-center justify-center font-semibold text-[12px] shrink-0">{i + 1}</div>
                  <span className="break-words min-w-0">{opt}</span>
               </div>
             ))}
          </div>
        )}
      </div>
      
      <div className={`space-y-2 mb-2 ${soloDaAperta}`}>

        <Fatti m={msg} />

        <div className="flex flex-wrap items-center gap-x-2 gap-y-3 md:gap-y-2">
        {/* Instagram: la pastiglia col gradiente dice gia' da se' di che
            piattaforma si tratta, quindi non serve ne' un'intestazione
            "INSTAGRAM ASSOCIATI" ne' un riquadro attorno. Il segno sta
            dentro la pastiglia, dove porta significato. */}
        {(isSuperAdmin
          ? msgMacro
            ? msgMacro.instagrams
            : getProfileInstagrams(profileId).tags
          : msg.instagram
            ? [msg.instagram]
            : []
        ).map((tag: string) => (
          <a
            key={tag}
            href={`https://instagram.com/${tag}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="relative after:absolute after:inset-x-0 after:-inset-y-2 md:after:hidden inline-flex items-center gap-1 h-8 md:h-7 px-2 rounded-lg text-[12px] font-semibold bg-purple-50 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-700 max-w-full break-words"
          >
            <IcInstagram className="w-4 h-4 shrink-0" />@{tag}
          </a>
        ))}
        {isSuperAdmin &&
                          profiles[profileId]?.possibleAliases &&
                          profiles[profileId].possibleAliases!.length > 0 && (
                            <span
                              className="inline-flex items-center gap-2 h-8 md:h-7 px-2 rounded-lg text-[12px] font-semibold bg-amber-50 dark:bg-amber-900/30 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                              title={profiles[profileId].possibleAliases!.join(" · ")}
                            >
                              <IcAlias className="w-4 h-4" />
                              {quanti(profiles[profileId].possibleAliases!.length, "possibile alias", "possibili alias")}
                            </span>
                          )}
                        {/* Location / Zone Edit Section */}
        <div
          className={
            editingMessageId === `loc-${msg.id}`
              ? "basis-full p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
              : "flex flex-wrap items-center gap-2"
          }
        >
          <div className="flex items-center">
            {!isSelectMode && editingMessageId !== `loc-${msg.id}` && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingMessageId(`loc-${msg.id}`);
                  setLocationInputCity(msg.city || "");
                  setLocationInputArea(msg.area || "");
                }}
                className="relative after:absolute after:inset-x-0 after:-inset-y-2 md:after:hidden text-nota font-semibold min-h-8 md:min-h-7 px-2 rounded-lg text-gray-600 dark:text-gray-400 hover:text-indigo-700 dark:hover:text-indigo-300 hover:bg-indigo-50 dark:hover:bg-indigo-900/40 border border-dashed border-gray-300 dark:border-gray-600"
              >
                {(msg.city || msg.area) ? "Cambia zona" : "Aggiungi zona"}
              </button>
            )}
          </div>
          {editingMessageId === `loc-${msg.id}` ? (
            <div onClick={(e) => e.stopPropagation()}>
              <div className="space-y-2">
                <select
                  aria-label="Città"
                  value={locationInputCity}
                  onChange={(e) => {
                    setLocationInputCity(e.target.value);
                    setLocationInputArea("");
                  }}
                  className="w-full text-[12px] p-2 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                >
                  <option value="">Nessuna città</option>
                  {Object.keys(LOCATIONS).map((c: string) => (
                    <option key={c} value={c}>{nomeZona(c)}</option>
                  ))}
                </select>
                {locationInputCity && LOCATIONS[locationInputCity] && (
                  <select
                    aria-label="Zona"
                    value={locationInputArea}
                    onChange={(e) => setLocationInputArea(e.target.value)}
                    className="w-full text-[12px] p-2 rounded-xl border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
                  >
                    <option value="">Nessuna zona</option>
                    {LOCATIONS[locationInputCity].map((a: string) => (
                      <option key={a} value={a}>{a === locationInputCity ? "Tutta la città" : nomeZona(a)}</option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex justify-end gap-2 mt-3">
                <button
                  onClick={() => setEditingMessageId(null)}
                  className="h-11 md:h-9 px-4 rounded-lg text-[13px] font-semibold border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700"
                >
                  Annulla
                </button>
                <button
                  onClick={() => saveMessageLocation(msg.id)}
                  className="h-11 md:h-9 px-4 rounded-lg text-[13px] font-semibold bg-indigo-600 hover:bg-indigo-700 text-su-accento"
                >
                  Salva
                </button>
              </div>
            </div>
          ) : null}
        </div>
        {/* Resolution Section */}
        <div
          className={
            editingMessageId === msg.id
              ? "basis-full p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-900"
              : "flex flex-wrap items-center gap-2"
          }
        >

          <div className="flex items-center">
            {!isSelectMode && editingMessageId !== msg.id && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setEditingMessageId(msg.id);
                  setResolutionInput(msg.resolution || "");
                }}
                className={`relative after:absolute after:inset-x-0 after:-inset-y-2 md:after:hidden text-left text-nota font-semibold min-h-8 md:min-h-7 px-2 rounded-lg transition-colors ${msg.resolution ? "bg-emerald-50 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800" : "text-gray-600 dark:text-gray-400 border border-dashed border-gray-300 dark:border-gray-600 hover:text-emerald-700 hover:border-emerald-300"}`}
              >

                {msg.resolution
                  ? `Esito: ${msg.resolution.length > 34 ? msg.resolution.slice(0, 34) + "…" : msg.resolution}`
                  : "Aggiungi esito"}
              </button>
            )}
          </div>
          {editingMessageId === msg.id ? (
            <div
              onClick={(e) => e.stopPropagation()}
            >

              <textarea
                autoFocus
                value={resolutionInput}
                onChange={(e) =>
                  setResolutionInput(e.target.value)
                }
                aria-label="Esito"
                placeholder="Com'è finita? Per esempio: si sono trovati"
                className="w-full p-3 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-500 rounded-xl outline-none focus:border-indigo-500 text-[13px] transition-colors resize-none text-gray-800 dark:text-gray-200"
                rows={2}
              />
              <div className="flex justify-end gap-2 mt-2">

                <button
                  onClick={() => setEditingMessageId(null)}
         className="h-11 md:h-9 px-4 border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 text-[13px] font-semibold rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                >

                  Annulla
                </button>
                <button
                  onClick={() => saveMessageResolution(msg.id)}
         className="h-11 md:h-9 px-4 bg-indigo-600 text-su-accento text-[13px] font-semibold rounded-lg hover:bg-indigo-700 transition-colors"
                >

                  Salva
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
      <div className="mt-3 flex lg:hidden items-center gap-2">
        {!isSelectMode && (
          <>
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleArchiveStatus(msg.id, !!msg.isArchived);
              }}
              className="flex-1 sm:flex-none sm:min-w-[180px] h-11 px-4 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-su-accento"
            >
              <IcArchivia className="w-4 h-4" />
              {msg.isArchived ? "Ripristina" : "Archivia"}
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setExportingMessage(msg);
              }}
              aria-label="Scarica storia"
              className="w-11 h-11 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300"
            >
              <IcStoria className="w-4 h-4" />
            </button>
            {isSuperAdmin && (
              <button
                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCarousel(msg);
                                }}
                aria-label={msg.isValidatedForCarousel ? "Rimuovi dal carosello" : "Aggiungi al carosello"}
                aria-pressed={!!msg.isValidatedForCarousel}
                className={`w-11 h-11 rounded-lg border flex items-center justify-center ${
                  msg.isValidatedForCarousel
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/40 dark:border-emerald-700 dark:text-emerald-300"
                    : "border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300"
                }`}
              >
                <IcCarosello className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleDeleteMessage(msg.id);
              }}
              aria-label="Elimina messaggio"
              className="w-11 h-11 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 flex items-center justify-center text-red-700 dark:text-red-400"
            >
              <IcElimina className="w-4 h-4" />
            </button>
          </>
        )}
      </div>
        </div>
      {/* Telemetry Details */}
      {isSuperAdmin && (
        <details className={`group border-t border-gray-100 dark:border-gray-700 mt-2 pt-1 cursor-pointer outline-none ${soloDaAperta}`}>

          <summary className="flex items-center justify-between min-h-11 md:min-h-9 text-[12px] font-semibold text-gray-600 dark:text-gray-400 outline-none hover:text-gray-700 dark:hover:text-gray-300 transition-colors list-none [&::-webkit-details-marker]:hidden">

            <div className="flex items-center gap-2">

              <IcImpronta className="w-4 h-4 text-gray-600 dark:text-gray-400" />
              Dati tecnici
            </div>
            <div className="flex items-center gap-2">

              <IcApri className="w-4 h-4 group-open:rotate-180 transition-transform" />
            </div>
          </summary>
          <div className="pt-4 pb-1 space-y-4 opacity-0 group-open:opacity-100 transition-opacity duration-150">
            <button
              onClick={(e) => {
                e.stopPropagation();
                copia(msg.id, "Identificativo copiato");
              }}
              className="text-[12px] font-mono text-gray-600 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300"
              title="Copia l'identificativo del messaggio"
            >
              Codice {msg.id}
            </button>

            <DatiTecnici msg={msg} avanzati={leggiAvanzati(msg, parseAdvancedInfo)} />
        </div>
      </details>
      )}
      </div>

      {/* I comandi stanno sul bordo destro, sempre nello stesso punto: quelli
          spenti occupano gia' il loro posto, cosi' passare il mouse non ne
          sposta nessuno. Da spenti non si toccano: su un tablet, dove il
          mouse non c'e', un dito prenderebbe Elimina senza vederlo. Archivia e' l'ultimo perche' e' il gesto che si
          ripete, e il bordo e' il bersaglio piu' facile; Elimina, che e'
          irreversibile, sta all'altro capo e dietro un divisore. Da chiusa la
          riga ha solo la parola: venti cornici uguali in colonna si vedevano
          prima dei messaggi. La cornice arriva col mouse, l'arancio con la
          riga aperta. */}
      {!isSelectMode && (
        <div className="hidden lg:flex shrink-0 items-start gap-2 ml-auto">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleDeleteMessage(msg.id);
            }}
            title="Elimina messaggio"
            aria-label="Elimina messaggio"
            className={`w-9 h-9 rounded-lg flex items-center justify-center text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/30 ${accesi}`}
          >
            <IcElimina className="w-4 h-4" />
          </button>
          <span aria-hidden="true" className={`w-px h-5 mt-2 bg-gray-200 dark:bg-gray-700 ${accesi}`} />
          <button
            onClick={(e) => {
              e.stopPropagation();
              setExportingMessage(msg);
            }}
            title="Scarica storia"
            aria-label="Scarica storia"
            className={`w-9 h-9 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 flex items-center justify-center text-gray-600 dark:text-gray-300 hover:border-gray-300 ${accesi}`}
          >
            <IcStoria className="w-4 h-4" />
          </button>
          {isSuperAdmin && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleCarousel(msg);
              }}
              title={
                msg.isValidatedForCarousel
                  ? "Rimuovi dal carosello"
                  : "Aggiungi al carosello"
              }
              aria-label={msg.isValidatedForCarousel ? "Rimuovi dal carosello" : "Aggiungi al carosello"}
              aria-pressed={!!msg.isValidatedForCarousel}
              className={`w-9 h-9 rounded-lg border flex items-center justify-center ${accesi} ${
                msg.isValidatedForCarousel
                  ? "border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300"
                  : "border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:border-gray-300"
              }`}
            >
              <IcCarosello className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleArchiveStatus(msg.id, !!msg.isArchived);
            }}
            title={msg.isArchived ? "Ripristina fra i nuovi" : "Archivia"}
            className={`w-[112px] h-9 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-2 border ${
              aperta
                ? "bg-indigo-600 hover:bg-indigo-700 border-transparent text-su-accento"
                : "border-transparent text-gray-700 dark:text-gray-300 group-hover:bg-white dark:group-hover:bg-gray-800 group-hover:border-gray-300 dark:group-hover:border-gray-600 focus-visible:bg-white"
            }`}
          >
            <IcArchivia className="w-4 h-4" />
            {msg.isArchived ? "Ripristina" : "Archivia"}
          </button>
        </div>
      )}
    </article>
  );
}
