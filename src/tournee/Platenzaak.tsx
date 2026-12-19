// De Platenzaak (spullen kopen), de rugzak (spullen gebruiken vóór het gooien)
// en het kiezen van een vak voor de valstrik. Alleen weergave; de regels staan
// in motor.ts en de spullen in spullen.ts.
import { useEffect, useRef, type ReactNode } from 'react';
import { BORDEN } from './borden';
import { VAK_INFO } from './Bord';
import { afstand, spulPrijs, waaromNiet, type Toestand } from './motor';
import { GRATIS_SPULLEN, MAX_SPULLEN, SPULLEN, zoekSpul, type SpulId } from './spullen';

const PADEN: Record<SpulId, ReactNode> = {
  hint: <path d="M9 18h6 M10 21h4 M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />,
  valstrik: <path d="M12 4l9 16H3z M12 10v4.5 M12 17.2h.01" />,
  dubbel: (
    <>
      <path d="M4 9.5h10v10H4z M10 9.5v-5h10v10h-6" />
      <path d="M7 12.5h.01 M11 16.5h.01 M15 9.5h.01" strokeWidth="2.6" />
    </>
  ),
  tourbus: <path d="M3 6h16l2 6v5H3z M3 12h18 M9 6v6 M15 6v6 M7 17a1.8 1.8 0 1 0 .01 0z M17 17a1.8 1.8 0 1 0 .01 0z" />,
  roof: <path d="M12 3a9 9 0 1 0 9 9 M12 9.5a2.5 2.5 0 1 0 .01 0z M15 9l6-6 M16.5 3H21v4.5" />,
};

export function SpulIcoon({ id }: { id: SpulId }) {
  return (
    <svg className="spul-icoon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {PADEN[id]}
    </svg>
  );
}

/** De rugzak in de stand: kleine icoontjes, met de namen voor schermlezers. */
export function RugzakIcoontjes({ spullen }: { spullen: SpulId[] }) {
  if (!spullen.length) return null;
  return (
    <span className="rugzak-icoontjes">
      {spullen.map((id, i) => (
        <SpulIcoon key={i} id={id} />
      ))}
      <span className="visueel-verborgen">, spullen: {spullen.map((id) => zoekSpul(id)?.naam).join(', ')}</span>
    </span>
  );
}

/** Eén spul: icoon, naam, uitleg, en rechts (of eronder) een knop of de reden waarom het niet kan. */
function SpulRij({ id, children }: { id: SpulId; children: ReactNode }) {
  const s = zoekSpul(id)!;
  return (
    <li className="spul">
      <SpulIcoon id={id} />
      <span className="spul-tekst">
        <strong>{s.naam}</strong>
        <span className="klein-tekst">{s.uitleg}</span>
      </span>
      <span className="spul-actie">{children}</span>
    </li>
  );
}

/** De winkel: elk spul met zijn prijs. Je koopt zoveel je wilt, tot je rugzak vol is. */
export function Platenzaak({
  t,
  rest,
  bijKopen,
  bijKlaar,
}: {
  t: Toestand;
  /** Hoeveel stappen je hierna nog loopt. */
  rest: number;
  bijKopen: (id: SpulId) => void;
  bijKlaar: () => void;
}) {
  const speler = t.spelers[t.aanBeurt];
  const korting = BORDEN[t.bordId].vakken[speler.vak].korting;
  const vol = speler.spullen.length >= MAX_SPULLEN;
  return (
    <>
      <p className="klein-tekst" role="status">
        Je hebt {speler.munten} {speler.munten === 1 ? 'munt' : 'munten'}. Rugzak: {speler.spullen.length} van {MAX_SPULLEN}
        {speler.spullen.length > 0 && ` (${speler.spullen.map((id) => zoekSpul(id)?.naam).join(', ')})`}
        {vol && ': vol'}.{rest > 0 && ` Je loopt hierna nog ${rest} ${rest === 1 ? 'stap' : 'stappen'}.`}
      </p>
      {korting && <p className="kortingpil">Alles {korting} munten goedkoper</p>}
      <ul className="spullenlijst" role="list">
        {SPULLEN.map((s) => {
          const prijs = spulPrijs(t, s.id);
          const tekort = prijs - speler.munten;
          return (
            <SpulRij key={s.id} id={s.id}>
              {/* aria-disabled in plaats van disabled: zo raakt het toetsenbord de plek niet kwijt na het kopen. */}
              <button
                type="button"
                className="knop koopknop"
                aria-disabled={vol || tekort > 0}
                onClick={() => {
                  if (!vol && tekort <= 0) bijKopen(s.id);
                }}
              >
                Koop <span className="visueel-verborgen">{s.naam} voor </span>
                {prijs}
                <span className="visueel-verborgen"> munten</span>
              </button>
              {!vol && tekort > 0 && <span className="klein-tekst">nog {tekort} nodig</span>}
            </SpulRij>
          );
        })}
      </ul>
      <button type="button" className="knop groot" onClick={bijKlaar}>
        {rest > 0 ? 'Verder lopen' : 'Klaar'}
      </button>
    </>
  );
}

