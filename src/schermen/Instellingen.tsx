// Instellingen: waar de muziek speelt en hoe nummers starten.
import { useId, useState, type CSSProperties } from 'react';
import { speel } from '../onderdelen/geluid';
import { isIngelogd } from '../spotify/auth';
import { useApparaat } from '../spotify/useApparaat';
import { leesInstellingen, wijzigInstellingen } from '../spel/spelOpslag';
import { TEMPO_NAMEN, TIJDEN, type Tempo } from '../tournee/tempo';
import { HINTS } from '../spel/hints';
import { ga } from '../router';
import { onlineBeschikbaar } from '../online/config';

const SOORT: Record<string, string> = {
  Smartphone: 'telefoon',
  Computer: 'computer',
  Speaker: 'speaker',
  TV: 'tv',
  CastVideo: 'Chromecast',
  CastAudio: 'Chromecast',
  Tablet: 'tablet',
};

const TEMPO_UITLEG: Record<Tempo, string> = {
  rustig: 'iedereen aan tafel kan de worp lezen',
  normaal: 'iets sneller',
  vlot: 'zonder lang wachten',
};

export default function Instellingen() {
  const ingelogd = isIngelogd();
  const { lijst, apparaatId, kies, zoek, fout } = useApparaat();
  const [instellingen, setInstellingen] = useState(leesInstellingen);
  const id = useId();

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
        <fieldset className="kale-groep">
          <legend>
            <h2 style={{ margin: 0 }}>Tempo in Tournee</h2>
          </legend>
          {(Object.keys(TIJDEN) as Tempo[]).map((tempo) => (
            <label key={tempo} className="keuze">
              <input type="radio" name="tempo" value={tempo} checked={instellingen.tempo === tempo} onChange={() => wijzig({ tempo })} />
              <span>
                {TEMPO_NAMEN[tempo]}
                <span className="klein-tekst"> · {TEMPO_UITLEG[tempo]}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </section>

      <section className="kaart knoppen">
        <h2 style={{ margin: 0 }}>Geluid</h2>
        <label className="keuze">
          <input
            type="checkbox"
            name="geluid"
            checked={instellingen.geluidAan}
            onChange={(e) => {
              wijzig({ geluidAan: e.target.checked });
              if (e.target.checked) speel('munt');
            }}
          />
          <span>
            Geluidseffecten
            <span className="klein-tekst"> · bij kaarten, munten, jokers, Mike Drop en de winnaar</span>
          </span>
        </label>
        {instellingen.geluidAan && (
          <>
            <div className="volumeregel">
              <label htmlFor={`${id}-volume`}>Volume</label>
              <input
                id={`${id}-volume`}
                className="volume"
                type="range"
                name="volume"
                min={0}
                max={100}
                step={5}
                value={Math.round(instellingen.geluidVolume * 100)}
                aria-valuetext={`${Math.round(instellingen.geluidVolume * 100)} procent`}
                style={{ '--slider-progress': `${Math.round(instellingen.geluidVolume * 100)}%` } as CSSProperties}
                onChange={(e) => wijzig({ geluidVolume: Number(e.target.value) / 100 })}
                onPointerUp={() => speel('tik')}
                onKeyUp={() => speel('tik')}
              />
              <output htmlFor={`${id}-volume`} aria-hidden="true">
                {Math.round(instellingen.geluidVolume * 100)}%
              </output>
            </div>
            <button type="button" className="knop secundair" onClick={() => speel('fanfare')}>
              ♪ Geluid testen
            </button>
            <p className="klein-tekst" style={{ margin: 0 }}>
              Laat Spotify iets afspelen en tik op Geluid testen: de muziek moet gewoon doorspelen. Het geluid volgt het
              volume van je telefoon{' '}
              {/iPhone|iPad/.test(navigator.userAgent) ? 'en is stil als je iPhone op stil staat.' : '(mediavolume).'}
            </p>
          </>
        )}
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

      {onlineBeschikbaar() && (
        <section className="kaart knoppen">
          <h2 style={{ margin: 0 }}>Tv</h2>
          <p className="klein-tekst" style={{ margin: 0 }}>
            Koppel je tv één keer; daarna staat een spel er met één tik op.
          </p>
          <button type="button" className="knop secundair" onClick={() => ga('/koppel')}>
            Tv koppelen en beheren
          </button>
        </section>
      )}

      <button type="button" className="link-knop" style={{ alignSelf: 'center' }} onClick={() => ga('/privacy')}>
        Privacy en gegevens
      </button>
    </main>
  );
}
