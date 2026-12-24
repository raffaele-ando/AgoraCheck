/*
 * I dettagli di un messaggio: quando, dove, in che zona.
 *
 * Un'icona per significato, sempre quella: «dove» era una porta nella lista
 * e un segnaposto nelle Statistiche, «quando» un calendario qui e un
 * orologio li'. L'orologio resta all'ora di arrivo.
 */
import { IcCitta, IcDove, IcQuando, IcZona } from "../../ui/AcIcons";
import { nomeZona } from "./parole";

export default function Fatti({
  m,
  zona = true,
  className = "",
}: {
  m: { when?: string; where?: string; city?: string; area?: string };
  /** Senza la zona, dove la dice gia' il resto. */
  zona?: boolean;
  className?: string;
}) {
  const voci = [
    { Icona: IcQuando, nome: "Quando", testo: m.when },
    { Icona: IcDove, nome: "Dove", testo: m.where },
    { Icona: IcCitta, nome: "Città", testo: zona && m.city ? nomeZona(m.city) : "" },
    { Icona: IcZona, nome: "Zona", testo: zona && m.area && m.area !== m.city ? nomeZona(m.area) : "" },
  ].filter((v) => v.testo);
  if (voci.length === 0) return null;
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-gray-600 dark:text-gray-400 ${className}`}>
      {voci.map(({ Icona, nome, testo }) => (
        <li key={nome} title={nome} className="min-w-0 flex items-start gap-1">
          <Icona className="w-4 h-4 shrink-0 mt-px" />
          <span className="sr-only">{nome}: </span>
          <span className="min-w-0 break-words">{testo}</span>
        </li>
      ))}
    </ul>
  );
}
