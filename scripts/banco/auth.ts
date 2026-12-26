/* Finto firebase/auth: sempre collegati, come super amministratore. */
export const UTENTE = {
  uid: "banco",
  // `?limitato`: entra come chi ha solo l'accesso ai messaggi.
  email: new URLSearchParams(location.search).has("limitato") ? "ospite@example.com" : "andolinaraffaele70@gmail.com",
  displayName: "Raffaele A.",
};
export const getAuth = () => ({ currentUser: UTENTE });
export class GoogleAuthProvider {}
export const signOut = async () => {};
export const signInWithPopup = async () => ({ user: UTENTE });
export const signInWithRedirect = async () => {};
export const getRedirectResult = async () => null;
export const onAuthStateChanged = (_a: unknown, cb: (u: User) => void) => {
  setTimeout(() => cb(UTENTE), 0);
  return () => {};
};
export type User = typeof UTENTE;

export const signInAnonymously = async () => ({ user: UTENTE });
export const signInWithEmailAndPassword = async () => ({ user: UTENTE });
