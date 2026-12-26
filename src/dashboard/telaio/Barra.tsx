/* Il menu: quattro posti sempre in vista, con icona e nome. */
import { House, Images, Inbox, Settings, Users, type LucideIcon } from "lucide-react";
import { useDati } from "../comune/contesto";
import type { Posto } from "../comune/indirizzo";
import { numero, PAGINE } from "../comune/parole";
import Marchio from "./Marchio";

const POSTI: { id: Posto; icona: LucideIcon; anche: Posto[] }[] = [
  { id: "home", icona: House, anche: ["analytics"] },
  { id: "messages", icona: Inbox, anche: [] },
  { id: "post", icona: Images, anche: ["carousel", "story_template"] },
  { id: "profiles", icona: Users, anche: [] },
];
export default function Barra() {
  const { luogo, vai, nuovi, completo, altri } = useDati();
  const voci = completo ? POSTI : POSTI.filter((p) => p.id === "messages");
  const qui = (id: Posto, anche: Posto[] = []) =>
    luogo.posto === id || anche.includes(luogo.posto) ? "page" : undefined;
  return (
    <nav className={`barra ${completo ? "" : "corta"}`} aria-label="Menu">
      <Marchio />
      {voci.map(({ id, icona: I, anche }) => (
        <button key={id} type="button" aria-current={qui(id, anche)} onClick={() => vai({ posto: id })}>
          <span>
            <I size={24} aria-hidden />
            {id === "messages" && nuovi.length > 0 && (
              <em aria-label={`${nuovi.length} nuovi`}>
                {nuovi.length > 99 ? "99+" : `${numero(nuovi.length)}${altri ? "+" : ""}`}
              </em>
            )}
          </span>
          {PAGINE[id]}
        </button>
      ))}
      <button
        type="button"
        className="ultimo"
        aria-current={qui("settings")}
        onClick={() => vai({ posto: "settings" })}
      >
        <span>
          <Settings size={24} aria-hidden />
        </span>
        {PAGINE.settings}
      </button>
    </nav>
  );
}
