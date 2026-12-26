/* Quello che gli altri file importano come "../firebase". */
import { UTENTE, type User } from "./auth";
export const db = {};
export const auth = {
  currentUser: UTENTE,
  onAuthStateChanged: (cb: (u: User) => void) => {
    setTimeout(() => cb(UTENTE), 0);
    return () => {};
  },
};
export const googleProvider = {};
export default { db, auth };
