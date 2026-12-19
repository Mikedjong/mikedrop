// Tournee op de telefoon van een gast: in je eigen beurt gooi je, kies je je
// route, koop je spullen en antwoord je op de muziekvakken; bij duels en
// minigames speel je mee. Elke tik gaat als verzoek naar de host, die de zet
// uitvoert. Alleen de telefoon van de host speelt muziek.
import { useEffect, useId, useState, type CSSProperties, type FormEvent } from 'react';
import { schrijf, SERVERTIJD } from '../online/db';
import { verzoekId } from '../online/protocol';
import { OnlineFout } from '../online/sessie';
import { duelSpelers, tourMag, type TourActie, type TourStaat, type TourVerzoek } from '../online/tourneeProtocol';
import { MuntEffect } from '../onderdelen/Effecten';
import { kleurVar } from '../onderdelen/kleuren';
import Bonusplaten from '../tournee/Bonusplaten';
import Bord, { spelerNeon } from '../tournee/Bord';
import { BORDEN } from '../tournee/borden';
import { BeurtNaam } from '../tournee/Dobbelsteen';
import { TIJDEN } from '../tournee/tempo';
import OpeningScherm from '../tournee/OpeningScherm';
import { openingGegevens } from '../tournee/opening';
import { zoekMinigame, VOLGORDES, volgordeTekst } from '../tournee/minigames';
import { afstand, DUEL, MUZIEK_GOED, MUZIEK_TITEL, valstrikKandidaten } from '../tournee/motor';
import {
  Eindstand,
  Hints,
  LETTERS,
  metSleutel,
  MinigameUitslag,
  munten,
  platen,
  tourKop,
  TourStand,
  useTourGeluiden,
  useTourLopen,
} from '../tournee/OnlineDelen';
import { Afspelen, decenniumNaam, Onthulling, SpelerKnoppen } from '../tournee/Panelen';
import { GratisSpul, Platenzaak, Rugzak, ValstrikKiezen } from '../tournee/Platenzaak';
import type { SpulId } from '../tournee/spullen';
import { zoekVerrassing } from '../tournee/verrassingen';
import { TijdlijnKiezen, TijdlijnTonen } from './Tijdlijn';

