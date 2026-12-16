// Onderdelen van het speelscherm voor munten, jokers, stelen en de open ronde.
import { useId, useRef, useState, type CSSProperties } from 'react';
import type { Antwoord, KaartInfo, Toestand } from '../spel/motor';
import { HINTS, zoekHint } from '../spel/hints';
import type { Instellingen } from '../spel/spelOpslag';
import { naamVan, SpelerNaam } from '../onderdelen/Team';
import { TijdlijnKiezen } from './Tijdlijn';
import { kleurVar, spelerKleur } from '../onderdelen/kleuren';
import { Tel } from '../onderdelen/Effecten';

const meervoud = (n: number, een: string, veel: string) => `${n} ${n === 1 ? een : veel}`;

/** De stand: kaarten, munten en (als ze meedoen) jokers per speler. */
export function Stand({ t }: { t: Toestand }) {
  const kopId = useId();
  const metJokers = t.instellingen.startJokers > 0 || t.instellingen.mikeDrop || t.spelers.some((s) => s.jokers > 0);
  return (
    <table className="stand" aria-labelledby={kopId}>
      <caption id={kopId} className="visueel-verborgen">
        Stand
      </caption>
      <thead>
        <tr>
          <th scope="col">Speler</th>
          <th scope="col">Kaarten</th>
          <th scope="col">Munten</th>
          {metJokers && <th scope="col">Jokers</th>}
        </tr>
      </thead>
      <tbody>
        {t.spelers.map((s, i) => {
          const aanBeurt = i === t.beurt && !t.winnaar;
          return (
            <tr
              key={s.id}
              className={aanBeurt ? 'aan-beurt' : undefined}
              style={{ '--rijkleur': kleurVar(spelerKleur(t.spelers, s.id)) } as CSSProperties}
            >
              <th scope="row">
                <SpelerNaam s={s} />
                {aanBeurt && <span className="visueel-verborgen"> (aan de beurt)</span>}
              </th>
              <td className="getal-kaarten">
                <Tel n={s.tijdlijn.length} />
              </td>
              <td className="getal-munten">
                <Tel n={s.munten} />
              </td>
              {metJokers && (
                <td className="getal-jokers">
                  <Tel n={s.jokers} />
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** De hints die deze beurt met een joker gekozen zijn. */
export function HintsTonen({
  kaart,
  hints,
  instellingen,
}: {
  kaart: KaartInfo;
  hints: string[];
  instellingen: Instellingen;
}) {
  if (!hints.length) return null;
  return (
    <div className="hints">
      {hints.map((id) => {
        const h = zoekHint(id);
        if (!h) return null;
        const w = h.toon(kaart, instellingen.hintOpties[id] ?? {});
        return (
          <div key={id} className="hint">
            <span className="label">{h.naam}</span>
            <p className="hint-tekst" aria-hidden="true">
              {w.woorden.map((woord, i) => (
                <span key={i} className="hint-woord">
                  {woord}
                </span>
              ))}
            </p>
            <span className="visueel-verborgen">{w.voorlezen}</span>
          </div>
        );
      })}
    </div>
  );
}

/** Joker inzetten: kies een hint. */
export function JokerKiezen({
  t,
  instellingen,
  bijKiezen,
}: {
  t: Toestand;
  instellingen: Instellingen;
  bijKiezen: (hintId: string) => void;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const speler = t.spelers[t.beurt];
  const beschikbaar = HINTS.filter((h) => !instellingen.hintsUit.includes(h.id) && !t.hints.includes(h.id));
  if (speler.jokers < 1 || !beschikbaar.length) return null;
  if (!t.instellingen.meerdereJokers && t.hints.length > 0) return null;
  return (
    <details className="kaart paneel joker" ref={ref}>
      <summary>
        Joker inzetten <span className="klein-tekst">· {naamVan(speler)} heeft er {speler.jokers}</span>
      </summary>
      <div className="knoppen">
        <p className="klein-tekst" style={{ margin: 0 }}>
          Kies een hint. Daarna is de joker op.
        </p>
        {beschikbaar.map((h) => (
          <button
            key={h.id}
            type="button"
            className="knop secundair hintknop"
            onClick={() => {
              if (ref.current) ref.current.open = false;
              bijKiezen(h.id);
            }}
          >
            {h.naam}
            <span className="klein-tekst">{h.beschrijving}</span>
          </button>
        ))}
      </div>
    </details>
  );
}

export function plekTekst(tijdlijn: KaartInfo[], plek: number): string {
  if (plek === 0) return `vóór ${tijdlijn[0].jaar}`;
  if (plek === tijdlijn.length) return `na ${tijdlijn[plek - 1].jaar}`;
  return `tussen ${tijdlijn[plek - 1].jaar} en ${tijdlijn[plek].jaar}`;
}

/** Mikester!: een andere speler zet een munt in en wijst een plek aan in de tijdlijn van de speler aan de beurt. */
export function Stelen({
  t,
  plek,
  bijStelen,
}: {
  t: Toestand;
  plek: number | null;
  bijStelen: (spelerId: string, plek: number) => boolean;
}) {
  const id = useId();
  const ref = useRef<HTMLDetailsElement>(null);
  const [steler, setSteler] = useState<string | null>(null);
  const [stelPlek, setStelPlek] = useState<number | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  if (!t.instellingen.stelen) return null;

  const aanBeurt = t.spelers[t.beurt];
  const naam = (sid: string) => naamVan(t.spelers.find((s) => s.id === sid) ?? { naam: '' });
  const kandidaten = t.spelers.filter(
    (s) => s.id !== aanBeurt.id && s.munten > 0 && !t.stelers.some((st) => st.spelerId === s.id),
  );
  const bezet = new Map<number, string>();
  if (plek !== null) bezet.set(plek, `${naamVan(aanBeurt)} ${t.eerstLeggen ? 'legde' : 'legt'} hier`);
  for (const st of t.stelers) bezet.set(st.plek, `Mikester! ${naam(st.spelerId)}`);

  function bevestig() {
    if (!steler) return setFout('Kies eerst wie er steelt.');
    if (stelPlek === null || bezet.has(stelPlek)) return setFout('Kies een plek in de tijdlijn.');
    if (bijStelen(steler, stelPlek)) {
      setSteler(null);
      setStelPlek(null);
      setFout(null);
      if (ref.current) ref.current.open = false;
    }
  }

  return (
    <>
      {t.stelers.length > 0 && (
        <ul className="stelers kale-lijst" role="list">
          {t.stelers.map((st) => (
            <li key={st.spelerId}>
              <strong>Mikester!</strong> {naam(st.spelerId)} zet een munt in op{' '}
              {plekTekst(aanBeurt.tijdlijn, st.plek)}
            </li>
          ))}
        </ul>
      )}
      {kandidaten.length > 0 && (
        <details className="kaart paneel mikester" ref={ref}>
          <summary>Mikester! (stelen)</summary>
          {plek === null ? (
            <p className="klein-tekst" style={{ margin: 0 }}>
              {t.eerstLeggen
                ? `Eerst legt ${naamVan(aanBeurt)} de kaart neer. Daarna kan een ander met een munt een andere plek aanwijzen.`
                : `Laat ${naamVan(aanBeurt)} eerst een plek kiezen. Daarna kan een ander met een munt een andere plek aanwijzen.`}
            </p>
          ) : (
            <div className="knoppen">
              <p className="klein-tekst" style={{ margin: 0 }}>
                Ligt {naamVan(aanBeurt)} fout en de steler goed, dan krijgt de steler de kaart. Ligt de steler fout, dan
                is zijn munt weg.
              </p>
              <fieldset className="kale-groep chips">
                <legend className="label">Wie steelt?</legend>
                {kandidaten.map((s) => (
                  <label key={s.id} className="chip">
                    <input
                      type="radio"
                      name={`${id}-steler`}
                      value={s.id}
                      checked={steler === s.id}
                      onChange={() => {
                        setSteler(s.id);
                        setFout(null);
                      }}
                      className="visueel-verborgen"
                    />
                    <span>
                      <SpelerNaam s={s} /> <span className="klein-tekst">· {meervoud(s.munten, 'munt', 'munten')}</span>
                    </span>
                  </label>
                ))}
              </fieldset>
              <TijdlijnKiezen
                tijdlijn={aanBeurt.tijdlijn}
                plek={stelPlek}
                bezet={bezet}
                bijKiezen={(p) => {
                  setStelPlek(p);
                  setFout(null);
                }}
                legend={`Welke plek in de tijdlijn van ${naamVan(aanBeurt)}?`}
              />
              <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
              <button type="button" className="knop mikesterknop" onClick={bevestig}>
                Mikester!
              </button>
            </div>
          )}
        </details>
      )}
    </>
  );
}

/** Uitkomst van stelen, onder het antwoord. */
export function StelUitslag({ t }: { t: Toestand }) {
  const u = t.uitslag;
  if (!u?.stelers.length) return null;
  const naam = (sid: string) => naamVan(t.spelers.find((s) => s.id === sid) ?? { naam: '' });
  return (
    <ul className="steluitslag kale-lijst" role="list">
      {u.stelers.map((st) => (
        <li key={st.spelerId} className={st.goed ? 'goed' : 'fout'}>
          {st.spelerId === u.kaartNaar
            ? `Mikester! ${naam(st.spelerId)} steelt de kaart.`
            : st.goed
              ? `${naam(st.spelerId)} lag ook goed en houdt zijn munt.`
              : `${naam(st.spelerId)} lag fout: munt kwijt.`}
        </li>
      ))}
    </ul>
  );
}

const ANTWOORD_TEKST: Record<Antwoord, string> = {
  goed: 'Artiest en titel goed: +1 munt.',
  mikedrop: 'Mike Drop! +1 munt en +1 joker.',
  fout: 'Artiest en titel niet goed.',
};

/** Na het onthullen: artiest + titel van de speler aan de beurt, daarna de open ronde. */
export function Munten({
  t,
  bijAntwoord,
  bijOpenRonde,
}: {
  t: Toestand;
  bijAntwoord: (uitkomst: Antwoord) => void;
  bijOpenRonde: (spelerId: string, goed: boolean) => void;
}) {
  const id = useId();
  const [rader, setRader] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);
  const aanBeurt = t.spelers[t.beurt];
  const naam = (sid: string) => naamVan(t.spelers.find((s) => s.id === sid) ?? { naam: '' });

  if (!t.antwoord) {
    return (
      <section className="kaart knoppen" aria-labelledby={`${id}-vraag`}>
        <h2 id={`${id}-vraag`} className="paneelkop">
          Wist {naamVan(aanBeurt)} artiest én titel?
        </h2>
        <div className="rij">
          <button type="button" className="knop goedknop" onClick={() => bijAntwoord('goed')}>
            Ja, +1 munt
          </button>
          <button type="button" className="knop secundair" onClick={() => bijAntwoord('fout')}>
            Nee
          </button>
        </div>
        {t.instellingen.mikeDrop && t.uitslag?.goed && (
          <button type="button" className="knop mikedropknop" onClick={() => bijAntwoord('mikedrop')}>
            Ja, én het exacte jaar: Mike Drop!
          </button>
        )}
      </section>
    );
  }

  const openRondeAan = t.antwoord === 'fout' && t.instellingen.openRonde;
  const iemandGoed = t.openRonde.some((o) => o.goed);
  const kandidaten = t.spelers.filter((s) => s.id !== aanBeurt.id && !t.openRonde.some((o) => o.spelerId === s.id));

  function kies(goed: boolean) {
    if (!rader) return setFout('Kies eerst wie er raadt.');
    bijOpenRonde(rader, goed);
    setRader(null);
    setFout(null);
  }

  return (
    <section className="kaart knoppen" aria-labelledby={`${id}-kop`}>
      <p id={`${id}-kop`} className="paneelkop" style={{ margin: 0 }}>
        {ANTWOORD_TEKST[t.antwoord]}
      </p>
      {openRondeAan && (
        <>
          <h2 className="paneelkop">Open ronde</h2>
          {t.openRonde.length > 0 && (
            <ul className="kale-lijst" role="list">
              {t.openRonde.map((o) => (
                <li key={o.spelerId}>
                  {naam(o.spelerId)}: {o.goed ? 'goed, +1 munt' : 'fout, munt kwijt (als hij er een had)'}
                </li>
              ))}
            </ul>
          )}
          {!iemandGoed && kandidaten.length > 0 ? (
            <>
              <p className="klein-tekst" style={{ margin: 0 }}>
                Wie het eerst roept, mag één keer raden. Goed = +1 munt, fout = 1 munt kwijt.
              </p>
              <fieldset className="kale-groep chips">
                <legend className="label">Wie raadt?</legend>
                {kandidaten.map((s) => (
                  <label key={s.id} className="chip">
                    <input
                      type="radio"
                      name={`${id}-rader`}
                      value={s.id}
                      checked={rader === s.id}
                      onChange={() => {
                        setRader(s.id);
                        setFout(null);
                      }}
                      className="visueel-verborgen"
                    />
                    <span>
                      <SpelerNaam s={s} />
                    </span>
                  </label>
                ))}
              </fieldset>
              <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
              <div className="rij">
                <button type="button" className="knop goedknop" onClick={() => kies(true)}>
                  Goed
                </button>
                <button type="button" className="knop secundair" onClick={() => kies(false)}>
                  Fout
                </button>
              </div>
            </>
          ) : (
            !iemandGoed && (
              <p className="klein-tekst" style={{ margin: 0 }}>
                Iedereen heeft geraden.
              </p>
            )
          )}
        </>
      )}
    </section>
  );
}
