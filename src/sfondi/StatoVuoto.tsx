/*
 * I disegni degli stati vuoti: una famiglia sola, sette scene.
 *
 * Al loro posto c'erano le icone da riga ingrandite a 48 pixel — un segno
 * nato per stare accanto a una parola, stirato fino a fare da figura — e in
 * tre pannelli nemmeno quelle: solo una frase in corsivo.
 *
 * Qui la materia e' sempre la stessa: gli archi concentrici del marchio. In
 * ogni scena fanno qualcosa di diverso — una porta, un orizzonte, un paio di
 * spalle, una collina — e un solo elemento e' arancio, quello che manca.
 *
 * Le regole che tengono insieme la famiglia:
 *   - campo 120 x 88, linea di terra a y = 80;
 *   - tratto 2.5, estremita' tonde;
 *   - archi a passo 9 pixel;
 *   - due colori: il neutro della pagina e l'accento.
 */
export type Scena =
  | "messaggi"
  | "risultati"
  | "profili"
  | "eventi"
  | "loghi"
  | "sfondo"
  | "errore";

const TERRA = 80;

/** Un arco del marchio: due gambe dritte e mezzo cerchio, centrato su cx. */
const arco = (raggio: number, cx = 60, spalla = 50, terra = TERRA) =>
  `M${cx - raggio} ${terra}V${spalla}a${raggio} ${raggio} 0 0 1 ${raggio * 2} 0V${terra}`;

const Archi = ({ raggi, cx, spalla, terra }: { raggi: number[]; cx?: number; spalla?: number; terra?: number }) => (
  <>
    {raggi.map((r) => (
      <path key={r} d={arco(r, cx, spalla, terra)} />
    ))}
  </>
);

const Accento = ({ children }: { children: React.ReactNode }) => (
  <g className="text-indigo-600 dark:text-indigo-500" stroke="currentColor">{children}</g>
);

const SCENE: Record<Scena, React.ReactNode> = {
  // La porta aperta, e un messaggio che non e' ancora entrato.
  messaggi: (
    <>
      <Archi raggi={[42, 33, 24]} />
      <Accento>
        <path d="M50 53h20a3 3 0 013 3v11a3 3 0 01-3 3H59l-5 4.5v-4.5h-4a3 3 0 01-3-3V56a3 3 0 013-3z" />
      </Accento>
    </>
  ),
  // Gli archi guardati attraverso la lente: dentro non c'e' niente.
  risultati: (
    <>
      <Archi raggi={[42, 33, 24, 15]} />
      <Accento>
        <circle cx="76" cy="50" r="15" className="fill-white dark:fill-gray-800" />
        <path d="M87 61l12 12" />
      </Accento>
    </>
  ),
  // Gli archi fanno le spalle; la testa e' quella da riconoscere.
  profili: (
    <>
      <Archi raggi={[36, 27, 18]} spalla={76} />
      <Accento>
        <circle cx="60" cy="23" r="12" />
      </Accento>
    </>
  ),
  // L'orizzonte, col sole che deve ancora sorgere.
  eventi: (
    <>
      <Archi raggi={[27, 18]} spalla={70} />
      <path d="M12 80h96" />
      <Accento>
        <path d="M60 30V16M37 37l-9-11M83 37l9-11M24 56l-13-5M96 56l13-5" />
      </Accento>
    </>
  ),
  // Il marchio da completare: l'arco esterno e' solo tratteggiato.
  loghi: (
    <>
      <Archi raggi={[33, 24, 15]} />
      <Accento>
        <path d={arco(42)} strokeDasharray="5 6" />
      </Accento>
    </>
  ),
  // La cornice di un'immagine: gli archi sono la collina.
  sfondo: (
    <>
      <rect x="22" y="10" width="76" height="70" rx="8" />
      <Archi raggi={[26, 17, 8]} cx={52} spalla={72} />
      <Accento>
        <circle cx="80" cy="28" r="7" />
      </Accento>
    </>
  ),
  // Gli archi interrotti nel mezzo.
  errore: (
    <>
      <path d="M18 80V50a42 42 0 0133-41M102 80V50A42 42 0 0069 9M27 80V50a33 33 0 0124-31.7M93 80V50a33 33 0 00-24-31.7" />
      <Accento>
        <path d="M60 32v24" />
        <circle cx="60" cy="68" r="1.5" fill="currentColor" />
      </Accento>
    </>
  ),
};

export const Disegno = ({ scena, className = "w-[120px] h-[88px]" }: { scena: Scena; className?: string }) => (
  <svg
    viewBox="0 0 120 88"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    className={`${className} text-gray-300 dark:text-gray-600 shrink-0`}
  >
    {SCENE[scena]}
  </svg>
);

export interface StatoVuotoProps {
  scena: Scena;
  titolo?: string;
  children?: React.ReactNode;
  /** Il passo successivo, se c'e'. */
  azione?: { testo: string; onClick: () => void };
  /** Dentro un riquadro gia' bordato: meno aria, niente cornice. */
  compatto?: boolean;
  className?: string;
}

export default function StatoVuoto({ scena, titolo, children, azione, compatto, className = "" }: StatoVuotoProps) {
  return (
    <div
      className={`flex flex-col items-center text-center px-6 ${
        compatto
          ? "py-6"
          : "py-12 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700"
      } ${className}`}
    >
      <Disegno scena={scena} className={compatto ? "w-[90px] h-[66px]" : "w-[120px] h-[88px]"} />
      {titolo && (
        <h3 className={`${compatto ? "text-[15px] mt-3" : "text-[19px] mt-6"} font-bold text-gray-900 dark:text-gray-100`}>
          {titolo}
        </h3>
      )}
      {children && (
        <div className={`text-[13px] leading-relaxed text-gray-600 dark:text-gray-400 max-w-md ${titolo ? "mt-1" : "mt-3"}`}>
          {children}
        </div>
      )}
      {azione && (
        <button
          onClick={azione.onClick}
          className="mt-6 h-11 md:h-9 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-su-accento text-[13px] font-semibold"
        >
          {azione.testo}
        </button>
      )}
    </div>
  );
}