export default function TourneeGast({
  code,
  uid,
  staat: s,
  spelerId,
  mijnVerzoek,
}: {
  code: string;
  uid: string;
  staat: TourStaat;
  spelerId: string;
  mijnVerzoek: TourVerzoek | null;
}) {
  const id = useId();
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  const [plek, setPlek] = useState<number | null>(null);
  const [kiest, setKiest] = useState<{ soort: 'valstrik'; vak: number } | { soort: 'roof' } | null>(null);
  const [invoer, setInvoer] = useState('');
  const { posities, worp, tel, licht } = useTourLopen(s);
  useTourGeluiden(s, spelerId);

  // Nieuwe beurt of nieuw onderdeel: keuzes van daarvoor vergeten.
  useEffect(() => {
    setPlek(null);
    setKiest(null);
    setInvoer('');
    setFout(null);
  }, [s.beurtNr, s.fase.soort]);

  const gevonden = s.spelers.find((p) => p.id === spelerId);
  const aan = s.spelers[s.aanBeurt];
  if (!gevonden || !aan) return null;
  const ik = gevonden;
  const ikIndex = s.spelers.indexOf(ik);
  const bord = BORDEN[s.bordId];
  const f = s.fase;
  const mijnBeurt = aan.id === spelerId;
  const naam = (pid: string) => s.spelers.find((p) => p.id === pid)?.naam ?? '';

  // Een verstuurd verzoek dat de host nog niet heeft afgehandeld: even wachten.
  const wacht = !!mijnVerzoek && mijnVerzoek.beurt === s.beurtNr && s.afgehandeld[uid] !== mijnVerzoek.id;
  const uit = bezig || wacht || s.bezig;
  const mag = (a: TourActie) => tourMag(s, spelerId, a);

  async function zet(actie: TourActie, extra: { keuze?: string; doel?: string; getal?: number } = {}) {
    setFout(null);
    setBezig(true);
    try {
      await schrijf(`spellen/${code}/verzoeken/${uid}`, {
        id: verzoekId(),
        soort: 'tour',
        actie,
        beurt: s.beurtNr,
        ...extra,
        tijd: SERVERTIJD,
      });
      setKiest(null);
    } catch (e) {
      const weg = e instanceof OnlineFout && !e.message.includes('toegang');
      setFout(weg ? (e as Error).message : 'Versturen lukte niet. Heeft de host de nieuwe Firebase-regels al geplaatst?');
    } finally {
      setBezig(false);
    }
  }

  const knop = (tekst: string, doe: () => void, klasse = 'knop groot') => (
    <button type="button" className={klasse} disabled={uit} onClick={doe}>
      {tekst}
    </button>
  );

  const muziekKnoppen = mag('muziek') && (
    <Afspelen
      speelt={s.speelt}
      bezig={uit}
      bijPauze={() => void zet('muziek', { keuze: s.speelt ? 'pauze' : 'hervat' })}
      bijPlusTien={() => void zet('muziek', { keuze: 'plus10' })}
      bijOpnieuw={() => void zet('muziek', { keuze: 'opnieuw' })}
    />
  );

  /** Joker voor een hint. Al gekozen hints staan er niet meer bij. */
  const joker = (al: string[]) => {
    const keuze = s.hintKeuze.filter((h) => !al.includes(h.naam));
    if (!mag('joker') || !keuze.length) return null;
    return (
      <details className="kaart paneel joker">
        <summary>
          Joker inzetten <span className="klein-tekst">· {ik.jokers}</span>
        </summary>
        <div className="knoppen">
          {keuze.map((h) => (
            <button key={h.id} type="button" className="knop secundair hintknop" disabled={uit} onClick={() => void zet('joker', { keuze: h.id })}>
              <strong>{h.naam}</strong>
              <span className="klein-tekst">{h.beschrijving}</span>
            </button>
          ))}
        </div>
      </details>
    );
  };

  /** Een jaartal raden (duel en "dichtst bij"). */
  const jaarFormulier = (verstuur: (jaar: number) => void) => (
    <form
      className="knoppen gokformulier"
      noValidate
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        const jaar = Number(invoer.trim());
        if (!/^\d{4}$/.test(invoer.trim()) || jaar < 1900 || jaar > 2100) {
          setFout('Typ een jaartal van vier cijfers, bijvoorbeeld 1984.');
          return;
        }
        verstuur(jaar);
      }}
    >
      <label className="label" htmlFor={`${id}-jaar`}>
        Jouw jaartal
      </label>
      <input
        id={`${id}-jaar`}
        name="jaartal"
        type="text"
        inputMode="numeric"
        pattern="[0-9]{4}"
        maxLength={4}
        required
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="send"
        value={invoer}
        onChange={(e) => {
          setInvoer(e.target.value);
          setFout(null);
        }}
      />
      <button type="submit" className="knop groot" disabled={uit}>
        Versturen
      </button>
    </form>
  );

  const titelKnoppen = (goedEnArtiest: boolean, bedrag: number) =>
    goedEnArtiest ? (
      <>
        <p className="label">Wat wist je?</p>
        {knop(`Artiest én titel (+${MUZIEK_GOED + MUZIEK_TITEL})`, () => void zet('titel', { keuze: 'ja' }), 'knop goedknop')}
        {knop(`Alleen de artiest (+${MUZIEK_GOED})`, () => void zet('titel', { keuze: 'artiest' }), 'knop goedknop')}
        {knop('De artiest niet: kaart weg', () => void zet('titel', { keuze: 'nee' }), 'knop secundair')}
      </>
    ) : (
      <>
        <p className="label">Wist je artiest én titel?</p>
        <div className="voorna">
          {knop(`Ja (+${bedrag})`, () => void zet('titel', { keuze: 'ja' }), 'knop goedknop')}
          {knop('Nee', () => void zet('titel', { keuze: 'nee' }), 'knop secundair')}
        </div>
      </>
    );

  function paneel() {
    switch (f.soort) {
      case 'gooien': {
        if (!mijnBeurt) return null;
        if (kiest?.soort === 'valstrik') {
          return (
            <ValstrikKiezen
              t={s}
              kandidaten={valstrikKandidaten(s)}
              vak={kiest.vak}
              bijVak={(vak) => setKiest({ soort: 'valstrik', vak })}
              bijLeg={() => void zet('gebruik', { keuze: 'valstrik', getal: kiest.vak })}
              bijTerug={() => setKiest(null)}
            />
          );
        }
        if (kiest?.soort === 'roof') {
          return (
            <>
              <p className="label">Van wie steel je een gouden plaat?</p>
              <SpelerKnoppen
                spelers={s.spelers}
                behalve={spelerId}
                extra={(p) => platen(p.platen)}
                uit={(p) => uit || p.platen === 0}
                bijKiezen={(doel) => void zet('gebruik', { keuze: 'roof', doel })}
              />
              {knop('Toch niet', () => setKiest(null), 'knop secundair')}
            </>
          );
        }
        const gebruik = (spul: SpulId) => {
          if (spul === 'roof') return setKiest({ soort: 'roof' });
          if (spul === 'valstrik') {
            // Begin bij het eerste vrije vak vóór je.
            const ver = (v: number) => afstand(s.bordId, aan.vak, v) || Infinity;
            return setKiest({ soort: 'valstrik', vak: [...valstrikKandidaten(s)].sort((a, b) => ver(a) - ver(b))[0] });
          }
          void zet('gebruik', { keuze: spul });
        };
        return (
          <>
            {knop(s.dubbel ? 'Dubbel gooien' : 'Gooien', () => void zet('gooi'))}
            <Rugzak t={s} bijGebruik={gebruik} />
          </>
        );
      }
      case 'route':
        return (
          mijnBeurt &&
          f.opties.map((n) => (
            <button key={n} type="button" className="knop routeknop" disabled={uit} onClick={() => void zet('route', { getal: n })}>
              {bord.routes[n]}
              {bord.tol[n] && <span className="klein-tekst">kost {munten(bord.tol[n])}</span>}
            </button>
          ))
        );
      case 'plaat':
        return (
          mijnBeurt && (
            <>
              {knop(`Kopen voor ${bord.plaatPrijs}`, () => void zet('plaat', { keuze: 'ja' }), 'knop groot plaatknop')}
              {knop(`Niet kopen (je hebt ${ik.munten})`, () => void zet('plaat', { keuze: 'nee' }), 'knop secundair')}
            </>
          )
        );
      case 'winkel':
        return (
          mijnBeurt && (
            <Platenzaak t={s} rest={f.rest} bijKopen={(spul) => !uit && void zet('koop', { keuze: spul })} bijKlaar={() => !uit && void zet('winkelUit')} />
          )
        );
      case 'jukebox':
        return (
          mijnBeurt && (
            <div className="decenniumknoppen">
              {f.decennia.map((d) => (
                <button key={d} type="button" className="knop secundair" disabled={uit} onClick={() => void zet('decennium', { getal: d })}>
                  {decenniumNaam(d)}
                </button>
              ))}
              {knop('Maakt niet uit', () => void zet('decennium', { getal: 0 }), 'knop secundair')}
            </div>
          )
        );
      case 'biljart':
        return (
          mijnBeurt && (
            <>
              <SpelerKnoppen spelers={s.spelers} behalve={spelerId} uit={() => uit} bijKiezen={(doel) => void zet('uitdagen', { doel })} />
              {knop('Niemand uitdagen', () => void zet('uitdagen', { doel: '' }), 'knop secundair')}
            </>
          )
        );
      case 'danstent':
        return (
          mijnBeurt && (
            <>
              {f.minigames.map((m) => (
                <button key={m} type="button" className="knop secundair" disabled={uit} onClick={() => void zet('kiesMinigame', { keuze: m })}>
                  {zoekMinigame(m)?.naam}
                </button>
              ))}
              {knop('Laat het rad kiezen', () => void zet('kiesMinigame', { keuze: 'rad' }), 'knop secundair')}
            </>
          )
        );
      case 'foodtrucks':
        return mijnBeurt && <GratisSpul bijKiezen={(spul) => !uit && void zet('gratis', { keuze: spul })} />;
      case 'mikester':
        return (
          mijnBeurt && (
            <>
              <SpelerKnoppen
                spelers={s.spelers}
                behalve={spelerId}
                extra={(p) => munten(p.munten)}
                uit={(p) => uit || p.munten === 0}
                bijKiezen={(doel) => void zet('steel', { doel })}
              />
              {s.spelers.every((p) => p.id === spelerId || p.munten === 0) &&
                knop('Niemand heeft munten', () => void zet('steel', { doel: '' }), 'knop secundair')}
            </>
          )
        );
      case 'verrassing':
        return mijnBeurt && knop('Trek een verrassingskaart', () => void zet('verrassing'));
      case 'muziek':
      case 'karaoke': {
        if (!mijnBeurt) return null;
        if (!f.getrokken) return knop('Speel het nummer', () => void zet('trek'));
        return (
          <>
            {muziekKnoppen}
            <Hints hints={f.hints} />
            {joker(f.hints.map((h) => h.naam))}
            {f.soort === 'karaoke' ? (
              knop('Onthul', () => void zet('onthul'))
            ) : f.vraag.soort === 'voorNa' ? (
              <>
                <p className="klein-tekst" style={{ margin: 0 }}>
                  Vergelijk met {f.vraag.ref.titel} van {f.vraag.ref.artiest} ({f.vraag.ref.jaar}) uit je tijdlijn.
                </p>
                <div className="voorna">
                  {knop(`Vóór ${f.vraag.ref.jaar}`, () => void zet('leg', { getal: 0 }))}
                  {knop(`Na ${f.vraag.ref.jaar}`, () => void zet('leg', { getal: 1 }))}
                </div>
              </>
            ) : (
              <>
                {f.vraag.soort === 'artiest' && (
                  <p className="klein-tekst">Zeg ook hardop wie de artiest is, vóór je de kaart legt.</p>
                )}
                {ik.tijdlijn.length > 0 ? (
                  <TijdlijnKiezen tijdlijn={ik.tijdlijn.map(metSleutel)} plek={plek} bijKiezen={setPlek} legend="Jouw tijdlijn" />
                ) : (
                  <p className="klein-tekst">Je tijdlijn is nog leeg: dit nummer is altijd goed.</p>
                )}
                {knop('Leg de kaart hier', () => {
                  if (ik.tijdlijn.length && plek === null) return setFout('Kies eerst een plek in je tijdlijn.');
                  void zet('leg', { getal: plek ?? 0 });
                })}
              </>
            )}
          </>
        );
      }
      case 'muziekUitslag':
        return (
          <>
            <Onthulling kaart={metSleutel(f.kaart)} uitslag={{ goed: f.goed, tekst: f.goed ? 'Goed!' : 'Helaas, fout' }} />
            {mijnBeurt && titelKnoppen(f.goed && bord.muziekvraag === 'artiest', MUZIEK_TITEL)}
          </>
        );
      case 'karaokeUitslag':
        return (
          <>
            <Onthulling kaart={metSleutel(f.kaart)} />
            {mijnBeurt && titelKnoppen(false, bord.karaoke)}
          </>
        );
      case 'duel': {
        if (!f.tegen) {
          return (
            mijnBeurt && (
              <>
                <p className="label">Wie daag je uit? Wie het dichtst bij zit, krijgt {munten(DUEL)} van de ander.</p>
                <SpelerKnoppen spelers={s.spelers} behalve={spelerId} uit={() => uit} bijKiezen={(doel) => void zet('uitdagen', { doel })} />
              </>
            )
          );
        }
        const eigen = f.hints.filter((h) => h.speler === spelerId).map((h) => h.hint);
        const doetMee = duelSpelers(s).includes(spelerId);
        return (
          <>
            {!f.getrokken && mijnBeurt && knop('Speel het nummer', () => void zet('trek'))}
            {muziekKnoppen}
            {f.getrokken && doetMee && !f.gegokt.includes(spelerId) && (
              <>
                <Hints hints={eigen} />
                {joker(eigen.map((h) => h.naam))}
                {jaarFormulier((jaar) => void zet('gok', { getal: jaar }))}
              </>
            )}
            {doetMee && f.gegokt.includes(spelerId) && <p className="beurttekst">Je jaartal is binnen. Wacht op de ander.</p>}
          </>
        );
      }
      case 'geland': {
        const verrassing = f.verrassing ? zoekVerrassing(f.verrassing) : null;
        return (
          <>
            {f.kaart && (
              <Onthulling
                kaart={metSleutel(f.kaart)}
                uitslag={f.goed === null ? undefined : { goed: f.goed, tekst: f.goed ? 'Goed!' : 'Helaas, fout' }}
              />
            )}
            {verrassing && (
              <div className="verrassingskaart">
                <strong>{verrassing.titel}</strong>
                <span>{verrassing.tekst}</span>
              </div>
            )}
            {mag('volgende') && knop(s.volgende || 'Volgende', () => void zet('volgende'))}
          </>
        );
      }
      case 'minigame':
        return minigamePaneel(f);
      case 'bonus':
        return (
          <>
            <Bonusplaten t={s} bonussen={f.bonussen} />
            {knop('En de winnaar is…', () => void zet('volgende'))}
          </>
        );
      case 'einde':
        return <Eindstand s={s} />;
    }
  }

  function minigamePaneel(f: Extract<TourStaat['fase'], { soort: 'minigame' }>) {
    const spel = f.id ? zoekMinigame(f.id) : null;
    const eigen = f.hints.filter((h) => h.speler === spelerId);
    const nr = f.id === 'sprint' ? f.fragment : 0;
    const binnen = f.geantwoord.includes(spelerId);
    return (
      <>
        <p className="minigame-label">{f.extra ? 'Theater · extra minigame' : `Minigame · ronde ${s.ronde}`}</p>
        <h3 className="minigame-naam">{spel ? spel.naam : 'Tijd voor een minigame!'}</h3>
        {mag('mgDraai') && knop('Kies de minigame', () => void zet('mgDraai'))}
        {mag('mgKies') &&
          f.keuzes.map((m) => (
            <button key={m} type="button" className="knop secundair" disabled={uit} onClick={() => void zet('mgKies', { keuze: m })}>
              {zoekMinigame(m)?.naam}
            </button>
          ))}
        {spel && !f.gestart && !f.onthuld && (
          <>
            <p className="beurttekst">{spel.uitleg}</p>
            {knop('Start de minigame', () => void zet('mgStart'))}
          </>
        )}
        {f.gestart && !f.onthuld && (
          <>
            {muziekKnoppen}
            {f.id === 'sprint' && (
              <div className="fragmentknoppen" role="group" aria-label="Fragmenten">
                {LETTERS.map((l, i) => (
                  <button
                    key={l}
                    type="button"
                    className="knop secundair fragmentknop"
                    aria-pressed={f.fragment === i}
                    disabled={uit}
                    onClick={() => void zet('mgFragment', { getal: i })}
                  >
                    Fragment {l}
                  </button>
                ))}
              </div>
            )}
            <Hints hints={eigen.filter((h) => h.nr === nr).map((h) => h.hint)} />
            {joker(eigen.filter((h) => h.nr === nr).map((h) => h.hint.naam))}
            {binnen ? (
              <p className="beurttekst" role="status">
                Je antwoord is binnen.
              </p>
            ) : f.id === 'dichtst' ? (
              jaarFormulier((jaar) => void zet('mgAntwoord', { getal: jaar }))
            ) : f.id === 'sprint' ? (
              <>
                <label className="label" htmlFor={`${id}-volgorde`}>
                  Jouw volgorde, het oudste eerst
                </label>
                <select id={`${id}-volgorde`} name="volgorde" value={invoer} onChange={(e) => setInvoer(e.target.value)}>
                  <option value="" disabled>
                    Kies…
                  </option>
                  {VOLGORDES.map((_, v) => (
                    <option key={v} value={v}>
                      {volgordeTekst(v)}
                    </option>
                  ))}
                </select>
                {knop('Versturen', () => {
                  if (invoer === '') return setFout('Kies eerst een volgorde.');
                  void zet('mgAntwoord', { getal: Number(invoer) });
                })}
              </>
            ) : (
              <>
                <p className="beurttekst">Weet je het? Druk en zeg artiest en titel hardop!</p>
                {knop('Ik weet het!', () => void zet('mgBuzz'), 'knop groot buzzerknop')}
              </>
            )}
            {f.geantwoord.length > 0 && <p className="klein-tekst">Binnen: {f.geantwoord.map(naam).join(', ')}</p>}
          </>
        )}
        <MinigameUitslag s={s} />
        {mag('volgende') && knop(s.volgende || 'Volgende', () => void zet('volgende'))}
      </>
    );
  }

  return (
    <>
      <MuntEffect
        spelers={s.spelers.map((p, i) => ({ id: p.id, naam: p.naam, kleur: spelerNeon(i), munten: p.munten }))}
        geluidVoor={spelerId}
      />
      {s.opening && (
        <OpeningScherm
          opening={s.opening}
          gegevens={openingGegevens(s)}
          bijStart={mag('openingStart') && !wacht && !bezig ? () => void zet('openingStart') : undefined}
        />
      )}
      <BeurtNaam beurtNr={s.beurtNr} gooien={f.soort === 'gooien'} naam={mijnBeurt ? 'Jij!' : aan.naam} kleur={spelerNeon(s.aanBeurt)} duur={TIJDEN[s.tempo].naam} />
      <div className="tournee-kop">
        <h1 className="tournee-titel">
          {bord.naam}
          <span className="klein-tekst">{tourKop(s)}</span>
        </h1>
      </div>
      <p className="tour-ik" style={{ '--k': kleurVar(spelerNeon(ikIndex)) } as CSSProperties}>
        <strong>{ik.naam}</strong> · {platen(ik.platen)} · {munten(ik.munten)}
      </p>

      {s.nieuws.length > 0 && (
        <ul className="tournieuws" role="list">
          {s.nieuws.map((n, i) => (
            <li key={i}>{n}</li>
          ))}
        </ul>
      )}

      <section
        className="kaart beurtpaneel knoppen"
        aria-label={mijnBeurt ? 'Jouw beurt' : `Beurt van ${aan.naam}`}
        style={{ '--spelerkleur': kleurVar(spelerNeon(s.aanBeurt)) } as CSSProperties}
      >
        {f.soort !== 'einde' && f.soort !== 'bonus' && f.soort !== 'minigame' && (
          <h2 className="beurtnaam">
            {mijnBeurt ? 'Jij bent aan de beurt' : aan.naam}
            {!mijnBeurt && <span className="klein-tekst"> is aan de beurt</span>}
          </h2>
        )}
        <p className={f.soort === 'minigame' && !f.onthuld ? 'visueel-verborgen' : 'beurttekst'} role="status">
          {s.tekst}
        </p>
        {!s.bezig && paneel()}
        {(wacht || bezig) && (
          <p className="klein-tekst" role="status">
            Verstuurd…
          </p>
        )}
        <div role="alert">{fout && <p className="melding fout">{fout}</p>}</div>
      </section>

      <Bord
        t={s}
        posities={posities}
        worp={worp}
        tel={tel}
        licht={licht}
        tempo={s.tempo}
        kies={
          kiest?.soort === 'valstrik' && f.soort === 'gooien' && mijnBeurt
            ? { kandidaten: valstrikKandidaten(s), vak: kiest.vak, bijKiezen: (vak) => setKiest({ soort: 'valstrik', vak }) }
            : null
        }
      />
      <TourStand s={s} />
      <TijdlijnTonen tijdlijn={ik.tijdlijn.map(metSleutel)} titel="Jouw tijdlijn" />
    </>
  );
}
