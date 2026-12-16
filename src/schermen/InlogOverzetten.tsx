// Getoond als de terugkeer na het inloggen in een apart venster belandt (iPhone:
// Mike Drop op het beginscherm opent Spotify in een Safari-venster met eigen opslag).
// De inlogcode gaat dan via kopiëren en plakken terug naar de app.
import { useEffect, useId, useRef, useState } from 'react';
import { startLogin } from '../spotify/auth';
import Woordmerk from '../onderdelen/Woordmerk';

export default function InlogOverzetten({ inlogcode }: { inlogcode: string }) {
  const id = useId();
  const [status, setStatus] = useState<'' | 'gekopieerd' | 'mislukt'>('');
  const [fout, setFout] = useState<string | null>(null);
  const timer = useRef(0);
  const veldRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function kopieer() {
    clearTimeout(timer.current);
    setStatus('');
    try {
      await navigator.clipboard.writeText(inlogcode);
      setStatus('gekopieerd');
    } catch {
      // Kopiëren mag niet: selecteer de code, zodat je hem zelf kunt kopiëren.
      setStatus('mislukt');
      veldRef.current?.select();
    }
    timer.current = window.setTimeout(() => setStatus(''), 4000);
  }

  async function opnieuw() {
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
      <section className="kaart tekstblok knoppen" aria-labelledby={`${id}-kop`}>
        <h1 id={`${id}-kop`} className="paginatitel" style={{ margin: 0 }}>
          Bijna ingelogd
        </h1>
        <p style={{ margin: 0 }}>
          Spotify heeft je teruggestuurd naar een apart venster, niet naar de Mike Drop-app. Dat gebeurt soms op de
          iPhone. Zet de inlogcode zo over:
        </p>
        <ol className="lijst">
          <li>Tik op <strong>Kopieer inlogcode</strong>.</li>
          <li>
            Sluit dit venster: tik linksboven op <strong>Gereed</strong> (of het kruisje).
          </li>
          <li>
            Tik in Mike Drop op <strong>Inloggen afronden</strong>.
          </li>
        </ol>
        <span className="kopieer">
          <button type="button" className="knop" onClick={kopieer}>
            Kopieer inlogcode
          </button>
          <span className="kopieer-tip" role="status" data-status={status || undefined}>
            {status === 'gekopieerd' ? 'Gekopieerd' : status === 'mislukt' ? 'Kopiëren lukte niet: kopieer de code hieronder zelf' : ''}
          </span>
        </span>
        <label>
          <span className="label">Inlogcode (ongeveer 10 minuten geldig)</span>
          <input
            ref={veldRef}
            type="text"
            name="inlogcode"
            readOnly
            value={inlogcode}
            autoComplete="off"
            spellCheck={false}
            onFocus={(e) => e.target.select()}
          />
        </label>
      </section>

      <section className="kaart tekstblok knoppen">
        <p className="klein-tekst" style={{ margin: 0 }}>
          Gebruik je Mike Drop hier gewoon in Safari, en niet als app op je beginscherm? Log dan in dit venster opnieuw in.
        </p>
        <button type="button" className="knop secundair klein" onClick={opnieuw}>
          Opnieuw inloggen in dit venster
        </button>
        <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
      </section>
    </main>
  );
}
