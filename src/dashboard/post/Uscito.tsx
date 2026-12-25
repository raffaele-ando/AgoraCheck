/* Un post gia' uscito: si riguarda, e di ogni slide si dice com'e' finita. */
import { Images, PartyPopper, Undo2 } from "lucide-react";
import { Attesa, Bottone, Vuoto } from "../../ds";
import { useDati } from "../comune/contesto";
import { dataPiena, nomeAteneo, quanti, USCITE } from "../comune/parole";
import { Testata } from "../comune/Pezzi";
import { SlideDi } from "../comune/Slide";

export default function Uscito({ id }: { id: string }) {
  const { usciti, caricamento, vai, apri, passa } = useDati();
  const u = usciti.find((x) => x.slide.some((m) => m.id === id));
  const indietro = { nome: "Torna ai post", fai: () => vai({ posto: "post" }) };
  if (!u) return <div className="pagina"><Testata titolo="Pubblicato" indietro={indietro} />{caricamento ? <Attesa righe={2} alta={240} dice="Carico il post" /> : <Vuoto icona={Images} titolo="Questo post non c'è più" azioni={<Bottone onClick={indietro.fai}>Torna ai post</Bottone>} />}</div>;
  return (
    <div className="pagina">
      <Testata titolo={nomeAteneo(u.ateneo)} sotto={`${USCITE[u.come]}${u.slide.length > 1 ? `, ${quanti(u.slide.length, "slide", "slide")}` : ""}, uscito il ${dataPiena(u.quando)}`} indietro={indietro}>
        <Bottone tipo="nudo" icona={Undo2} onClick={() => void passa(u.slide, "scegli", { detto: "Di nuovo in lavorazione" }).then((si) => si && vai({ posto: "post" }))}>Rimetti in lavorazione</Bottone>
      </Testata>
      <div className="griglia-slide">
        {u.slide.map((m, i) => (
          <figure key={m.id}>
            <button type="button" aria-label={`Apri il messaggio della slide ${i + 1}`} onClick={() => apri({ m: m.id })}><SlideDi m={m} indice={i} /></button>
            <figcaption>{m.resolution ? <p className="nota bene"><PartyPopper size={20} aria-hidden /><span className="a-capo">{m.resolution}</span></p> : <Bottone tipo="nudo" icona={PartyPopper} onClick={() => apri({ m: m.id })}>Com'è finita?</Bottone>}</figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
