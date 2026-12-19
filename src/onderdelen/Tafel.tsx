// De tafel: de stapel in het midden, de aflegstapel ernaast en de spelers eromheen.
// Een kaart wordt uit de stapel getrokken, draait om bij het onthullen en vliegt
// daarna naar de speler die hem krijgt, of naar de aflegstapel.
//
// Op de telefoon van de host zit wie aan de beurt is onderaan; op het tafelscherm
// (groot) houdt iedereen zijn vaste plek, met zijn tijdlijn erbij.
//
// Vóór het onthullen staat er niets over het nummer in de pagina: de voorkant van
// de kaart bestaat pas als de kaart onthuld is.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { anderenInVolgorde, getoond, zelfdeKaart, type TafelSpeler, type TafelStand } from '../spel/tafel';
import type { PubliekeKaart } from '../online/protocol';
import { decenniumKleur, kleurVar, spelerKleur } from './kleuren';
import { Equalizer, metOvergangIn, MuntIcoon, RollendJaar, Tel, useVersWaar } from './Effecten';
import { TeamIcoon } from './Team';
import { speel } from './geluid';

/** Zo lang blijft de omgedraaide kaart in het midden liggen voordat hij wegvliegt. */
const VLUCHT_NA_MS = 1900;
/** Daarna de naam van de overgang weer weghalen. */
const NA_VLUCHT_MS = 1000;

const NAAM = 'tafel-kaart';

type Vlucht = 'nee' | 'klaar' | 'vliegt' | 'geland';

const naamVanStoel = (s: TafelSpeler) => (s.teamKleur ? `Team ${s.naam}` : s.naam);

