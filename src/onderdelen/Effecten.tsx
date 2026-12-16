// Kleine effecten voor de feestsfeer: equalizer, confetti, een rollend jaartal,
// trillen en overgangen (View Transitions). Alles valt netjes terug: zonder
// ondersteuning of met "minder beweging" blijft het scherm gewoon stil.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { kleurVar, SPELERKLEUREN, type Neon } from './kleuren';
import { speel } from './geluid';

/** Wil de gebruiker beweging? (Instelling "minder beweging" van de telefoon.) */
export function beweging(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: no-preference)').matches;
}

/** Kort trillen (Android). iPhone kent dit niet in de browser; dan gebeurt er niets. */
export function trillen(patroon: number | number[]) {
  if ('vibrate' in navigator) navigator.vibrate(patroon);
}

/**
 * Voert een wijziging uit als View Transition. Zonder ondersteuning gewoon
 * direct. `type` (bijv. "forward") stuurt de richting van de animatie in CSS.
 */
export function metOvergang(update: () => void, type?: string) {
  // Op de achtergrond (bijv. een actie van een gast terwijl de host iets anders doet)
  // tekent de browser niet: dan meteen bijwerken, anders blijft de update hangen.
  if (typeof document.startViewTransition !== 'function' || document.visibilityState === 'hidden') {
    update();
    return;
  }
  let gedaan = false;
  const doe = () => {
    if (gedaan) return;
    gedaan = true;
    flushSync(update);
  };
  // Tekent de browser even niet (energiebesparing, scherm bedekt), dan wacht de overgang
  // op een volgend beeld. Een actie van een gast mag daar nooit op blijven hangen.
  setTimeout(() => {
    if (gedaan) return;
    gedaan = true;
    update();
  }, 500);
  try {
    const overgang =
      type && typeof ViewTransition !== 'undefined' && 'types' in ViewTransition.prototype
        ? document.startViewTransition({ update: doe, types: [type] })
        : document.startViewTransition(doe);
    // Snel achter elkaar tikken slaat de vorige overgang over: dat is geen fout.
    overgang.ready.catch(() => {});
  } catch {
    update();
  }
}

/**
 * Een overgang binnen één onderdeel (bijv. de tafel), zodat de rest van het scherm
 * bedienbaar blijft. Kent de browser dat nog niet, dan een gewone overgang.
 */
export function metOvergangIn(scope: Element | null, update: () => void) {
  type MetOvergang = Element & { startViewTransition?: (u: () => void) => { ready: Promise<void> } };
  const el = scope as MetOvergang | null;
  if (el && typeof el.startViewTransition === 'function' && document.visibilityState !== 'hidden') {
    let gedaan = false;
    const doe = () => {
      if (gedaan) return;
      gedaan = true;
      flushSync(update);
    };
    // Net als bij metOvergang: tekent de browser even niet, dan toch bijwerken.
    setTimeout(() => {
      if (gedaan) return;
      gedaan = true;
      update();
    }, 500);
    try {
      el.startViewTransition(doe).ready.catch(() => {});
      return;
    } catch {
      gedaan = true;
      // Valt terug op de gewone overgang hieronder.
    }
  }
  metOvergang(update);
}

