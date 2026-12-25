/** Il nome di cio' che sta sul palco. L'ateneo ha il carattere dei post: e' il marchio, in un punto solo. */
export const NomePalco = ({ nome, ateneo }: { nome: string; ateneo?: boolean }) =>
  ateneo ? (
    <h2 className="truncate text-[28px] leading-none text-gray-900 dark:text-gray-100" style={{ fontFamily: "League Spartan", fontWeight: 700, letterSpacing: "-0.04em" }}>
      {nome}
    </h2>
  ) : (
    <h2 className="truncate text-[18px] leading-tight font-semibold text-gray-900 dark:text-gray-100">{nome}</h2>
  );
