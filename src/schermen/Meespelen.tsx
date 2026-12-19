// Het scherm van een gast: meedoen met de spelcode, je naam kiezen, en dan op je
// eigen telefoon meespelen: in je eigen beurt de kaart trekken, de muziek bedienen,
// je plek kiezen en onthullen. Daarnaast de buzzer (getypt antwoord), Mikester! en
// jokers. De host voert alles uit; alleen zijn telefoon speelt muziek.
// Geen Spotify, geen account, geen installatie nodig.
import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react';
import { firebaseConfig } from '../online/config';
import { schrijf, SERVERTIJD, verwijder, volg, type Verbinding } from '../online/db';
import {
  leesCode,
  leesGasten,
  leesStaat,
  leesVerzoeken,
  MAX_GOK,
  MAX_NAAM,
  toonCode,
  verzoekId,
  verzoekMag,
  type PubliekeKaart,
  type PubliekeSpeler,
  type PubliekeStaat,
  type VerzoekSoort,
  type Waarde,
} from '../online/protocol';
import { OnlineFout, sessie } from '../online/sessie';
import { leesTour, leesTourVerzoeken } from '../online/tourneeProtocol';
import TourneeGast from './TourneeMee';
import type { KaartInfo, TeamKleur } from '../spel/motor';
import { naamVan, SpelerNaam, TeamIcoon } from '../onderdelen/Team';
import { isEnter } from '../onderdelen/toetsen';
import { useSchermAan } from '../onderdelen/useSchermAan';
import Woordmerk from '../onderdelen/Woordmerk';
import { ga } from '../router';
import { TijdlijnKiezen, TijdlijnTonen, TijdlijnUitslag } from './Tijdlijn';
import { decenniumKleur, kleurVar, spelerKleur } from '../onderdelen/kleuren';
import { Confetti, Equalizer, metOvergang, MuntEffect, RollendJaar, Tel, useVersWaar } from '../onderdelen/Effecten';
import { Tafel } from '../onderdelen/Tafel';
import { tafelVanPubliek } from '../spel/tafel';
import { leesInstellingen, wijzigInstellingen } from '../spel/spelOpslag';
import { speel } from '../onderdelen/geluid';
import { useSpelGeluiden } from '../onderdelen/useSpelGeluiden';

const LAATSTE = 'mikester.mee';

/** De tijdlijn-onderdelen verwachten een sleutel per kaart; die gaat niet mee naar gasten. */
const metSleutel = (tl: PubliekeKaart[]): KaartInfo[] => tl.map((k, i) => ({ ...k, sleutel: `${i}-${k.jaar}` }));

const meervoud = (n: number, een: string, veel: string) => `${n} ${n === 1 ? een : veel}`;

export default function Meespelen({ code: uitAdres }: { code?: string }) {
  const code = uitAdres ? leesCode(uitAdres) : null;
  if (!firebaseConfig()) {
    return (
      <main className="scherm">
        <Woordmerk />
        <div className="melding info">Meespelen op eigen telefoon is in deze versie van Mike Drop nog niet ingesteld.</div>
        <button type="button" className="knop secundair" onClick={() => ga('/')}>
          Naar start
        </button>
      </main>
    );
  }
  return code ? <Spel key={code} code={code} /> : <CodeInvoeren />;
}

function CodeInvoeren() {
  const id = useId();
  const [fout, setFout] = useState<string | null>(null);
  const laatste = localStorage.getItem(LAATSTE);
  return (
    <main className="scherm">
      <button type="button" className="terug" onClick={() => ga('/')}>
        ← Start
      </button>
      <h1 className="paginatitel">Meedoen</h1>
      <form
        className="kaart knoppen"
        aria-labelledby={`${id}-kop`}
        onSubmit={(e) => {
          e.preventDefault();
          const invoer = String(new FormData(e.currentTarget).get('spelcode') ?? '');
          const c = leesCode(invoer);
          if (!c) return setFout('Deze code klopt niet. Een spelcode heeft 12 letters en cijfers, zoals ABCD-EFGH-JKMN.');
          // Tweede knop: dit toestel wordt het tafelscherm (alleen meekijken).
          const knop = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
          ga(knop?.value === 'tafel' ? `/tafel/${c}` : `/mee/${c}`);
        }}
      >
        <h2 id={`${id}-kop`} className="paneelkop">
          Spelcode
        </h2>
        <p className="klein-tekst" style={{ margin: 0 }}>
          Scan de QR-code op de telefoon van de host met je camera, of typ de code die daaronder staat.
        </p>
        <label htmlFor={`${id}-code`} className="label">
          Spelcode (12 tekens)
        </label>
        <input
          id={`${id}-code`}
          name="spelcode"
          type="text"
          required
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-describedby={fout ? `${id}-fout` : undefined}
          aria-invalid={fout ? true : undefined}
          onInput={() => setFout(null)}
          className="code-invoer"
        />
        <div role="alert" id={`${id}-fout`}>
          {fout && <div className="melding fout">{fout}</div>}
        </div>
        <button type="submit" className="knop">
          Meedoen
        </button>
        <button type="submit" className="knop secundair" name="als" value="tafel">
          Alleen meekijken als tafelscherm
        </button>
      </form>
      {laatste && leesCode(laatste) && (
        <button type="button" className="knop secundair" onClick={() => ga(`/mee/${laatste}`)}>
          Terug naar spel {toonCode(laatste)}
        </button>
      )}
    </main>
  );
}

