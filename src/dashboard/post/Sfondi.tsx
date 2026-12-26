/*
 * I due strumenti coi tuoi sfondi, ancora da finire: restano com'erano, dentro
 * il telaio nuovo. `.ac-next` da' loro i colori del sistema.
 */
import { lazy } from "react";
import { DashboardNuova } from "../../sfondi/parole";
import { statoDi } from "../../messaggi/messaggi";
import { scriviRitocchi } from "../../dati/scrivi";
import { useDati } from "../comune/contesto";
import { PAGINE } from "../comune/parole";
import { Testata } from "../comune/Testata";
import { useStrumenti } from "../comune/strumenti";

const Carosello = lazy(() => import("../../sfondi/SfondiPost"));
const Storie = lazy(() => import("../../sfondi/SfondiStorie"));

export default function Sfondi({ quale }: { quale: "carousel" | "story_template" }) {
  const { tenuti, vai } = useDati();
  const { avvisa } = useStrumenti();
  const togli = async (id: string) => {
    const scrivi = (v: boolean) => scriviRitocchi([{ id, dati: { isValidatedForCarousel: v } }]);
    if ((await scrivi(false)).falliti) {
      avvisa("Impossibile togliere il messaggio dal post. Riprova.", "error");
      return;
    }
    avvisa("Tolto dal post", "ok", { label: "Annulla", run: () => void scrivi(true) });
  };
  return (
    <div className="pagina">
      <Testata
        titolo={PAGINE[quale]}
        sotto="Da finire"
        indietro={{ nome: "Torna ai post", fai: () => vai({ posto: "post" }) }}
      />
      <DashboardNuova>
        <div className="ac-next">
          {quale === "carousel" ? (
            <Carosello
              variant="next"
              validatedMessages={tenuti.filter((m) => statoDi(m) === "scelto")}
              onUnvalidateMessage={togli}
            />
          ) : (
            <Storie />
          )}
        </div>
      </DashboardNuova>
    </div>
  );
}
