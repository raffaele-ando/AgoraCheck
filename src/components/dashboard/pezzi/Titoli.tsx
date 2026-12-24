/*
 * I titoli, uno per livello.
 *
 * Pagina 26, sezione 19, riquadro 15. L'icona di una sezione e' da 20 pixel
 * e di un colore solo: prima stava in un quadratino da 40 nelle Statistiche,
 * nuda nelle Impostazioni e grigia da 16 altrove.
 */
export const TitoloPagina = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <h1 className={`text-[26px] leading-8 font-black tracking-tight text-gray-900 dark:text-gray-100 ${className}`}>
    {children}
  </h1>
);

export const TitoloSezione = ({
  Icona,
  titolo,
  children,
}: {
  Icona: React.ComponentType<{ className?: string }>;
  titolo: string;
  /** Una riga che dice cosa si legge qui, se il titolo non basta. */
  children?: React.ReactNode;
}) => (
  <div>
    <h2 className="flex items-center gap-2 text-[19px] leading-7 font-bold text-gray-900 dark:text-gray-100">
      <Icona className="w-5 h-5 shrink-0 text-indigo-600 dark:text-indigo-400" />
      {titolo}
    </h2>
    {children && <p className="mt-1 text-[13px] text-gray-600 dark:text-gray-400">{children}</p>}
  </div>
);

/** La prima riga di ogni pagina: il titolo, alla stessa altezza ovunque, e accanto i suoi comandi. */
export const TestataPagina = ({ titolo, children, className = "mb-4" }: { titolo: string; children?: React.ReactNode; className?: string }) => (
  <div className={`shrink-0 flex flex-wrap items-center gap-x-8 gap-y-2 ${className}`}>
    <div className="min-h-11 md:min-h-10 pointer-coarse:min-h-11 flex items-center">
      <TitoloPagina>{titolo}</TitoloPagina>
    </div>
    {children}
  </div>
);
