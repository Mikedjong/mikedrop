// Speelscherm van Tournee: de tourkaart, de stand en het paneel van wie aan de
// beurt is (gooien, route kiezen, gouden plaat kopen, volgende speler).
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { bewaarTourneeActies, leesTourneeActies } from '../data/opslag';
import { useBevestig } from '../onderdelen/Bevestig';
import { beweging, Confetti, MuntEffect, Tel, trillen } from '../onderdelen/Effecten';
import { speel } from '../onderdelen/geluid';
import { kleurVar } from '../onderdelen/kleuren';
import { useSchermAan } from '../onderdelen/useSchermAan';
import { ga } from '../router';
import Bord, { spelerNeon, VAK_INFO } from './Bord';
import { BORDEN } from './borden';
import {
  afstand,
  laatsteActieTekst,
  pasToe,
  plaatKandidaten,
  speelAf,
  type Actie,
  type Toestand,
  type Uitkomst,
} from './motor';

/** Tijd per stap van de pion (ms). */
const STAPTIJD = 280;

/** Eerlijk toeval: 1 tot en met `n`. */
function toeval(n: number): number {
  const getal = new Uint32Array(1);
  crypto.getRandomValues(getal);
  return getal[0] % n;
}

const OGEN: Record<number, [number, number][]> = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

function Dobbelsteen({ ogen, rolt }: { ogen: number; rolt: boolean }) {
  return (
    <svg className={rolt ? 'dobbelsteen rolt' : 'dobbelsteen'} viewBox="-30 -30 60 60" aria-hidden="true" focusable="false">
      <rect x={-27} y={-27} width={54} height={54} rx={11} />
      {OGEN[ogen].map(([x, y], i) => (
        <circle key={i} cx={x * 14} cy={y * 14} r={5} />
      ))}
    </svg>
  );
}

function uitkomstTekst(u: Uitkomst): string {
  switch (u.soort) {
    case 'munten':
      if (u.bedrag > 0) return `Muntvak: ${u.bedrag} munten erbij.`;
      return u.bedrag < 0 ? `Pechvak: ${-u.bedrag} ${u.bedrag === -1 ? 'munt' : 'munten'} kwijt.` : 'Pechvak, maar je had geen munten.';
    case 'joker':
      return 'Jokervak: een joker erbij. Jokers geven een hint bij muziekvakken (komt in de volgende stap).';
    case 'start':
      return 'Je staat op Start.';
    case 'later': {
      const naam = VAK_INFO[u.vakSoort].naam;
      return `${naam.charAt(0).toUpperCase()}${naam.slice(1)}: dit vak doet nog niets. Dat komt in een volgende stap.`;
    }
  }
}

/** Wat er onderweg gebeurde (tourgeld, gouden plaat). */
function onderwegTekst(t: Toestand): string[] {
  return t.beurt.flatMap((g) => {
    if (g.soort === 'tourgeld') return [`Langs Start: ${g.bedrag} munten tourgeld.`];
    if (g.soort === 'plaat') return ['Gouden plaat gekocht! Hij verhuist naar een ander vak.'];
    if (g.soort === 'teWeinig') return [`Langs de gouden plaat, maar te weinig munten (${g.prijs} nodig).`];
    return [];
  });
}

