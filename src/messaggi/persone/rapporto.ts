/* Cio' che si sa di una persona, da leggere, copiare o scaricare. */
import { profiloDi } from "./dispositivo";
import type { Messaggio, Persona, Profili } from "./tipi";

/** Come comincia, fra i segnali, la riga del browser: chi la mostra la riconosce da qui. */
export const INIZIO_DISPOSITIVO = "Browser e dispositivo: ";

/** I dati tecnici di una persona, messi insieme da tutti i suoi messaggi. */
export function datiDi(persona: Persona, messages: Messaggio[]) {
  const msgs = messages.filter((m) =>
    persona.profileIds.includes(profiloDi(m)),
  );
  const sortedMsgs = [...msgs].sort(
    (a, b) => (b.createdAt?.toMillis() || 0) - (a.createdAt?.toMillis() || 0),
  );
  const oldest =
    sortedMsgs[sortedMsgs.length - 1]?.createdAt?.toDate() || null;
  const newest = sortedMsgs[0]?.createdAt?.toDate() || null;
  const hardwareSignals = new Set<string>();
  const clientMarks = new Set<string>();
  let totalSessionTime = 0;
  const ipAddresses = new Set<string>();
  const automationSignals = new Set<string>();
  const netHints = new Set<string>();
  const permissionsList = new Set<string>();
  const storageInfo = new Set<string>();
  msgs.forEach((m) => {
    const adv = m.parsedAdvanced || null;
    if (adv) {
      const gpu = adv.hardware?.gpu || adv.h?.gpu || adv.h?.g || "";
      const screen = adv.hardware?.screen || adv.h?.screen || adv.h?.s || "";
      const cpu = adv.hardware?.cores || adv.h?.cores || adv.h?.c || "";
      const mem =
        adv.hardware?.memory ||
        adv.h?.memory ||
        adv.h?.m ||
        adv.hardware?.ram ||
        adv.h?.ram ||
        "";
      const canvas =
        adv.software?.canvasSample ||
        adv.s?.canvasSample ||
        adv.s?.c ||
        "";
      const audio =
        adv.software?.audioSample ||
        adv.s?.audioSample ||
        adv.s?.a ||
        "";
      const mathSampleFlag = adv.software?.mathSample?.pi ? "disponibile" : "";
      const extraSensors =
        adv.hardware?.extraSensors || adv.h?.extraSensors || "";
      const rectsId =
        adv.software?.layoutRectsSample || adv.s?.layoutRectsSample || "";
        
      if (gpu) hardwareSignals.add(`GPU: ${gpu}`);
      if (screen) hardwareSignals.add(`Schermo: ${screen}`);
      if (cpu) hardwareSignals.add(`CPU: ${cpu} core`);
      if (mem) hardwareSignals.add(`RAM: ${mem} GB`);
      if (canvas) hardwareSignals.add(`Impronta grafica: ${canvas}`);
      if (audio) hardwareSignals.add(`Impronta audio: ${audio}`);
      if (mathSampleFlag) hardwareSignals.add(`Impronta di calcolo: ${mathSampleFlag}`);
      if (rectsId) hardwareSignals.add(`Impronta del layout: ${rectsId}`);
      if (extraSensors)
        hardwareSignals.add(`Sensori: ${extraSensors}`);
      const sessionTime =
        adv.behavior?.sessionTimeSeconds ?? adv.b?.sessionTimeSeconds;
      if (typeof sessionTime === "number") totalSessionTime += sessionTime;
      const ip = adv.network?.ip || adv.n?.ip;
      if (ip) ipAddresses.add(ip);
      const netHint = adv.network?.netHint || adv.n?.netHint;
      if (netHint) netHints.add(netHint);
      const automationSignal = adv.software?.automationSignal || adv.s?.automationSignal;
      if (automationSignal) automationSignals.add(automationSignal);
      const incognito = adv.software?.incognito || adv.s?.incognito;
      if (incognito) automationSignals.add(`Navigazione privata: ${incognito}`);
      const perms = adv.software?.permissions || adv.s?.permissions;
      if (perms)
        permissionsList.add(
          `Posizione: ${perms.geolocation}, camera: ${perms.camera}, microfono: ${perms.microphone}`,
        );
      const storage = adv.software?.storage || adv.s?.storage;
      if (storage) storageInfo.add(`Archiviazione: ${storage}`);
      const tt = adv.behavior?.cmk || adv.b?.cmk || adv.b?.clientMark;
      if (tt) clientMarks.add(tt);
    }
    if (m.deviceInfo?.userAgent) {
      hardwareSignals.add(
        `${INIZIO_DISPOSITIVO}${m.deviceInfo.userAgent}`
      );
    }
  });
  return {
    messages: sortedMsgs,
    oldest,
    newest,
    hardwareSignals: Array.from(hardwareSignals),
    clientMarks: Array.from(clientMarks),
    totalSessionTime,
    ipAddresses: Array.from(ipAddresses),
    netHints: Array.from(netHints),
    automationSignals: Array.from(automationSignals),
    permissionsList: Array.from(permissionsList),
    storageInfo: Array.from(storageInfo),
  };
}
export type DatiPersona = ReturnType<typeof datiDi>;

/** Il perche' di un'unione, da copiare o scaricare. */
export function rapporto(macro: Persona, profili: Profili, data: (d: Date) => string): string {
  let report = `Perché sono uniti: ${macro.name}\n`;
  report += `Codice: ${macro.id}\n`;
  report += `Creato il ${data(new Date())}\n`;
  report += `${macro.profileIds.length} ${macro.profileIds.length === 1 ? "dispositivo" : "dispositivi"}\n\n`;

  report += `Motivi\n`;
  const coppie = Object.entries(macro.linkReasons || {});
  if (coppie.length === 0) report += `Nessun dato\n`;
  for (const [edgeKey, reasons] of coppie) {
    const [pid1, pid2] = edgeKey.split("|");
    report += `${profili[pid1]?.name || pid1} e ${profili[pid2]?.name || pid2}\n`;
    reasons.forEach((r) => {
      report += `  - ${r}\n`;
    });
    report += `\n`;
  }

  report += `\nDati dei dispositivi\n`;
  macro.profileIds.forEach((pid) => {
    const fp = macro.compFootprints[pid];
    const pname = profili[pid]?.name || pid;
    report += `Dispositivo: ${pname} (codice: ${pid})\n`;
    if (fp) {
      report += `  Sessione: ${fp.clientMark || "-"}\n`;
      report += `  Impronta grafica: ${fp.canvas || "-"}\n`;
      report += `  Impronta audio: ${fp.audio || "-"}\n`;
      report += `  GPU: ${fp.gpu || "-"}\n`;
      report += `  Schermo: ${fp.screen || "-"}\n`;
      report += `  Core del processore: ${fp.cores || "-"}\n`;
      report += `  Impronta del layout: ${fp.rects || "-"}\n`;
      report += `  Impronta di calcolo: ${fp.math || "-"}\n`;
      report += `  Browser: ${fp.userAgent || "-"}\n`;
      report += `  Impronta completa: ${fp.seed}\n`;
    } else {
      report += `  Nessun dato\n`;
    }
    report += `\n`;
  });

  return report;
}
