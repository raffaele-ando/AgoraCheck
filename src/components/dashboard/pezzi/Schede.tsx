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
          className={`shrink-0 h-11 md:h-9 pointer-coarse:h-11 px-3 rounded-lg text-[13px] font-semibold flex items-center gap-2 ${
            qui === id
              ? "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900"
              : "text-gray-700 dark:text-gray-300 hover:bg-gray-200/60 dark:hover:bg-gray-700"
          }`}
        >
          {testo}
          {!!quanti && <span className="tabular-nums font-normal">{numero(quanti)}</span>}
        </button>
      ))}
    </nav>
  );
}
