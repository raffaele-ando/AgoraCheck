import type { ButtonHTMLAttributes, ReactNode } from "react";
import { LoaderCircle, type LucideIcon } from "lucide-react";

type Resto = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children" | "type">;

/**
 * Un comando, con icona e parola. `pieno` e' uno solo per zona; quando la
 * stessa azione si ripete in un elenco si usa `lieve`.
 */
export function Bottone({
  icona: I,
  children,
  tipo = "tenue",
  grande,
  largo,
  occupato,
  invia,
  ...p
}: Resto & {
  icona?: LucideIcon;
  children: ReactNode;
  tipo?: "pieno" | "lieve" | "tenue" | "nudo" | "pericolo";
  grande?: boolean;
  largo?: boolean;
  occupato?: boolean;
  invia?: boolean;
}) {
  return (
    <button
      {...p}
      type={invia ? "submit" : "button"}
      disabled={p.disabled || occupato}
      className={`bt ${tipo} ${grande ? "grande" : ""} ${largo ? "largo" : ""}`}
    >
      {occupato ? (
        <LoaderCircle size={20} className="gira" aria-hidden />
      ) : (
        I && <I size={20} strokeWidth={2.2} aria-hidden />
      )}
      <span className="una-riga">{children}</span>
    </button>
  );
}

/** Solo icona: per cio' che si capisce da solo, e sempre con un nome per chi non la vede. */
export function Tondo({
  icona: I,
  nome,
  rialzato,
  ...p
}: Resto & { icona: LucideIcon; nome: string; rialzato?: boolean }) {
  return (
    <button {...p} type="button" aria-label={nome} title={nome} className={`tondo ${rialzato ? "rialzato" : ""}`}>
      <I size={20} strokeWidth={2.2} aria-hidden />
    </button>
  );
}
