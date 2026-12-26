/*
 * Tipi minimi per la parte di firebase-admin usata dalla migrazione, che lo
 * installa al momento (`npm i --no-save firebase-admin`).
 */
declare module "firebase-admin/app" {
  export function applicationDefault(): unknown;
  export function initializeApp(o: { credential: unknown }): unknown;
}
declare module "firebase-admin/firestore" {
  export type Dati = Record<string, unknown>;
  export interface Riferimento {
    get(): Promise<{ exists: boolean }>;
  }
  export interface Documento {
    id: string;
    ref: Riferimento;
    data(): Dati;
    get(campo: string): unknown;
  }
  export interface Risultato {
    empty: boolean;
    size: number;
    docs: Documento[];
  }
  export interface Domanda {
    orderBy(c: string): Domanda;
    limit(n: number): Domanda;
    startAfter(d: Documento): Domanda;
    get(): Promise<Risultato>;
  }
  export interface Gruppo {
    set(r: Riferimento, d: Dati, o: { merge: boolean }): void;
    delete(r: Riferimento): void;
    commit(): Promise<unknown>;
  }
  export interface Database {
    batch(): Gruppo;
    collection(n: string): Domanda & { doc(id: string): Riferimento };
  }
  export const FieldValue: { delete(): unknown };
  export function getFirestore(id: string): Database;
}
