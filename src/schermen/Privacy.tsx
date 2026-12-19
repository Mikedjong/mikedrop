// Privacy: wat Mike Drop bewaart, waar het heen gaat, en alles wissen.
import { useEffect, useState } from 'react';
import { wisAlleGegevens } from '../data/opslag';
import { useBevestig } from '../onderdelen/Bevestig';
import { ga } from '../router';
import { vraagBlijvendeOpslag } from '../onderdelen/blijvendeOpslag';

export default function Privacy() {
  const bevestig = useBevestig();
  const [fout, setFout] = useState<string | null>(null);
  const [beschermd, setBeschermd] = useState<boolean | null>(null);

  useEffect(() => {
    vraagBlijvendeOpslag().then(setBeschermd);
  }, []);

  async function wis() {
    const ok = await bevestig({
      titel: 'Alle gegevens van dit toestel wissen?',
      tekst:
        'Je kaartsets, spelstanden, instellingen en de Spotify-login worden van dit toestel verwijderd. Dit kan niet ongedaan worden gemaakt. Exporteer eerst de sets die je wilt houden.',
      ja: 'Alles wissen',
      gevaarlijk: true,
    });
    if (!ok) return;
    try {
      await wisAlleGegevens();
      location.replace(`${import.meta.env.BASE_URL}`);
    } catch (e) {
      setFout((e as Error).message);
    }
  }

  return (
    <main className="scherm">
      <button type="button" className="terug" onClick={() => ga('/')}>
        ← Start
      </button>
      <h1 className="paginatitel">Privacy</h1>

      <section className="kaart tekstblok">
        <h2>Wat Mike Drop bewaart</h2>
        <p>
          Alleen op dit toestel: je kaartsets (artiest, titel, jaar en de Spotify-codes van de nummers), het
          lopende spel, de namen van de spelers en teams van het vorige spel, je instellingen, spelregels en
          printcorrectie, gekoppelde tv’s en je Spotify-login. Er is geen Mike Drop-server, geen account en geen
          tracking. Gebruik je een tv, dan bewaart die tv alleen zijn eigen tv-code, ook in de bladwijzer.
        </p>
        <p>
          De camera gebruikt Mike Drop alleen om de QR-code op een kaart te lezen. Dat gebeurt op dit toestel; het
          beeld wordt nergens bewaard of naartoe gestuurd. Een PDF met kaarten maakt de app ook zelf.
        </p>
        <p>Mike Drop leest alleen de playlists waarvan je zelf de link plakt, nooit je andere playlists of profiel.</p>
        {beschermd !== null && (
          <p className="klein-tekst">
            {beschermd
              ? 'Je telefoon ruimt deze gegevens niet zelf op, ook niet bij weinig opslagruimte.'
              : 'Je telefoon kan deze gegevens opruimen bij weinig opslagruimte. Zet Mike Drop op je startscherm en exporteer je sets als back-up.'}
          </p>
        )}
      </section>

      <section className="kaart tekstblok">
        <h2>Waar iets naartoe gaat</h2>
        <ul className="lijst">
          <li>
            <strong>Spotify</strong>: inloggen, afspelen en het ophalen van een geplakte playlist.
          </li>
          <li>
            <strong>MusicBrainz</strong>: artiest, titel en ISRC-code, alleen als je op “Jaar opzoeken” tikt.
          </li>
          <li>
            <strong>GitHub Pages</strong>: het laden van de app zelf.
          </li>
          <li>
            <strong>Firebase (Google)</strong>: alleen bij “Meespelen op eigen telefoon” en bij de tv. Dan gaan de spelstand,
            de namen en wat gasten doen (ook een getypt antwoord bij de buzzer, of een geraden jaartal in Tournee) naar een online spel dat na 24 uur
            verloopt. Titel, artiest en jaar pas na het onthullen. Inloggen gaat anoniem: geen naam, e-mail of
            wachtwoord. Heb je een tv gekoppeld en gebruik je “Op tv tonen”, dan gaat een volgend spel 24 uur lang
            vanzelf online. Bij de code van je tv staan alleen de spelcode en een tijdstip, en dat regeltje blijft in
            Firebase staan. Wie de tv-code kent (van het scherm of uit de bladwijzer), kan meekijken en meedoen met het
            spel dat op die tv staat.
          </li>
        </ul>
        <p>Alle andere verbindingen worden door de app geblokkeerd.</p>
      </section>

      <section className="kaart tekstblok">
        <h2>Zelf regelen</h2>
        <p>
          Spotify-toegang intrekken: ga op spotify.com naar Account → Apps beheren → Mike Drop → Toegang
          verwijderen.
        </p>
        <button type="button" className="knop secundair gevaar" onClick={wis}>
          Alle gegevens van dit toestel wissen
        </button>
        <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
      </section>
    </main>
  );
}
