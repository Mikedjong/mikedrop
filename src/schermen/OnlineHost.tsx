// Op de telefoon van de host: het spel online zetten (QR-code + spelcode) en zien wie
// er meedoet. Acties van de gasten voert het speelscherm zelf uit.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { Speler } from '../spel/motor';
import type { Verbinding } from '../online/db';
import { naamVan, SpelerNaam, TeamIcoon } from '../onderdelen/Team';
import { meedoenLink, tafelLink, tvAdres } from '../online/config';
import { zetActieveTv } from '../online/tv';
import { toonCode, type Gast, type Koppeling } from '../online/protocol';

const QrCode = lazy(() => import('../onderdelen/QrCode'));

/** Wat het paneel van het online spel nodig heeft (gewoon spel en Tournee). */
type Online = {
  beschikbaar: boolean;
  code: string | null;
  verbinding: Verbinding | 'uit';
  verstuurd: boolean;
  fout: string | null;
  bezig: boolean;
  gasten: Gast[];
  koppelingen: Record<string, Koppeling>;
  nieuw: Gast[];
  start: () => void;
  stop: () => void;
  wijsAf: (uid: string) => void;
};

/** In Tournee hebben spelers geen teams; in het gewone spel wel. */
type PaneelSpeler = Pick<Speler, 'id' | 'naam'> & Partial<Pick<Speler, 'kleur' | 'leden'>>;

const UITLEG =
  'Vrienden scannen een QR-code en spelen op hun eigen telefoon mee: hun eigen beurt, de buzzer voor de open ronde, Mikester! en jokers. Titel, artiest en jaar gaan pas na het onthullen naar hun telefoon. Alleen jouw telefoon speelt muziek.';
const TAFEL =
  'Open dit adres op een tablet, laptop of tv: dat scherm laat de tafel zien met de stapel, de kaarten en ieders tijdlijn. Het kijkt alleen mee en speelt geen muziek.';

const VERBINDING: Record<string, string> = {
  verbinden: 'Verbinden…',
  verbonden: 'Verbonden',
  weg: 'Verbinding weg, opnieuw proberen…',
  geweigerd: 'Geen toegang meer',
  uit: '',
};


function Kopieer({ tekst, wat }: { tekst: string; wat: string }) {
  const [status, setStatus] = useState<'' | 'gekopieerd' | 'mislukt'>('');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function kopieer() {
    clearTimeout(timer.current);
    setStatus('');
    try {
      await navigator.clipboard.writeText(tekst);
      setStatus('gekopieerd');
    } catch {
      setStatus('mislukt');
    }
    timer.current = window.setTimeout(() => setStatus(''), 3000);
  }
  return (
    <span className="kopieer">
      <button type="button" className="knop secundair klein" onClick={kopieer}>
        Kopieer {wat}
      </button>
      <span className="kopieer-tip" role="status" data-status={status || undefined}>
        {status === 'gekopieerd' ? 'Gekopieerd' : status === 'mislukt' ? 'Kopiëren lukte niet' : ''}
      </span>
    </span>
  );
}

