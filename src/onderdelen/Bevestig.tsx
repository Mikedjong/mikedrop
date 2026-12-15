// Bevestigingsvenster met het native <dialog>-element (Modern Web Guidance: dialog).
// De browser regelt focus, Esc/terug-gebaar en het blokkeren van de pagina.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';

export type Vraag = {
  titel: string;
  tekst?: string;
  ja: string;
  nee?: string;
  gevaarlijk?: boolean;
};

type Bevestig = (vraag: Vraag) => Promise<boolean>;

const BevestigContext = createContext<Bevestig>(async () => false);

/** Vraag om bevestiging: `if (await bevestig({ titel, ja: 'Verwijderen' })) …` */
export const useBevestig = () => useContext(BevestigContext);

export function BevestigProvider({ children }: { children: ReactNode }) {
  const dialoog = useRef<HTMLDialogElement>(null);
  const antwoord = useRef<((ok: boolean) => void) | null>(null);
  const [vraag, setVraag] = useState<Vraag | null>(null);
  const titelId = useId();
  const tekstId = useId();

  const bevestig = useCallback<Bevestig>(
    (v) =>
      new Promise<boolean>((resolve) => {
        antwoord.current?.(false); // een eerdere, onbeantwoorde vraag telt als "nee"
        antwoord.current = resolve;
        setVraag(v);
      }),
    [],
  );

  useEffect(() => {
    const d = dialoog.current;
    if (vraag && d && !d.open) d.showModal();
  }, [vraag]);

  function bijSluiten() {
    const d = dialoog.current;
    if (!d) return;
    // Esc of terug-gebaar geeft geen waarde: dat telt als "nee".
    const ok = d.returnValue === 'ja';
    d.returnValue = '';
    antwoord.current?.(ok);
    antwoord.current = null;
    setVraag(null);
  }

  return (
    <BevestigContext.Provider value={bevestig}>
      {children}
      <dialog
        ref={dialoog}
        className="dialoog"
        aria-labelledby={titelId}
        aria-describedby={vraag?.tekst ? tekstId : undefined}
        onClose={bijSluiten}
      >
        {vraag && (
          <form method="dialog">
            <h1 id={titelId}>{vraag.titel}</h1>
            {vraag.tekst && <p id={tekstId}>{vraag.tekst}</p>}
            <div className="knoppen">
              {/* De veilige keuze staat eerst en krijgt dus de focus. */}
              <button value="nee" className="knop secundair">
                {vraag.nee ?? 'Annuleren'}
              </button>
              <button value="ja" className={`knop ${vraag.gevaarlijk ? 'gevaar-vol' : ''}`}>
                {vraag.ja}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </BevestigContext.Provider>
  );
}
