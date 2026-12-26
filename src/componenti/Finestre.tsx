/*
 * Cio' che si apre sopra la pagina: il foglio di lato, la domanda, il menu.
 * Fuoco, Esc e lettori di schermo li gestisce Radix.
 */
import { createContext, useContext, type ReactNode } from "react";
import * as Dialogo from "@radix-ui/react-dialog";
import * as Tendina from "@radix-ui/react-dropdown-menu";
import { ArrowLeft, X, type LucideIcon } from "lucide-react";
import { Tondo } from "./Bottone";

/** Dove si montano: dentro `.ds`, o non prenderebbero i suoi valori. */
export const Radice = createContext<HTMLElement | null>(null);

/** Si comincia dal campo da scrivere, se c'e'; una tendina accesa sembrerebbe gia' scelta. */
const suTesto = (e: Event) => {
  const d = e.currentTarget as HTMLElement;
  e.preventDefault();
  (d.querySelector<HTMLElement>("input:not([type=file]), textarea") ?? d).focus();
};
/** «Annulla» sull'avviso non e' un tocco fuori: il foglio resta. Quando arriva qui l'avviso puo' essere gia' sparito. */
const suAvviso = (e: Event) => {
  const t = (e as CustomEvent<{ originalEvent: Event }>).detail?.originalEvent?.target;
  if (t instanceof Element && (t.closest(".avvisi") || !t.isConnected)) e.preventDefault();
};

export function Foglio({
  titolo,
  onChiudi,
  indietro,
  accanto,
  piede,
  children,
}: {
  titolo: string;
  onChiudi: () => void;
  /** Sotto c'e' un altro foglio. */ indietro?: boolean;
  accanto?: ReactNode;
  piede?: ReactNode;
  children: ReactNode;
}) {
  const radice = useContext(Radice);
  return (
    <Dialogo.Root open onOpenChange={(si) => !si && onChiudi()}>
      <Dialogo.Portal container={radice}>
        <Dialogo.Overlay className="velo" />
        <Dialogo.Content
          className="foglio"
          aria-describedby={undefined}
          onInteractOutside={suAvviso}
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
        >
          <header>
            <Tondo icona={indietro ? ArrowLeft : X} nome={indietro ? "Indietro" : "Chiudi"} onClick={onChiudi} />
            <Dialogo.Title asChild>
              <h2 className="una-riga">{titolo}</h2>
            </Dialogo.Title>
            {accanto}
          </header>
          <div className="corpo">{children}</div>
          {piede && <footer>{piede}</footer>}
        </Dialogo.Content>
      </Dialogo.Portal>
    </Dialogo.Root>
  );
}
export function Domanda({
  titolo,
  dice,
  children,
  piede,
  onChiudi,
}: {
  titolo: string;
  dice?: ReactNode;
  children?: ReactNode;
  piede?: ReactNode;
  onChiudi: () => void;
}) {
  const radice = useContext(Radice);
  return (
    <Dialogo.Root open onOpenChange={(si) => !si && onChiudi()}>
      <Dialogo.Portal container={radice}>
        <Dialogo.Overlay className="velo alto" />
        <Dialogo.Content
          className="domanda"
          aria-describedby={undefined}
          onOpenAutoFocus={suTesto}
          onInteractOutside={suAvviso}
        >
          <Dialogo.Title asChild>
            <h2 className="a-capo">{titolo}</h2>
          </Dialogo.Title>
          {dice && <p>{dice}</p>}
          {children}
          {piede && <footer>{piede}</footer>}
        </Dialogo.Content>
      </Dialogo.Portal>
    </Dialogo.Root>
  );
}
interface VoceMenu {
  nome: string;
  icona?: LucideIcon;
  coda?: string;
  fai: () => void;
  pericolo?: boolean;
  /** Una riga sopra, a dividere. */ stacca?: boolean;
}
export function Menu({
  voci,
  children,
  verso = "end",
  onApri,
}: {
  voci: VoceMenu[];
  children: ReactNode;
  verso?: "start" | "end";
  onApri?: () => void;
}) {
  const radice = useContext(Radice);
  return (
    <Tendina.Root onOpenChange={(si) => si && onApri?.()}>
      <Tendina.Trigger asChild>{children}</Tendina.Trigger>
      <Tendina.Portal container={radice}>
        <Tendina.Content className="menu" align={verso} sideOffset={8} collisionPadding={16} loop>
          {voci.flatMap((v) => [
            ...(v.stacca ? [<Tendina.Separator key={`${v.nome}-`} />] : []),
            <Tendina.Item key={v.nome} className={v.pericolo ? "male" : ""} onSelect={v.fai}>
              {v.icona && <v.icona size={20} aria-hidden />}
              <span>{v.nome}</span>
              {v.coda && <em>{v.coda}</em>}
            </Tendina.Item>,
          ])}
        </Tendina.Content>
      </Tendina.Portal>
    </Tendina.Root>
  );
}
