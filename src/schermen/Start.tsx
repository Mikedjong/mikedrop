import { useEffect, useId, useState } from 'react';
import { bijWijziging, isIngelogd, lopendeLogin, rondLoginAf, startLogin, uitloggen } from '../spotify/auth';
import { isGeinstalleerd } from '../onderdelen/installatie';
import { isEnter } from '../onderdelen/toetsen';
import { ga } from '../router';
import Woordmerk from '../onderdelen/Woordmerk';
import { onlineBeschikbaar } from '../online/config';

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

      <div className="knoppen">
        <button type="button" className="knop" onClick={() => ga('/spelen')}>
          Spelen
        </button>
        <button type="button" className="knop secundair" onClick={() => ga('/sets')}>
          Kaartsets
        </button>
        <button type="button" className="knop secundair" onClick={() => ga('/instellingen')}>
          Instellingen
        </button>
        {onlineBeschikbaar() && (
          <button type="button" className="knop secundair" onClick={() => ga('/mee')}>
            Meedoen met een spel
          </button>
        )}
      </div>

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
