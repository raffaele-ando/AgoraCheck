/* Cio' che si ricava dalle persone gia' formate: i dubbi, e chi non si conta. */
import type { Coppia, Persona, Profili } from "./tipi";

/*
 * Le coppie che forse sono una persona sola, ognuna una volta. «A potrebbe
 * essere B» arriva da tutti e due i lati: vale solo se c'e' da entrambi — chi
 * ha gia' risposto «non lo sono» ha deciso — e resta chi ha piu' messaggi.
 */
export function coppieDi(persone: Persona[]): Coppia[] {
  const posto = new Map(persone.map((m, i) => [m.id, i]));
  return persone
    .flatMap((m, i) =>
      m.suggestions.flatMap((proposta) => {
        const j = posto.get(proposta.macroId);
        const altro = j === undefined ? undefined : persone[j];
        if (j === undefined || !altro?.suggestions.some((x) => x.macroId === m.id)) return [];
        const qui = m.msgCount !== altro.msgCount ? m.msgCount > altro.msgCount : i < j;
        return qui ? [{ a: m, b: altro, proposta }] : [];
      }),
    )
    .sort((x, y) => y.proposta.confidence - x.proposta.confidence);
}

/** I dispositivi fuori dalle statistiche: se ne esce uno, esce la persona. */
export function esclusiDi(persone: Persona[], profili: Profili): Set<string> {
  const fuori = new Set(Object.entries(profili).flatMap(([id, p]) => (p.ignoredFromAnalytics ? [id] : [])));
  for (const p of persone) if (p.profileIds.some((id) => fuori.has(id))) p.profileIds.forEach((id) => fuori.add(id));
  return fuori;
}
