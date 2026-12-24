/*
 * L'ateneo, in un gesto solo: prima erano due tendine (citta', poi zona) e un
 * pulsante Salva. La citta' si ricava dall'ateneo.
 */
import { LOCATIONS, formatCity } from "../../../data/locations";
import { nomeAteneo, nomeZona } from "./parole";
import Finestra from "./Finestra";
import { BORDATO, CASELLA } from "./stili";

const noto = (a: string) => Object.values(LOCATIONS).some((l) => l.includes(a));

export default function SceltaAteneo({ valore, onCambia, className = "" }: { valore: string; onCambia: (a: string) => void; className?: string }) {
  return (
    <select value={valore} onChange={(e) => onCambia(e.target.value)} aria-label="Ateneo" className={`${CASELLA} ${className}`}>
      <option value="">Senza ateneo</option>
      {valore && !noto(valore) && <option value={valore}>{nomeAteneo(valore)}</option>}
      {Object.entries(LOCATIONS).map(([citta, zone]) => (
        <optgroup key={citta} label={formatCity(citta)}>
          {zone.map((z) => (
            <option key={z} value={z}>
              {z === citta ? `${nomeZona(z)}, tutta la città` : nomeZona(z)}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

/** Chiesto al momento di scegliere, quando il messaggio non lo dice. */
export function ChiediAteneo({ testo, onScelto, onChiudi }: { testo: string; onScelto: (a: string) => void; onChiudi: () => void }) {
  return (
    <Finestra
      nome="Di quale ateneo è?"
      onChiudi={onChiudi}
      sfondo="fixed inset-0 z-[999] bg-gray-900/60 flex items-end sm:items-center justify-center sm:p-4"
      className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto bg-white dark:bg-gray-800 rounded-t-2xl sm:rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-6"
    >
      <h2 className="text-[19px] leading-tight font-bold text-gray-900 dark:text-gray-50">Di quale ateneo è?</h2>
      <p className="mt-2 text-[13px] text-gray-600 dark:text-gray-300">
        C'è un carosello per ateneo, e questo messaggio non lo dice.
      </p>
      <p className="mt-3 text-[13px] text-gray-900 dark:text-gray-100 line-clamp-2">«{testo}»</p>
      {Object.entries(LOCATIONS).map(([citta, zone]) => (
        <div key={citta} className="mt-4">
          <h3 className="mb-2 text-[12px] font-semibold text-gray-600 dark:text-gray-400">{formatCity(citta)}</h3>
          <div className="flex flex-wrap gap-2">
            {zone.map((z) => (
              <button key={z} type="button" onClick={() => onScelto(z)} className={BORDATO}>
                {z === citta ? "Tutta la città" : nomeZona(z)}
              </button>
            ))}
          </div>
        </div>
      ))}
      <button type="button" onClick={onChiudi} className={`${BORDATO} w-full mt-6`}>
        Annulla
      </button>
    </Finestra>
  );
}
