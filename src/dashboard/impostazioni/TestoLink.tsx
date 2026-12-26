import { Campo, Riquadro } from "../../componenti";
import { DEFAULT_LINK_CONFIG, loadLinkConfigFromDB, saveLinkConfigToDB } from "../../dati/impostazioni";
import { Salva, useSalvataggio } from "./Salva";

export default function TestoLink() {
  const s = useSalvataggio("etichetta", DEFAULT_LINK_CONFIG, loadLinkConfigFromDB, saveLinkConfigToDB);
  return (
    <>
      <Riquadro>
        <Campo
          nome="Testo"
          valore={s.valore.tagline}
          onCambia={(tagline) => s.setValore({ ...s.valore, tagline })}
          aiuto="Si legge sul link che aggiungi alle storie. Lo copi insieme al link."
        />
      </Riquadro>
      <Salva s={s} />
    </>
  );
}
