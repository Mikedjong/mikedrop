// Het tafelscherm: een tablet, laptop of tv midden op tafel die meekijkt met een
// online spel. Je ziet de stapel, de kaart die getrokken wordt en omdraait, waar
// hij heen vliegt, en ieders tijdlijn. Iedereen speelt op zijn eigen telefoon.
//
// Dit scherm kijkt alleen: het meldt zich niet aan als speler en stuurt niets.
// Het leest alleen de openbare spelstand, waar vóór het onthullen niets over het
// nummer in staat. Het speelt geen muziek, wel de geluidseffecten.
import { lazy, Suspense, useEffect, useId, useMemo, useState, type CSSProperties } from 'react';
import { firebaseConfig, meedoenLink } from '../online/config';
import { volg, type Verbinding } from '../online/db';
import { leesCode, leesStaat, toonCode, type PubliekeStaat } from '../online/protocol';
import { OnlineFout, sessie } from '../online/sessie';
import { leesTour } from '../online/tourneeProtocol';
import TourneeTafel from './TourneeTafel';
import { tafelVanPubliek } from '../spel/tafel';
import { Tafel } from '../onderdelen/Tafel';
import { Confetti, MuntEffect, useVersWaar } from '../onderdelen/Effecten';
import { useSpelGeluiden } from '../onderdelen/useSpelGeluiden';
import { useSchermAan } from '../onderdelen/useSchermAan';
import { naamVan, SpelerNaam } from '../onderdelen/Team';
import { kleurVar, spelerKleur } from '../onderdelen/kleuren';
import Woordmerk from '../onderdelen/Woordmerk';
import { PasIn, TvVlak } from '../onderdelen/TvVlak';
import { ga } from '../router';

const QrCode = lazy(() => import('../onderdelen/QrCode'));

const VERBINDING: Partial<Record<Verbinding, string>> = {
  verbinden: 'Verbinden…',
  weg: 'Verbinding weg, opnieuw proberen…',
};

export default function Tafelscherm({ code: uitAdres }: { code?: string }) {
  const code = uitAdres ? leesCode(uitAdres) : null;
  if (!firebaseConfig()) {
    return (
      <main className="scherm">
        <Woordmerk />
        <div className="melding info">Het tafelscherm hoort bij meespelen op eigen telefoon, en dat is in deze versie nog niet ingesteld.</div>
        <button type="button" className="knop secundair" onClick={() => ga('/')}>
          Naar start
        </button>
      </main>
    );
  }
  return code ? <TafelLive key={code} code={code} /> : <CodeKiezen />;
}

function CodeKiezen() {
  const id = useId();
  const [fout, setFout] = useState<string | null>(null);
  return (
    <main className="scherm">
      <button type="button" className="terug" onClick={() => ga('/')}>
        ← Start
      </button>
      <h1 className="paginatitel">Tafelscherm</h1>
      <form
        className="kaart knoppen"
        aria-labelledby={`${id}-kop`}
        onSubmit={(e) => {
          e.preventDefault();
          const c = leesCode(String(new FormData(e.currentTarget).get('spelcode') ?? ''));
          if (!c) return setFout('Deze code klopt niet. Een spelcode heeft 12 letters en cijfers, zoals ABCD-EFGH-JKMN.');
          ga(`/tafel/${c}`);
        }}
      >
        <h2 id={`${id}-kop`} className="paneelkop">
          Spelcode
        </h2>
        <p className="klein-tekst" style={{ margin: 0 }}>
          De code staat op de telefoon van de host, in het spelmenu onder Meespelen op eigen telefoon.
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
          Tafelscherm openen
        </button>
      </form>
    </main>
  );
}

/**
 * `bijWeg` = dit is de gekoppelde tv (TvScherm): meteen de tafel, en terug naar
 * het wachtscherm als het spel er niet (meer) is.
 */
