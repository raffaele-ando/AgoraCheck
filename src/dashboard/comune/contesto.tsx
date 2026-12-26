/* I dati e le azioni, a portata di ogni pagina. */
import { createContext, useCallback, useContext, useMemo, type ReactNode } from "react";
import { useColori } from "../../dati/useColori";
import { useMessaggi } from "../../dati/useMessaggi";
import { usePersone } from "../../dati/usePersone";
import { statoDi } from "../../messaggi/messaggi";
import { NON_IDENTIFICATO, profiloDi, type Messaggio, type Persona } from "../../messaggi/persone";
import { postDi, uscitiDi } from "../../messaggi/post";
import type { useIndirizzo } from "./indirizzo";
import { useDecisioni } from "./useDecisioni";

interface Chi {
  /** `null` se non si sa. */
  nome: string | null;
  /** Il dispositivo, o il gruppo fatto a mano. */
  profilo: string;
  persona: Persona | undefined;
  instagram: string[];
}

function useTutto(completo: boolean, chiSono: string, via: ReturnType<typeof useIndirizzo>) {
  const { luogo } = via;
  const messaggi = useMessaggi(completo, luogo.posto === "analytics" || luogo.posto === "profiles" || !!luogo.p);
  const persone = usePersone(messaggi.recenti);
  const colori = useColori(completo);
  const decisioni = useDecisioni(chiSono);
  const { tutti } = messaggi;

  const nuovi = useMemo(
    () =>
      tutti
        .filter((m) => statoDi(m) === "nuovo")
        .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0)),
    [tutti],
  );
  const post = useMemo(() => (completo ? postDi(tutti) : []), [completo, tutti]);
  const usciti = useMemo(() => uscitiDi(tutti), [tutti]);
  const { perProfilo, profili, instagram } = persone;
  const chiE = useCallback(
    (m: Messaggio): Chi => {
      const profilo = profiloDi(m);
      const persona = perProfilo.get(profilo);
      const nome =
        persona && persona.name !== NON_IDENTIFICATO
          ? persona.name
          : profili[profilo]?.name ||
            (m.profileGroupId ? m.profileGroupId.replace(/^MANUAL-.*/, "Gruppo fatto a mano") : null);
      // Chi ha l'accesso limitato vede solo cio' che e' scritto nel messaggio.
      const suoi = completo
        ? (persona?.instagrams ?? instagram.get(profilo)?.tags ?? [])
        : m.instagram
          ? [m.instagram]
          : [];
      return { nome: completo ? nome : null, profilo, persona: completo ? persona : undefined, instagram: suoi };
    },
    [completo, perProfilo, profili, instagram],
  );
  return {
    completo,
    chiSono,
    ...via,
    ...messaggi,
    persone,
    colori,
    ...decisioni,
    nuovi,
    post,
    usciti,
    chiE,
    caricamento: messaggi.caricamento || !persone.letti,
  };
}
export type Tutto = ReturnType<typeof useTutto>;
const Contesto = createContext<Tutto | null>(null);
export function Dati({
  completo,
  chiSono,
  via,
  children,
}: {
  completo: boolean;
  chiSono: string;
  via: ReturnType<typeof useIndirizzo>;
  children: ReactNode;
}) {
  return <Contesto.Provider value={useTutto(completo, chiSono, via)}>{children}</Contesto.Provider>;
}
export function useDati(): Tutto {
  const x = useContext(Contesto);
  if (!x) throw new Error("useDati fuori dalla dashboard");
  return x;
}
