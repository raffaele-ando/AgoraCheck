/* Il link da mettere nella storia: porta alla bacheca, gia' sulla zona giusta. */
import { Fragment, useEffect, useState } from "react";
import { Copy, Tag } from "lucide-react";
import { Bottone, Domanda, Tendina } from "../../componenti";
import { formatArea, formatCity, LOCATIONS } from "../../dati/atenei";
import { DEFAULT_LINK_CONFIG, loadLinkConfigFromDB } from "../../dati/impostazioni";
import { ateneoDi, luogoDi, tipoDi } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import { nomeAteneo } from "../comune/parole";
import { OpzioniAteneo } from "../comune/DelMessaggio";
import { useCopia } from "../comune/strumenti";

const slug = (s: string) => s.toLowerCase().replace(/\s+/g, "-");
export default function LinkInstagram({ zona, onChiudi }: { zona?: Messaggio; onChiudi: () => void }) {
  const copia = useCopia();
  const [config, setConfig] = useState(DEFAULT_LINK_CONFIG);
  const [modo, setModo] = useState(zona && tipoDi(zona) === "sondaggio" ? "sondaggio" : "spotted");
  const [area, setArea] = useState((zona && ateneoDi(zona)) || Object.values(LOCATIONS)[0]![0]!);
  useEffect(() => void loadLinkConfigFromDB().then((c) => c && setConfig(c)), []);
  const { city } = luogoDi(area);
  const nome = formatArea(area, city);
  const dominio = config.domain?.replace(/^https?:\/\//, "") || "agora.theproject.world";
  const link = new URL(
    `https://${dominio}${nome === "Tutta la città" ? `/${slug(formatCity(city))}/${modo}` : `/${slug(formatCity(city))}/${slug(nome)}/${modo}`}`,
  ).toString();
  return (
    <Domanda
      titolo="Link per la storia"
      dice="Apre la bacheca pubblica nella zona scelta."
      onChiudi={onChiudi}
      piede={
        <Bottone tipo="nudo" onClick={onChiudi}>
          Chiudi
        </Bottone>
      }
    >
      <Tendina piena nome="Zona" valore={area} onCambia={setArea} detto={nomeAteneo(area)}>
        <OpzioniAteneo ora={area} />
      </Tendina>
      <Tendina
        piena
        nome="Pagina"
        valore={modo}
        onCambia={setModo}
        detto={modo === "sondaggio" ? "Sondaggio" : "Spotted"}
      >
        <option value="spotted">Spotted</option>
        <option value="sondaggio">Sondaggio</option>
      </Tendina>
      <p className="link-pronto a-capo">
        {link.split(/(?<=[^/]\/)/).map((x, i) => (
          <Fragment key={i}>
            {x}
            <wbr />
          </Fragment>
        ))}
      </p>
      <Bottone tipo="pieno" icona={Copy} onClick={() => void copia(link, "Link copiato")}>
        Copia il link
      </Bottone>
      <Bottone icona={Tag} onClick={() => void copia(config.tagline, "Testo copiato")}>
        Copia il testo «{config.tagline || "…"}»
      </Bottone>
    </Domanda>
  );
}