function Spel({ code }: { code: string }) {
  useSchermAan();
  const id = useId();
  const [uid, setUid] = useState<string | null>(null);
  const [boom, setBoom] = useState<Record<string, unknown> | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [verbinding, setVerbinding] = useState<Verbinding>('verbinden');
  const [fout, setFout] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(LAATSTE, code);
    let stop = () => {};
    sessie()
      .then((s) => {
        setUid(s.uid);
        stop = volg(
          `spellen/${code}`,
          (w) => {
            setBoom((w as Record<string, unknown>) ?? null);
            setGeladen(true);
          },
          setVerbinding,
        );
      })
      .catch((e) => setFout(e instanceof OnlineFout ? e.message : 'Verbinden lukte niet.'));
    return () => stop();
  }, [code]);

  const staat = useMemo(() => leesStaat(boom?.staat), [boom]);
  const gasten = useMemo(() => leesGasten(boom?.gasten), [boom]);
  const verzoeken = useMemo(() => leesVerzoeken(boom?.verzoeken), [boom]);
  // Dezelfde spelcode kan ook bij Tournee horen: dan is de stand anders opgebouwd.
  const tour = useMemo(() => leesTour(boom?.staat), [boom]);
  const tourVerzoeken = useMemo(() => leesTourVerzoeken(boom?.verzoeken), [boom]);
  const ik = gasten.find((g) => g.uid === uid);
  const koppeling = uid ? (tour ?? staat)?.koppelingen[uid] : undefined;

  if (fout) {
    return (
      <main className="scherm">
        <Woordmerk />
        <div className="melding fout">{fout}</div>
        <button type="button" className="knop secundair" onClick={() => ga('/mee')}>
          Andere code
        </button>
      </main>
    );
  }

  if (verbinding === 'geweigerd' || (geladen && !staat && !tour)) {
    if (localStorage.getItem(LAATSTE) === code) localStorage.removeItem(LAATSTE);
    return (
      <main className="scherm">
        <Woordmerk />
        <div className="melding fout">
          Dit spel bestaat niet (meer). Klopt de code {toonCode(code)}? Een spel verdwijnt als de host stopt, en na 24 uur.
        </div>
        <button type="button" className="knop secundair" onClick={() => ga('/mee')}>
          Andere code
        </button>
      </main>
    );
  }

  const kiesbaar = tour ? { modus: 'individueel' as const, spelers: tour.spelers, koppelingen: tour.koppelingen } : staat;
  if (!kiesbaar || !uid) return <div className="laden">Verbinden met het spel…</div>;

  async function verlaat() {
    try {
      await verwijder(`spellen/${code}/gasten/${uid}`);
    } catch {
      // Niet erg: de host ziet je dan nog even staan.
    }
    localStorage.removeItem(LAATSTE);
    ga('/');
  }

  return (
    <main className="scherm speelscherm meespelen">
      <div className="speelkop">
        <span className="klein-tekst">Spel {toonCode(code)}</span>
        <span className="klein-tekst" role="status">
          {verbinding === 'weg' ? 'Verbinding weg…' : verbinding === 'verbinden' ? 'Verbinden…' : ''}
        </span>
      </div>
      {!ik ? (
        <Aanmelden code={code} uid={uid} staat={kiesbaar} alleenKiezen={!!tour} />
      ) : !koppeling ? (
        <section className="kaart knoppen" aria-labelledby={`${id}-wacht`}>
          <h1 id={`${id}-wacht`} className="paneelkop">
            Hoi {ik.naam}!
          </h1>
          <p style={{ margin: 0 }}>Wacht even: de host voegt je toe aan het spel.</p>
          <button type="button" className="knop secundair klein" onClick={verlaat}>
            Andere naam kiezen
          </button>
        </section>
      ) : tour ? (
        <TourneeGast
          code={code}
          uid={uid}
          staat={tour}
          spelerId={koppeling.spelerId}
          mijnVerzoek={tourVerzoeken.find((v) => v.uid === uid) ?? null}
        />
      ) : (
        staat && <Gastscherm
          code={code}
          uid={uid}
          staat={staat}
          spelerId={koppeling.spelerId}
          lidId={koppeling.lidId}
          mijnVerzoek={verzoeken.find((v) => v.uid === uid) ?? null}
        />
      )}
      <button type="button" className="knop secundair klein" onClick={verlaat}>
        Stoppen met meespelen
      </button>
    </main>
  );
}

