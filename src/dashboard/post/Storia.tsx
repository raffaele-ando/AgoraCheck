/* Una storia fatta da un messaggio: com'e' cominciata, o com'e' finita. */
import { useEffect, useRef, useState } from "react";
import { CircleCheck, Download, Images, Link2, MessageCircle, PartyPopper, RotateCcw } from "lucide-react";
import { Attesa, Avanti, Bottone, Nota, Viste, Vuoto } from "../../componenti";
import { ateneoDi, scaricato, statoDi, tipoDi } from "../../messaggi/messaggi";
import { scriviRitocchi } from "../../dati/scrivi";
import { modelloPerId } from "../../studio/modelli";
import { spottedStoria } from "../../studio/modelli/spotted-storia";
import { useDati } from "../comune/contesto";
import { nomeAteneo, quando } from "../comune/parole";
import { Testata } from "../comune/Testata";
import LinkInstagram from "./LinkInstagram";
import Ritocca from "./Ritocca";
import { useImmagini } from "./useImmagini";
import { useTestiSlide } from "./useTestiSlide";

export default function Storia({ id, risultati }: { id: string; risultati: boolean }) {
  const { tutti, caricamento, cerca, vai, colori, passa, apri } = useDati();
  const m = tutti.find((x) => x.id === id);
  const [nonCe, setNonCe] = useState(false);
  const cercato = useRef(false);
  useEffect(() => {
    if (m || caricamento || cercato.current) return;
    cercato.current = true;
    void cerca(id).then((c) => setNonCe(!c));
  }, [m, caricamento, cerca, id]);
  const testi = useTestiSlide(m ? [m] : []);
  const immagini = useImmagini();
  const [link, setLink] = useState(false);
  const indietro = { nome: "Torna ai post", fai: () => vai({ posto: "post" }) };
  if (!m)
    return (
      <div className="pagina">
        <Testata titolo="Storia" indietro={indietro} />
        {nonCe ? (
          <Vuoto icona={Images} titolo="Questo messaggio non c'è più" />
        ) : (
          <Attesa righe={1} alta={480} dice="Caricamento della storia…" />
        )}
      </div>
    );

  const sondaggio = tipoDi(m) === "sondaggio";
  const modello =
    modelloPerId(
      sondaggio ? (risultati ? "risultati-sondaggio" : "sondaggio") : risultati ? "risultati" : "spotted-storia",
    ) ?? spottedStoria;
  const ateneo = ateneoDi(m);
  const stato = statoDi(m);
  // Uno spotted tenuto esce nel carosello: la storia lo annuncia e basta.
  const siSegna = !risultati && (stato === "nuovo" || stato === "archiviato" || (stato === "scelto" && sondaggio));
  const occupato = immagini.occupato(m.id);
  const pronta = siSegna && !!m.downloadedAt;
  return (
    <div className="pagina un-post-pagina">
      <Testata titolo="Storia" sotto={nomeAteneo(ateneo)} indietro={indietro}>
        <Viste
          nome="Tipo di storia"
          qui={risultati ? "risultati" : "storia"}
          onScegli={(v) => vai({ posto: "post", resto: [v, id] }, true)}
          voci={[
            { id: "storia", nome: sondaggio ? "Sondaggio" : "Spotted", icona: MessageCircle },
            { id: "risultati", nome: sondaggio ? "Risultati" : "Com'è finita", icona: PartyPopper },
          ]}
        />
      </Testata>
      <Ritocca
        key={modello.id}
        modello={modello}
        variante={colori.coloreDi(ateneo)}
        onVariante={(v) => colori.cambia(ateneo, v)}
        slide={[{ chiave: m.id, valori: testi.valori(m) }]}
        qui={0}
        onQui={() => {}}
        onCampo={(k, c, v) => testi.cambia(k, c, v)}
      >
        {() => (
          <>
            {testi.corretto(m) && (
              <>
                <Nota>Cambia solo la slide: il messaggio ricevuto resta com'è.</Nota>
                <Bottone icona={RotateCcw} onClick={() => testi.ripristina(m)}>
                  Ripristina il testo originale
                </Bottone>
              </>
            )}
            <Bottone icona={MessageCircle} onClick={() => apri({ m: m.id })}>
              Vedi il messaggio
            </Bottone>
            <Bottone icona={Link2} onClick={() => setLink(true)}>
              Link per la storia
            </Bottone>
          </>
        )}
      </Ritocca>
      <Avanti>
        {pronta && <small>Scaricata {quando(m.downloadedAt as Date)}</small>}
        <Bottone
          grande
          tipo={pronta ? "tenue" : "pieno"}
          icona={Download}
          occupato={!!occupato}
          onClick={() =>
            void immagini.crea(
              {
                chi: m.id,
                modello,
                variante: colori.coloreDi(ateneo),
                base: `${nomeAteneo(ateneo)} ${modello.id}`,
                cose: [{ valori: testi.valori(m), indice: 0 }],
              },
              () => siSegna && void scriviRitocchi([{ id: m.id, dati: scaricato() }]),
            )
          }
        >
          {occupato ?? (pronta ? "Scarica di nuovo" : "Scarica")}
        </Bottone>
        {pronta && (
          <Bottone
            grande
            tipo="pieno"
            icona={CircleCheck}
            onClick={() => void passa([m], "pubblica", { come: "storia" }).then((si) => si && vai({ posto: "post" }))}
          >
            Segna come pubblicata
          </Bottone>
        )}
      </Avanti>
      {immagini.fuoriScena}
      {link && <LinkInstagram zona={m} onChiudi={() => setLink(false)} />}
    </div>
  );
}
