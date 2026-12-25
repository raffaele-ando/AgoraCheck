/* Le schede in cima a una pagina: quella accesa si vede sempre, anche dove non ci stanno tutte. */
import { useEffect, useRef } from "react";
import { numero } from "./parole";

export default function Schede<T extends string>({
  nome,
  voci,
  qui,
  onScegli,
}: {
  nome: string;
  voci: { id: T; testo: string; quanti?: number }[];
  qui: T;
  onScegli: (id: T) => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const n = ref.current;
    const t = n?.querySelector<HTMLElement>('[aria-current="true"]');
    if (n && t) n.scrollTo({ left: t.offsetLeft - (n.clientWidth - t.offsetWidth) / 2, behavior: "smooth" });
  }, [qui]);
  return (
    <nav ref={ref} aria-label={nome} className="-mx-4 md:mx-0 px-4 md:px-0 max-w-[100vw] relative flex gap-1 overflow-x-auto hide-scrollbar">
      {voci.map(({ id, testo, quanti }) => (
        <button
          key={id}
          type="button"
          onClick={() => onScegli(id)}
          aria-current={qui === id ? "true" : undefined}
          className={`shrink-0 h-11 md:h-9 pointer-coarse:h-11 px-3 first:pl-0 text-[15px] flex items-center gap-2 ${
            qui === id
              ? "font-semibold text-gray-900 dark:text-gray-100"
              : "text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-100"
          }`}
        >
          {testo}
          {!!quanti && <span className="tabular-nums font-normal text-[13px] text-gray-600 dark:text-gray-400">{numero(quanti)}</span>}
        </button>
      ))}
    </nav>
  );
}
