// Instellingen: waar de muziek speelt en hoe nummers starten.
import { useState } from 'react';
import { isIngelogd } from '../spotify/auth';
import { useApparaat } from '../spotify/useApparaat';
import { leesInstellingen, wijzigInstellingen } from '../spel/spelOpslag';
import { HINTS } from '../spel/hints';
import { ga } from '../router';

const SOORT: Record<string, string> = {
  Smartphone: 'telefoon',
  Computer: 'computer',
  Speaker: 'speaker',
  TV: 'tv',
  CastVideo: 'Chromecast',
  CastAudio: 'Chromecast',
  Tablet: 'tablet',
};

export default function Instellingen() {
  const ingelogd = isIngelogd();
  const { lijst, apparaatId, kies, zoek, fout } = useApparaat();
  const [instellingen, setInstellingen] = useState(leesInstellingen);

  function wijzig(w: Parameters<typeof wijzigInstellingen>[0]) {
    setInstellingen(wijzigInstellingen(w));
  }

  return (
    <main className="scherm">
      <button type="button" className="terug" onClick={() => history.back()}>
        ← Terug
      </button>
      <h1 className="paginatitel">Instellingen</h1>

      <section className="kaart knoppen">
        <h2 style={{ margin: 0 }}>Afspelen op</h2>
        {!ingelogd ? (
          <p className="klein-tekst" style={{ margin: 0 }}>
            Log eerst in bij Spotify (op het startscherm).
          </p>
        ) : lijst === null && !fout ? (
          <p className="klein-tekst" style={{ margin: 0 }}>
            Spotify-apparaten zoeken…
          </p>
        ) : lijst && lijst.length > 0 ? (
          <fieldset className="kale-groep knoppen">
            <legend className="visueel-verborgen">Spotify-apparaat</legend>
            {lijst.map((a) => (
              <label key={a.id} className="keuze">
                <input
                  type="radio"
                  name="apparaat"
                  value={a.id!}
                  checked={apparaatId === a.id}
                  onChange={() => kies(a.id!)}
                />
                <span>
                  {a.name}
                  <span className="klein-tekst">
                    {' '}
                    · {SOORT[a.type] ?? a.type}
                    {a.is_active ? ' · actief' : ''}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        ) : (
          <p className="klein-tekst" style={{ margin: 0 }}>
            Geen Spotify-apparaten gevonden. Open de Spotify-app op je telefoon (of speaker) en speel kort iets af.
          </p>
        )}
        {ingelogd && (
          <div className="rij">
            <a className="knop secundair klein" href="spotify:">
              Spotify openen
            </a>
            <button type="button" className="knop secundair klein" onClick={() => zoek()}>
              Opnieuw zoeken
            </button>
          </div>
        )}
        <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>
      </section>

      <section className="kaart knoppen">
        <h2 style={{ margin: 0 }}>Spelen</h2>
        <label className="keuze">
          <input
            type="checkbox"
            name="willekeurig-start"
            checked={instellingen.willekeurigStart}
            onChange={(e) => wijzig({ willekeurigStart: e.target.checked })}
          />
          <span>
            Start op een willekeurig punt
            <span className="klein-tekst"> · tussen 30 en 60 seconden, zodat het intro niet verraadt</span>
          </span>
        </label>
        <label className="keuze">
          <input
            type="checkbox"
            name="tip"
            checked={!instellingen.spoilertipGezien}
            onChange={(e) => wijzig({ spoilertipGezien: !e.target.checked })}
          />
          <span>
            Spoilertip tonen
            <span className="klein-tekst"> · herinnering dat Spotify de titel in je meldingenbalk toont</span>
          </span>
        </label>
      </section>

      <section className="kaart knoppen">
        <h2 style={{ margin: 0 }}>Hints voor jokers</h2>
        <p className="klein-tekst" style={{ margin: 0 }}>
          Met een joker kiest de speler aan de beurt vóór het onthullen één van deze hints.
        </p>
        {HINTS.map((h) => {
          const aan = !instellingen.hintsUit.includes(h.id);
          return (
            <fieldset key={h.id} className="kale-groep setgroep">
              <legend className="visueel-verborgen">{h.naam}</legend>
              <label className="keuze categorie">
                <input
                  type="checkbox"
                  name="hint"
                  value={h.id}
                  checked={aan}
                  onChange={(e) =>
                    wijzig({
                      hintsUit: e.target.checked
                        ? instellingen.hintsUit.filter((id) => id !== h.id)
                        : [...instellingen.hintsUit, h.id],
                    })
                  }
                />
                <span>
                  <strong>{h.naam}</strong>
                  <span className="klein-tekst"> · {h.beschrijving}</span>
                </span>
              </label>
              {aan &&
                h.opties?.map((o) => (
                  <label key={o.id} className="keuze">
                    <input
                      type="checkbox"
                      name={`${h.id}-${o.id}`}
                      checked={!!instellingen.hintOpties[h.id]?.[o.id]}
                      onChange={(e) =>
                        wijzig({
                          hintOpties: {
                            ...instellingen.hintOpties,
                            [h.id]: { ...instellingen.hintOpties[h.id], [o.id]: e.target.checked },
                          },
                        })
                      }
                    />
                    <span>{o.naam}</span>
                  </label>
                ))}
            </fieldset>
          );
        })}
      </section>

      <button type="button" className="link-knop" style={{ alignSelf: 'center' }} onClick={() => ga('/privacy')}>
        Privacy en gegevens
      </button>
    </main>
  );
}
