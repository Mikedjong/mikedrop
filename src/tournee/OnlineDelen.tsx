// Onderdelen die de telefoon van een gast en het tafelscherm samen gebruiken bij
// Tournee online. Alles komt uit de openbare tourstand: daar staat vóór het
// onthullen niets over het nummer in.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import type { PubliekeHint, PubliekeKaart } from '../online/protocol';
import type { TourStaat } from '../online/tourneeProtocol';
import { beweging, Tel, trillen } from '../onderdelen/Effecten';
import { speel } from '../onderdelen/geluid';
import { kleurVar } from '../onderdelen/kleuren';
import { spelerNeon } from './Bord';
import { BORDEN } from './borden';
import { juisteVolgorde, VOLGORDES, volgordeKlopt, volgordeTekst } from './minigames';
import { isFinale, type KaartInfo } from './motor';
import { Onthulling } from './Panelen';
import { RugzakIcoontjes } from './Platenzaak';

/** Tijd per stap van de pion (ms), zoals bij de host. */
const STAPTIJD = 280;

export const munten = (n: number) => `${n} ${n === 1 ? 'munt' : 'munten'}`;
export const platen = (n: number) => `${n} ${n === 1 ? 'gouden plaat' : 'gouden platen'}`;
export const LETTERS = ['A', 'B', 'C'];

/** De onderdelen verwachten een sleutel per kaart; die gaat niet mee over de lijn. */
export const metSleutel = (k: PubliekeKaart, i = 0): KaartInfo => ({ ...k, sleutel: `${i}-${k.jaar}` });

export const tourKop = (s: TourStaat) =>
  s.fase.soort === 'einde' || s.fase.soort === 'bonus'
    ? 'Tour voorbij'
    : `Ronde ${s.ronde} van ${s.rondes}${isFinale(s) ? ' · finale' : s.fase.soort === 'minigame' ? ' · minigame' : ''}`;

/**
 * De pion laten lopen als er bij de host een stap bij komt. Geeft de posities die
 * van de stand afwijken. Bij het openen van het scherm niets: dan staat alles goed.
 */