export default function Tournee() {
  const bevestig = useBevestig();
  const [acties, setActies] = useState<Actie[] | null | undefined>(undefined);
  const t = useMemo(() => (acties ? speelAf(acties) : null), [acties]);
  /** Tijdens het lopen: de stand van vóór de actie (munten tellen pas bij aankomst). */
  const [vorige, setVorige] = useState<Toestand | null>(null);
  const [loper, setLoper] = useState<{ id: string; vak: number } | null>(null);
  const [rolt, setRolt] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const bezig = vorige !== null || rolt !== null;
  const getoond = vorige ?? t;

  useSchermAan(true);

  useEffect(() => {
    leesTourneeActies().then((a) => setActies(a ?? null));
    return () => timers.current.forEach(clearTimeout);
  }, []);

  function stopAnimatie() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setVorige(null);
    setLoper(null);
    setRolt(null);
  }

  function later(ms: number, doe: () => void) {
    timers.current.push(setTimeout(doe, ms));
  }

  /** Voert een actie uit, bewaart hem en laat de pion de stappen lopen. */
  function doe(a: Actie) {
    if (!t || !acties) return;
    const nieuw = pasToe(t, a);
    if (nieuw === t) return;
    const lijst = [...acties, a];
    setActies(lijst);
    void bewaarTourneeActies(lijst);

    const vanaf = a.type === 'gooi' ? 0 : t.beurt.length;
    const stappen = nieuw.beurt.slice(vanaf).flatMap((g) => (g.soort === 'stap' ? [g.vak] : []));
    const id = nieuw.spelers[nieuw.aanBeurt].id;
    const klaar = () => {
      setVorige(null);
      setLoper(null);
      if (nieuw.beurt.slice(vanaf).some((g) => g.soort === 'plaat')) {
        speel('fanfare');
        trillen([60, 40, 120]);
      }
      if (nieuw.fase.soort === 'einde') speel('fanfare');
    };
    if (!stappen.length || !beweging()) return klaar();
    setVorige(t);
    stappen.forEach((vak, k) =>
      later(k * STAPTIJD, () => {
        setLoper({ id, vak });
        speel('tik');
      }),
    );
    later(stappen.length * STAPTIJD + 120, klaar);
  }

  function gooi() {
    if (!t || bezig) return;
    const worp = toeval(6) + 1;
    if (!beweging()) return doe({ type: 'gooi', worp });
    speel('trek');
    for (let k = 0; k < 6; k++) later(k * 90, () => setRolt(toeval(6) + 1));
    later(600, () => {
      setRolt(null);
      doe({ type: 'gooi', worp });
    });
  }

  function koop(ja: boolean) {
    if (!t) return;
    const kandidaten = plaatKandidaten(t);
    doe(ja ? { type: 'koop', ja, naar: kandidaten[toeval(kandidaten.length)] } : { type: 'koop', ja });
  }

  function maakOngedaan() {
    if (!acties || acties.length < 2) return;
    stopAnimatie();
    const lijst = acties.slice(0, -1);
    setActies(lijst);
    void bewaarTourneeActies(lijst);
  }

  async function stoppen() {
    const ok = await bevestig({
      titel: 'Tour stoppen?',
      tekst: 'De stand gaat verloren. Dit kun je niet ongedaan maken.',
      ja: 'Stoppen',
      gevaarlijk: true,
    });
    if (!ok) return;
    stopAnimatie();
    await bewaarTourneeActies(null);
    ga('/spelen');
  }

  if (acties === undefined) return <div className="laden">Laden…</div>;
  if (!t || !getoond) {
    return (
      <main className="scherm">
        <button type="button" className="terug" onClick={() => ga('/spelen')}>
          ← Spelen
        </button>
        <h1 className="paginatitel">Tournee</h1>
        <div className="melding info">Er is geen tour bezig.</div>
        <button type="button" className="knop groot" onClick={() => ga('/tournee/instellen/1')}>
          Tour instellen
        </button>
      </main>
    );
  }

  const bord = BORDEN[getoond.bordId];
  const aan = getoond.spelers[getoond.aanBeurt];
  const posities = loper ? { [loper.id]: loper.vak } : {};
  const einde = getoond.fase.soort === 'einde';
  // Aan het eind kleurt het scherm in de kleur van de (eerste) winnaar.
  const kleurIndex = einde ? Math.max(0, getoond.spelers.findIndex((s) => s.id === getoond.winnaars[0])) : getoond.aanBeurt;
  const aanKleur = kleurVar(spelerNeon(kleurIndex));
  const laatsteBeurt = getoond.aanBeurt === getoond.spelers.length - 1 && getoond.ronde === getoond.rondes;
  const volgendeSpeler = getoond.spelers[(getoond.aanBeurt + 1) % getoond.spelers.length];
  const ongedaanTekst = laatsteActieTekst(acties?.at(-1));
  const tot = afstand(getoond.bordId, aan.vak, getoond.plaatVak);

  // Wat er gemeld wordt (zichtbaar in het paneel, en voorgelezen via de statusregel).
  let melding = '';
  if (rolt !== null) melding = `${aan.naam} gooit…`;
  else if (vorige && t.worp) melding = `${aan.naam} gooit ${t.worp}.`;
  else if (getoond.fase.soort === 'gooien') melding = `${aan.naam} is aan de beurt.`;
  else if (getoond.fase.soort === 'route') melding = `Welke kant op? Nog ${getoond.fase.rest} ${getoond.fase.rest === 1 ? 'stap' : 'stappen'}.`;
  else if (getoond.fase.soort === 'plaat') melding = `De gouden plaat! Koop je hem voor ${bord.plaatPrijs} munten?`;
  else if (getoond.fase.soort === 'geland')
    melding = [`${aan.naam} gooide ${getoond.worp}.`, ...onderwegTekst(getoond), uitkomstTekst(getoond.fase.uitkomst)].join(' ');

  const winnaars = getoond.spelers.filter((s) => getoond.winnaars.includes(s.id));
  const eindstand = [...getoond.spelers].sort((a, b) => b.platen - a.platen || b.munten - a.munten);

  return (
    <main className="scherm tournee" style={{ '--spelerkleur': aanKleur } as CSSProperties}>
      <div className="tournee-kop">
        <button type="button" className="terug" onClick={() => ga('/spelen')}>
          ← Spelen
        </button>
        <h1 className="tournee-titel">
          {bord.naam}
          <span className="klein-tekst">
            {einde ? 'Tour voorbij' : `Ronde ${getoond.ronde} van ${getoond.rondes}`}
          </span>
        </h1>
      </div>

      <MuntEffect spelers={getoond.spelers.map((s, i) => ({ id: s.id, naam: s.naam, kleur: spelerNeon(i), munten: s.munten }))} />

      {einde ? (
        <section className="winnaar kaart knoppen" aria-labelledby="tour-winnaar">
          <Confetti />
          <svg className="winnaar-beker" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M7 4h10v5a5 5 0 0 1-10 0z M7 6H4a3 3 0 0 0 3 4 M17 6h3a3 3 0 0 1-3 4 M12 14v4 M8 21h8 M9 18h6" />
          </svg>
          <h2 id="tour-winnaar" className="paginatitel">
            {winnaars.length > 1 ? `Gedeelde winst: ${winnaars.map((s) => s.naam).join(' en ')}` : `${winnaars[0]?.naam} wint de tour!`}
          </h2>
          <ol className="eindstand">
            {eindstand.map((s) => (
              <li key={s.id}>
                {s.naam}: {s.platen} {s.platen === 1 ? 'gouden plaat' : 'gouden platen'} · {s.munten} munten
              </li>
            ))}
          </ol>
          <button type="button" className="knop groot" onClick={() => ga('/tournee/instellen/1')}>
            Nieuwe tour
          </button>
          <button type="button" className="knop secundair" onClick={() => ga('/')}>
            Naar start
          </button>
        </section>
      ) : (
        <section className="kaart beurtpaneel" aria-labelledby="tour-beurt">
          <h2 id="tour-beurt" className="beurtnaam">
            {aan.naam}
            <span className="klein-tekst"> is aan de beurt</span>
          </h2>

          {(rolt !== null || (vorige && t.worp)) && (
            <div className="worp">
              <Dobbelsteen ogen={rolt ?? t.worp ?? 1} rolt={rolt !== null} />
            </div>
          )}

          {(bezig || getoond.fase.soort !== 'gooien') && (
            <p className="beurttekst" aria-hidden="true">
              {melding}
            </p>
          )}

          {!bezig && getoond.fase.soort === 'gooien' && (
            <>
              <p className="klein-tekst">
                De gouden plaat ligt {tot} {tot === 1 ? 'vak' : 'vakken'} verder · je hebt {aan.munten} van de {bord.plaatPrijs} munten.
              </p>
              <button type="button" className="knop groot" onClick={gooi}>
                Gooien
              </button>
            </>
          )}

          {!bezig && getoond.fase.soort === 'route' && (
            <div className="knoppen">
              {getoond.fase.opties.map((n) => (
                <button key={n} type="button" className="knop routeknop" onClick={() => doe({ type: 'route', naar: n })}>
                  {bord.routes[n]}
                  {getoond.fase.soort === 'route' && afstand(getoond.bordId, n, getoond.plaatVak) < afstand(getoond.bordId, n, bord.start) && (
                    <span className="klein-tekst">langs de gouden plaat</span>
                  )}
                </button>
              ))}
            </div>
          )}

          {!bezig && getoond.fase.soort === 'plaat' && (
            <div className="knoppen">
              <button type="button" className="knop groot plaatknop" onClick={() => koop(true)}>
                Kopen voor {bord.plaatPrijs}
              </button>
              <button type="button" className="knop secundair" onClick={() => koop(false)}>
                Niet kopen (je hebt {aan.munten})
              </button>
            </div>
          )}

          {!bezig && getoond.fase.soort === 'geland' && (
            <button type="button" className="knop groot" onClick={() => doe({ type: 'volgende' })}>
              {laatsteBeurt ? 'Naar de uitslag' : `Volgende: ${volgendeSpeler.naam}`}
            </button>
          )}
        </section>
      )}

      <p role="status" className="visueel-verborgen">
        {melding}
      </p>

      <div className="tourkaart-vlak">
        <Bord t={getoond} posities={posities} />
      </div>

      <table className="stand" aria-labelledby="tour-stand">
        <caption id="tour-stand" className="visueel-verborgen">
          Stand
        </caption>
        <thead>
          <tr>
            <th scope="col">Speler</th>
            <th scope="col">Platen</th>
            <th scope="col">Munten</th>
            <th scope="col">Jokers</th>
          </tr>
        </thead>
        <tbody>
          {getoond.spelers.map((s, i) => (
            <tr
              key={s.id}
              className={!einde && i === getoond.aanBeurt ? 'aan-beurt' : undefined}
              style={{ '--rijkleur': kleurVar(spelerNeon(i)) } as CSSProperties}
            >
              <th scope="row">{s.naam}</th>
              <td className="getal-platen">
                <Tel n={s.platen} />
              </td>
              <td className="getal-munten">
                <Tel n={s.munten} />
              </td>
              <td>
                <Tel n={s.jokers} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="knoppen tournee-voet">
        {ongedaanTekst && (
          <button type="button" className="knop secundair" onClick={maakOngedaan}>
            Ongedaan maken: {ongedaanTekst}
          </button>
        )}
        <button type="button" className="knop secundair gevaar" onClick={() => void stoppen()}>
          Tour stoppen
        </button>
      </div>
    </main>
  );
}
