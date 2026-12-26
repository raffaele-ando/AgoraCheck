import { Campo } from "../../ds";
import { DEFAULT_LINK_CONFIG, loadLinkConfigFromDB, saveLinkConfigToDB } from "../../data/settings";
import { Salva, useSalvataggio } from "./Salva";

export default function Etichetta() {
  const s = useSalvataggio("etichetta", DEFAULT_LINK_CONFIG, loadLinkConfigFromDB, saveLinkConfigToDB);
  return (
    <>
      <div className="scheda modulo"><Campo nome="Testo" valore={s.valore.tagline} onCambia={(tagline) => s.setValore({ ...s.valore, tagline })} aiuto="Si legge sul link che aggiungi alle storie. Lo copi insieme al link." /></div>
      <Salva s={s} />
    </>
  );
}
