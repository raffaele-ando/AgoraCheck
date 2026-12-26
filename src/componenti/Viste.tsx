/* Scegliere cosa guardare: due viste, molte linguette, un filtro. */
import type { KeyboardEvent, ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

/** Le frecce passano da una all'altra, come in ogni gruppo di linguette. */
const frecce = (e: KeyboardEvent<HTMLElement>) => {
  const verso = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
  if (!verso) return;
  e.stopPropagation();
  const l = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const b = l[(l.indexOf(document.activeElement as HTMLButtonElement) + verso + l.length) % l.length];
  b?.focus();
  b?.click();
};
export interface Voce<T extends string> {
  id: T;
  nome: string;
  icona?: LucideIcon;
  quanti?: number;
  tinta?: string;
}

export function Viste<T extends string>({
  nome,
  voci,
  qui,
  onScegli,
  stile = "due",
}: {
  nome: string;
  voci: Voce<T>[];
  qui: T;
  onScegli: (id: T) => void;
  stile?: "due" | "linguette";
}) {
  return (
    <div className={stile} role="tablist" aria-label={nome} onKeyDown={frecce}>
      {voci.map(({ id, nome: n, icona: I, quanti, tinta }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={qui === id}
          tabIndex={qui === id ? 0 : -1}
          className={tinta}
          onClick={(e) => {
            onScegli(id);
            e.currentTarget.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
          }}
        >
          {I && <I size={20} aria-hidden />}
          {n}
          {quanti !== undefined && <em>{quanti.toLocaleString("it-IT")}</em>}
        </button>
      ))}
    </div>
  );
}
export function Filtri({
  nome,
  voci,
  qui,
  onScegli,
  children,
}: {
  /** Un altro filtro, prima di questi. */ children?: ReactNode;
  nome: string;
  voci: { id: string; nome: string }[];
  qui: string;
  onScegli: (id: string) => void;
}) {
  return (
    <div className="filtri" role="group" aria-label={nome}>
      {children}
      {voci.map((v) => (
        <button key={v.id} type="button" aria-pressed={qui === v.id} onClick={() => onScegli(v.id)}>
          {v.nome}
        </button>
      ))}
    </div>
  );
}
