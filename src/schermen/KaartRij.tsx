// Eén kaart in de kaartenmaker: titel, artiest, jaar (direct bewerkbaar) en details.
import { memo, useEffect, useState } from 'react';
import type { Kaart } from '../data/model';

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
  waarde,
  bewaar,
}: {
  label: string;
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
        value={tekst}
        maxLength={200}
        onChange={(e) => setTekst(e.target.value)}
        onBlur={() => tekst.trim() && tekst.trim() !== waarde && bewaar(tekst.trim())}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
    </label>
  );
}

function KaartRij({ kaart, wijzig, verwijder, zoekJaar, zoektAl }: Props) {
  const [open, setOpen] = useState(false);
  const [jaarTekst, setJaarTekst] = useState(kaart.jaar ? String(kaart.jaar) : '');
  useEffect(() => setJaarTekst(kaart.jaar ? String(kaart.jaar) : ''), [kaart.jaar]);

  const jaarGeldig = /^\d{4}$/.test(jaarTekst) && +jaarTekst >= 1900 && +jaarTekst <= MAX_JAAR;

  function bevestigJaar() {
    if (!jaarGeldig) {
      setJaarTekst(kaart.jaar ? String(kaart.jaar) : '');
      return;
    }
    const jaar = +jaarTekst;
    if (jaar !== kaart.jaar) wijzig(kaart.id, (k) => ({ ...k, jaar, jaarGecontroleerd: true }));
  }

  const v = kaart.jaarVoorstel;
  const anderVoorstel = !!v && v.jaar > 0 && v.jaar !== kaart.jaar;

  return (
    <li className={`kaartrij ${kaart.jaarGecontroleerd ? 'gecontroleerd' : ''}`}>
      <div className="kaartrij-hoofd">
        <button className="kaartrij-tekst" onClick={() => setOpen(!open)} aria-expanded={open}>
          <span className="kaartnr">#{kaart.id}</span>
          <strong>{kaart.schoneTitel}</strong>
          <span className="klein-tekst">{kaart.artiest}</span>
        </button>
        <input
          className={`jaar-invoer ${jaarTekst && !jaarGeldig ? 'ongeldig' : ''}`}
          value={jaarTekst}
          inputMode="numeric"
          maxLength={4}
          placeholder="????"
          aria-label={`Jaar van ${kaart.schoneTitel}`}
          onChange={(e) => setJaarTekst(e.target.value.replace(/\D/g, ''))}
          onBlur={bevestigJaar}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        />
        <button
          className={`vink ${kaart.jaarGecontroleerd ? 'aan' : ''}`}
          aria-pressed={kaart.jaarGecontroleerd}
          aria-label="Jaar gecontroleerd"
          title="Jaar gecontroleerd"
          onClick={() => wijzig(kaart.id, (k) => ({ ...k, jaarGecontroleerd: !k.jaarGecontroleerd }))}
        >
          ✓
        </button>
      </div>

      {(kaart.verdacht && !kaart.jaarGecontroleerd) || v ? (
        <div className="kaartrij-badges">
          {kaart.verdacht && !kaart.jaarGecontroleerd && <span className="badge goud">Controleer jaar</span>}
          {v && v.jaar === 0 && <span className="badge">Niet gevonden op MusicBrainz</span>}
          {v && v.jaar > 0 && v.jaar === kaart.jaar && <span className="badge groen">MusicBrainz: zelfde jaar</span>}
          {anderVoorstel && (
            <>
              <span className="badge cyaan">MusicBrainz: {v!.jaar}</span>
              <button
                className="link-knop"
                onClick={() => wijzig(kaart.id, (k) => ({ ...k, jaar: v!.jaar, jaarGecontroleerd: true }))}
              >
                Overnemen
              </button>
            </>
          )}
        </div>
      ) : null}

      {open && (
        <div className="kaartrij-details">
          <p className="klein-tekst" style={{ margin: 0 }}>
            Op Spotify: {kaart.artiest} – {kaart.titel}
            <br />
            Album: {kaart.album ?? '—'}
          </p>
          <BewerkVeld
            label="Titel (voor de hints)"
            waarde={kaart.schoneTitel}
            bewaar={(t) => wijzig(kaart.id, (k) => ({ ...k, schoneTitel: t }))}
          />
          <BewerkVeld
            label="Artiest (voor de hints)"
            waarde={kaart.schoneArtiest}
            bewaar={(a) => wijzig(kaart.id, (k) => ({ ...k, schoneArtiest: a }))}
          />
          <div className="rij">
            <button className="knop secundair klein" onClick={() => zoekJaar(kaart)} disabled={zoektAl}>
              Jaar opzoeken
            </button>
            <button
              className="knop secundair klein gevaar"
              onClick={() => confirm(`Kaart #${kaart.id} “${kaart.schoneTitel}” verwijderen?`) && verwijder(kaart.id)}
            >
              Verwijderen
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

export default memo(KaartRij);
