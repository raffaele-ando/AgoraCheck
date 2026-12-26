/* Scaricare un post e segnarlo uscito: lo stesso gesto dalle colonne e da dentro. */
import { scaricato } from "../../messaggi/messaggi";
import type { Messaggio } from "../../messaggi/persone";
import type { Post } from "../../messaggi/post";
import { scriviRitocchi } from "../../dati/scrivi";
import { valoriDi } from "../../messaggi/slide";
import { sondaggio } from "../../studio/modelli/sondaggio";
import { spottedCarosello } from "../../studio/modelli/spotted-carosello";
import type { Valori } from "../../studio/tipi";
import { useDati } from "../comune/contesto";
import { nomeAteneo, quanti } from "../comune/parole";
import { useStrumenti } from "../comune/strumenti";
import { useImmagini } from "./useImmagini";

export function usePostFatti() {
  const { colori, passa } = useDati();
  const { avvisa } = useStrumenti();
  const immagini = useImmagini();
  const scarica = (p: Post<Messaggio>, valori: (m: Messaggio) => Valori = valoriDi) =>
    immagini.crea(
      {
        chi: p.id,
        modello: p.tipo === "sondaggio" ? sondaggio : spottedCarosello,
        variante: colori.coloreDi(p.ateneo),
        base: p.tipo === "sondaggio" ? `${nomeAteneo(p.ateneo)} sondaggio` : nomeAteneo(p.ateneo),
        cose: p.slide.map((m, indice) => ({ valori: valori(m), indice })),
      },
      async () => {
        if ((await scriviRitocchi(p.slide.map((m) => ({ id: m.id, dati: scaricato() })))).falliti)
          avvisa(
            "Le immagini sono scaricate, ma il post resta «In lavorazione». Scaricale di nuovo per spostarlo.",
            "error",
          );
      },
    );
  /** Escono solo quelle scaricate: una aggiunta dopo non e' in cio' che si e' pubblicato. */
  const pubblica = (p: Post<Messaggio>) => {
    const fatte = p.slide.filter((m) => m.downloadedAt);
    return passa(fatte, "pubblica", {
      come: p.tipo === "sondaggio" ? "storia" : "carosello",
      detto: `${p.tipo === "sondaggio" ? "Sondaggio" : `Post ${nomeAteneo(p.ateneo)}`} pubblicato${fatte.length > 1 ? `, ${quanti(fatte.length, "slide", "slide")}` : ""}`,
    });
  };
  return { scarica, pubblica, occupato: immagini.occupato, fuoriScena: immagini.fuoriScena };
}
