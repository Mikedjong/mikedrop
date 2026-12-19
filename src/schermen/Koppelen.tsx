// Tv's koppelen aan deze telefoon (`#/koppel`, en `#/koppel/<tv-code>` uit de
// QR-code op de tv): scannen of de tv-code typen, een naam geven, loskoppelen.
import { useEffect, useId, useRef, useState } from 'react';
import { maakLezer, type Lezer } from '../kaarten/scanner';
import { useBevestig } from '../onderdelen/Bevestig';
import { isGeinstalleerd } from '../onderdelen/installatie';
import { useTvs } from '../onderdelen/useTvs';
import { firebaseConfig, tvAdres } from '../online/config';
import { GeenToegang } from '../online/db';
import { toonCode } from '../online/protocol';
import { OnlineFout } from '../online/sessie';
import { bewaarTv, haalVanTv, leesTvCode, meldAanTv, NAAM_LENGTE, nieuweTvNaam, vergeetTv, type Tv } from '../online/tv';
import { ga } from '../router';
import { TV_REGELS } from './TvKaart';

export default function Koppelen({ code: uitAdres }: { code?: string }) {
  const code = uitAdres ? leesTvCode(uitAdres) : null;
  return (
    <main className="scherm">
      {/* Via de camera geopend is er niets om naar terug te gaan: dan naar start. */}
      <button type="button" className="terug" onClick={() => (history.length > 1 ? history.back() : ga('/'))}>
        ← Terug
      </button>
      <h1 className="paginatitel">Tv koppelen</h1>
      {!firebaseConfig() ? (
        <div className="melding info">De tv hoort bij meespelen op eigen telefoon, en dat is in deze versie nog niet ingesteld.</div>
      ) : code ? (
        <EenTv code={code} />
      ) : (
        <>
          {uitAdres && <div className="melding fout">Deze tv-code klopt niet. Scan de QR-code op de tv opnieuw.</div>}
          <TvToevoegen />
          <MijnTvs />
          <TvUitleg />
        </>
      )}
    </main>
  );
}

/** Bevestigen dat je deze tv wilt koppelen (of zien dat het al gebeurd is). */
function EenTv({ code }: { code: string }) {
  const id = useId();
  const { tvs } = useTvs();
  const bekend = tvs.find((t) => t.code === code);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  // Safari op de iPhone en de app op het beginscherm hebben ieder een eigen opslag.
  const iosBrowser = /iPhone|iPad/.test(navigator.userAgent) && !isGeinstalleerd();

  if (bekend) {
    return (
      <>
        <section className="kaart knoppen" aria-labelledby={`${id}-kop`}>
          <h2 id={`${id}-kop`} className="paneelkop">
            {bekend.naam || 'Tv'} is gekoppeld
          </h2>
          <p style={{ margin: 0 }}>
            Start een spel of een tour en tik op <strong>Op tv tonen</strong>. Bewaar de pagina op de tv als bladwijzer.
          </p>
          <button type="button" className="knop" onClick={() => ga('/', true)}>
            Naar start
          </button>
          <button type="button" className="link-knop" onClick={() => ga('/koppel')}>
            Tv’s beheren
          </button>
        </section>
        <TvUitleg />
      </>
    );
  }

  async function koppel(naam: string) {
    setBezig(true);
    setFout(null);
    try {
      await meldAanTv(code);
      bewaarTv(code, naam.trim() || nieuweTvNaam(tvs));
    } catch (e) {
      setFout(e instanceof GeenToegang ? TV_REGELS : e instanceof OnlineFout ? e.message : 'Koppelen lukte niet.');
    } finally {
      setBezig(false);
    }
  }

  return (
    <form
      className="kaart knoppen"
      aria-labelledby={`${id}-kop`}
      onSubmit={(e) => {
        e.preventDefault();
        void koppel(String(new FormData(e.currentTarget).get('naam') ?? ''));
      }}
    >
      <h2 id={`${id}-kop`} className="paneelkop">
        Deze tv koppelen?
      </h2>
      <p style={{ margin: 0 }}>
        Op de tv staat code <strong>{toonCode(code)}</strong>. Daarna zet je jouw spel met één tik op die tv.
      </p>
      <label>
        <span className="label">Naam van de tv</span>
        <input
          type="text"
          name="naam"
          defaultValue={nieuweTvNaam(tvs)}
          maxLength={NAAM_LENGTE}
          autoComplete="off"
          enterKeyHint="done"
        />
      </label>
      {iosBrowser && (
        <div className="melding info">
          Staat Mike Drop op je beginscherm? Koppel dan in die app (Instellingen → Tv), want Safari bewaart zijn eigen
          gegevens.
        </div>
      )}
      <button type="submit" className="knop" disabled={bezig}>
        {bezig ? 'Koppelen…' : 'Koppelen'}
      </button>
      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
      <p className="klein-tekst" style={{ margin: 0 }}>
        Wil je alleen meespelen? Dan hoeft dit niet: scan de QR-code die tijdens het spel op de tv staat.
      </p>
    </form>
  );
}