/** Kies je naam uit het spel, of meld je aan met een nieuwe naam (niet bij Tournee). */
function Aanmelden({
  code,
  uid,
  staat,
  alleenKiezen,
}: {
  code: string;
  uid: string;
  staat: Pick<PubliekeStaat, 'modus' | 'spelers' | 'koppelingen'>;
  alleenKiezen?: boolean;
}) {
  const id = useId();
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const teams = staat.modus === 'teams';
  const bezet = new Set(Object.values(staat.koppelingen).map((k) => k.lidId ?? k.spelerId));

  async function meld(gegevens: { naam: string; claim?: string; team?: string }) {
    setBezig(true);
    setFout(null);
    try {
      await schrijf(`spellen/${code}/gasten/${uid}`, { ...gegevens, sinds: SERVERTIJD });
    } catch (e) {
      setFout(e instanceof OnlineFout ? e.message : 'Aanmelden lukte niet.');
    } finally {
      setBezig(false);
    }
  }

  const keuzes: { id: string; naam: string; kleur?: TeamKleur; team?: string }[] = teams
    ? staat.spelers.flatMap((s) => (s.leden ?? []).map((l) => ({ id: l.id, naam: l.naam, kleur: s.kleur, team: naamVan(s) })))
    : staat.spelers.map((s) => ({ id: s.id, naam: s.naam }));

  return (
    <>
      <section className="kaart knoppen" aria-labelledby={`${id}-wie`}>
        <h1 id={`${id}-wie`} className="paneelkop">
          Wie ben jij?
        </h1>
        <div className="knoppen">
          {keuzes.map((k) => (
            <button
              key={k.id}
              type="button"
              className="knop secundair naamknop"
              disabled={bezig}
              onClick={() => meld({ naam: k.naam, claim: k.id })}
            >
              <span>
                {k.kleur && <TeamIcoon kleur={k.kleur} />}
                {k.naam}
                {k.team && <span className="klein-tekst"> · {k.team}</span>}
              </span>
              {bezet.has(k.id) && <span className="klein-tekst">al op een telefoon</span>}
            </button>
          ))}
        </div>
      </section>

      {!alleenKiezen && (
      <form
        className="kaart knoppen"
        aria-labelledby={`${id}-nieuw`}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const naam = String(data.get('naam') ?? '').trim();
          if (!naam) return setFout('Vul je naam in.');
          const team = teams ? String(data.get('team') ?? '') || undefined : undefined;
          void meld({ naam, team });
        }}
      >
        <h2 id={`${id}-nieuw`} className="paneelkop">
          Sta je er niet bij?
        </h2>
        <label htmlFor={`${id}-naam`} className="label">
          Je naam
        </label>
        <input
          id={`${id}-naam`}
          name="naam"
          type="text"
          required
          maxLength={MAX_NAAM}
          autoComplete="nickname"
          enterKeyHint="send"
          onKeyDown={(e) => {
            if (isEnter(e)) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
        />
        {teams && (
          <fieldset className="kale-groep chips">
            <legend className="label">Bij welk team?</legend>
            {staat.spelers.map((s, i) => (
              <label key={s.id} className="chip teamchip">
                <input type="radio" name="team" value={s.id} defaultChecked={i === 0} className="visueel-verborgen" />
                <span>
                  <SpelerNaam s={s} />
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
        <button type="submit" className="knop" disabled={bezig}>
          Aanmelden bij de host
        </button>
      </form>
      )}
    </>
  );
}

function Stand({ staat }: { staat: PubliekeStaat }) {
  const kopId = useId();
  const metJokers = staat.regels.mikeDrop || staat.spelers.some((s) => s.jokers > 0);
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
        {staat.spelers.map((s, i) => {
          const aanBeurt = i === staat.beurt && !staat.winnaar;
          return (
            <tr
              key={s.id}
              className={aanBeurt ? 'aan-beurt' : undefined}
              style={{ '--rijkleur': kleurVar(spelerKleur(staat.spelers, s.id)) } as CSSProperties}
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

function plekTekst(tl: PubliekeKaart[], plek: number): string {
  if (!tl.length) return 'een plek';
  if (plek === 0) return `vóór ${tl[0].jaar}`;
  if (plek === tl.length) return `na ${tl[plek - 1].jaar}`;
  return `tussen ${tl[plek - 1].jaar} en ${tl[plek].jaar}`;
}

const aantalKaarten = (n: number) => meervoud(n, 'kaart', 'kaarten');

const ANTWOORD_TEKST = {
  goed: 'Artiest en titel goed: +1 munt',
  fout: 'Artiest en titel niet goed',
  mikedrop: 'MIKE DROP! +1 munt en +1 joker',
} as const;

function Gastscherm({
  code,
  uid,
  staat,
  spelerId,
  lidId,
  mijnVerzoek,
}: {
  code: string;
  uid: string;
  staat: PubliekeStaat;
  spelerId: string;
  lidId?: string;
  mijnVerzoek: { id: string; soort: VerzoekSoort; beurt: number } | null;
}) {
  const id = useId();
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  const [stelPlek, setStelPlek] = useState<number | null>(null);
  const [stelen, setStelen] = useState(false);
  const [lokalePlek, setLokalePlek] = useState<number | null>(null);
  const [mikeDrop, setMikeDrop] = useState(false);
  // Tafelweergave (zelfde instelling als bij de host, per toestel bewaard).
  const [tafelAan, setTafelAan] = useState(() => leesInstellingen().tafel);
  const ik = staat.spelers.find((s) => s.id === spelerId);
  const aanBeurt = staat.spelers[staat.beurt];
  const mijnBeurt = aanBeurt?.id === spelerId;
  const ikNaam = ik?.leden?.find((l) => l.id === lidId)?.naam ?? ik?.naam ?? '';

  // Nieuwe beurt of fase: keuzes van daarvoor vergeten.
  useEffect(() => {
    setStelen(false);
    setStelPlek(null);
    setLokalePlek(null);
    setFout(null);
  }, [staat.beurtNr, staat.fase]);
  // De host heeft de plek doorgekregen (of zelf een andere gekozen): die geldt.
  useEffect(() => setLokalePlek(null), [staat.plek]);

  useSpelGeluiden(staat, { spelerId, mijnBeurt }, () => {
    setMikeDrop(true);
    setTimeout(() => setMikeDrop(false), 2800);
  });
  // De opbouw van het winnaarsscherm alleen als het hier in beeld komt (niet na herladen).
  const verseWinnaar = useVersWaar(staat.winnaarTonen, true);
  const verseOnthulling = useVersWaar(staat.fase === 'onthuld', true);

  if (!ik || !aanBeurt) return null;

  const wacht =
    mijnVerzoek && mijnVerzoek.beurt === staat.beurtNr && staat.afgehandeld[uid] !== mijnVerzoek.id ? mijnVerzoek : null;

  async function vraag(
    soort: VerzoekSoort,
    extra: { plek?: number; hint?: string; waarde?: Waarde; artiest?: string; titel?: string } = {},
  ): Promise<boolean> {
    setFout(null);
    setBezig(true);
    try {
      await schrijf(`spellen/${code}/verzoeken/${uid}`, {
        id: verzoekId(),
        soort,
        beurt: staat.beurtNr,
        ...extra,
        tijd: SERVERTIJD,
      });
      setStelen(false);
      return true;
    } catch (e) {
      setFout(e instanceof OnlineFout ? e.message : 'Versturen lukte niet. Probeer het opnieuw.');
      return false;
    } finally {
      setBezig(false);
    }
  }

  const bezet = new Map<number, string>(
    staat.stelers.map((st) => [st.plek, `Mikester! ${naamVan(staat.spelers.find((s) => s.id === st.spelerId) ?? { naam: '' })}`]),
  );
  const o = staat.onthuld;
  const winnaar = staat.winnaar && staat.spelers.find((s) => s.id === staat.winnaar!.spelerId);
  const mijnBuzz = staat.buzzers.indexOf(spelerId);
  const plek = lokalePlek ?? staat.plek;
  const naam = (sid: string) => naamVan(staat.spelers.find((s) => s.id === sid) ?? { naam: '' });
  // Nieuwe spellen: wie aan de beurt is, legt eerst de kaart neer; daarna pas Mikester!.
  const eerstLeggen = !!staat.regels.eerstLeggen;
  const gelegd = eerstLeggen ? staat.plek : null;
  const kanGestolenWorden =
    staat.regels.stelen &&
    staat.spelers.some(
      (s) => s.id !== aanBeurt.id && s.munten > 0 && !staat.stelers.some((st) => st.spelerId === s.id),
    );
  const moetLeggen = eerstLeggen && gelegd === null && kanGestolenWorden;

  // Het scherm kleurt mee met wie aan de beurt is (of met de winnaar).
  const kleur = kleurVar(spelerKleur(staat.spelers, (winnaar || aanBeurt).id));

  const onthulKaart: KaartInfo | null = o
    ? { ...o.kaart, sleutel: o.uitslag.goed ? `${o.uitslag.plek}-${o.kaart.jaar}` : 'onthuld' }
    : null;

  const onthulling = o && (
    <div className={`onthul-podium${tafelAan && !winnaar && verseOnthulling ? ' na-vlucht' : ''}`}>
      <section
        className="onthulling"
        style={{ '--jaarkleur': kleurVar(decenniumKleur(o.kaart.jaar)) } as CSSProperties}
        aria-labelledby={`${id}-uitslag ${id}-jaar ${id}-titel ${id}-artiest`}
      >
        <p className={`uitslag ${o.uitslag.goed ? 'goed' : 'fout'}`} id={`${id}-uitslag`}>
          {o.uitslag.goed ? 'Goed!' : 'Helaas, fout'}
        </p>
        <p className="onthul-jaar" id={`${id}-jaar`}>
          <RollendJaar jaar={o.kaart.jaar} />
        </p>
        <p className="onthul-titel" id={`${id}-titel`}>
          {o.kaart.titel}
        </p>
        <p className="onthul-artiest" id={`${id}-artiest`}>
          {o.kaart.artiest}
        </p>
        {o.uitslag.stelers.map((st) => (
          <p key={st.spelerId} className="klein-tekst" style={{ margin: 0 }}>
            {naam(st.spelerId)}:{' '}
            {st.spelerId === o.uitslag.kaartNaar ? 'steelt de kaart!' : st.goed ? 'lag ook goed' : 'lag fout, munt kwijt'}
          </p>
        ))}
      </section>
    </div>
  );

  const uitslagTijdlijn = o && onthulKaart && (
    <TijdlijnUitslag
      tijdlijn={metSleutel(aanBeurt.tijdlijn)}
      kaart={onthulKaart}
      uitslag={o.uitslag}
      titel={mijnBeurt && !ik.leden ? 'Jouw tijdlijn' : `Tijdlijn van ${naamVan(aanBeurt)}`}
    />
  );

  const muziekKnoppen = (
    <div className="rij bedieningsrij">
      {staat.fase === 'luisteren' && (
        <button type="button" className="knop secundair klein" disabled={bezig} onClick={() => vraag('muziek', { waarde: 'plus10' })}>
          +10 s
        </button>
      )}
      {staat.fase === 'onthuld' && (
        <button
          type="button"
          className="knop secundair klein"
          disabled={bezig}
          onClick={() => vraag('muziek', { waarde: staat.speelt ? 'pauze' : 'hervat' })}
        >
          {staat.speelt ? 'Pauze' : 'Afspelen'}
        </button>
      )}
      <button type="button" className="knop secundair klein" disabled={bezig} onClick={() => vraag('muziek', { waarde: 'opnieuw' })}>
        Opnieuw
      </button>
    </div>
  );

  // Winnaar in beeld (de host of een gast tikte op "Naar de winnaar").
  if (winnaar && staat.winnaarTonen) {
    return (
      <div style={{ display: 'contents', '--spelerkleur': kleur } as CSSProperties}>
        <section className={`kaart knoppen winnaar${verseWinnaar ? ' opbouw' : ''}`} aria-labelledby={`${id}-winnaar`}>
          <Confetti aantal={64} na={verseWinnaar ? 1.6 : 0} />
          {verseWinnaar && (
            <p className="winnaar-intro" aria-hidden="true">
              En de winnaar is…
            </p>
          )}
          <svg className="winnaar-beker" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
            <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
          </svg>
          <h1 className="paginatitel" id={`${id}-winnaar`} style={{ margin: 0 }}>
            <SpelerNaam s={winnaar} /> wint!
          </h1>
          {winnaar.leden && (
            <p className="klein-tekst" style={{ margin: 0 }}>
              {winnaar.leden.map((l) => l.naam).join(', ')}
            </p>
          )}
          <p className="winnaar-manier" style={{ margin: 0 }}>
            {staat.winnaar!.manier === 'kaarten'
              ? `Gewonnen met kaarten · ${aantalKaarten(winnaar.tijdlijn.length)} in de tijdlijn`
              : `Gewonnen met munten · ${meervoud(winnaar.munten, 'munt', 'munten')}`}
          </p>
          <TijdlijnTonen tijdlijn={metSleutel(winnaar.tijdlijn)} titel={`Tijdlijn van ${naamVan(winnaar)}`} stagger />
        </section>
        <Stand staat={staat} />
      </div>
    );
  }

  const alsTafel = tafelAan && !winnaar;
  const tafel = alsTafel && (
    <Tafel
      stand={tafelVanPubliek(staat)}
      bijStapel={mijnBeurt && !wacht ? () => void vraag('trek') : undefined}
      bijKaart={mijnBeurt ? () => void vraag('muziek', { waarde: staat.speelt ? 'pauze' : 'hervat' }) : undefined}
      bezig={bezig}
    />
  );

  return (
    <div style={{ display: 'contents', '--spelerkleur': kleur } as CSSProperties}>
      <div className="speelkop">
        <p className="klein-tekst" style={{ margin: 0 }}>
          Je speelt als <strong>{ikNaam}</strong>
          {ik.leden && (
            <>
              {' '}
              in <SpelerNaam s={ik} />
            </>
          )}
        </p>
        {!winnaar && (
          <button
            type="button"
            className="weergaveknop"
            aria-pressed={tafelAan}
            onClick={() => {
              speel('tik');
              metOvergang(() => setTafelAan(wijzigInstellingen({ tafel: !tafelAan }).tafel));
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <ellipse cx="12" cy="12" rx="9" ry="6.5" />
              <rect x="10" y="9.5" width="4" height="5" rx="1" />
            </svg>
            Tafel
          </button>
        )}
      </div>

      {!alsTafel && <Stand staat={staat} />}
      <MuntEffect
        spelers={staat.spelers.map((s) => ({
          id: s.id,
          naam: naamVan(s),
          munten: s.munten,
          kleur: spelerKleur(staat.spelers, s.id),
        }))}
      />

      <div role="status" className="mikedrop-plek">
        {mikeDrop && (
          <>
            <Confetti />
            <p className="mikedrop" onClick={() => setMikeDrop(false)}>
              <svg className="mikedrop-microfoon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              MIKE DROP!
            </p>
          </>
        )}
      </div>

      <h1 className={alsTafel ? 'visueel-verborgen' : 'beurtkop'} key={aanBeurt.id}>
        <span className="klein-tekst">
          {!mijnBeurt ? 'Aan de beurt' : ik.leden ? 'Jullie zijn aan de beurt' : 'Jij bent aan de beurt!'}
        </span>
        <span>
          <SpelerNaam s={aanBeurt} />
        </span>
        {aanBeurt.legt && <span className="aanvoerder">{aanBeurt.legt} legt</span>}
      </h1>

      {winnaar ? (
        // Doel gehaald: eerst het antwoord, daarna pas de winnaar (op een tik).
        <>
          {onthulling}
          <section className="kaart knoppen winst-aankondiging" aria-labelledby={`${id}-winst`}>
            <svg className="winnaar-beker" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
              <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
            </svg>
            <h2 className="winst-titel" id={`${id}-winst`}>
              <SpelerNaam s={winnaar} />{' '}
              {staat.winnaar!.manier === 'kaarten'
                ? `heeft ${aantalKaarten(winnaar.tijdlijn.length)}!`
                : `heeft ${meervoud(winnaar.munten, 'munt', 'munten')}!`}
            </h2>
            <button type="button" className="knop groot" disabled={bezig} onClick={() => vraag('winnaar')}>
              Naar de winnaar
            </button>
          </section>
          {uitslagTijdlijn}
        </>
      ) : staat.fase === 'trekken' ? (
        mijnBeurt ? (
          <div className="speelmidden">
            {tafel || (
              <div className="kaartrug" key={staat.beurtNr} aria-hidden="true">
                ?
              </div>
            )}
            <button type="button" className="knop groot" disabled={bezig || !!wacht} onClick={() => vraag('trek')}>
              Trek een kaart
            </button>
            <p className="klein-tekst gast-uitleg">Het nummer speelt op de telefoon van de host.</p>
          </div>
        ) : (
          tafel || <p className="klein-tekst gast-uitleg">Wachten op het volgende nummer…</p>
        )
      ) : staat.fase === 'luisteren' ? (
        <>
          {tafel}
          {!alsTafel && (
          <div className="speelmidden speelzone">
            <Equalizer aan={staat.speelt} kleuren={['violet', 'blauw', 'cyaan', 'lime', 'goud']} />
            {mijnBeurt ? (
              <button
                type="button"
                className="speelknop"
                disabled={bezig}
                onClick={() => vraag('muziek', { waarde: staat.speelt ? 'pauze' : 'hervat' })}
                aria-label={staat.speelt ? 'Pauze' : 'Afspelen'}
              >
                {staat.speelt ? (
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
            ) : (
              <p className="klein-tekst gast-uitleg">{staat.speelt ? 'Luister mee…' : 'De muziek staat op pauze.'}</p>
            )}
            <Equalizer aan={staat.speelt} kleuren={['oranje', 'roze', 'violet', 'cyaan', 'blauw']} />
          </div>
          )}
          {mijnBeurt && muziekKnoppen}

          {staat.hints.length > 0 && (
            <div className="hints">
              {staat.hints.map((h, i) => (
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
          )}

          {mijnBeurt ? (
            <>
              {/* Altijd aanwezig, zodat schermlezers "… de kaart gelegd" voorlezen. */}
              <div role="status">
                {gelegd !== null && (
                  <p className="melding info legt-elders">
                    {ik.leden ? 'Jullie hebben' : 'Je hebt'} de kaart gelegd: {plekTekst(aanBeurt.tijdlijn, gelegd)}.
                    {kanGestolenWorden && ' Nu mogen de anderen Mikester! doen.'}
                  </p>
                )}
              </div>
              {gelegd !== null ? null : (
                <TijdlijnKiezen
                  tijdlijn={metSleutel(aanBeurt.tijdlijn)}
                  plek={plek}
                  bezet={bezet}
                  bijKiezen={(p) => {
                    speel('tik');
                    setLokalePlek(p);
                    // Oudere spellen: de host volgt de gekozen plek live. Nieuwe: pas bij "Leg".
                    if (!eerstLeggen) void vraag('plek', { plek: p });
                  }}
                  legend={ik.leden ? 'Waar leggen jullie de kaart?' : 'Waar leg jij de kaart?'}
                />
              )}
              {moetLeggen ? (
                <button
                  type="button"
                  className="knop groot onthulknop"
                  disabled={bezig}
                  onClick={() => (plek === null ? setFout('Kies eerst een plek in de tijdlijn.') : vraag('plek', { plek }))}
                >
                  Leg de kaart hier
                </button>
              ) : (
                <button
                  type="button"
                  className="knop groot onthulknop"
                  disabled={bezig}
                  onClick={() => {
                    const p = gelegd ?? plek;
                    if (p === null) setFout('Kies eerst een plek in de tijdlijn.');
                    else void vraag('onthul', { plek: p });
                  }}
                >
                  Onthul
                </button>
              )}
              {verzoekMag(staat, spelerId, 'joker') && staat.hintKeuze.length > 0 && (
                <details className="kaart paneel joker">
                  <summary>
                    Joker inzetten <span className="klein-tekst">· {meervoud(ik.jokers, 'joker', 'jokers')}</span>
                  </summary>
                  <div className="knoppen">
                    {staat.hintKeuze.map((h) => (
                      <button
                        key={h.id}
                        type="button"
                        className="knop secundair hintknop"
                        disabled={bezig}
                        onClick={() => vraag('joker', { hint: h.id })}
                      >
                        {h.naam}
                        <span className="klein-tekst">{h.beschrijving}</span>
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </>
          ) : (
            <>
              {staat.plek !== null ? (
                <p className="klein-tekst gast-uitleg">
                  {naamVan(aanBeurt)} {eerstLeggen ? 'heeft de kaart gelegd' : 'legt de kaart'}{' '}
                  {plekTekst(aanBeurt.tijdlijn, staat.plek)}.
                </p>
              ) : (
                eerstLeggen &&
                kanGestolenWorden &&
                ik.munten > 0 && (
                  <p className="klein-tekst gast-uitleg">
                    Eerst legt {naamVan(aanBeurt)} de kaart neer. Daarna kun je Mikester! doen.
                  </p>
                )
              )}
              {staat.stelers.length > 0 && (
                <ul className="stelers kale-lijst" role="list">
                  {staat.stelers.map((st) => (
                    <li key={st.spelerId}>
                      <strong>Mikester!</strong> {naam(st.spelerId)} op {plekTekst(aanBeurt.tijdlijn, st.plek)}
                    </li>
                  ))}
                </ul>
              )}

              {verzoekMag(staat, spelerId, 'buzz') ? (
                <Gok bezig={bezig} bijVersturen={(artiest, titel) => vraag('buzz', { artiest, titel })} />
              ) : (
                mijnBuzz >= 0 && (
                  <p className="gast-uitleg buzz-status" role="status">
                    Je antwoord is binnen ({mijnBuzz + 1}e). Na het onthullen keurt het spel het.
                  </p>
                )
              )}

              {verzoekMag(staat, spelerId, 'steel') && (
                <div className="kaart paneel mikester knoppen">
                  {!stelen ? (
                    <button type="button" className="knop mikesterknop" onClick={() => setStelen(true)}>
                      Mikester! (stelen, kost 1 munt)
                    </button>
                  ) : (
                    <>
                      <TijdlijnKiezen
                        tijdlijn={metSleutel(aanBeurt.tijdlijn)}
                        plek={stelPlek}
                        bezet={
                          staat.plek === null
                            ? bezet
                            : new Map([
                                ...bezet,
                                [staat.plek, `${eerstLeggen ? 'gelegd' : 'gekozen'} door ${naamVan(aanBeurt)}`],
                              ])
                        }
                        bijKiezen={setStelPlek}
                        legend={`Waar hoort het nummer in de tijdlijn van ${naamVan(aanBeurt)}?`}
                      />
                      <div className="rij">
                        <button
                          type="button"
                          className="knop mikesterknop"
                          disabled={bezig}
                          onClick={() => (stelPlek === null ? setFout('Kies eerst een plek.') : vraag('steel', { plek: stelPlek }))}
                        >
                          Mikester!
                        </button>
                        <button type="button" className="knop secundair" onClick={() => setStelen(false)}>
                          Annuleren
                        </button>
                      </div>
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </>
      ) : (
        o && (
          <>
            {tafel}
            {onthulling}
            {!o.antwoord ? (
              mijnBeurt ? (
                <section className="kaart knoppen" aria-labelledby={`${id}-vraag`}>
                  <h2 id={`${id}-vraag`} className="paneelkop">
                    {ik.leden ? 'Wisten jullie artiest én titel?' : 'Wist je artiest én titel?'}
                  </h2>
                  <div className="rij">
                    <button type="button" className="knop goedknop" disabled={bezig} onClick={() => vraag('antwoord', { waarde: 'goed' })}>
                      Ja, +1 munt
                    </button>
                    <button type="button" className="knop secundair" disabled={bezig} onClick={() => vraag('antwoord', { waarde: 'fout' })}>
                      Nee
                    </button>
                  </div>
                  {staat.regels.mikeDrop && o.uitslag.goed && (
                    <button
                      type="button"
                      className="knop mikedropknop"
                      disabled={bezig}
                      onClick={() => vraag('antwoord', { waarde: 'mikedrop' })}
                    >
                      Ja, én het exacte jaar: Mike Drop!
                    </button>
                  )}
                </section>
              ) : (
                <p className="klein-tekst gast-uitleg">Wist {naamVan(aanBeurt)} artiest én titel?</p>
              )
            ) : (
              <section className="kaart knoppen" aria-labelledby={`${id}-antwoord`}>
                <p id={`${id}-antwoord`} className="paneelkop" style={{ margin: 0 }}>
                  {ANTWOORD_TEKST[o.antwoord]}
                </p>
                {o.openRonde.length > 0 && (
                  <ul className="kale-lijst" role="list">
                    {o.openRonde.map((r) => (
                      <li key={r.spelerId}>
                        Open ronde · {naam(r.spelerId)}: {r.goed ? 'goed, +1 munt' : 'fout, munt kwijt'}
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
            {mijnBeurt && o.antwoord && (
              <button type="button" className="knop groot" disabled={bezig || !!wacht} onClick={() => vraag('volgende')}>
                Volgende
              </button>
            )}
            {mijnBeurt && muziekKnoppen}
            {uitslagTijdlijn}
          </>
        )
      )}

      {wacht && !bezig && (
        <p className="klein-tekst gast-uitleg" role="status">
          Doorgeven aan de host…
        </p>
      )}
      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      {!(mijnBeurt && (staat.fase === 'luisteren' || o)) && <MijnTijdlijn ik={ik} />}
    </div>
  );
}

/** "Ik weet het!": typ artiest en titel. Het spel keurt het antwoord na het onthullen. */
function Gok({ bezig, bijVersturen }: { bezig: boolean; bijVersturen: (artiest: string, titel: string) => Promise<boolean> }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const titelRef = useRef<HTMLInputElement>(null);

  if (!open) {
    return (
      <button
        type="button"
        className="knop groot buzzer"
        aria-expanded="false"
        aria-controls={`${id}-formulier`}
        onClick={() => {
          speel('buzzer');
          setOpen(true);
        }}
      >
        Ik weet het!
      </button>
    );
  }

  return (
    <form
      id={`${id}-formulier`}
      className="kaart knoppen gokformulier"
      aria-labelledby={`${id}-kop`}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const artiest = String(data.get('artiest') ?? '').trim();
        const titel = String(data.get('titel') ?? '').trim();
        if (!artiest || !titel) return setFout('Vul artiest én titel in.');
        setFout(null);
        void bijVersturen(artiest, titel);
      }}
    >
      <h2 id={`${id}-kop`} className="paneelkop">
        Wat is het?
      </h2>
      <p className="klein-tekst" style={{ margin: 0 }}>
        Na het onthullen keurt het spel je antwoord (als de speler aan de beurt het niet wist). Goed = +1 munt, fout = 1
        munt kwijt. Wie het eerst verstuurt, gaat voor.
      </p>
      <label htmlFor={`${id}-artiest`} className="label">
        Artiest
      </label>
      <input
        id={`${id}-artiest`}
        name="artiest"
        type="text"
        required
        maxLength={MAX_GOK}
        autoComplete="off"
        enterKeyHint="next"
        // eslint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        onKeyDown={(e) => {
          if (isEnter(e)) {
            e.preventDefault();
            titelRef.current?.focus();
          }
        }}
      />
      <label htmlFor={`${id}-titel`} className="label">
        Titel
      </label>
      <input
        id={`${id}-titel`}
        ref={titelRef}
        name="titel"
        type="text"
        required
        maxLength={MAX_GOK}
        autoComplete="off"
        enterKeyHint="send"
        onKeyDown={(e) => {
          if (isEnter(e)) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
      <div className="rij">
        <button type="submit" className="knop buzzer" disabled={bezig}>
          Versturen
        </button>
        <button type="button" className="knop secundair" onClick={() => setOpen(false)}>
          Annuleren
        </button>
      </div>
    </form>
  );
}

function MijnTijdlijn({ ik }: { ik: PubliekeSpeler }) {
  return (
    <TijdlijnTonen
      tijdlijn={metSleutel(ik.tijdlijn)}
      titel={`${ik.leden ? `Tijdlijn van ${naamVan(ik)}` : 'Jouw tijdlijn'} · ${meervoud(ik.munten, 'munt', 'munten')} · ${meervoud(ik.jokers, 'joker', 'jokers')}`}
    />
  );
}