export function Tafel({
  stand,
  groot,
  bijStapel,
  bijKaart,
  bezig,
}: {
  stand: TafelStand;
  /** Tafelscherm: iedereen een vaste plek, met zijn tijdlijn erbij. */
  groot?: boolean;
  /** Tik op de stapel: een kaart trekken (alleen als dat nu mag). */
  bijStapel?: () => void;
  /** Tik op de kaart in het midden: afspelen of pauzeren. */
  bijKaart?: () => void;
  bezig?: boolean;
}) {
  const scope = useRef<HTMLDivElement>(null);
  const onthuld = !!stand.kaart && (stand.fase === 'onthuld' || stand.fase === 'afgelopen');
  // Alleen een vers onthulde kaart vliegt; na herladen ligt hij er al.
  const vers = useVersWaar(onthuld, true);
  const [vlucht, setVlucht] = useState<Vlucht>(onthuld ? 'geland' : 'nee');

  useEffect(() => {
    if (!onthuld) {
      setVlucht('nee');
      return;
    }
    if (!vers) {
      setVlucht('geland');
      return;
    }
    setVlucht('nee');
    const timer = setTimeout(() => setVlucht('klaar'), VLUCHT_NA_MS);
    return () => clearTimeout(timer);
  }, [onthuld, vers, stand.beurtNr]);

  // De kaart heeft nu zijn overgangsnaam: laten vliegen.
  useEffect(() => {
    if (vlucht === 'klaar') {
      // De kaart heeft zijn overgangsnaam al (dit effect draait na het tekenen in de DOM).
      speel(stand.naar ? 'landen' : 'afleggen');
      metOvergangIn(scope.current, () => setVlucht('vliegt'));
      return;
    }
    if (vlucht === 'vliegt') {
      const timer = setTimeout(() => setVlucht('geland'), NA_VLUCHT_MS);
      return () => clearTimeout(timer);
    }
    // stand.naar hoort bij dezelfde beurt; alleen de vlucht stuurt dit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vlucht]);

  const geland = vlucht === 'vliegt' || vlucht === 'geland';
  const g = getoond(stand, geland);
  const kleuren = stand.spelers.map((s) => ({ id: s.id, kleur: s.teamKleur }));
  const kleurVan = (id: string) => kleurVar(spelerKleur(kleuren, id));
  const aanBeurt = stand.spelers[stand.beurt];
  const doelNaam = (id: string | null) => (vlucht === 'vliegt' && stand.naar === id ? NAAM : undefined);
  const nieuw = onthuld && geland && stand.naar ? stand.kaart : null;
  // Veel kaarten op tafel: het grote scherm toont dan alleen de jaartallen.
  const meeste = Math.max(0, ...stand.spelers.map((s) => g.tijdlijnVan(s).length));
  const vol = groot && (meeste > 10 || (stand.spelers.length > 4 && meeste > 4));

  const stoel = (s: TafelSpeler) => (
    <Stoel
      key={s.id}
      s={s}
      kleur={kleurVan(s.id)}
      aanBeurt={s.id === aanBeurt?.id && stand.fase !== 'afgelopen'}
      kaarten={g.kaartenVan(s)}
      doelNaam={doelNaam(s.id)}
      tijdlijn={groot ? g.tijdlijnVan(s) : undefined}
      nieuw={nieuw && stand.naar === s.id ? nieuw : null}
    />
  );

  // Groot: vaste plekken, de helft boven en de helft onder de tafel.
  // Telefoon: de anderen bovenaan in beurtvolgorde, wie aan de beurt is onderaan.
  const boven = groot ? stand.spelers.slice(0, Math.ceil(stand.spelers.length / 2)) : anderenInVolgorde(stand.spelers, stand.beurt);
  const onder = groot ? stand.spelers.slice(Math.ceil(stand.spelers.length / 2)) : aanBeurt ? [aanBeurt] : [];

  const kaartInMidden = stand.fase === 'luisteren' || (onthuld && !geland);

  let midden: ReactNode;
  if (kaartInMidden) {
    midden = (
      <div
        key={stand.beurtNr}
        className={`tafel-kaart${onthuld ? ' omgedraaid' : ''}`}
        style={{ viewTransitionName: vlucht === 'klaar' ? NAAM : undefined, '--spelerkleur': aanBeurt ? kleurVan(aanBeurt.id) : undefined } as CSSProperties}
      >
        <div className="tafel-kaart-binnen">
          <div className="tafel-kaart-rug">
            <span className="tafel-stempel" aria-hidden="true">
              MD
            </span>
            <Equalizer aan={stand.speelt && !onthuld} kleuren={['violet', 'blauw', 'cyaan', 'lime', 'goud']} />
            {bijKaart && stand.fase === 'luisteren' && (
              <button type="button" className="tafel-kaart-knop" onClick={bijKaart} disabled={bezig} aria-label={stand.speelt ? 'Pauze' : 'Afspelen'}>
                {stand.speelt ? (
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <rect x="6" y="5" width="4" height="14" rx="1" />
                    <rect x="14" y="5" width="4" height="14" rx="1" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>
            )}
          </div>
          {stand.kaart && <KaartVoorkant k={stand.kaart} />}
        </div>
      </div>
    );
  } else if (onthuld) {
    const gestolen = !!stand.naar && stand.naar !== aanBeurt?.id;
    const ontvanger = stand.spelers.find((s) => s.id === stand.naar);
    const soort = gestolen ? 'gestolen' : stand.goed ? 'goed' : 'fout';
    midden = (
      <div className={`tafel-uitslag ${soort}`} key={`uitslag-${stand.beurtNr}`} aria-hidden="true">
        <strong>{gestolen ? 'Gestolen!' : stand.goed ? 'Goed!' : 'Fout'}</strong>
        <span>{ontvanger ? `naar ${naamVanStoel(ontvanger)}` : 'naar de aflegstapel'}</span>
      </div>
    );
  } else {
    midden = (
      <div className="tafel-leeg" aria-hidden="true">
        {stand.fase === 'trekken' ? (bijStapel ? 'Tik op de stapel' : 'Wacht op de volgende kaart…') : ''}
      </div>
    );
  }

  const kanTrekken = !!bijStapel && stand.fase === 'trekken';
  const bovenopWeg = onthuld && geland && stand.naar === null ? stand.kaart : null;

  return (
    <div ref={scope} className={`tafel${groot ? ' groot' : ''}${vol ? ' vol' : ''}`}>
      <ul className="tafel-stoelen boven" role="list" aria-label={groot ? 'Spelers aan de overkant' : 'De andere spelers'}>
        {boven.map(stoel)}
      </ul>

      <div className="tafel-midden">
        <div className={`tafel-stapel${kanTrekken ? ' trekbaar' : ''}`}>
          <div className="tafel-stapel-kaarten" aria-hidden="true">
            {stand.stapel > 2 && <span className="tafel-rug laag3" />}
            {stand.stapel > 1 && <span className="tafel-rug laag2" />}
            {stand.stapel > 0 ? (
              <span className="tafel-rug">
                <span className="tafel-stempel">MD</span>
              </span>
            ) : (
              <span className="tafel-rug leeg" />
            )}
          </div>
          {kanTrekken && (
            <button type="button" className="tafel-stapel-knop" onClick={bijStapel} disabled={bezig}>
              <span className="visueel-verborgen">Trek een kaart</span>
            </button>
          )}
          <span className="tafel-bijschrift">
            Stapel · <Tel n={stand.stapel} />
          </span>
        </div>

        <div className="tafel-plek">{midden}</div>

        <div className="tafel-weg">
          <div className="tafel-weg-kaarten" aria-hidden="true">
            {g.afgelegd > 1 && <span className="tafel-rug weg2" />}
            {g.afgelegd > 0 || doelNaam(null) ? (
              <span className="tafel-rug weg1" style={{ viewTransitionName: doelNaam(null) }}>
                {bovenopWeg && <span className="tafel-weg-jaar">{bovenopWeg.jaar}</span>}
              </span>
            ) : (
              <span className="tafel-rug leeg" />
            )}
          </div>
          <span className="tafel-bijschrift">
            Weg · <Tel n={g.afgelegd} />
          </span>
        </div>
      </div>

      <ul className="tafel-stoelen onder" role="list" aria-label={groot ? 'Spelers aan deze kant' : 'Aan de beurt'}>
        {onder.map(stoel)}
      </ul>

      {groot && (
        <p className="visueel-verborgen" role="status">
          {onthuld && stand.kaart
            ? `${stand.goed ? 'Goed' : 'Fout'}: ${stand.kaart.jaar}, ${stand.kaart.titel} van ${stand.kaart.artiest}.`
            : stand.fase === 'luisteren' && aanBeurt
              ? `${naamVanStoel(aanBeurt)} is aan de beurt.`
              : ''}
        </p>
      )}
    </div>
  );
}

/** De voorkant: jaar (in de kleur van het decennium), titel en artiest. */
function KaartVoorkant({ k }: { k: PubliekeKaart }) {
  return (
    <div className="tafel-kaart-voor" style={{ '--jaarkleur': kleurVar(decenniumKleur(k.jaar)) } as CSSProperties} aria-hidden="true">
      <span className="tafel-kaart-jaar">
        <RollendJaar jaar={k.jaar} />
      </span>
      <span className="tafel-kaart-titel">{k.titel}</span>
      <span className="tafel-kaart-artiest">{k.artiest}</span>
    </div>
  );
}

function Stoel({
  s,
  kleur,
  aanBeurt,
  kaarten,
  doelNaam,
  tijdlijn,
  nieuw,
}: {
  s: TafelSpeler;
  kleur: string;
  aanBeurt: boolean;
  kaarten: number;
  /** De kaart vliegt naar deze stoel (overgangsnaam voor het kaartjes-teken). */
  doelNaam?: string;
  /** Alleen op het tafelscherm. */
  tijdlijn?: PubliekeKaart[];
  nieuw: PubliekeKaart | null;
}) {
  const naam = naamVanStoel(s);
  return (
    <li className={`stoel${aanBeurt ? ' aan-beurt' : ''}`} style={{ '--k': kleur } as CSSProperties}>
      <span className="stoel-avatar" aria-hidden="true">
        {s.teamKleur ? <TeamIcoon kleur={s.teamKleur} /> : s.naam.slice(0, 1).toUpperCase()}
      </span>
      <span className="stoel-naam">
        {naam}
        {aanBeurt && <span className="visueel-verborgen"> (aan de beurt)</span>}
      </span>
      {aanBeurt && s.legt && <span className="stoel-legt">{s.legt} legt</span>}
      <span className="stoel-tellers">
        <span className="stoel-kaartjes" style={{ viewTransitionName: doelNaam }}>
          <Tel n={kaarten} />
          <span className="visueel-verborgen"> {kaarten === 1 ? 'kaart' : 'kaarten'},</span>
        </span>
        <span className="stoel-munten">
          <MuntIcoon />
          <Tel n={s.munten} />
          <span className="visueel-verborgen"> {s.munten === 1 ? 'munt' : 'munten'}</span>
        </span>
        {s.jokers > 0 && (
          <span className="stoel-jokers">
            <span aria-hidden="true">J</span>
            <Tel n={s.jokers} />
            <span className="visueel-verborgen"> {s.jokers === 1 ? 'joker' : 'jokers'}</span>
          </span>
        )}
      </span>
      {(s.steelt || s.buzzer > 0) && (
        <span className="stoel-chips">
          {s.steelt && <span className="stoel-chip mikester">Mikester!</span>}
          {s.buzzer > 0 && <span className="stoel-chip buzzer">Ik weet het! #{s.buzzer}</span>}
        </span>
      )}
      {tijdlijn && (
        <ol className="stoel-tijdlijn" role="list" aria-label={`Tijdlijn van ${naam}`}>
          {tijdlijn.map((k, i) => (
            <li
              key={`${i}-${k.jaar}-${k.titel}`}
              className={nieuw && zelfdeKaart(k, nieuw) ? 'nieuw' : undefined}
              style={{ '--jaarkleur': kleurVar(decenniumKleur(k.jaar)) } as CSSProperties}
            >
              <span className="stoel-tl-jaar">{k.jaar}</span>
              <span className="stoel-tl-artiest">{k.artiest}</span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
