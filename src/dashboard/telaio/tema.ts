import { useCallback, useEffect, useState } from "react";

const scuroAdesso = () => {
  try {
    return localStorage.getItem("theme") === "dark";
  } catch {
    return false;
  }
};
export const applicaTema = () => void document.documentElement.classList.toggle("dark-theme", scuroAdesso());
export function useTema(): [boolean, () => void] {
  const [scuro, setScuro] = useState(scuroAdesso);
  useEffect(applicaTema, [scuro]);
  const cambia = useCallback(() => {
    try {
      localStorage.setItem("theme", scuroAdesso() ? "light" : "dark");
    } catch {
      /* archiviazione bloccata: resta com'e' */
    }
    setScuro(scuroAdesso());
  }, []);
  return [scuro, cambia];
}