/** Een nieuwe tv: de QR-code scannen, of de code typen. */
function TvToevoegen() {
  const id = useId();
  const [scannen, setScannen] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  return (
    <section className="kaart knoppen" aria-labelledby={`${id}-kop`}>
      <h2 id={`${id}-kop`} className="paneelkop">
        Nieuwe tv
      </h2>
      <p style={{ margin: 0 }}>
        Open op de tv <strong>{tvAdres()}</strong> en scan de QR-code die daar verschijnt.
      </p>
      {scannen ? (
        <>
          <TvScanner bijCode={(c) => ga(`/koppel/${c}`)} />
          <button type="button" className="knop secundair klein" onClick={() => setScannen(false)}>
            Camera uit
          </button>
        </>
      ) : (
        <>
          <button type="button" className="knop" onClick={() => setScannen(true)}>
            QR-code op de tv scannen
          </button>
          <p className="klein-tekst" style={{ margin: 0 }}>
            De camera leest alleen de QR-code. Het beeld blijft op je telefoon en wordt niet bewaard.
          </p>
        </>
      )}
      <form
        className="knoppen"
        aria-labelledby={`${id}-typ`}
        onSubmit={(e) => {
          e.preventDefault();
          const c = leesTvCode(String(new FormData(e.currentTarget).get('tvcode') ?? ''));
          if (!c) return setFout('Deze code klopt niet. Een tv-code heeft 12 letters en cijfers, zoals ABCD-EFGH-JKMN.');
          ga(`/koppel/${c}`);
        }}
      >
        <label htmlFor={`${id}-code`} className="label" id={`${id}-typ`}>
          Of typ de tv-code (12 tekens)
        </label>
        <input
          id={`${id}-code`}
          name="tvcode"
          type="text"
          required
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          className="code-invoer"
          aria-describedby={fout ? `${id}-fout` : undefined}
          aria-invalid={fout ? true : undefined}
          onInput={() => setFout(null)}
        />
        <div role="alert" id={`${id}-fout`}>
          {fout && <div className="melding fout">{fout}</div>}
        </div>
        <button type="submit" className="knop secundair">
          Verder
        </button>
      </form>
    </section>
  );
}

/** Hoe je de tv-pagina bewaart. Menunamen verschillen per model, dus kort en algemeen. */
function TvUitleg() {
  const id = useId();
  return (
    <section className="kaart tekstblok tv-uitleg" aria-labelledby={`${id}-kop`}>
      <h2 id={`${id}-kop`}>Bewaren op de tv</h2>
      <p>
        Bewaar de tv-pagina één keer. Daarna open je haar op de tv en druk je op OK. De namen in het menu verschillen
        per tv.
      </p>
      <details>
        <summary>LG</summary>
        <p>
          Open het menu van de webbrowser en voeg de pagina toe aan je bladwijzers (favorieten). Kun je ook “Toevoegen
          aan Home” kiezen, dan staat Mike Drop op het beginscherm van de tv.
        </p>
      </details>
      <details>
        <summary>Samsung</summary>
        <p>
          Open de pagina in de app Internet en kies het bladwijzerteken (meestal een ster) bij de adresbalk. Heeft je tv
          “Instellen als startpagina”, dan kan dat ook.
        </p>
      </details>
      <details>
        <summary>Google TV of Android TV</summary>
        <p>
          Deze tv’s hebben meestal geen browser. Installeer er eerst een uit de Play Store (bijvoorbeeld TV Bro) en
          bewaar de pagina daarin als bladwijzer.
        </p>
      </details>
      <details>
        <summary>Andere tv, of het lukt niet</summary>
        <p>
          Zoek in het menu van de browser naar bladwijzer, favoriet of startpagina. Kan de tv dat niet, typ dan het adres{' '}
          <strong>{tvAdres()}</strong> opnieuw in; de tv onthoudt zijn code meestal zelf. Werkt de pagina helemaal niet,
          dan is de browser van de tv waarschijnlijk te oud (dat kan bij tv’s van vóór 2023).
        </p>
      </details>
    </section>
  );
}

