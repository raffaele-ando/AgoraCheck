import { Campo } from "../../ds";
import { DEFAULT_LINK_CONFIG, loadLinkConfigFromDB, saveLinkConfigToDB } from "../../data/settings";
import { Salva, useSalvataggio } from "./Salva";

export default function Etichetta() {
  const s = useSalvataggio("etichetta", DEFAULT_LINK_CONFIG, loadLinkConfigFromDB, saveLinkConfigToDB);
  return (
    <>
      <div className="scheda modulo"><Campo nome="Etichetta" valore={s.valore.tagline} onCambia={(tagline) => s.setValore({ ...s.valore, tagline })} aiuto="La copi insieme al link quando fai una storia." /></div>
      <Salva s={s} />
    </>
  );
}
