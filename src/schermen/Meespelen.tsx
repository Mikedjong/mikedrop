// Het scherm van een gast: meedoen met de spelcode, je naam kiezen, en dan op je
// eigen telefoon je tijdlijn, munten, jokers en de stand zien. Met een buzzer voor
// de open ronde en verzoeken voor Mikester! en een joker (de host keurt goed).
// Geen Spotify, geen account, geen installatie nodig.
import { useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import { firebaseConfig } from '../online/config';
import { schrijf, SERVERTIJD, verwijder, volg, type Verbinding } from '../online/db';
import {
  leesCode,
  leesGasten,
  leesStaat,
  leesVerzoeken,
  MAX_NAAM,
  toonCode,
  verzoekId,
  verzoekMag,
  type PubliekeKaart,
  type PubliekeSpeler,
  type PubliekeStaat,
  type VerzoekSoort,
} from '../online/protocol';
import { OnlineFout, sessie } from '../online/sessie';
import type { KaartInfo, TeamKleur } from '../spel/motor';
import { naamVan, SpelerNaam, TeamIcoon } from '../onderdelen/Team';
import { isEnter } from '../onderdelen/toetsen';
import { useSchermAan } from '../onderdelen/useSchermAan';
import Woordmerk from '../onderdelen/Woordmerk';
import { ga } from '../router';
import { TijdlijnKiezen, TijdlijnTonen } from './Tijdlijn';
import { decenniumKleur, kleurVar, spelerKleur } from '../onderdelen/kleuren';
import { Confetti, MuntEffect, RollendJaar, Tel, useVersWaar } from '../onderdelen/Effecten';
import { speel } from '../onderdelen/geluid';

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
        <div className="melding info">Meespelen op eigen telefoon is in deze versie van Mikester nog niet ingesteld.</div>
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
          ga(`/mee/${c}`);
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
  const ik = gasten.find((g) => g.uid === uid);
  const koppeling = uid && staat ? staat.koppelingen[uid] : undefined;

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

  if (verbinding === 'geweigerd' || (geladen && !staat)) {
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

  if (!staat || !uid) return <div className="laden">Verbinden met het spel…</div>;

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
        <Aanmelden code={code} uid={uid} staat={staat} />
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
      ) : (
        <Gastscherm
          code={code}
          uid={uid}
          staat={staat}
          spelerId={koppeling.spelerId}
          lidId={koppeling.lidId}
          mijnVerzoek={verzoeken.find((v) => v.uid === uid) ?? null}
          buzzVolgorde={verzoeken
            .filter((v) => v.soort === 'buzz' && v.beurt === staat.beurtNr && staat.koppelingen[v.uid])
            .sort((a, b) => a.tijd - b.tijd)
            .map((v) => v.uid)}
        />
      )}
      <button type="button" className="knop secundair klein" onClick={verlaat}>
        Stoppen met meespelen
      </button>
    </main>
  );
}

