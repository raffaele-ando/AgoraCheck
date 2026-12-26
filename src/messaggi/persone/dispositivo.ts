/* Da quale dispositivo arriva un messaggio, e quali nomi Instagram ha usato. */
import { computeDeviceProfileId } from "../../dispositivi/impronta";
import type { Messaggio, Profili } from "./tipi";

/** `Marco_B` e `@marco_b` sono lo stesso nome. */
export const pulisciTag = (t: string) => t.toLowerCase().replace(/[^a-z0-9._]/g, "");

const calcolati = new WeakMap<Messaggio, string>();
/** Il dispositivo di un messaggio, o il gruppo in cui e' stato messo a mano. */
export function profiloDi(m: Messaggio): string {
  if (m.profileGroupId) return m.profileGroupId;
  let id = calcolati.get(m);
  if (id === undefined) {
    id = computeDeviceProfileId(m.parsedAdvanced, m.deviceInfo, m.instagram);
    calcolati.set(m, id);
  }
  return id;
}

/** I nomi Instagram di ogni dispositivo: scritti nei messaggi, o aggiunti a mano. */
export function instagramPerProfilo(messages: Messaggio[], profiles: Profili): Map<string, { tags: string[]; hasMultiple: boolean }> {
  const tagsByProfile = new Map<string, string[]>();
  for (const m of messages) {
    if (m.instagram) {
      const pId = profiloDi(m);
      const cleanInsta = m.instagram
        .toLowerCase()
        .replace(/[^a-z0-9._]/g, "");
      if (!tagsByProfile.has(pId)) tagsByProfile.set(pId, []);
      tagsByProfile.get(pId)!.push(cleanInsta);
    }
  }
  const result = new Map<string, { tags: string[]; hasMultiple: boolean }>();
  const allProfileIds = new Set([
    ...Object.keys(profiles),
    ...Array.from(tagsByProfile.keys()),
  ]);
  for (const profileId of allProfileIds) {
    const msgTags = tagsByProfile.get(profileId) || [];
    const profile = profiles[profileId];
    const profileTags = [];
    if (profile?.instagram)
      profileTags.push(
        profile.instagram.toLowerCase().replace(/[^a-z0-9._]/g, ""),
      );
    if (profile?.customInstagrams)
      profileTags.push(
        ...profile.customInstagrams.map((t) =>
          t.toLowerCase().replace(/[^a-z0-9._]/g, ""),
        ),
      );
    const uniqueTags = Array.from(new Set([...msgTags, ...profileTags]));
    result.set(profileId, {
      tags: uniqueTags,
      hasMultiple: uniqueTags.length > 1,
    });
  }
  return result;
}
