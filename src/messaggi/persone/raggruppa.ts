/* Terzo passo: i dispositivi legati fra loro diventano una persona. */
import { getProfileIdConfidence } from "../../dispositivi/impronta";
import { instagramPerProfilo, profiloDi } from "./dispositivo";
import { raccogliIndizi, type Indizi } from "./indizi";
import { trovaLegami, type CoppiaProposta, type Legami } from "./legami";
import { NON_IDENTIFICATO, type Impronta, type Messaggio, type Persona, type Profili, type Proposta } from "./tipi";

interface Dubbio { confidence: number; reasons: string[] }

/** I gruppi: chi e' legato a chi, anche passando da un altro. */
function gruppiDi(nodes: string[], adj: Legami["adj"]): string[][] {
  const visited = new Set<string>();
  const components: string[][] = [];
  for (const n of nodes) {
    if (!visited.has(n)) {
      const comp: string[] = [];
      const q = [n];
      visited.add(n);
      while (q.length > 0) {
        const curr = q.shift()!;
        comp.push(curr);
        const neighbors = adj.get(curr);
        if (neighbors) {
          for (const neighbor of neighbors) {
            if (!visited.has(neighbor)) {
              visited.add(neighbor);
              q.push(neighbor);
            }
          }
        }
      }
      components.push(comp);
    }
  }
  return components;
}

/**
 * Suggerimenti di unione, riportati dal livello profilo a quello macro.
 */
function dubbiFraGruppi(components: string[][], suggestedPairs: CoppiaProposta[]): Map<number, Map<number, Dubbio>> {
  const compIndexByPid = new Map<string, number>();
  components.forEach((comp, idx) =>
    comp.forEach((p) => compIndexByPid.set(p, idx)),
  );
  const suggestionsByComp = new Map<number, Map<number, Dubbio>>();
  for (const s of suggestedPairs) {
    const ia = compIndexByPid.get(s.a);
    const ib = compIndexByPid.get(s.b);
    // Se sono già finiti nello stesso macro-profilo il suggerimento è inutile.
    if (ia === undefined || ib === undefined || ia === ib) continue;
    const record = (from: number, to: number) => {
      if (!suggestionsByComp.has(from)) suggestionsByComp.set(from, new Map());
      const m = suggestionsByComp.get(from)!;
      const prev = m.get(to);
      if (!prev || s.confidence > prev.confidence) {
        m.set(to, { confidence: s.confidence, reasons: s.reasons });
      }
    };
    record(ia, ib);
    record(ib, ia);
  }
  return suggestionsByComp;
}

/**
 * Suggerimenti verso altri macro-profili, ordinati per confidenza.
 */
function proposteDi(comp: string[], compIdx: number, components: string[][], macroIdByIndex: string[], suggestionsByComp: Map<number, Map<number, Dubbio>>, profiles: Profili): Proposta[] {
  const compSuggestions =
    suggestionsByComp.get(compIdx) ?? new Map<number, Dubbio>();
  const dismissed = new Set<string>();
  comp.forEach((p) => {
    (profiles[p]?.dismissedMatches || []).forEach((d: string) =>
      dismissed.add(d),
    );
  });
  return Array.from(compSuggestions.entries())
    .map(([otherIdx, info]) => ({
      macroId: macroIdByIndex[otherIdx],
      // Chiave stabile del suggerimento: il primo identificativo del
      // gruppo proposto. L'id del macro-profilo cambia appena la sua
      // composizione cambia, quindi non serve per ricordare un "no".
      dismissKey: [...components[otherIdx]].sort()[0],
      confidence: info.confidence,
      reasons: info.reasons,
    }))
    .filter((s) => !!s.macroId && !dismissed.has(s.dismissKey))
    .sort((a, b) => b.confidence - a.confidence);
}

