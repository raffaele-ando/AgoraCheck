/* Un post gia' uscito: si riguarda, e di ogni slide si dice com'e' finita. */
import { Images, PartyPopper, Undo2 } from "lucide-react";
import { Attesa, Bottone, Vuoto } from "../../componenti";
import { useDati } from "../comune/contesto";
import { dataPiena, nomeAteneo, quanti } from "../comune/parole";
import { Testata } from "../comune/Testata";
import { SlideDi } from "../comune/Slide";

export default function Pubblicato({ id }: { id: string }) {
  const { usciti, caricamento, vai, apri, passa } = useDati();
  const u = usciti.find((x) => x.slide.some((m) => m.id === id));
  const indietro = { nome: "Torna ai post", fai: () => vai({ posto: "post" }) };
  if (!u)
    return (
      <div className="pagina">
        <Testata titolo="Pubblicato" indietro={indietro} />
        {caricamento ? (
          <Attesa righe={2} alta={240} dice="Caricamento del post…" />
        ) : (
          <Vuoto
            icona={Images}
            titolo="Questo post non c'è più"
            azioni={<Bottone onClick={indietro.fai}>Torna ai post</Bottone>}
          />
        )}
      </div>
    );
  return (
    <div className="pagina">
      <Testata
        titolo={nomeAteneo(u.ateneo)}
        sotto={`${{ carosello: "Post pubblicato", storia: "Storia pubblicata", altro: "Pubblicato" }[u.come]} il ${dataPiena(u.quando)}${u.slide.length > 1 ? `, ${quanti(u.slide.length, "slide", "slide")}` : ""}`}
        indietro={indietro}
      >
        <Bottone
          icona={Undo2}
          onClick={() =>
            void passa(u.slide, "scegli", { detto: "Di nuovo in lavorazione" }).then(
              (si) => si && vai({ posto: "post" }),
            )
          }
        >
          Rimetti in lavorazione
        </Bottone>
      </Testata>
      <div className="griglia-slide">
        {u.slide.map((m, i) => (
          <figure key={m.id}>
            <button
              type="button"
              aria-label={`Apri il messaggio della slide ${i + 1}`}
              onClick={() => apri({ m: m.id })}
            >
              <SlideDi m={m} indice={i} />
            </button>
            <figcaption>
              {m.resolution ? (
                <p className="nota bene">
                  <PartyPopper size={20} aria-hidden />
                  <span className="a-capo">{m.resolution}</span>
                </p>
              ) : (
                <Bottone tipo="nudo" icona={PartyPopper} onClick={() => apri({ m: m.id })}>
                  Scrivi com'è finita
                </Bottone>
              )}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
