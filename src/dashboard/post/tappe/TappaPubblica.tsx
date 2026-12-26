/* Terza tappa: scaricare, caricare su Instagram, segnare. */
import { useState, type ReactNode } from "react";
import { Check, CircleCheck, Download, Link2 } from "lucide-react";
import { Bottone } from "../../../componenti";
import { ateneoDi } from "../../../messaggi/messaggi";
import type { Messaggio } from "../../../messaggi/persone";
import type { Post } from "../../../messaggi/post";
import { spottedCarosello } from "../../../studio/modelli/spotted-carosello";
import type { Valori } from "../../../studio/tipi";
import { useDati } from "../../comune/contesto";
import { quando, quanti } from "../../comune/parole";
import { Slide } from "../../comune/Slide";
import LinkInstagram from "../LinkInstagram";
import type { usePostFatti } from "../usePostFatti";

const Passo = ({ n, titolo, fatto, children }: { n: number; titolo: string; fatto?: boolean; children: ReactNode }) => (
  <li className={fatto ? "fatto" : undefined}>
    <span>{fatto ? <Check size={20} aria-hidden /> : n}</span>
    <div>
      <h3>{titolo}</h3>
      {children}
    </div>
  </li>
);

export default function TappaPubblica({
  p,
  valori,
  variante,
  fatti,
}: {
  p: Post<Messaggio>;
  valori: (m: Messaggio) => Valori;
  variante: string;
  fatti: ReturnType<typeof usePostFatti>;
}) {
  const { vai } = useDati();
  const [link, setLink] = useState(false);
  const pronto = p.tappa === "pronto";
  const scaricate = p.slide.length - p.daScaricare;
  const ultimo = p.slide.find((m) => m.downloadedAt)?.downloadedAt as Date | undefined;
  const occupato = fatti.occupato(p.id);
  return (
    <div className="pubblica">
      <div className="ventaglio" aria-hidden>
        {p.slide
          .slice(0, 3)
          .reverse()
          .map((m) => (
            <div key={m.id}>
              <Slide modello={spottedCarosello} valori={valori(m)} variante={variante} indice={p.slide.indexOf(m)} />
            </div>
          ))}
      </div>
      <ol>
        <Passo n={1} titolo="Scarica le immagini" fatto={pronto}>
          <p>
            {pronto
              ? `${quanti(p.slide.length, "slide scaricata", "slide scaricate")}, ${quando(ultimo)}.`
              : scaricate
                ? `Hai aggiunto ${quanti(p.daScaricare, "slide", "slide")}. Scarica di nuovo tutto il post: la numerazione è cambiata.`
                : `${quanti(p.slide.length, "slide", "slide")}, già nell'ordine giusto.`}
          </p>
          <Bottone
            tipo={pronto ? "tenue" : "pieno"}
            icona={Download}
            occupato={!!occupato}
            onClick={() => void fatti.scarica(p, valori)}
          >
            {occupato ??
              (pronto
                ? "Scarica di nuovo"
                : p.slide.length === 1
                  ? "Scarica la slide"
                  : `Scarica ${p.slide.length} slide`)}
          </Bottone>
        </Passo>
        <Passo n={2} titolo="Caricale su Instagram">
          <p>Carica le immagini dall'app di Instagram. Se fai anche una storia, aggiungi questo link.</p>
          <Bottone icona={Link2} onClick={() => setLink(true)}>
            Link per la storia
          </Bottone>
        </Passo>
        <Passo n={3} titolo="Segna il post come pubblicato">
          <p>Fallo dopo averlo caricato su Instagram: i messaggi passano fra i pubblicati.</p>
          <Bottone
            tipo={pronto ? "pieno" : "tenue"}
            icona={CircleCheck}
            disabled={!scaricate}
            onClick={() => void fatti.pubblica(p).then((si) => si && vai({ posto: "post" }))}
          >
            Segna come pubblicato
          </Bottone>
        </Passo>
      </ol>
      {link && <LinkInstagram zona={p.slide.find((m) => ateneoDi(m))} onChiudi={() => setLink(false)} />}
    </div>
  );
}
