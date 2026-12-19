// De opening van een minigame, groot over het hele scherm: op de telefoon van de
// host, die van de gasten en op de tv. De host bepaalt het moment; dit onderdeel
// tekent het alleen en maakt het geluid.
import { useEffect, type CSSProperties } from 'react';
import { trillen } from '../onderdelen/Effecten';
import { speel } from '../onderdelen/geluid';
import { kleurVar, type Neon } from '../onderdelen/kleuren';
import { decenniumNaam } from './Panelen';
import { isMuziekvak, openingInhoud, wachtOpStart, type Beeld, type Gegevens, type Opening as Stand, type OpeningSoort } from './opening';

const KLEUR: Record<OpeningSoort, Neon> = {
  karaoke: 'roze',
  voorNa: 'violet',
  tijdlijn: 'violet',
  artiest: 'violet',
  duel: 'oranje',
  dichtst: 'cyaan',
  snelste: 'lime',
  sprint: 'blauw',
};

/** Lijntekeningen (24 × 24) voor de drie plaatjes en de aankomst. */
const PADEN: Record<Beeld, string> = {
  microfoon: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3z M5 11a7 7 0 0 0 14 0 M12 18v3 M8 21h8',
  tekst: 'M4 5h16v11H9l-5 4z M8 9h8 M8 12h5',
  munten: 'M9 5a6 3 0 1 0 .1 0 M3 8v4c0 1.7 2.7 3 6 3s6-1.3 6-3V8 M9 15v3c0 1.7 2.7 3 6 3s6-1.3 6-3v-6c0-1.4-1.9-2.6-4.5-2.9',
  oor: 'M4 13v-1a8 8 0 0 1 16 0v1 M4 13h3v7H5a1 1 0 0 1-1-1z M20 13h-3v7h2a1 1 0 0 0 1-1z',
  kalender: 'M4 6h16v15H4z M4 10h16 M8 3v4 M16 3v4 M10 14a2 2 0 1 1 2.8 1.8c-.5.3-.8.6-.8 1.2 M12 19v.1',
  lijst: 'M3 12h18 M6 8v8 M12 9v6 M18 8v8',
  doel: 'M12 4a8 8 0 1 0 .1 0 M12 8a4 4 0 1 0 .1 0 M12 12v.1',
  knop: 'M5 15a7 7 0 0 1 14 0 M3 18h18 M12 5V3 M5 8 3.5 6.5 M19 8l1.5-1.5',
};

const Tekening = ({ beeld }: { beeld: Beeld }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <path d={PADEN[beeld]} />
  </svg>
);

/** Het plaatje van de aankomst: een draaiende plaat, twee namen, of het teken van het onderdeel. */
function Aankomstbeeld({ soort, namen }: { soort: OpeningSoort; namen: [string, string] | null }) {
  if (isMuziekvak(soort)) return <span className="opening-plaat" />;
  if (namen)
    return (
      <span className="opening-vs">
        <span>{namen[0]}</span>
        <strong>VS</strong>
        <span>{namen[1]}</span>
      </span>
    );
  return (
    <span className="opening-teken">
      <Tekening beeld={soort === 'karaoke' ? 'microfoon' : soort === 'snelste' ? 'knop' : soort === 'sprint' ? 'lijst' : 'doel'} />
    </span>
  );
}

export default function OpeningScherm({
  opening,
  gegevens,
  bijStart,
  bijDoor,
  bijSluiten,
}: {
  opening: Stand;
  gegevens: Gegevens;
  /** Start-knop bij een duel en groepsminigame; ontbreekt wie niet mag starten. */
  bijStart?: () => void;
  /** Tikken op aankomst of uitleg: meteen door (alleen de host). */
  bijDoor?: () => void;
  /** De opening afbreken (alleen de host). */
  bijSluiten?: () => void;
}) {
  const { soort, moment, tel, decennium } = opening;
  const inhoud = openingInhoud(soort, gegevens);
  const { titel, plaatjes } = inhoud;
  const onder = decennium ? `${inhoud.onder} · ${decenniumNaam(decennium)}` : inhoud.onder;
  const namen: [string, string] | null = soort === 'duel' ? [gegevens.naam, gegevens.tegen ?? ''] : null;
  const wacht = wachtOpStart(soort);
  const voorbereiding = moment === 'aankomst' || moment === 'uitleg';

  useEffect(() => {
    if (moment === 'aankomst') {
      speel(soort === 'duel' ? 'klap' : 'doel');
      if (soort === 'duel') trillen([80, 40, 80]);
    } else if (moment === 'tel') {
      speel('tik');
      trillen(40);
    } else if (moment === 'start') {
      speel('munt');
      trillen(120);
    }
  }, [soort, moment, tel]);

  // Wat een schermlezer hoort: de naam, de uitleg en "Start", niet elke tel.
  const gelezen =
    moment === 'tel' || moment === 'start' ? 'Start!' : `${titel}. ${onder}. ${plaatjes.map((p) => p.tekst).join('. ')}.`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titel}
      className={`opening ${soort === 'karaoke' && moment === 'aankomst' ? 'gordijn' : ''}`} style={{ '--k': kleurVar(KLEUR[soort]) } as CSSProperties}>
      <p className="visueel-verborgen" role="status">
        {gelezen}
      </p>
      {voorbereiding && bijDoor && !(moment === 'uitleg' && wacht) && (
        <button type="button" className="opening-door" onClick={bijDoor} aria-label="Verder" />
      )}

      {moment === 'aankomst' && (
        <div className="opening-midden" aria-hidden="true">
          <Aankomstbeeld soort={soort} namen={namen} />
          <p className="opening-titel">{titel}</p>
          {!namen && <p className="opening-onder">{onder}</p>}
        </div>
      )}

      {moment === 'uitleg' && (
        <div className="opening-midden">
          <p className="opening-titel klein" aria-hidden="true">
            {titel}
          </p>
          <p className="opening-onder" aria-hidden="true">
            {onder}
          </p>
          <ol className="opening-plaatjes" aria-hidden="true">
            {plaatjes.map((p, i) => (
              <li key={i} style={{ '--i': i } as CSSProperties}>
                <Tekening beeld={p.beeld} />
                <span>{p.tekst}</span>
              </li>
            ))}
          </ol>
          {wacht && bijStart && (
            <button type="button" className="knop groot opening-start" onClick={bijStart}>
              Start
            </button>
          )}
          {wacht && !bijStart && <p className="opening-onder">Wachten op Start…</p>}
        </div>
      )}

      {(moment === 'tel' || moment === 'start') && (
        <div className="opening-midden" aria-hidden="true">
          <p className="opening-onder">{soort === 'voorNa' && gegevens.refJaar ? `Vóór of na ${gegevens.refJaar}?` : titel}</p>
          <p key={moment + tel} className={moment === 'start' ? 'opening-tel start' : 'opening-tel'}>
            {moment === 'start' ? 'Start!' : tel}
          </p>
          {namen && <p className="opening-onder">{onder}</p>}
        </div>
      )}

      {voorbereiding && bijSluiten && (
        <button type="button" className="knop secundair klein opening-sluiten" onClick={bijSluiten}>
          Niet nu
        </button>
      )}
    </div>
  );
}