/** Onderaan het speelscherm: online zetten, QR-code, gasten. */
export function OnlinePaneel({
  spelers,
  online,
  bijToevoegen,
  uitleg = UITLEG,
  tafelUitleg = TAFEL,
}: {
  spelers: PaneelSpeler[];
  online: Online;
  /** Alleen in het gewone spel: een nieuwe gast toevoegen. */
  bijToevoegen?: (g: Gast) => string | null;
  uitleg?: string;
  tafelUitleg?: string;
}) {
  const [fout, setFout] = useState<string | null>(null);
  const [open, setOpen] = useState(() => !!online.code);
  const gekoppeld = Object.entries(online.koppelingen);
  const naamGast = (uid: string) => online.gasten.find((g) => g.uid === uid)?.naam ?? '';

  return (
    <details className="kaart spelersbeheer online" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>
        Meespelen op eigen telefoon{online.code ? ` · ${gekoppeld.length} ${gekoppeld.length === 1 ? 'telefoon' : 'telefoons'}` : ''}
      </summary>
      {!online.beschikbaar ? (
        <p className="klein-tekst" style={{ margin: 0 }}>
          Dit is nog niet ingesteld: er hoort een Firebase-project bij (zie de uitleg in Mike Drop op GitHub,
          docs/firebase-instellen.md).
        </p>
      ) : !online.code ? (
        <div className="knoppen">
          <p className="klein-tekst" style={{ margin: 0 }}>
            {uitleg}
          </p>
          <button type="button" className="knop" onClick={online.start} disabled={online.bezig}>
            Spel online zetten
          </button>
          <div role="alert">{online.fout && <div className="melding fout">{online.fout}</div>}</div>
        </div>
      ) : (
        <div className="knoppen">
          <div className="qr-plek">
            <Suspense fallback={<div className="qrcode" />}>
              <QrCode tekst={meedoenLink(online.code)} label="QR-code om mee te doen" />
            </Suspense>
          </div>
          <p className="spelcode" aria-label={`Spelcode ${online.code.split('').join(' ')}`}>
            {toonCode(online.code)}
          </p>
          <p className="klein-tekst" style={{ margin: 0, textAlign: 'center' }}>
            Scan met de camera van je telefoon, of open Mike Drop → Meedoen en typ de code.
          </p>
          <Kopieer tekst={meedoenLink(online.code)} wat="link" />
          <div className="tafel-uitleg">
            <h3 className="label">Groot scherm op tafel</h3>
            <p className="klein-tekst" style={{ margin: 0 }}>
              Heb je een tv? Open daar <strong>{tvAdres()}</strong> en gebruik <strong>Op tv tonen</strong>.
            </p>
            <details className="andere-manier">
              <summary>Andere manier</summary>
              <div className="knoppen">
                <p className="klein-tekst" style={{ margin: 0 }}>
                  {tafelUitleg}
                </p>
                <p className="tafel-adres">{tafelLink(online.code)}</p>
                <Kopieer tekst={tafelLink(online.code)} wat="adres groot scherm" />
              </div>
            </details>
          </div>
          <p className="klein-tekst" role="status" style={{ margin: 0 }}>
            {VERBINDING[online.verbinding]}
            {!online.verstuurd && ' · De stand kon niet worden verstuurd; ik probeer het opnieuw.'}
          </p>

          {online.nieuw.map((g) => {
            const team = spelers.find((s) => s.id === g.team);
            return (
            <div key={g.uid} className="verzoek">
              <span>
                <strong>{g.naam}</strong> wil meedoen
                {team ? ` (${naamVan(team as Speler)})` : ''}
              </span>
              <span className="rij">
                {bijToevoegen && (
                  <button type="button" className="knop klein" onClick={() => setFout(bijToevoegen(g))}>
                    Toevoegen
                  </button>
                )}
                <button type="button" className="knop secundair klein" onClick={() => online.wijsAf(g.uid)}>
                  Niet toelaten
                </button>
              </span>
            </div>
            );
          })}
          <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

          {gekoppeld.length > 0 && (
            <>
              <h3 className="label">Doen mee op hun telefoon</h3>
              <ul className="kale-lijst" role="list">
                {gekoppeld.map(([uid, k]) => {
                  const s = spelers.find((x) => x.id === k.spelerId) as Speler | undefined;
                  if (!s) return null;
                  const lid = s.leden?.find((l) => l.id === k.lidId);
                  return (
                    <li key={uid}>
                      {lid ? (
                        <>
                          {lid.naam} · {s.kleur && <TeamIcoon kleur={s.kleur} />}
                          {naamVan(s)}
                        </>
                      ) : (
                        <SpelerNaam s={s} />
                      )}
                      {naamGast(uid) && naamGast(uid) !== (lid?.naam ?? s.naam) && (
                        <span className="klein-tekst"> (“{naamGast(uid)}”)</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          <button
            type="button"
            className="knop secundair klein"
            onClick={() => {
              // Anders zou het volgende spel vanzelf weer online gaan voor de tv.
              zetActieveTv(null);
              online.stop();
            }}
            disabled={online.bezig}
          >
            Online stoppen
          </button>
          <p className="klein-tekst" style={{ margin: 0 }}>
            Het online spel verdwijnt na 24 uur vanzelf, of als je een nieuw spel start.
          </p>
        </div>
      )}
    </details>
  );
}
