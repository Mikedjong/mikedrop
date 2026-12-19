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
import type { Worp } from './Dobbelsteen';
import { TIJDEN } from './tempo';
import { juisteVolgorde, VOLGORDES, volgordeKlopt, volgordeTekst } from './minigames';
import { isFinale, type KaartInfo } from './motor';
import { Onthulling } from './Panelen';
import { RugzakIcoontjes } from './Platenzaak';

export const munten = (n: number) => `${n} ${n === 1 ? 'munt' : 'munten'}`;
export const platen = (n: number) => `${n} ${n === 1 ? 'gouden plaat' : 'gouden platen'}`;
export const LETTERS = ['A', 'B', 'C'];

/** De onderdelen verwachten een sleutel per kaart; die gaat niet mee over de lijn. */
export const metSleutel = (k: PubliekeKaart, i = 0): KaartInfo => ({ ...k, sleutel: `${i}-${k.jaar}` });

export const tourKop = (s: TourStaat) =>
  s.fase.soort === 'einde' || s.fase.soort === 'bonus'
    ? 'Tour voorbij'
    : `Ronde ${s.ronde} van ${s.rondes}${isFinale(s) ? ' · finale' : s.fase.soort === 'minigame' ? ' · minigame' : ''}`;

const ogen = (n: number) => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 6));

/**
 * De worp en de lopende pion nadoen zoals bij de host. `posities` zijn de pionnen
 * die van de stand afwijken. Bij het openen van het scherm niets: dan staat alles goed.
 */
export function useTourLopen(s: TourStaat | null) {
  const [loper, setLoper] = useState<{ id: string; vak: number } | null>(null);
  const [worp, setWorp] = useState<Worp | null>(null);
  const [tel, setTel] = useState(0);
  const [licht, setLicht] = useState<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const vorige = useRef<{ beurt: number; stappen: number; rolt: number; bezig: boolean; vakken: Record<string, number> } | null>(null);

  const stop = () => {
    timers.current.forEach(clearTimeout);
    timers.current.length = 0;
    setLoper(null);
    setWorp(null);
    setTel(0);
    setLicht(null);
  };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Zolang de host rolt, wisselen de ogen. De uitkomst komt daarna uit de stand.
  const rolt = s?.rolt ?? 0;
  useEffect(() => {
    if (!rolt || !beweging()) return;
    setWorp({ ogen: ogen(rolt), rolt: true });
    const wissel = setInterval(() => setWorp({ ogen: ogen(rolt), rolt: true }), 90);
    return () => clearInterval(wissel);
  }, [rolt]);

  // Vóór het tekenen (layout effect), anders staat de pion heel even al op de eindplek.
  useLayoutEffect(() => {
    if (!s) return;
    const v = vorige.current;
    vorige.current = { beurt: s.beurtNr, stappen: s.pad.length, rolt: s.rolt, bezig: s.bezig, vakken: Object.fromEntries(s.spelers.map((p) => [p.id, p.vak])) };
    if (!v) return;
    const id = s.spelers[s.aanBeurt]?.id;
    const nieuw = id ? s.pad.slice(v.beurt === s.beurtNr ? v.stappen : 0) : [];
    const gegooid = v.rolt > 0 && !s.rolt && s.stenen.length > 0;
    if (!nieuw.length && !gegooid) {
      // De host is klaar (of heeft overgeslagen): dan hier ook.
      if (v.bezig && !s.bezig) stop();
      return;
    }
    stop();
    // Klaar bij de host terwijl het hier nog moest beginnen: overgeslagen.
    if (!beweging() || (v.bezig && !s.bezig)) return;
    const tijd = TIJDEN[s.tempo];
    const begin = gegooid ? tijd.rust : 0;
    const totaal = nieuw.length + ('rest' in s.fase ? s.fase.rest : 0);
    const straks = (ms: number, doe: () => void) => timers.current.push(setTimeout(doe, ms));
    if (gegooid) setWorp({ ogen: s.stenen, rolt: false });
    if (nieuw.length) {
      setLoper({ id, vak: v.vakken[id] });
      setTel(totaal);
    }
    nieuw.forEach((vak, i) =>
      straks(begin + i * tijd.stap, () => {
        setWorp(null);
        setLoper({ id, vak });
        setTel(totaal - 1 - i);
        speel('stap');
      }),
    );
    const aankomst = begin + nieuw.length * tijd.stap;
    if (nieuw.length) straks(aankomst, () => setLicht(nieuw[nieuw.length - 1]));
    straks(aankomst + (nieuw.length ? tijd.landen : 0), stop);
  }, [s?.beurtNr, s?.pad.length, s?.rolt, s?.bezig]); // eslint-disable-line react-hooks/exhaustive-deps

  const posities: Record<string, number> = loper ? { [loper.id]: loper.vak } : {};
  return { posities, worp, tel, licht };
}

/** Geluid bij wat er gebeurt. Met `spelerId` (gast) trilt de telefoon bij het eigen antwoord. */
export function useTourGeluiden(s: TourStaat | null, spelerId?: string) {
  const vorige = useRef<TourStaat | null>(null);
  useEffect(() => {
    const v = vorige.current;
    vorige.current = s;
    if (!s || !v) return;
    if (s.rolt && !v.rolt) speel('dobbel', Math.max(0, TIJDEN[s.tempo].rollen - 600) / 1000);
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