export function TafelLive({ code, bijWeg }: { code: string; bijWeg?: () => void }) {
  useSchermAan();
  const id = useId();
  const [gestart, setGestart] = useState(!!bijWeg);
  const [ruw, setRuw] = useState<unknown>(null);
  const [geladen, setGeladen] = useState(false);
  const [verbinding, setVerbinding] = useState<Verbinding>('verbinden');
  const [fout, setFout] = useState<string | null>(null);

  useEffect(() => {
    let stop = () => {};
    let weg = false;
    sessie()
      .then(() => {
        if (weg) return;
        // Alleen de openbare spelstand: niet wie er meedoet of wat er getypt wordt.
        stop = volg(
          `spellen/${code}/staat`,
          (w) => {
            setRuw(w);
            setGeladen(true);
          },
          setVerbinding,
        );
      })
      .catch((e) => setFout(e instanceof OnlineFout ? e.message : 'Verbinden lukte niet.'));
    return () => {
      weg = true;
      stop();
    };
  }, [code]);

  const staat = useMemo(() => leesStaat(ruw), [ruw]);
  // Een tour (Tournee) heeft een eigen stand en een eigen tafelbeeld.
  const tour = useMemo(() => leesTour(ruw), [ruw]);

  const weg = !!fout || verbinding === 'geweigerd' || (geladen && !staat && !tour);
  useEffect(() => {
    if (weg) bijWeg?.();
    // Eén keer melden per keer dat het spel verdwijnt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weg]);

  if (weg) {
    if (bijWeg) return null;
    return (
      <main className="scherm">
        <Woordmerk />
        <div className="melding fout">
          {fout ?? `Dit spel bestaat niet (meer). Klopt de code ${toonCode(code)}? Een spel verdwijnt als de host stopt, en na 24 uur.`}
        </div>
        <button type="button" className="knop secundair" onClick={() => ga('/tafel')}>
          Andere code
        </button>
      </main>
    );
  }

  if (!staat && !tour) return <div className="laden">Verbinden met het spel…</div>;

  if (!gestart) {
    return (
      <main className="scherm">
        <Woordmerk />
        <section className="kaart knoppen" aria-labelledby={`${id}-kop`}>
          <h2 id={`${id}-kop`} className="paneelkop">
            Tafelscherm · spel {toonCode(code)}
          </h2>
          <p style={{ margin: 0 }}>
            {tour
              ? 'Zet dit scherm neer waar iedereen het ziet. Het laat de hele tourkaart zien, wie er aan de beurt is en de stand. Dit scherm kijkt alleen mee.'
              : 'Zet dit scherm midden op tafel. Het laat de stapel zien, de kaart die omdraait en waar hij heen gaat, en ieders tijdlijn. Iedereen speelt op zijn eigen telefoon; dit scherm kijkt alleen mee.'}
          </p>
          <p className="klein-tekst" style={{ margin: 0 }}>
            Het speelt geen muziek, wel de geluidseffecten. Zet het geluid van dit scherm aan.
          </p>
          <button
            type="button"
            className="knop groot"
            onClick={() => {
              setGestart(true);
              // Beeldvullend als het kan; anders gewoon in het venster.
              document.documentElement.requestFullscreen?.().catch(() => {});
            }}
          >
            Tafel starten
          </button>
        </section>
      </main>
    );
  }

  return (
    <TvVlak>
      {tour ? <TourneeTafel code={code} staat={tour} verbinding={verbinding} /> : staat && <TafelBeeld code={code} staat={staat} verbinding={verbinding} />}
    </TvVlak>
  );
}

function TafelBeeld({ code, staat, verbinding }: { code: string; staat: PubliekeStaat; verbinding: Verbinding }) {
  const id = useId();
  const [mikeDrop, setMikeDrop] = useState(false);
  useSpelGeluiden(staat, {}, () => {
    setMikeDrop(true);
    setTimeout(() => setMikeDrop(false), 2800);
  });
  // De opbouw van het winnaarsscherm alleen als het hier in beeld komt (niet na herladen).
  const verseWinnaar = useVersWaar(staat.winnaarTonen, true);

  const stand = tafelVanPubliek(staat);
  const aanBeurt = staat.spelers[staat.beurt];
  const winnaar = staat.winnaar ? staat.spelers.find((s) => s.id === staat.winnaar!.spelerId) : undefined;
  const kleur = kleurVar(spelerKleur(staat.spelers, (winnaar ?? aanBeurt)?.id ?? ''));
  const aantal = (n: number, een: string, veel: string) => `${n} ${n === 1 ? een : veel}`;

  let kop = '';
  if (winnaar) {
    kop =
      staat.winnaar!.manier === 'kaarten'
        ? `${naamVan(winnaar)} heeft ${aantal(winnaar.tijdlijn.length, 'kaart', 'kaarten')}!`
        : `${naamVan(winnaar)} heeft ${winnaar.munten} munten!`;
  } else if (aanBeurt) {
    kop = `${naamVan(aanBeurt)}${aanBeurt.legt ? ` · ${aanBeurt.legt} legt` : ''}`;
  }

  const stand2 = [...staat.spelers].sort((a, b) => b.tijdlijn.length - a.tijdlijn.length || b.munten - a.munten);

  return (
    <main className="tafelscherm" style={{ '--spelerkleur': kleur } as CSSProperties}>
      <header className="tafelscherm-kop">
        <Woordmerk />
        <p className="tafelscherm-beurt" aria-live="polite">
          {!winnaar && <span className="klein-tekst">Aan de beurt</span>}
          <span className="tafelscherm-naam">{kop}</span>
        </p>
        <p className="klein-tekst tafelscherm-status" role="status">
          {VERBINDING[verbinding] ?? ''}
        </p>
      </header>

      <MuntEffect spelers={staat.spelers.map((s) => ({ id: s.id, naam: naamVan(s), munten: s.munten, kleur: spelerKleur(staat.spelers, s.id) }))} />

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

      <div className="tafelscherm-inhoud">
        <PasIn>
          {winnaar && staat.winnaarTonen ? (
            <section className={`kaart knoppen winnaar tafelscherm-winnaar${verseWinnaar ? ' opbouw' : ''}`} aria-labelledby={`${id}-winnaar`}>
              <Confetti aantal={80} na={verseWinnaar ? 1.6 : 0} />
              {verseWinnaar && (
                <p className="winnaar-intro" aria-hidden="true">
                  En de winnaar is…
                </p>
              )}
              <svg className="winnaar-beker" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
                <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
              </svg>
              <h2 className="paginatitel" id={`${id}-winnaar`} style={{ margin: 0 }}>
                <SpelerNaam s={winnaar} /> wint!
              </h2>
              <p className="winnaar-manier" style={{ margin: 0 }}>
                {staat.winnaar!.manier === 'kaarten'
                  ? `Gewonnen met kaarten · ${aantal(winnaar.tijdlijn.length, 'kaart', 'kaarten')} in de tijdlijn`
                  : `Gewonnen met munten · ${winnaar.munten} munten`}
              </p>
              <h3 className="label">Eindstand</h3>
              <ol className="eindstand">
                {stand2.map((s) => (
                  <li key={s.id}>
                    <SpelerNaam s={s} />: {aantal(s.tijdlijn.length, 'kaart', 'kaarten')} · {aantal(s.munten, 'munt', 'munten')}
                  </li>
                ))}
              </ol>
            </section>
          ) : (
            <Tafel groot stand={stand} />
          )}
        </PasIn>

        <PasIn>
          <aside className="tafelscherm-zij" aria-label="Meedoen">
            <div className="qr-plek">
              <Suspense fallback={<div className="qrcode" />}>
                <QrCode tekst={meedoenLink(code)} label="QR-code om mee te spelen" />
              </Suspense>
            </div>
            <p className="spelcode" aria-label={`Spelcode ${code.split('').join(' ')}`}>
              {toonCode(code)}
            </p>
            <p className="klein-tekst" style={{ margin: 0, textAlign: 'center' }}>
              Scan om mee te spelen op je eigen telefoon
            </p>
            <p className="klein-tekst" style={{ margin: 0, textAlign: 'center' }}>
              Doel: {staat.regels.doelKaarten} kaarten of {staat.regels.doelMunten} munten
            </p>
            {staat.hints.length > 0 && (
              <div className="hints">
                {staat.hints.map((h, i) => (
                  <div key={i} className="hint">
                    <span className="label">{h.naam}</span>
                    <p className="hint-tekst" aria-hidden="true">
                      {h.woorden.map((woord, j) => (
                        <span key={j} className="hint-woord">
                          {woord}
                        </span>
                      ))}
                    </p>
                    <span className="visueel-verborgen">{h.voorlezen}</span>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </PasIn>
      </div>
    </main>
  );
}
