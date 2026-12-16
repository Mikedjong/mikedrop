// Uitleg om Mike Drop als app op het startscherm te zetten (Android en iPhone).
// Geen browsersnuffelen: beide uitleggen staan er, je opent de jouwe.
import { isGeinstalleerd } from '../onderdelen/installatie';
import { ga } from '../router';

export default function Installeren() {
  const geinstalleerd = isGeinstalleerd();

  return (
    <main className="scherm">
      <button type="button" className="terug" onClick={() => ga('/')}>
        ← Start
      </button>
      <h1 className="paginatitel">Op je startscherm zetten</h1>

      {geinstalleerd ? (
        <div className="melding info">Mike Drop staat al op je startscherm en draait nu als app.</div>
      ) : (
        <p className="klein-tekst" style={{ margin: 0 }}>
          Als app op je startscherm opent Mike Drop schermvullend, zonder adresbalk, en werkt hij ook als je even geen
          internet hebt. Je kaartsets blijven op je telefoon bewaard.
        </p>
      )}

      <details className="kaart tekstblok">
        <summary>
          <strong>Android (Chrome)</strong>
        </summary>
        <ol className="lijst">
          <li>Open Mike Drop in Chrome.</li>
          <li>
            Tik rechtsboven op het menu <strong>⋮</strong>.
          </li>
          <li>
            Kies <strong>Toevoegen aan startscherm</strong> (of <strong>App installeren</strong>).
          </li>
          <li>
            Tik op <strong>Installeren</strong>. Mike Drop staat nu tussen je apps.
          </li>
        </ol>
      </details>

      <details className="kaart tekstblok">
        <summary>
          <strong>iPhone (Safari)</strong>
        </summary>
        <ol className="lijst">
          <li>Open Mike Drop in Safari (niet in een andere browser).</li>
          <li>
            Tik op de deelknop: het vierkantje met het pijltje omhoog. Staat die er niet, tik dan eerst op{' '}
            de drie puntjes <strong>•••</strong> naast de adresbalk en daarna op <strong>Deel</strong>.
          </li>
          <li>
            Scrol omlaag en kies <strong>Zet op beginscherm</strong>.
          </li>
          <li>
            Laat de schakelaar om te openen als webapp <strong>aan</strong> staan en tik op <strong>Voeg toe</strong>.
          </li>
        </ol>
        <h2 style={{ marginBlock: '20px 0', fontSize: '1rem' }}>Goed om te weten op de iPhone</h2>
        <ul className="lijst">
          <li>
            Log in vanuit de app op je beginscherm. Kom je na het inloggen in een apart venster terecht, tik daar op{' '}
            <strong>Kopieer inlogcode</strong>, sluit het venster met <strong>Gereed</strong> en tik in Mike Drop op{' '}
            <strong>Inloggen afronden</strong>.
          </li>
          <li>
            De app op je beginscherm heeft een eigen opslag, los van Safari. Kaartsets die je in Safari hebt gemaakt,
            zet je over met <strong>Exporteren</strong> en <strong>Set importeren</strong>.
          </li>
          <li>
            Spotify op de iPhone gaat snel slapen als er niets speelt. Open de Spotify-app en speel kort iets af
            voordat je begint.
          </li>
          <li>De camera vraagt bij het scannen soms opnieuw om toestemming. Tik dan op Sta toe.</li>
        </ul>
      </details>
    </main>
  );
}
