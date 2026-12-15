// Op de telefoon van de host: het spel online zetten (QR-code + spelcode), zien wie
// er meedoet, en de verzoeken van de gasten goedkeuren.
import { lazy, Suspense, useEffect, useId, useRef, useState } from 'react';
import type { Toestand } from '../spel/motor';
import { naamVan, SpelerNaam, TeamIcoon } from '../onderdelen/Team';
import { meedoenLink } from '../online/config';
import { toonCode, type Gast } from '../online/protocol';
import type { OpenVerzoek, useOnlineHost } from '../online/useOnlineHost';
import { zoekHint } from '../spel/hints';

const QrCode = lazy(() => import('../onderdelen/QrCode'));

type Online = ReturnType<typeof useOnlineHost>;

const VERBINDING: Record<string, string> = {
  verbinden: 'Verbinden…',
  verbonden: 'Verbonden',
  weg: 'Verbinding weg, opnieuw proberen…',
  geweigerd: 'Geen toegang meer',
  uit: '',
};

function plekTekst(t: Toestand, plek: number): string {
  const tl = t.spelers[t.beurt]?.tijdlijn ?? [];
  if (!tl.length) return 'een plek';
  if (plek <= 0) return `vóór ${tl[0].jaar}`;
  if (plek >= tl.length) return `na ${tl[tl.length - 1].jaar}`;
  return `tussen ${tl[plek - 1].jaar} en ${tl[plek].jaar}`;
}

/** Wie het verzoek deed: de gast, en bij teams zijn team erbij. */
function wieTekst(t: Toestand, online: Online, v: OpenVerzoek): string {
  const speler = t.spelers.find((s) => s.id === v.spelerId);
  if (!speler) return 'Iemand';
  if (!speler.leden) return speler.naam;
  const gast = online.gasten.find((g) => g.uid === v.uid);
  const lid = speler.leden.find((l) => l.id === online.koppelingen[v.uid]?.lidId);
  return `${lid?.naam ?? gast?.naam ?? 'Iemand'} (${naamVan(speler)})`;
}

/** De verzoeken van de gasten: bovenaan het speelscherm, zodat de host ze ziet. */
export function Verzoeken({
  t,
  online,
  hostPlek,
  doe,
}: {
  t: Toestand;
  online: Online;
  /** De plek die de speler aan de beurt (op de telefoon van de host) heeft gekozen. */
  hostPlek: number | null;
  /** Voert het verzoek uit. Geeft een foutmelding terug, of null als het lukte. Bij de buzzer: goed of fout. */
  doe: (v: OpenVerzoek, goed: boolean) => string | null;
}) {
  const kopId = useId();
  const [melding, setMelding] = useState<string | null>(null);
  if (!online.open.length && !melding) return null;
  const buzzers = online.open.filter((v) => v.soort === 'buzz');
  const anders = online.open.filter((v) => v.soort !== 'buzz');

  function behandel(v: OpenVerzoek, ja: boolean | 'goed' | 'fout') {
    setMelding(null);
    if (ja !== false) {
      if (v.soort === 'steel' && v.plek === hostPlek) {
        setMelding(
          `${wieTekst(t, online, v)} koos dezelfde plek als ${naamVan(t.spelers[t.beurt])}. Vraag om een andere plek.`,
        );
        online.handelAf(v);
        return;
      }
      const fout = doe(v, ja === 'goed');
      if (fout) setMelding(fout);
    }
    online.handelAf(v);
  }

  return (
    <section className="kaart knoppen verzoeken" aria-labelledby={kopId}>
      <h2 id={kopId} className="paneelkop">
        Van de telefoons
      </h2>
      {buzzers.length > 0 && (
        <ol className="kale-lijst buzzerlijst" role="list">
          {buzzers.map((v, i) => (
            <li key={v.uid + v.id} className="verzoek">
              <span>
                <strong>{i + 1}.</strong> {wieTekst(t, online, v)} weet het!
              </span>
              {i === 0 ? (
                <span className="rij">
                  <button type="button" className="knop klein" onClick={() => behandel(v, 'goed')}>
                    Goed
                  </button>
                  <button type="button" className="knop secundair klein" onClick={() => behandel(v, 'fout')}>
                    Fout
                  </button>
                </span>
              ) : (
                <span className="klein-tekst">daarna</span>
              )}
            </li>
          ))}
        </ol>
      )}
      {anders.map((v) => (
        <div key={v.uid + v.id} className="verzoek">
          <span>
            {v.soort === 'steel' ? (
              <>
                <strong>Mikester!</strong> {wieTekst(t, online, v)} zet een munt in op {plekTekst(t, v.plek ?? 0)}
              </>
            ) : (
              <>
                <strong>Joker:</strong> {wieTekst(t, online, v)} wil de hint “{zoekHint(v.hint ?? '')?.naam ?? v.hint}”
              </>
            )}
          </span>
          <span className="rij">
            <button type="button" className="knop klein" onClick={() => behandel(v, true)}>
              Toestaan
            </button>
            <button type="button" className="knop secundair klein" onClick={() => behandel(v, false)}>
              Weigeren
            </button>
          </span>
        </div>
      ))}
      <div role="status">{melding && <div className="melding info">{melding}</div>}</div>
    </section>
  );
}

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
  t,
  online,
  bijToevoegen,
}: {
  t: Toestand;
  online: Online;
  bijToevoegen: (g: Gast) => string | null;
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
          Dit is nog niet ingesteld: er hoort een Firebase-project bij (zie de uitleg in Mikester op GitHub,
          docs/firebase-instellen.md).
        </p>
      ) : !online.code ? (
        <div className="knoppen">
          <p className="klein-tekst" style={{ margin: 0 }}>
            Vrienden scannen een QR-code en zien op hun eigen telefoon hun tijdlijn, munten en de stand. Ze hebben een
            buzzer voor de open ronde en kunnen Mikester! en een joker aanvragen; jij keurt goed. Titel, artiest en jaar
            gaan pas na het onthullen naar hun telefoon. Alleen jouw telefoon speelt muziek.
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
            Scan met de camera van je telefoon, of open Mikester → Meedoen en typ de code.
          </p>
          <Kopieer tekst={meedoenLink(online.code)} wat="link" />
          <p className="klein-tekst" role="status" style={{ margin: 0 }}>
            {VERBINDING[online.verbinding]}
            {!online.verstuurd && ' · De stand kon niet worden verstuurd; ik probeer het opnieuw.'}
          </p>

          {online.nieuw.map((g) => (
            <div key={g.uid} className="verzoek">
              <span>
                <strong>{g.naam}</strong> wil meedoen
                {g.team && t.spelers.find((s) => s.id === g.team) ? ` (${naamVan(t.spelers.find((s) => s.id === g.team)!)})` : ''}
              </span>
              <span className="rij">
                <button
                  type="button"
                  className="knop klein"
                  onClick={() => {
                    setFout(bijToevoegen(g));
                  }}
                >
                  Toevoegen
                </button>
                <button type="button" className="knop secundair klein" onClick={() => online.wijsAf(g.uid)}>
                  Niet toelaten
                </button>
              </span>
            </div>
          ))}
          <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

          {gekoppeld.length > 0 && (
            <>
              <h3 className="label">Doen mee op hun telefoon</h3>
              <ul className="kale-lijst" role="list">
                {gekoppeld.map(([uid, k]) => {
                  const s = t.spelers.find((x) => x.id === k.spelerId);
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
          <button type="button" className="knop secundair klein" onClick={online.stop} disabled={online.bezig}>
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