/** Geldige view-transition-name uit een kaartsleutel ("set:042" → "kaart-set-042"). */
export const overgangNaam = (sleutel: string) => `kaart-${sleutel.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

const EQ_HOOGTES = [0.45, 0.8, 0.6, 1, 0.7, 0.5, 0.9, 0.65, 0.4];

/** Bewegende balkjes zolang de muziek speelt. Alleen versiering. */
export function Equalizer({ aan, kleuren }: { aan: boolean; kleuren: (typeof SPELERKLEUREN)[number][] }) {
  return (
    <span className={`equalizer${aan ? ' aan' : ''}`} aria-hidden="true">
      {kleuren.map((k, i) => (
        <span
          key={i}
          className="eq-balk"
          style={{ '--k': kleurVar(k), '--i': i, '--h': EQ_HOOGTES[i % EQ_HOOGTES.length] } as CSSProperties}
        />
      ))}
    </span>
  );
}

/** Confetti in alle neonkleuren. Valt één keer naar beneden; niets bij "minder beweging". */
export function Confetti({ aantal = 48, na = 0 }: { aantal?: number; /** Seconden wachten. */ na?: number }) {
  const stukken = useMemo(
    () =>
      Array.from({ length: aantal }, (_, i) => ({
        x: Math.random() * 100,
        vertraging: na + Math.random() * 0.7,
        duur: 1.8 + Math.random() * 1.6,
        draai: Math.round(Math.random() * 900 - 450),
        breed: 6 + Math.round(Math.random() * 6),
        kleur: SPELERKLEUREN[i % SPELERKLEUREN.length],
      })),
    [aantal, na],
  );
  return (
    <div className="confetti" aria-hidden="true">
      {stukken.map((s, i) => (
        <span
          key={i}
          className="confetti-stuk"
          style={
            {
              '--x': `${s.x}vw`,
              '--vertraging': `${s.vertraging}s`,
              '--duur': `${s.duur}s`,
              '--draai': `${s.draai}deg`,
              '--b': `${s.breed}px`,
              '--k': kleurVar(s.kleur),
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

/**
 * Het jaartal rolt als een fruitautomaat naar het juiste jaar. Schermlezers
 * horen alleen het echte jaar, niet de tussenstanden.
 */
export function RollendJaar({ jaar }: { jaar: number }) {
  const [getoond, setGetoond] = useState(() => (beweging() ? jaar - 30 : jaar));
  useEffect(() => {
    if (!beweging()) {
      setGetoond(jaar);
      return;
    }
    const van = jaar - 30;
    const duur = 1000;
    const start = performance.now();
    let id = 0;
    const stap = (nu: number) => {
      const p = Math.min(1, (nu - start) / duur);
      const zacht = 1 - (1 - p) ** 3;
      setGetoond(Math.round(van + (jaar - van) * zacht));
      if (p < 1) id = requestAnimationFrame(stap);
    };
    id = requestAnimationFrame(stap);
    return () => cancelAnimationFrame(id);
  }, [jaar]);
  return (
    <>
      <span aria-hidden="true">{getoond}</span>
      <span className="visueel-verborgen">{jaar}</span>
    </>
  );
}

/**
 * Wordt `waarde` waar terwijl dit scherm open is (dus niet al bij het laden)?
 * Voor de opbouw naar de winst: alleen bij een verse winst, niet na herladen.
 */
export function useVersWaar(waarde: boolean, geladen: boolean): boolean {
  // Tijdens het renderen bijhouden (niet in een effect), anders flitst
  // het eindscherm één beeld lang voordat de opbouw begint.
  const basis = geladen ? waarde : null;
  const [vorige, setVorige] = useState<boolean | null>(null);
  const [vers, setVers] = useState(false);
  if (basis !== vorige) {
    setVorige(basis);
    if (vorige === false && basis === true) setVers(true);
    else if (!basis) setVers(false);
  }
  return vers;
}

type MuntSpeler = { id: string; naam: string; munten: number; kleur: Neon };
type MuntMoment = { sleutel: number; id: string; naam: string; kleur: Neon; verschil: number };

/** Een gouden munt met een M erop. */
export function MuntIcoon() {
  return (
    <svg className="munt-icoon" viewBox="0 0 40 40" aria-hidden="true" focusable="false">
      <circle cx="20" cy="20" r="18" className="munt-rand" />
      <circle cx="20" cy="20" r="13.5" className="munt-ring" />
      <text x="20" y="26.5" textAnchor="middle" className="munt-letter">
        M
      </text>
    </svg>
  );
}

let muntTeller = 0;

/**
 * Laat een munt opspringen (munt verdiend) of wegvallen (munt kwijt) zodra
 * de munten van een speler veranderen. Alleen versiering: de stand en de
 * tekst onder het antwoord zeggen het ook.
 */
export function MuntEffect({ spelers, geluidVoor }: { spelers: MuntSpeler[]; /** Alleen geluid bij deze speler (gast). */ geluidVoor?: string }) {
  const vorige = useRef<Map<string, number> | null>(null);
  const [momenten, setMomenten] = useState<MuntMoment[]>([]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const sleutel = spelers.map((s) => `${s.id}:${s.munten}`).join(',');

  useEffect(() => {
    const oud = vorige.current;
    vorige.current = new Map(spelers.map((s) => [s.id, s.munten]));
    if (!oud) return;
    const nieuw = spelers
      .filter((s) => oud.has(s.id) && oud.get(s.id) !== s.munten)
      .map((s) => ({ sleutel: ++muntTeller, id: s.id, naam: s.naam, kleur: s.kleur, verschil: s.munten - (oud.get(s.id) ?? 0) }));
    if (!nieuw.length) return;
    if (nieuw.some((m) => m.verschil > 0)) trillen(35);
    const hoorbaar = geluidVoor ? nieuw.filter((m) => m.id === geluidVoor) : nieuw;
    if (hoorbaar.some((m) => m.verschil > 0)) speel('munt');
    else if (hoorbaar.length) speel('muntWeg');
    setMomenten((m) => [...m, ...nieuw]);
    const weg = new Set(nieuw.map((m) => m.sleutel));
    timers.current.push(setTimeout(() => setMomenten((m) => m.filter((x) => !weg.has(x.sleutel))), 2200));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleutel]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  if (!momenten.length) return null;
  return (
    <div className="munt-effecten" aria-hidden="true">
      {momenten.map((m, i) => (
        <div
          key={m.sleutel}
          className={`munt-effect ${m.verschil > 0 ? 'erbij' : 'eraf'}`}
          style={{ '--k': kleurVar(m.kleur), '--n': i } as CSSProperties}
        >
          <MuntIcoon />
          <span className="munt-tekst">
            {m.verschil > 0 ? '+' : '−'}
            {Math.abs(m.verschil)} {Math.abs(m.verschil) === 1 ? 'munt' : 'munten'} · {m.naam}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Een getal dat even oppopt als het verandert (munten, kaarten). */
export function Tel({ n }: { n: number }) {
  return (
    <span key={n} className="tel">
      {n}
    </span>
  );
}
