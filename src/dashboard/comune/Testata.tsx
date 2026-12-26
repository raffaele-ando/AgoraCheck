import type { ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { Tondo } from "../../componenti";

/** Il titolo di una pagina, e a destra i suoi comandi. */
export function Testata({
  titolo,
  sotto,
  indietro,
  children,
}: {
  titolo: string;
  sotto?: ReactNode;
  indietro?: { nome: string; fai: () => void };
  children?: ReactNode;
}) {
  return (
    <header className="testata">
      {indietro && <Tondo rialzato icona={ArrowLeft} nome={indietro.nome} onClick={indietro.fai} />}
      <div>
        <h1>{titolo}</h1>
        {sotto && <p>{sotto}</p>}
      </div>
      {children}
    </header>
  );
}
