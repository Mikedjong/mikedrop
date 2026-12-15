import { useEffect, useState } from 'react';
import { bijWijziging, isIngelogd, startLogin, uitloggen } from '../spotify/auth';
import { ga } from '../router';
import Woordmerk from '../onderdelen/Woordmerk';
import Afspeeltest from './Afspeeltest';

export default function Start({ loginFout }: { loginFout: string | null }) {
  const [ingelogd, setIngelogd] = useState(isIngelogd);
  const [fout, setFout] = useState(loginFout);

  useEffect(() => bijWijziging(() => setIngelogd(isIngelogd())), []);
  useEffect(() => setFout(loginFout), [loginFout]);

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

      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      <div className="knoppen">
        <button className="knop" disabled>
          Spelen
        </button>
        <button className="knop secundair" onClick={() => ga('/sets')}>
          Kaartsets
        </button>
        <button className="knop secundair" disabled>
          Instellingen
        </button>
        <p className="klein-tekst" style={{ textAlign: 'center', margin: 0 }}>
          Spelen komt in fase 3.
        </p>
      </div>

      {ingelogd && (
        <details>
          <summary className="klein-tekst" style={{ padding: '8px 0' }}>
            Afspeeltest
          </summary>
          <Afspeeltest />
        </details>
      )}

      <button type="button" className="link-knop" style={{ alignSelf: 'center' }} onClick={() => ga('/privacy')}>
        Privacy en gegevens
      </button>
    </main>
  );
}
