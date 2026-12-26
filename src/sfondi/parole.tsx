/*
 * I due strumenti coi tuoi sfondi servono a tutte e due le dashboard: nella
 * Classica restano com'erano parola per parola, nella nuova prendono i nomi
 * nuovi. `t("di prima", "di adesso")` sceglie da solo.
 */
import { createContext, useContext, type ReactNode } from "react";

export { nomeZona, quanti } from "../dashboard/comune/parole";

export const TIPI = {
  spotted: "Spotted",
  ricerca: "Ricerca",
  sondaggio: "Sondaggio",
  risultati: "Risultati spotted",
  risultati_sondaggio: "Risultati sondaggio",
} as const;

const Nuova = createContext(false);
export const DashboardNuova = ({ children }: { children: ReactNode }) => (
  <Nuova.Provider value={true}>{children}</Nuova.Provider>
);
export function useParole() {
  const nuova = useContext(Nuova);
  return <T,>(classica: T, adesso: T): T => (nuova ? adesso : classica);
}