/** Foodtrucks: kies één spul gratis. */
export function GratisSpul({ bijKiezen }: { bijKiezen: (id: SpulId) => void }) {
  return (
    <ul className="spullenlijst" role="list">
      {GRATIS_SPULLEN.map((id) => (
        <SpulRij key={id} id={id}>
          <button type="button" className="knop gebruikknop" onClick={() => bijKiezen(id)}>
            Kies<span className="visueel-verborgen"> {zoekSpul(id)?.naam}</span>
          </button>
        </SpulRij>
      ))}
    </ul>
  );
}

/** De rugzak vóór het gooien: een uitklapbaar paneel, zodat "Gooien" de hoofdzaak blijft. */
export function Rugzak({ t, bijGebruik }: { t: Toestand; bijGebruik: (id: SpulId) => void }) {
  const spullen = t.spelers[t.aanBeurt].spullen;
  if (!spullen.length) return null;
  return (
    <details className="kaart paneel rugzak">
      <summary>
        Spullen gebruiken <span className="klein-tekst">· {spullen.length}</span>
      </summary>
      <ul className="spullenlijst" role="list">
        {spullen.map((id, i) => {
          const reden = waaromNiet(t, id);
          return (
            <SpulRij key={i} id={id}>
              {reden ? (
                <span className="klein-tekst">{reden}</span>
              ) : (
                <button type="button" className="knop gebruikknop" onClick={() => bijGebruik(id)}>
                  Gebruik<span className="visueel-verborgen"> {zoekSpul(id)?.naam}</span>
                </button>
              )}
            </SpulRij>
          );
        })}
      </ul>
    </details>
  );
}

/** Wie loopt er als eerste tegenaan? De dichtstbijzijnde andere speler vóór dit vak. */
function wieKomtEraan(t: Toestand, vak: number): string {
  const anderen = t.spelers
    .filter((_, i) => i !== t.aanBeurt)
    .map((s) => ({ naam: s.naam, af: afstand(t.bordId, s.vak, vak) }))
    .sort((a, b) => a.af - b.af);
  const eerste = anderen.find((x) => x.af > 0 && x.af < Infinity);
  return eerste ? `${eerste.af} ${eerste.af === 1 ? 'vak' : 'vakken'} voor ${eerste.naam}` : '';
}

/**
 * Een vak kiezen voor de valstrik: tik het aan op de tourkaart, of blader met
 * de knoppen (zo werkt het ook met toetsenbord en schermlezer; de kaart is een plaatje).
 */
export function ValstrikKiezen({
  t,
  kandidaten,
  vak,
  bijVak,
  bijLeg,
  bijTerug,
}: {
  t: Toestand;
  kandidaten: number[];
  vak: number;
  bijVak: (vak: number) => void;
  bijLeg: () => void;
  bijTerug: () => void;
}) {
  const kop = useRef<HTMLHeadingElement>(null);
  // De knop "Gebruik" is weg: de focus gaat naar de kop van dit onderdeel.
  useEffect(() => kop.current?.focus(), []);
  const i = kandidaten.indexOf(vak);
  const blader = (d: number) => bijVak(kandidaten[(i + d + kandidaten.length) % kandidaten.length]);
  const naam = VAK_INFO[BORDEN[t.bordId].vakken[vak].soort].naam;
  return (
    <>
      <h3 className="paneelkop" tabIndex={-1} ref={kop}>
        Waar leg je de valstrik?
      </h3>
      <p className="klein-tekst">Tik op een vak op de tourkaart, of blader.</p>
      <div className="valstrik-blader">
        <button type="button" className="knop secundair" aria-label="Vorig vak" onClick={() => blader(-1)}>
          ←
        </button>
        <p role="status">
          <strong>{naam.charAt(0).toUpperCase() + naam.slice(1)}</strong>
          <span className="klein-tekst">{wieKomtEraan(t, vak)}</span>
        </p>
        <button type="button" className="knop secundair" aria-label="Volgend vak" onClick={() => blader(1)}>
          →
        </button>
      </div>
      <button type="button" className="knop groot" onClick={bijLeg}>
        Leg hem hier
      </button>
      <button type="button" className="knop secundair" onClick={bijTerug}>
        Toch niet
      </button>
    </>
  );
}