/** Kies je naam uit het spel, of meld je aan met een nieuwe naam. */
function Aanmelden({ code, uid, staat }: { code: string; uid: string; staat: PubliekeStaat }) {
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

function Gastscherm({
  code,
  uid,
  staat,
  spelerId,
  lidId,
  mijnVerzoek,
  buzzVolgorde,
}: {
  code: string;
  uid: string;
  staat: PubliekeStaat;
  spelerId: string;
  lidId?: string;
  mijnVerzoek: { id: string; soort: VerzoekSoort; beurt: number } | null;
  buzzVolgorde: string[];
}) {
  const id = useId();
  const [fout, setFout] = useState<string | null>(null);
  const [stelPlek, setStelPlek] = useState<number | null>(null);
  const [stelen, setStelen] = useState(false);
  const ik = staat.spelers.find((s) => s.id === spelerId);
  const aanBeurt = staat.spelers[staat.beurt];
  const mijnBeurt = aanBeurt?.id === spelerId;
  const ikNaam = ik?.leden?.find((l) => l.id === lidId)?.naam ?? ik?.naam ?? '';

  // Nieuwe beurt: keuzes van de vorige beurt vergeten.
  useEffect(() => {
    setStelen(false);
    setStelPlek(null);
    setFout(null);
  }, [staat.beurtNr, staat.fase]);

  const verseWinst = useVersWaar(!!staat.winnaar, true);
  // Winnaar: tromgeroffel bij "En de winnaar is…", fanfare bij de naam.
  useEffect(() => {
    if (!verseWinst) return;
    speel('tromgeroffel', 0.2);
    speel('fanfare', 1.65);
  }, [verseWinst]);

  if (!ik || !aanBeurt) return null;

  const wacht =
    mijnVerzoek && mijnVerzoek.beurt === staat.beurtNr && staat.afgehandeld[uid] !== mijnVerzoek.id ? mijnVerzoek : null;

  async function vraag(soort: VerzoekSoort, extra: { plek?: number; hint?: string } = {}) {
    setFout(null);
    try {
      await schrijf(`spellen/${code}/verzoeken/${uid}`, {
        id: verzoekId(),
        soort,
        beurt: staat.beurtNr,
        ...extra,
        tijd: SERVERTIJD,
      });
      setStelen(false);
    } catch (e) {
      setFout(e instanceof OnlineFout ? e.message : 'Versturen lukte niet. Probeer het opnieuw.');
    }
  }

  const bezet = new Map<number, string>(
    staat.stelers.map((st) => [st.plek, `Mikester! ${naamVan(staat.spelers.find((s) => s.id === st.spelerId) ?? { naam: '' })}`]),
  );
  const o = staat.onthuld;
  const winnaar = staat.winnaar && staat.spelers.find((s) => s.id === staat.winnaar!.spelerId);
  const mijnPlekInRij = buzzVolgorde.indexOf(uid);

  // Het scherm kleurt mee met wie aan de beurt is (of met de winnaar).
  const kleur = kleurVar(spelerKleur(staat.spelers, (winnaar || aanBeurt).id));

  return (
    <div style={{ display: 'contents', '--spelerkleur': kleur } as CSSProperties}>
      <p className="klein-tekst" style={{ margin: 0 }}>
        Je speelt als <strong>{ikNaam}</strong>
        {ik.leden && (
          <>
            {' '}
            in <SpelerNaam s={ik} />
          </>
        )}
      </p>

      <Stand staat={staat} />
      <MuntEffect
        spelers={staat.spelers.map((s) => ({
          id: s.id,
          naam: naamVan(s),
          munten: s.munten,
          kleur: spelerKleur(staat.spelers, s.id),
        }))}
        geluidVoor={spelerId}
      />

      {winnaar ? (
        <section className={`kaart knoppen winnaar${verseWinst ? ' opbouw' : ''}`} aria-labelledby={`${id}-winnaar`}>
          <Confetti aantal={64} na={verseWinst ? 1.6 : 0} />
          {verseWinst && (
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
          <p style={{ margin: 0 }}>{staat.winnaar!.manier === 'kaarten' ? 'Gewonnen met kaarten' : 'Gewonnen met munten'}</p>
        </section>
      ) : (
        <>
          <h1 className="beurtkop" key={aanBeurt.id}>
            <span className="klein-tekst">
              {!mijnBeurt ? 'Aan de beurt' : ik.leden ? 'Jullie zijn aan de beurt' : 'Jij bent aan de beurt'}
            </span>
            <span>
              <SpelerNaam s={aanBeurt} />
            </span>
            {aanBeurt.legt && <span className="aanvoerder">{aanBeurt.legt} legt</span>}
          </h1>

          {staat.fase === 'trekken' && <p className="klein-tekst gast-uitleg">Wachten op het volgende nummer…</p>}

          {staat.fase === 'luisteren' && (
            <>
              <p className="klein-tekst gast-uitleg">
                {mijnBeurt ? 'Luister goed en leg de kaart op de telefoon van de host.' : 'Luister mee…'}
              </p>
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
              {staat.stelers.length > 0 && (
                <ul className="stelers kale-lijst" role="list">
                  {staat.stelers.map((st) => (
                    <li key={st.spelerId}>
                      <strong>Mikester!</strong>{' '}
                      {naamVan(staat.spelers.find((s) => s.id === st.spelerId) ?? { naam: '' })} op{' '}
                      {plekTekst(aanBeurt.tijdlijn, st.plek)}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}

          {o && (
            <div className="onthul-podium">
            <section
              className="onthulling"
              style={{ '--jaarkleur': kleurVar(decenniumKleur(o.kaart.jaar)) } as CSSProperties} aria-labelledby={`${id}-jaar ${id}-titel ${id}-artiest`}>
              <p className={`uitslag ${o.uitslag.goed ? 'goed' : 'fout'}`}>{o.uitslag.goed ? 'Goed!' : 'Helaas, fout'}</p>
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
                  {naamVan(staat.spelers.find((s) => s.id === st.spelerId) ?? { naam: '' })}:{' '}
                  {st.spelerId === o.uitslag.kaartNaar ? 'steelt de kaart!' : st.goed ? 'lag ook goed' : 'lag fout, munt kwijt'}
                </p>
              ))}
              {o.openRonde.map((r) => (
                <p key={r.spelerId} className="klein-tekst" style={{ margin: 0 }}>
                  Open ronde · {naamVan(staat.spelers.find((s) => s.id === r.spelerId) ?? { naam: '' })}:{' '}
                  {r.goed ? 'goed, +1 munt' : 'fout'}
                </p>
              ))}
            </section>
            </div>
          )}

          {verzoekMag(staat, spelerId, 'buzz') && (
            <button
              type="button"
              className="knop groot buzzer"
              onClick={() => {
                speel('buzzer');
                void vraag('buzz');
              }}
              disabled={!!wacht && wacht.soort === 'buzz'}
            >
              Ik weet het!
            </button>
          )}
          {wacht?.soort === 'buzz' && mijnPlekInRij >= 0 && (
            <p className="gast-uitleg" role="status">
              {mijnPlekInRij === 0 ? 'Jij was de eerste! Zeg artiest en titel.' : `Jij drukte als ${mijnPlekInRij + 1}e. Even wachten.`}
            </p>
          )}

          {verzoekMag(staat, spelerId, 'steel') && !wacht && (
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
                    bezet={bezet}
                    bijKiezen={setStelPlek}
                    legend={`Waar hoort het nummer in de tijdlijn van ${naamVan(aanBeurt)}?`}
                  />
                  <div className="rij">
                    <button
                      type="button"
                      className="knop mikesterknop"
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

          {verzoekMag(staat, spelerId, 'joker') && !wacht && staat.hintKeuze.length > 0 && (
            <details className="kaart paneel joker">
              <summary>
                Joker inzetten <span className="klein-tekst">· {meervoud(ik.jokers, 'joker', 'jokers')}</span>
              </summary>
              <div className="knoppen">
                {staat.hintKeuze.map((h) => (
                  <button key={h.id} type="button" className="knop secundair hintknop" onClick={() => vraag('joker', { hint: h.id })}>
                    {h.naam}
                    <span className="klein-tekst">{h.beschrijving}</span>
                  </button>
                ))}
              </div>
            </details>
          )}

          {wacht && wacht.soort !== 'buzz' && (
            <p className="gast-uitleg" role="status">
              {wacht.soort === 'steel' ? 'Mikester! verstuurd.' : 'Joker gevraagd.'} De host keurt het goed.
            </p>
          )}
        </>
      )}

      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      <MijnTijdlijn ik={ik} />
    </div>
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