function TvScanner({ bijCode }: { bijCode: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [melding, setMelding] = useState<string | null>(null);
  const bijCodeRef = useRef(bijCode);
  bijCodeRef.current = bijCode;

  useEffect(() => {
    let actief = true;
    let stream: MediaStream | null = null;
    let timer = 0;
    let lezer: Lezer | null = null;

    async function kijk() {
      const video = videoRef.current;
      if (!actief || !video) return;
      try {
        lezer ??= await maakLezer();
        const tekst = video.readyState >= 2 ? await lezer(video) : null;
        if (!actief) return;
        if (tekst) {
          const code = leesTvCode(tekst);
          if (code) {
            navigator.vibrate?.(40);
            return bijCodeRef.current(code);
          }
          setMelding('Dit is niet de QR-code van een tv. Scan de code op het wachtscherm van de tv.');
        }
      } catch (e) {
        setMelding((e as Error).message);
      }
      if (actief) timer = window.setTimeout(kijk, 200);
    }

    async function start() {
      try {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!actief || !videoRef.current) return s.getTracks().forEach((t) => t.stop());
        stream = s;
        videoRef.current.srcObject = s;
        await videoRef.current.play().catch(() => {});
        void kijk();
      } catch (e) {
        if (!actief) return;
        setMelding(
          (e as DOMException).name === 'NotAllowedError'
            ? 'Mike Drop mag de camera niet gebruiken. Sta de camera toe in je browser, of typ de tv-code.'
            : 'De camera werkt niet. Typ de tv-code.',
        );
      }
    }
    void start();

    return () => {
      actief = false;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <>
      <div className="scanvak">
        <video ref={videoRef} className="scanbeeld" playsInline muted aria-label="Camerabeeld" />
        <div className="scankader" aria-hidden="true" />
      </div>
      <div role="status">{melding && <div className="melding fout">{melding}</div>}</div>
    </>
  );
}

function MijnTvs() {
  const id = useId();
  const bevestig = useBevestig();
  const { tvs, actief } = useTvs();
  if (!tvs.length) return null;

  async function loskoppelen(tv: Tv) {
    const ok = await bevestig({
      titel: `${tv.naam || 'Tv'} loskoppelen?`,
      tekst: 'Je kunt de tv later opnieuw koppelen door de QR-code te scannen.',
      ja: 'Loskoppelen',
      gevaarlijk: true,
    });
    if (!ok) return;
    if (actief?.code === tv.code) haalVanTv(tv.code).catch(() => {});
    vergeetTv(tv.code);
  }

  return (
    <section className="kaart knoppen" aria-labelledby={`${id}-kop`}>
      <h2 id={`${id}-kop`} className="paneelkop">
        Gekoppelde tv’s
      </h2>
      {tvs.map((tv) => (
        <div key={tv.code} className="tv-regel">
          <label>
            <span className="label">Naam · code {toonCode(tv.code)}</span>
            <input
              type="text"
              name={`naam-${tv.code}`}
              value={tv.naam}
              maxLength={NAAM_LENGTE}
              autoComplete="off"
              enterKeyHint="done"
              onChange={(e) => bewaarTv(tv.code, e.target.value)}
              onBlur={(e) => !e.target.value.trim() && bewaarTv(tv.code, 'Tv')}
            />
          </label>
          <button type="button" className="knop secundair klein" onClick={() => void loskoppelen(tv)}>
            Loskoppelen
          </button>
        </div>
      ))}
    </section>
  );
}
