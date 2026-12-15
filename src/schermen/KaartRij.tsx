// Eén kaart in de kaartenmaker: titel, artiest, jaar (direct bewerkbaar) en details.
import { memo, useEffect, useState } from 'react';
import type { Kaart } from '../data/model';
import { useBevestig } from '../onderdelen/Bevestig';
import { enterBevestigt } from '../onderdelen/toetsen';

type Props = {
  kaart: Kaart;
  wijzig: (id: string, fn: (k: Kaart) => Kaart) => void;
  verwijder: (id: string) => void;
  zoekJaar: (k: Kaart) => void;
  zoektAl: boolean;
};

const MAX_JAAR = new Date().getFullYear() + 1;

function BewerkVeld({
  label,
  naam,
  waarde,
  bewaar,
}: {
  label: string;
  naam: string;
  waarde: string;
  bewaar: (v: string) => void;
}) {
  const [tekst, setTekst] = useState(waarde);
  useEffect(() => setTekst(waarde), [waarde]);
  return (
    <label>
      <span className="label">{label}</span>
      <input
        type="text"
        name={naam}
        value={tekst}
        maxLength={200}
        enterKeyHint="done"
        autoComplete="off"
        onChange={(e) => setTekst(e.target.value)}
        onBlur={() => tekst.trim() && tekst.trim() !== waarde && bewaar(tekst.trim())}
        onKeyDown={enterBevestigt}
      />
    </label>
  );
}

function KaartRij({ kaart, wijzig, verwijder, zoekJaar, zoektAl }: Props) {
  const bevestig = useBevestig();
  const [open, setOpen] = useState(false);
  const [jaarTekst, setJaarTekst] = useState(kaart.jaar ? String(kaart.jaar) : '');
  useEffect(() => setJaarTekst(kaart.jaar ? String(kaart.jaar) : ''), [kaart.jaar]);

  // Pas controleren als je klaar bent met typen (bij verlaten van het veld).
  function bevestigJaar() {
    const geldig = /^\d{4}$/.test(jaarTekst) && +jaarTekst >= 1900 && +jaarTekst <= MAX_JAAR;
    if (!geldig) {
      setJaarTekst(kaart.jaar ? String(kaart.jaar) : '');
      return;
    }
    const jaar = +jaarTekst;
    if (jaar !== kaart.jaar) wijzig(kaart.id, (k) => ({ ...k, jaar, jaarGecontroleerd: true }));
  }

  async function vraagVerwijderen() {
    const ok = await bevestig({
      titel: 'Kaart verwijderen?',
      tekst: `#${kaart.id} “${kaart.schoneTitel}” van ${kaart.artiest}.`,
      ja: 'Verwijderen',
      gevaarlijk: true,
    });
    if (ok) verwijder(kaart.id);
  }

  const v = kaart.jaarVoorstel;
  const anderVoorstel = !!v && v.jaar > 0 && v.jaar !== kaart.jaar;
  const detailsId = `kaart-${kaart.id}-details`;

  return (
    <li className={`kaartrij ${kaart.jaarGecontroleerd ? 'gecontroleerd' : ''}`}>
      <div className="kaartrij-hoofd">
        <button
          type="button"
          className="kaartrij-tekst"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls={detailsId}
        >
          <span className="kaartnr">#{kaart.id}</span>
          <strong>{kaart.schoneTitel}</strong>
          <span className="klein-tekst">{kaart.artiest}</span>
        </button>
        <input
          className="jaar-invoer"
          name={`jaar-${kaart.id}`}
          value={jaarTekst}
          inputMode="numeric"
          enterKeyHint="done"
          autoComplete="off"
          maxLength={4}
          placeholder="????"
          aria-label={`Jaar van ${kaart.schoneTitel}`}
          onChange={(e) => setJaarTekst(e.target.value.replace(/\D/g, ''))}
          onBlur={bevestigJaar}
          onKeyDown={enterBevestigt}
        />
        <label className="vink" title="Jaar gecontroleerd">
          <input
            type="checkbox"
            className="visueel-verborgen"
            checked={kaart.jaarGecontroleerd}
            onChange={(e) => {
              const aan = e.target.checked;
              wijzig(kaart.id, (k) => ({ ...k, jaarGecontroleerd: aan }));
            }}
            aria-label={`Jaar van ${kaart.schoneTitel} gecontroleerd`}
          />
          <span aria-hidden="true">✓</span>
        </label>
      </div>

      {(kaart.verdacht && !kaart.jaarGecontroleerd) || v ? (
        <div className="kaartrij-badges">
          {kaart.verdacht && !kaart.jaarGecontroleerd && <span className="badge goud">Controleer jaar</span>}
          {v && v.jaar === 0 && <span className="badge">MusicBrainz: geen eerder jaar gevonden</span>}
          {v && v.jaar > 0 && v.jaar === kaart.jaar && (
            <span className="badge groen">MusicBrainz: zelfde jaar</span>
          )}
          {anderVoorstel && (
            <>
              <span className="badge cyaan">MusicBrainz: {v!.jaar}</span>
              <button
                type="button"
                className="link-knop"
                onClick={() => wijzig(kaart.id, (k) => ({ ...k, jaar: v!.jaar, jaarGecontroleerd: true }))}
              >
                {v!.jaar} overnemen
              </button>
            </>
          )}
        </div>
      ) : null}

      {open && (
        <div className="kaartrij-details" id={detailsId}>
          <p className="klein-tekst" style={{ margin: 0 }}>
            Op Spotify: {kaart.artiest} – {kaart.titel}
            <br />
            Album: {kaart.album ?? '—'}
          </p>
          <BewerkVeld
            label="Titel (voor de hints)"
            naam="schone-titel"
            waarde={kaart.schoneTitel}
            bewaar={(t) => wijzig(kaart.id, (k) => ({ ...k, schoneTitel: t }))}
          />
          <BewerkVeld
            label="Artiest (voor de hints)"
            naam="schone-artiest"
            waarde={kaart.schoneArtiest}
            bewaar={(a) => wijzig(kaart.id, (k) => ({ ...k, schoneArtiest: a }))}
          />
          <div className="rij">
            <button type="button" className="knop secundair klein" onClick={() => zoekJaar(kaart)} disabled={zoektAl}>
              Jaar opzoeken
            </button>
            <button type="button" className="knop secundair klein gevaar" onClick={vraagVerwijderen}>
              Verwijderen
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default memo(KaartRij);
