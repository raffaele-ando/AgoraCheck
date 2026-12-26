/*
 * I pezzi che si ripetono in piu' pagine. La regola: qualcosa diventa un
 * componente se compare in tre o piu' punti con la stessa forma, se fa qualcosa
 * di suo, o se e' cosi' lungo che si capisce meglio con un nome. Un titolo o un
 * paragrafo restano HTML.
 */
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, FormEvent, HTMLAttributes, ReactNode } from "react";
import { ChevronRight, type LucideIcon } from "lucide-react";

type RigaBase = {
  icona?: LucideIcon;
  /** Per le righe che stanno da sole, con un'icona piu' in vista. */
  grande?: boolean;
  /** Al posto dell'icona: il volto di qualcuno. */
  davanti?: ReactNode;
  /** In fondo: uno stato, un numero, un comando. */
  dopo?: ReactNode;
  /** Porta in un'altra schermata. */
  freccia?: boolean;
  /** Cancella o fa uscire. */
  male?: boolean;
  /** Il testo e' un indirizzo o un nome senza spazi. */
  aCapo?: boolean;
  /** Le correzioni di una pagina sola. */
  className?: string;
  children: ReactNode;
};
type Comando = RigaBase & { href?: undefined; ferma?: undefined } & Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "type" | keyof RigaBase
  >;
/** `fuori`: si apre in un'altra scheda. */
type Collegamento = RigaBase & { href: string; fuori?: boolean; ferma?: undefined } & Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    "target" | "rel" | keyof RigaBase
  >;
type Ferma = RigaBase & { ferma: true; href?: undefined } & Omit<HTMLAttributes<HTMLDivElement>, keyof RigaBase>;

/** Una riga di `.righe`: si preme, porta altrove, o sta ferma. */
export function Riga({
  icona: I,
  grande,
  davanti,
  dopo,
  freccia,
  male,
  aCapo,
  className = "",
  children,
  ...p
}: Comando | Collegamento | Ferma) {
  const classe = ["riga", male && "male", className].filter(Boolean).join(" ");
  const dentro = (
    <>
      {davanti}
      {I && <I size={grande ? 24 : 20} aria-hidden />}
      <span className={aCapo ? "mezzo a-capo" : "mezzo"}>{children}</span>
      {dopo}
      {freccia && <ChevronRight size={20} aria-hidden />}
    </>
  );
  if (p.href !== undefined) {
    const { fuori, ...a } = p;
    return (
      <a {...a} {...(fuori ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={classe}>
        {dentro}
      </a>
    );
  }
  if (p.ferma) {
    const { ferma: _, ...d } = p;
    return (
      <div {...d} className={classe}>
        {dentro}
      </div>
    );
  }
  return (
    <button {...(p as ButtonHTMLAttributes<HTMLButtonElement>)} type="button" className={classe}>
      {dentro}
    </button>
  );
}

/** Un titolo col suo contenuto. `minore` quando sta sotto a un altro titolo. */
export function Blocco({ titolo, minore, children }: { titolo?: ReactNode; minore?: boolean; children: ReactNode }) {
  return (
    <section className="blocco">
      {titolo && (minore ? <h4 className="a-capo">{titolo}</h4> : <h3>{titolo}</h3>)}
      {children}
    </section>
  );
}

/** Una scheda con dei campi. Con `onInvia` e' un modulo, e Invio lo manda. */
export function Riquadro({
  titolo,
  dice,
  onInvia,
  className = "",
  children,
  ...p
}: { titolo?: string; dice?: string; onInvia?: () => void; className?: string; children: ReactNode } & Omit<
  HTMLAttributes<HTMLElement>,
  "className" | "children"
>) {
  const classe = `scheda modulo ${className}`.trim();
  const dentro = (
    <>
      {titolo && <h3>{titolo}</h3>}
      {dice && <p>{dice}</p>}
      {children}
    </>
  );
  if (!onInvia)
    return (
      <div {...p} className={classe}>
        {dentro}
      </div>
    );
  return (
    <form
      {...p}
      className={classe}
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        onInvia();
      }}
    >
      {dentro}
    </form>
  );
}

/** Il passo successivo, sempre in vista in fondo alla pagina. */
export const Avanti = ({ className = "", children }: { className?: string; children: ReactNode }) => (
  <div className={`avanti ${className}`.trim()}>{children}</div>
);

/** Il posto dove nascera' qualcosa, fra le copertine. */
export function CartaVuota({
  icona: I,
  titolo,
  dice,
  onClick,
}: {
  icona: LucideIcon;
  titolo: ReactNode;
  dice: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className="copertina altra" onClick={onClick}>
      <span>
        <I size={28} aria-hidden />
      </span>
      <b>{titolo}</b>
      <small>{dice}</small>
    </button>
  );
}
