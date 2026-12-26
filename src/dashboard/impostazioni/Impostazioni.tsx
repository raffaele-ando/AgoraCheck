/* Impostazioni: un elenco di sezioni, e quella aperta accanto. */
import { type ReactNode } from "react";
import {
  CalendarDays,
  ChartNoAxesColumn,
  CircleUserRound,
  Image,
  MessagesSquare,
  Tag,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Blocco, Riga } from "../../componenti";
import { useLarghezza } from "../comune/Slide";
import { useDati } from "../comune/contesto";
import { PAGINE } from "../comune/parole";
import { Testata } from "../comune/Testata";
import Account from "./Account";
import Accessi from "./Accessi";
import VisiteDaContare from "./VisiteDaContare";
import TestoLink from "./TestoLink";
import Eventi from "./Eventi";
import Loghi from "./Loghi";
import WhatsApp from "./WhatsApp";
import "./impostazioni.css";

const GRUPPI: {
  nome: string;
  voci: { id: string; nome: string; dice: string; icona: LucideIcon; Pannello: () => ReactNode }[];
}[] = [
  {
    nome: "Bacheca pubblica",
    voci: [
      { id: "loghi", nome: "Loghi", dice: "Il logo di ogni zona e la sua grandezza", icona: Image, Pannello: Loghi },
      {
        id: "eventi",
        nome: "Eventi",
        dice: "I riquadri degli eventi in bacheca",
        icona: CalendarDays,
        Pannello: Eventi,
      },
      {
        id: "whatsapp",
        nome: "Gruppi WhatsApp",
        dice: "Il gruppo di ogni zona",
        icona: MessagesSquare,
        Pannello: WhatsApp,
      },
    ],
  },
  {
    nome: "Dashboard",
    voci: [
      {
        id: "link",
        nome: "Testo del link",
        dice: "Quello che si legge sul link nelle storie",
        icona: Tag,
        Pannello: TestoLink,
      },
      {
        id: "conteggi",
        nome: "Visite da contare",
        dice: "Le visite incluse nelle statistiche",
        icona: ChartNoAxesColumn,
        Pannello: VisiteDaContare,
      },
      { id: "accessi", nome: "Accessi", dice: "Chi può leggere i messaggi", icona: Users, Pannello: Accessi },
      {
        id: "account",
        nome: "Il tuo account",
        dice: "Tema, bacheca pubblica, uscita",
        icona: CircleUserRound,
        Pannello: Account,
      },
    ],
  },
];

export default function Impostazioni() {
  const { luogo, vai, completo } = useDati();
  const [ref, larga] = useLarghezza<HTMLDivElement>();
  const accanto = larga >= 760;
  const voci = GRUPPI.flatMap((g) => g.voci).filter((v) => completo || v.id === "account");
  const scelta = completo ? luogo.resto[0] : "account";
  const qui = voci.find((v) => v.id === scelta) ?? (accanto ? voci[0] : undefined);
  const elenco = !qui || accanto;
  return (
    <div className="pagina impostazioni" ref={ref}>
      <Testata
        titolo={elenco || !completo ? PAGINE.settings : qui.nome}
        sotto={elenco ? undefined : qui.dice}
        indietro={
          !elenco && completo
            ? { nome: "Tutte le impostazioni", fai: () => vai({ posto: "settings" }) }
            : !accanto && completo
              ? { nome: "Torna alla Home", fai: () => vai({ posto: "home" }) }
              : undefined
        }
      />
      <div className={accanto && completo ? "a-lato" : ""}>
        {elenco && completo && (
          <nav aria-label="Sezioni">
            {GRUPPI.map((g) => (
              <Blocco key={g.nome} titolo={g.nome}>
                <div className="righe">
                  {g.voci.map((v) => (
                    <Riga
                      key={v.id}
                      icona={v.icona}
                      freccia={!accanto}
                      aria-current={qui?.id === v.id ? "page" : undefined}
                      onClick={() => vai({ posto: "settings", resto: [v.id] })}
                    >
                      {v.nome}
                      {!accanto && <small>{v.dice}</small>}
                    </Riga>
                  ))}
                </div>
              </Blocco>
            ))}
          </nav>
        )}
        {/* Restano montate: cio' che non e' ancora salvato non si perde passando di la'. */}
        {larga > 0 &&
          voci.map((v) => (
            <section key={v.id} hidden={qui?.id !== v.id} aria-label={v.nome} className="pannello">
              {accanto && completo && (
                <header>
                  <h2>{v.nome}</h2>
                  <p>{v.dice}</p>
                </header>
              )}
              <v.Pannello />
            </section>
          ))}
      </div>
    </div>
  );
}