export function useTourLopen(s: TourStaat | null): Record<string, number> {
  const [loper, setLoper] = useState<{ id: string; vak: number } | null>(null);
  const vorige = useRef<{ beurt: number; stappen: number; vakken: Record<string, number> } | null>(null);
  // Vóór het tekenen (layout effect), anders staat de pion heel even al op de eindplek.
  useLayoutEffect(() => {
    if (!s) return;
    const v = vorige.current;
    vorige.current = { beurt: s.beurtNr, stappen: s.pad.length, vakken: Object.fromEntries(s.spelers.map((p) => [p.id, p.vak])) };
    const id = s.spelers[s.aanBeurt]?.id;
    const nieuw = v && id ? s.pad.slice(v.beurt === s.beurtNr ? v.stappen : 0) : [];
    if (!v || !nieuw.length || !beweging()) {
      setLoper(null);
      return;
    }
    setLoper({ id, vak: v.vakken[id] });
    const timers = nieuw.map((vak, i) =>
      setTimeout(
        () => {
          setLoper({ id, vak });
          speel('stap');
        },
        (i + 1) * STAPTIJD,
      ),
    );
    timers.push(setTimeout(() => setLoper(null), (nieuw.length + 1) * STAPTIJD));
    return () => timers.forEach(clearTimeout);
    // Alleen opnieuw als er stappen bij komen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s?.beurtNr, s?.pad.length]);
  return loper ? { [loper.id]: loper.vak } : {};
}

/** Geluid bij wat er gebeurt. Met `spelerId` (gast) trilt de telefoon bij het eigen antwoord. */
export function useTourGeluiden(s: TourStaat | null, spelerId?: string) {
  const vorige = useRef<TourStaat | null>(null);
  useEffect(() => {
    const v = vorige.current;
    vorige.current = s;
    if (!s || !v) return;
    const nu = s.fase;
    const was = v.fase;
    const getrokken = (f: TourStaat['fase']) => ('getrokken' in f && f.getrokken) || (f.soort === 'minigame' && f.gestart);
    if (getrokken(nu) && !getrokken(was)) speel('trek');
    if ((nu.soort === 'muziekUitslag' || nu.soort === 'karaokeUitslag') && was.soort !== nu.soort) {
      speel('omdraai');
      if (nu.soort === 'muziekUitslag') {
        speel(nu.goed ? 'goed' : 'fout', 0.25);
        if (spelerId === s.spelers[s.aanBeurt]?.id) trillen(nu.goed ? 60 : [40, 60, 40]);
      }
    }
    if (nu.soort === 'geland' && nu.kaart && was.soort === 'duel') speel('omdraai');
    if (nu.soort === 'minigame' && was.soort === 'minigame') {
      if (nu.onthuld && !was.onthuld) speel('omdraai');
      if (nu.gebuzzd && !was.gebuzzd) speel('buzzer');
    }
    if (nu.soort === 'einde' && was.soort !== 'einde') {
      speel('tromgeroffel');
      speel('fanfare', 1.6);
    }
  }, [s, spelerId]);
}

/** Met een joker gekozen hints (al uitgerekend bij de host). */
export function Hints({ hints }: { hints: PubliekeHint[] }) {
  if (!hints.length) return null;
  return (
    <div className="hints">
      {hints.map((h, i) => (
        <div key={i} className="hint">
          <span className="label">{h.naam}</span>
          <p className="hint-tekst" aria-hidden="true">
            {h.woorden.map((w, j) => (
              <span key={j} className="hint-woord">
                {w}
              </span>
            ))}
          </p>
          <span className="visueel-verborgen">{h.voorlezen}</span>
        </div>
      ))}
    </div>
  );
}

/** Wie heeft wat: platen, munten, kaarten en spullen. */
export function TourStand({ s }: { s: TourStaat }) {
  const einde = s.fase.soort === 'einde' || s.fase.soort === 'bonus';
  return (
    <table className="stand">
      <caption className="visueel-verborgen">Stand</caption>
      <thead>
        <tr>
          <th scope="col">Speler</th>
          <th scope="col">Platen</th>
          <th scope="col">Munten</th>
          <th scope="col">Kaarten</th>
          <th scope="col">Jokers</th>
        </tr>
      </thead>
      <tbody>
        {s.spelers.map((p, i) => (
          <tr
            key={p.id}
            className={!einde && i === s.aanBeurt ? 'aan-beurt' : undefined}
            style={{ '--rijkleur': kleurVar(spelerNeon(i)) } as CSSProperties}
          >
            <th scope="row">
              {p.naam}
              <RugzakIcoontjes spullen={p.spullen} />
            </th>
            <td className="getal-platen">
              <Tel n={p.platen} />
            </td>
            <td className="getal-munten">
              <Tel n={p.munten} />
            </td>
            <td>
              <Tel n={p.tijdlijn.length} />
            </td>
            <td>
              <Tel n={p.jokers} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** De uitslag van een minigame, na het onthullen. */
export function MinigameUitslag({ s }: { s: TourStaat }) {
  const f = s.fase;
  if (f.soort !== 'minigame' || !f.onthuld) return null;
  const { kaarten, antwoorden, munten: prijzen, klaar } = f.onthuld;
  if (!kaarten.length) return <p className="beurttekst">Er zijn geen nummers meer over: deze minigame valt af.</p>;
  const naam = (id: string) => s.spelers.find((p) => p.id === id)?.naam ?? '';
  const jaren = kaarten.map(metSleutel);
  const volgorde = f.id === 'sprint' ? VOLGORDES[juisteVolgorde(jaren)] : kaarten.map((_, i) => i);
  return (
    <>
      {f.id === 'sprint' ? (
        <ol className="tour-fragmenten" aria-label="De goede volgorde, het oudste eerst">
          {volgorde.map((i) => (
            <li key={i}>
              <strong>{LETTERS[i]}</strong> {kaarten[i].jaar} · {kaarten[i].titel}
              <span className="klein-tekst"> · {kaarten[i].artiest}</span>
            </li>
          ))}
        </ol>
      ) : (
        <Onthulling kaart={jaren[0]} />
      )}
      {Object.keys(antwoorden).length > 0 && (
        <ul className="tour-antwoorden" role="list">
          {s.spelers
            .filter((p) => p.id in antwoorden)
            .map((p) => (
              <li key={p.id}>
                <span>
                  {p.naam}:{' '}
                  {f.id === 'sprint'
                    ? `${volgordeTekst(antwoorden[p.id])} · ${volgordeKlopt(jaren, antwoorden[p.id]) ? 'goed' : 'fout'}`
                    : antwoorden[p.id]}
                </span>
                <strong>{prijzen[p.id] ? `+${prijzen[p.id]}` : '0'}</strong>
              </li>
            ))}
        </ul>
      )}
      {f.id === 'snelste' && (
        <p className="beurttekst">
          {!klaar
            ? f.gebuzzd
              ? `${naam(f.gebuzzd)} drukte als eerste. De host kiest wie het goed had.`
              : 'De host kiest wie het als eerste goed had.'
            : Object.keys(prijzen).length
              ? `${naam(Object.keys(prijzen)[0])} was het snelst: ${munten(Object.values(prijzen)[0])}!`
              : 'Niemand had het goed.'}
        </p>
      )}
    </>
  );
}

/** Het einde van de tour: winnaar en eindstand. */
export function Eindstand({ s }: { s: TourStaat }) {
  const winnaars = s.spelers.filter((p) => s.winnaars.includes(p.id));
  const stand = [...s.spelers].sort((a, b) => b.platen - a.platen || b.munten - a.munten);
  return (
    <>
      <h2 className="paginatitel">
        {winnaars.length > 1 ? `Gedeelde winst: ${winnaars.map((p) => p.naam).join(' en ')}` : `${winnaars[0]?.naam} wint de tour!`}
      </h2>
      <ol className="tour-eindstand">
        {stand.map((p) => (
          <li key={p.id}>
            {p.naam}: {platen(p.platen)} · {munten(p.munten)}
          </li>
        ))}
      </ol>
      <p className="klein-tekst">{BORDEN[s.bordId].naam}</p>
    </>
  );
}
