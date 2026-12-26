/* Cio' che si riconosce al volo: lo stato, la persona, quanto manca. */
import type { ReactNode } from "react";
import { Check, CircleCheck, Inbox, Info, Send, Trash2, TriangleAlert, type LucideIcon } from "lucide-react";

export type StatoVisto = "nuovo" | "tenuto" | "pronto" | "pubblicato" | "scartato";
/** Ogni stato ha colore, icona e parola, e sono gli stessi ovunque. */
export const STATI: Record<StatoVisto, { nome: string; piu: string; icona: LucideIcon }> = {
  nuovo: { nome: "Nuovo", piu: "Nuovi", icona: Inbox },
  tenuto: { nome: "Tenuto", piu: "Tenuti", icona: Check },
  pronto: { nome: "Da pubblicare", piu: "Da pubblicare", icona: Send },
  pubblicato: { nome: "Pubblicato", piu: "Pubblicati", icona: CircleCheck },
  scartato: { nome: "Scartato", piu: "Scartati", icona: Trash2 },
};
export function Segno({ stato }: { stato: StatoVisto }) {
  const { nome, icona: I } = STATI[stato];
  return (
    <span className={`segno ${stato}`}>
      <I size={16} strokeWidth={2.4} aria-hidden />
      {nome}
    </span>
  );
}

/** Le iniziali su una tinta che resta la stessa per la stessa persona. */
export function Faccia({ nome, chiave, grande }: { nome: string | null; chiave: string; grande?: boolean }) {
  let n = 0;
  for (const c of chiave) n = (n * 31 + c.charCodeAt(0)) >>> 0;
  const iniziali = nome
    ?.split(/\s+/)
    .map((x) => x.replace(/[^\p{L}\p{N}]/gu, "")[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden
      className={`faccia ${grande ? "grande" : ""}`}
      style={{ background: `var(--p${iniziali ? n % 5 : 5})` }}
    >
      {iniziali || "?"}
    </span>
  );
}
export function Avanza({ fatte, su }: { fatte: number; su: number }) {
  return (
    <span className="avanza" role="img" aria-label={`${fatte} su ${su}`}>
      <i style={{ width: `${Math.min(100, (fatte / su) * 100)}%` }} />
    </span>
  );
}
export function Nota({ tipo, children }: { tipo?: "male" | "bene"; children: ReactNode }) {
  const I = tipo === "male" ? TriangleAlert : tipo === "bene" ? CircleCheck : Info;
  return (
    <p className={`nota ${tipo ?? ""}`} role={tipo === "male" ? "alert" : undefined}>
      <I size={20} aria-hidden />
      <span>{children}</span>
    </p>
  );
}
export function Vuoto({
  icona: I,
  titolo,
  children,
  azioni,
}: {
  icona: LucideIcon;
  titolo: string;
  children?: ReactNode;
  azioni?: ReactNode;
}) {
  return (
    <div className="vuoto">
      <span>
        <I size={28} aria-hidden />
      </span>
      <h2>{titolo}</h2>
      {children && <p>{children}</p>}
      {azioni && <div>{azioni}</div>}
    </div>
  );
}
export function Attesa({ righe = 3, alta = 160, dice }: { righe?: number; alta?: number; dice: string }) {
  return (
    <>
      {Array.from({ length: righe }, (_, i) => (
        <div key={i} aria-hidden className="attesa" style={{ height: alta }} />
      ))}
      <span className="solo-lettore" role="status">
        {dice}
      </span>
    </>
  );
}
