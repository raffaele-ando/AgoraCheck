import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import { ChevronDown, Search, X, type LucideIcon } from "lucide-react";
import { Tondo } from "./Bottone";

export function Cerca({ valore, onCambia, testo }: { valore: string; onCambia: (v: string) => void; testo: string }) {
  return (
    <label className="cerca">
      <Search size={20} aria-hidden />
      <input
        type="search"
        enterKeyHint="search"
        value={valore}
        onChange={(e) => onCambia(e.target.value)}
        placeholder={testo}
        aria-label={testo}
      />
      {valore && <Tondo icona={X} nome="Cancella la ricerca" onClick={() => onCambia("")} />}
    </label>
  );
}
type Ingresso = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "className">;
/** Un campo col suo nome sopra. `righe` ne fa uno a piu' righe. */
export function Campo({
  nome,
  icona: I,
  valore,
  onCambia,
  aiuto,
  righe,
  ...p
}: Ingresso & {
  nome: string;
  icona?: LucideIcon;
  valore: string;
  onCambia: (v: string) => void;
  aiuto?: ReactNode;
  righe?: number;
}) {
  const id = useId();
  return (
    <div className="campo">
      <span>
        <label htmlFor={id} style={{ display: "contents" }}>
          {I && <I size={16} aria-hidden />}
          {nome}
        </label>
      </span>
      {righe ? (
        <textarea
          id={id}
          rows={righe}
          value={valore}
          onChange={(e) => onCambia(e.target.value)}
          placeholder={p.placeholder}
          className="casella"
        />
      ) : (
        <input {...p} id={id} value={valore} onChange={(e) => onCambia(e.target.value)} className="casella" />
      )}
      {aiuto && <small>{aiuto}</small>}
    </div>
  );
}
/** La tendina del sistema, con sopra quella del telefono: si apre quella che si conosce. */
export function Tendina({
  nome,
  valore,
  onCambia,
  children,
  detto,
  icona: I,
  piena,
}: {
  nome: string;
  valore: string;
  onCambia: (v: string) => void;
  children: ReactNode;
  /** Cio' che si legge da chiusa. */ detto: string;
  icona?: LucideIcon;
  piena?: boolean;
}) {
  return (
    <span className={`tendina ${piena ? "piena" : ""}`}>
      {I && <I size={20} aria-hidden />}
      <span className="una-riga" aria-hidden>
        {detto}
      </span>
      <ChevronDown size={16} aria-hidden />
      <select aria-label={nome} value={valore} onChange={(e) => onCambia(e.target.value)}>
        {children}
      </select>
    </span>
  );
}
export function Cursore({
  nome,
  valore,
  detto,
  min,
  max,
  passo,
  onCambia,
}: {
  nome: string;
  valore: number;
  detto: string;
  min: number;
  max: number;
  passo: number;
  onCambia: (n: number) => void;
}) {
  return (
    <label className="cursore">
      <span>
        {nome}
        <em>{detto}</em>
      </span>
      <input
        type="range"
        aria-label={nome}
        min={min}
        max={max}
        step={passo}
        value={valore}
        onChange={(e) => onCambia(Number(e.target.value))}
      />
    </label>
  );
}
export function Interruttore({
  nome,
  spiega,
  acceso,
  onCambia,
  disabled,
}: {
  nome: string;
  spiega: string;
  acceso: boolean;
  onCambia: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={acceso}
      aria-label={nome}
      disabled={disabled}
      className="interruttore"
      onClick={onCambia}
    >
      <span>
        <b>{nome}</b>
        <small>{spiega}</small>
      </span>
      <i aria-hidden />
    </button>
  );
}
