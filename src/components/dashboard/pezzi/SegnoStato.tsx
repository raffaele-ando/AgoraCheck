/*
 * Lo stato di un messaggio: segno, parola e colore insieme. Il colore da solo
 * non basta a chi lo distingue male, e fra dieci righe non basta a nessuno.
 */
import type { Stato } from "../../../flusso/messaggi";
import { IcArchivia, IcMessaggi, IcPubblicato, IcScelto } from "../../ui/AcIcons";
import { STATI } from "./parole";

export const SEGNI = {
  nuovo: { Icona: IcMessaggi, tinta: "text-gray-700 dark:text-gray-300" },
  scelto: { Icona: IcScelto, tinta: "text-indigo-700 dark:text-indigo-400" },
  pubblicato: { Icona: IcPubblicato, tinta: "text-purple-700 dark:text-purple-300" },
  archiviato: { Icona: IcArchivia, tinta: "text-gray-600 dark:text-gray-400" },
} as const;

export default function SegnoStato({ stato, coda }: { stato: Stato; coda?: string }) {
  const { Icona, tinta } = SEGNI[stato];
  return (
    <span className={`inline-flex items-center gap-1 text-[12px] font-semibold whitespace-nowrap ${tinta}`}>
      <Icona className="w-4 h-4" />
      {STATI[stato]}
      {coda && <span className="font-normal text-gray-600 dark:text-gray-400">{coda}</span>}
    </span>
  );
}
