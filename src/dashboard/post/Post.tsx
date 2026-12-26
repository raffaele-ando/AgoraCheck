/*
 * Post: a colonne, dalla lavorazione all'uscita. Da qui si entra in uno.
 *
 *   #post  #post/POLIMI/ritocca  #post/storia/<id>  #post/risultati/<id>
 *   #post/nuovo/divulgativo  #post/uscito/<id>
 */
import { useEffect } from "react";
import { MODELLI, modelloPerId } from "../../studio/modelli";
import { useDati } from "../comune/contesto";
import Colonne from "./Colonne";
import DaModello from "./DaModello";
import Storia from "./Storia";
import Pubblicato from "./Pubblicato";
import UnPost, { TAPPE, type Passo } from "./UnPost";
import "./post.css";

export default function Post() {
  const { luogo, vai } = useDati();
  const [cosa, quale] = luogo.resto;
  const modello = cosa === "nuovo" ? (modelloPerId(quale ?? "") ?? MODELLI[0]!) : null;
  useEffect(() => {
    if (cosa === "nuovo" && !modelloPerId(quale ?? "")) vai({ posto: "post" }, true);
  }, [cosa, quale, vai]);
  if (!cosa) return <Colonne />;
  if (modello) return <DaModello key={modello.id} modello={modello} />;
  if ((cosa === "storia" || cosa === "risultati") && quale)
    return <Storia key={quale} id={quale} risultati={cosa === "risultati"} />;
  if (cosa === "uscito" && quale) return <Pubblicato id={quale} />;
  return (
    <UnPost
      key={cosa}
      ateneo={cosa === "-" ? "" : cosa}
      passo={TAPPE.some((t) => t.id === quale) ? (quale as Passo) : null}
    />
  );
}