/** Tutto di una persona, dai suoi dispositivi e dai loro messaggi. */
function componi(comp: string[], messages: Messaggio[], profiles: Profili, tagsDi: (id: string) => string[], edgeReasons: Legami["edgeReasons"], deviceFootprints: Indizi["deviceFootprints"], suggestions: Proposta[]): Persona {
  const id = comp.join("_");
  const compMsgs = messages.filter((m) =>
    comp.includes(profiloDi(m)),
  );
  const names = comp
    .map((p) => profiles[p]?.name)
    .filter(Boolean) as string[];
  let name = NON_IDENTIFICATO;
  if (names.length > 0) {
    name = Array.from(new Set(names)).join(" & ");
  }
  const possibleAliases = new Set<string>();
  comp.forEach((p) => {
    (profiles[p]?.possibleAliases || []).forEach((s) => possibleAliases.add(s));
  });
  const instagrams = new Set<string>();
  comp.forEach((p) => {
    tagsDi(p).forEach((t) => instagrams.add(t));
  });
  const mostRecentMsg = compMsgs.sort(
    (a, b) =>
      (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0),
  )[0];
  const totalTime = compMsgs.reduce((acc, curr) => {
    const s = curr.parsedAdvanced?.behavior?.sessionTimeSeconds;
    return acc + (typeof s === "number" ? s : 0);
  }, 0);
  const lastIp = mostRecentMsg
    ? mostRecentMsg.parsedAdvanced?.network?.ip ||
      mostRecentMsg.parsedAdvanced?.n?.ip ||
      ""
    : "";
  const linkReasons: Record<string, string[]> = {};
  comp.forEach(p1 => {
    comp.forEach(p2 => {
      if (p1 !== p2) {
        const key = [p1, p2].sort().join("|");
        if (edgeReasons.has(key)) {
          linkReasons[key] = edgeReasons.get(key)!;
        }
      }
    });
  });

  const compFootprints: Record<string, Impronta> = {};
  comp.forEach(p => {
    if (deviceFootprints.has(p)) {
      compFootprints[p] = deviceFootprints.get(p)!;
    }
  });

  // Un macro-profilo è affidabile solo se OGNI profilo che lo compone
  // deriva da un token. Se anche uno solo proviene da un seed hardware
  // legacy, potrebbe aggregare persone diverse: va segnalato.
  const isLegacyIdentity = comp.some(
    (p) => getProfileIdConfidence(p) === "legacy",
  );

  return {
    id,
    profileIds: comp,
    name,
    possibleAliases: Array.from(possibleAliases),
    instagrams: Array.from(instagrams),
    msgCount: compMsgs.length,
    totalTime,
    lastIp,
    mostRecentMsg,
    linkReasons,
    compFootprints,
    suggestions,
    isLegacyIdentity,
  };
}

/** Tutte le persone, prima quelle su cui c'e' un dubbio. */
export function raggruppa(messages: Messaggio[], profiles: Profili): Persona[] {
  const perProfilo = instagramPerProfilo(messages, profiles);
  const tagsDi = (id: string) => perProfilo.get(id)?.tags ?? [];
  const nodi = [...new Set([...messages.map(profiloDi), ...perProfilo.keys()])];
  const indizi = raccogliIndizi(messages, profiles);
  const { adj, edgeReasons, suggestedPairs } = trovaLegami(nodi, profiles, indizi, tagsDi);
  const components = gruppiDi(nodi, adj);
  const suggestionsByComp = dubbiFraGruppi(components, suggestedPairs);
  const macroIdByIndex = components.map((comp) => [...comp].sort().join("_"));

  return components
    .map((comp, compIdx) => {
      comp.sort();
      const suggestions = proposteDi(comp, compIdx, components, macroIdByIndex, suggestionsByComp, profiles);
      return componi(comp, messages, profiles, tagsDi, edgeReasons, indizi.deviceFootprints, suggestions);
    })
    .sort(
      (a, b) =>
        (b.suggestions.length > 0 ? 1 : 0) - (a.suggestions.length > 0 ? 1 : 0) ||
        b.msgCount - a.msgCount,
    );
}
