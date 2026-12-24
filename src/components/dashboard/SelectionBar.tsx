/*
 * La barra che compare quando ci sono elementi selezionati.
 *
 * Prima la selezione trasformava l'INTESTAZIONE in un pannello indaco e,
 * nel farlo, nascondeva le barre dei filtri. Ma "Tutti (86)" continua ad
 * agire sui messaggi FILTRATI, e a valle c'e' l'eliminazione, che e'
 * irreversibile: sapere quale filtro e' attivo mentre si sceglie "tutti"
 * fa parte della difesa. Qui la barra sta in basso, i filtri restano
 * visibili, e il filtro attivo e' ripetuto accanto al conteggio.
 */
export interface SelectionBarProps {
  count: number;
  totalFiltered: number;
  filterSummary?: string | null;
  isArchivedView: boolean;
  onSelectPage: () => void;
  onSelectAll: () => void;
  onClear: () => void;
  onCancel: () => void;
  onArchive: () => void;
  onGroup?: () => void;
  onDelete: () => void;
}

export default function SelectionBar({
  count,
  totalFiltered,
  filterSummary,
  isArchivedView,
  onSelectPage,
  onSelectAll,
  onClear,
  onCancel,
  onArchive,
  onGroup,
  onDelete,
}: SelectionBarProps) {
  return (
    <div className="fixed bottom-0 inset-x-0 z-50 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 shadow-[0_-8px_24px_-12px_rgba(0,0,0,0.18)]">
      <div className="max-w-[1664px] mx-auto px-4 md:px-8 py-2 sm:py-3 flex items-center gap-x-3 max-[359px]:gap-x-2 sm:gap-x-4 gap-y-0 sm:gap-y-2 flex-wrap">
        <span className="text-[15px] font-bold tabular-nums text-gray-900 dark:text-gray-100">
          {count}
        </span>
        <span className="max-[359px]:sr-only text-[13px] font-semibold text-gray-600 dark:text-gray-300">
          {count === 1 ? "selezionato" : "selezionati"}
        </span>

        {/* Solo se c'e' davvero un filtro: «di 64 filtrati» lo diceva sempre. */}
        {filterSummary && (
          <span className="hidden sm:inline text-[12px] text-gray-600 dark:text-gray-400 border-l border-gray-200 dark:border-gray-600 pl-3">
            di {totalFiltered} ·{" "}
            <span className="font-semibold text-gray-600 dark:text-gray-300">{filterSummary}</span>
          </span>
        )}

        <button onClick={onSelectPage} className="min-h-11 md:min-h-0 text-[13px] font-semibold text-indigo-700 dark:text-indigo-400 hover:underline">
          <span className="max-sm:sr-only">Questa </span>
          <span className="max-sm:first-letter:uppercase inline-block">pagina</span>
        </button>
        <button onClick={onSelectAll} className="min-h-11 md:min-h-0 text-[13px] font-semibold text-indigo-700 dark:text-indigo-400 hover:underline">
          Tutti ({totalFiltered})
        </button>
        <button onClick={onClear} className="min-h-11 md:min-h-0 text-[13px] font-semibold text-gray-600 dark:text-gray-400 hover:underline">
          Nessuno
        </button>
        <button onClick={onCancel} className="min-h-11 md:min-h-0 text-[13px] font-semibold text-gray-600 dark:text-gray-400 hover:underline">
          Esci
        </button>

        <div className="w-full sm:w-auto sm:ml-auto flex items-center gap-2 [&>button]:flex-1 sm:[&>button]:flex-none [&>button]:whitespace-nowrap [&>button]:px-2 sm:[&>button]:px-4">
          <button
            onClick={onArchive}
            disabled={count === 0}
            className="h-11 md:h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-su-accento text-[13px] font-semibold disabled:opacity-40"
          >
            {isArchivedView ? "Ripristina" : "Archivia"} {count || ""}
          </button>
          {onGroup && (
            <button
              onClick={onGroup}
              disabled={count < 2}
              className="h-11 md:h-9 px-4 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-[13px] font-semibold text-gray-700 dark:text-gray-300 disabled:opacity-40"
            >
              Raggruppa
            </button>
          )}
          <div className="hidden sm:block w-px h-6 bg-gray-200 dark:bg-gray-600 mx-1" />
          <button
            onClick={onDelete}
            disabled={count === 0}
            className="h-11 md:h-9 px-4 rounded-lg border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 bg-white dark:bg-gray-800 text-[13px] font-semibold hover:bg-red-50 dark:hover:bg-red-900/30 disabled:opacity-40"
          >
            Elimina {count || ""}
          </button>
        </div>
      </div>
    </div>
  );
}
