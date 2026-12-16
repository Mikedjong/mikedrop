import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { bijWijziging, isIngelogd, lopendeLogin, rondLoginAf, startLogin, uitloggen } from '../spotify/auth';
import { isGeinstalleerd } from '../onderdelen/installatie';
import { isEnter } from '../onderdelen/toetsen';
import { ga } from '../router';
import Woordmerk from '../onderdelen/Woordmerk';
import { onlineBeschikbaar } from '../online/config';
import { kleurVar, type Neon } from '../onderdelen/kleuren';

const EQ: [Neon, number][] = [
  ['violet', 0.35], ['blauw', 0.65], ['cyaan', 0.95], ['groen', 0.55], ['lime', 0.85],
  ['goud', 0.45], ['oranje', 0.75], ['roze', 1], ['violet', 0.4],
];

/** Tegel op het startscherm: icoon + tekst, met een rand in de eigen kleur. */
function Tegel({ kleur, naar, icoon, children }: { kleur: Neon; naar: string; icoon: ReactNode; children: ReactNode }) {
  return (
    <button type="button" className="tegel" style={{ '--k': kleurVar(kleur) } as CSSProperties} onClick={() => ga(naar)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {icoon}
      </svg>
      {children}
    </button>
  );
}

export default function Start({ loginFout }: { loginFout: string | null }) {
  const [ingelogd, setIngelogd] = useState(isIngelogd);
  const [fout, setFout] = useState(loginFout);
  const id = useId();
  const [lopend, setLopend] = useState(lopendeLogin);
  const [inlogcode, setInlogcode] = useState('');
  const [afronden, setAfronden] = useState(false);
  const geinstalleerd = isGeinstalleerd();

  useEffect(
    () =>
      bijWijziging(() => {
        setIngelogd(isIngelogd());
        setLopend(lopendeLogin());
      }),
    [],
  );
  useEffect(() => setFout(loginFout), [loginFout]);
  // Terug uit het inlogvenster (iPhone)? Dan kijken of er een login af te ronden is.
  useEffect(() => {
    const kijk = () => document.visibilityState === 'visible' && setLopend(lopendeLogin());
    document.addEventListener('visibilitychange', kijk);
    window.addEventListener('focus', kijk);
    return () => {
      document.removeEventListener('visibilitychange', kijk);
      window.removeEventListener('focus', kijk);
    };
  }, []);

  async function rondAf(e: React.FormEvent) {
    e.preventDefault();
    setFout(null);
    setAfronden(true);
    try {
      let tekst = inlogcode.trim();
      if (!tekst) {
        // Veld leeg: de gekopieerde code zelf plakken (de telefoon vraagt om toestemming).
        tekst = await navigator.clipboard.readText().catch(() => '');
        setInlogcode(tekst);
      }
      if (!tekst) {
        setFout('Plakken lukte niet. Houd het veld "Inlogcode" ingedrukt, kies Plak en tik opnieuw op Inloggen afronden.');
        return;
      }
      await rondLoginAf(tekst);
      setInlogcode('');
    } catch (e) {
      setFout((e as Error).message);
    } finally {
      setAfronden(false);
      setLopend(lopendeLogin());
    }
  }

  async function login() {
    setFout(null);
    try {
      await startLogin();
    } catch (e) {
      setFout((e as Error).message);
    }
  }

  return (
    <main className="scherm">
      <div className="start-eq" aria-hidden="true">
        {EQ.map(([k, h], i) => (
          <span key={i} style={{ '--k': kleurVar(k), '--h': h, '--i': i } as CSSProperties} />
        ))}
      </div>
      <Woordmerk />
      <p className="ondertitel">Het muziekspel met je eigen playlists</p>

      <section className="kaart">
        <div className="status">
          <span className={`stip ${ingelogd ? 'aan' : ''}`} />
          {ingelogd ? 'Ingelogd bij Spotify' : 'Niet ingelogd bij Spotify'}
        </div>
        {ingelogd ? (
          <button className="knop secundair klein" onClick={uitloggen}>
            Uitloggen
          </button>
        ) : (
          <button className="knop" onClick={login}>
            Inloggen met Spotify
          </button>
        )}
      </section>

      {!ingelogd && lopend && (
        <form className="kaart knoppen" aria-labelledby={`${id}-afronden`} onSubmit={rondAf} noValidate>
          <h2 id={`${id}-afronden`} style={{ margin: 0 }}>
            Inloggen afronden
          </h2>
          <p className="klein-tekst" style={{ margin: 0 }}>
            Kwam je na het inloggen in een apart venster met een inlogcode? Tik dan hieronder op Inloggen afronden.
            De gekopieerde code wordt dan geplakt.
          </p>
          <label>
            <span className="label">Inlogcode (mag leeg blijven)</span>
            <input
              type="text"
              name="inlogcode"
              value={inlogcode}
              onChange={(e) => setInlogcode(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              onKeyDown={(e) => isEnter(e) && e.currentTarget.form?.requestSubmit()}
            />
          </label>
          <button type="submit" className="knop" disabled={afronden}>
            {afronden ? 'Bezig…' : 'Inloggen afronden'}
          </button>
        </form>
      )}

      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      <button type="button" className="knop groot" onClick={() => ga('/spelen')}>
        <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true" focusable="false">
          <path d="M8 5v14l11-7z" />
        </svg>
        Spelen
      </button>

      <nav className="tegels" aria-label="Menu">
        <Tegel kleur="blauw" naar="/sets" icoon={<><rect x="3" y="5" width="13" height="16" rx="2" /><path d="M8 3h11a2 2 0 0 1 2 2v13" /></>}>
          Kaartsets
        </Tegel>
        {onlineBeschikbaar() && (
          <Tegel kleur="lime" naar="/mee" icoon={<><rect x="6" y="2" width="12" height="20" rx="3" /><path d="M11 18h2" /></>}>
            Meedoen met een spel
          </Tegel>
        )}
        <Tegel kleur="cyaan" naar="/scan" icoon={<><path d="M4 7h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></>}>
          Kaarten scannen
        </Tegel>
        <Tegel kleur="violet" naar="/instellingen" icoon={<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2" /></>}>
          Instellingen
        </Tegel>
      </nav>

      {!geinstalleerd && (
        <button type="button" className="link-knop" style={{ alignSelf: 'center' }} onClick={() => ga('/installeren')}>
          Op je startscherm zetten
        </button>
      )}
      <button type="button" className="link-knop" style={{ alignSelf: 'center' }} onClick={() => ga('/privacy')}>
        Privacy en gegevens
      </button>
    </main>
  );
}
