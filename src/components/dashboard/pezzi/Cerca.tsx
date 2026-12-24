/* La casella di ricerca, uguale dove si cerca. */
import { forwardRef } from "react";
import { IcCerca, IcChiudi } from "../../ui/AcIcons";
import { CASELLA } from "./stili";

const Cerca = forwardRef<HTMLInputElement, { valore: string; onCambia: (v: string) => void; testo: string }>(function Cerca({ valore, onCambia, testo }, ref) {
  return (
    <div className="relative flex-1">
      <IcCerca className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-600 dark:text-gray-400 pointer-events-none" />
      <input
        ref={ref}
        type="search"
        value={valore}
        onChange={(e) => onCambia(e.target.value)}
        placeholder={testo}
        aria-label={testo}
        className={`${CASELLA} w-full pl-9 [&::-webkit-search-cancel-button]:hidden ${valore ? "pr-11" : ""}`}
      />
      {valore && (
        <button type="button" onClick={() => onCambia("")} aria-label="Cancella la ricerca" className="absolute right-0 top-0 w-11 h-11 md:h-10 pointer-coarse:h-11 flex items-center justify-center text-gray-600 dark:text-gray-400">
          <IcChiudi className="w-4 h-4" />
        </button>
      )}
    </div>
  );
});
export default Cerca;
