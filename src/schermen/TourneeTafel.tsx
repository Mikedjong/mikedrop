// Tournee op het grote scherm (laptop, tablet of tv): de hele tourkaart, wie aan
// de beurt is, het onthulde nummer, de stand en de QR-code om mee te doen. Kijkt
// alleen mee: stuurt niets en speelt geen muziek.
import { lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { meedoenLink } from '../online/config';
import type { Verbinding } from '../online/db';
import { toonCode } from '../online/protocol';
import type { TourStaat } from '../online/tourneeProtocol';
import { Confetti, Equalizer, MuntEffect } from '../onderdelen/Effecten';
import { speel } from '../onderdelen/geluid';
import { kleurVar, type Neon } from '../onderdelen/kleuren';
import { PasIn } from '../onderdelen/TvVlak';
import Woordmerk from '../onderdelen/Woordmerk';
import Bonusplaten from '../tournee/Bonusplaten';
import Bord, { spelerNeon } from '../tournee/Bord';
import { BORDEN } from '../tournee/borden';
import { BeurtNaam } from '../tournee/Dobbelsteen';
import { TIJDEN } from '../tournee/tempo';
import OpeningScherm from '../tournee/OpeningScherm';
import { openingGegevens } from '../tournee/opening';
import { zoekMinigame } from '../tournee/minigames';
import { Eindstand, metSleutel, MinigameUitslag, tourKop, TourStand, useTourGeluiden, useTourLopen } from '../tournee/OnlineDelen';
import { Onthulling, PlaatFeest } from '../tournee/Panelen';
import { zoekVerrassing } from '../tournee/verrassingen';

const QrCode = lazy(() => import('../onderdelen/QrCode'));

/** Feest als er iemand een gouden plaat bij krijgt (niet bij de bonusplaten). */
function usePlaatFeest(s: TourStaat) {
  const [feest, setFeest] = useState<{ sleutel: number; naam: string; kleur: Neon } | null>(null);
  const vorige = useRef(s.spelers.map((p) => p.platen));
  useEffect(() => {
    const oud = vorige.current;
    vorige.current = s.spelers.map((p) => p.platen);
    if (s.fase.soort === 'bonus' || s.fase.soort === 'einde') return;
    const i = s.spelers.findIndex((p, k) => p.platen > (oud[k] ?? p.platen));
    if (i < 0) return;
    speel('fanfare', 0.3);
    setFeest({ sleutel: Date.now(), naam: s.spelers[i].naam, kleur: spelerNeon(i) });
  }, [s]);
  useEffect(() => {
    if (!feest) return;
    const timer = setTimeout(() => setFeest(null), 3000);
    return () => clearTimeout(timer);
  }, [feest]);
  return { feest, weg: () => setFeest(null) };
}

export default function TourneeTafel({ code, staat: s, verbinding }: { code: string; staat: TourStaat; verbinding: Verbinding }) {
  const { posities, worp, tel, licht } = useTourLopen(s);
  useTourGeluiden(s);
  const { feest, weg } = usePlaatFeest(s);
  const f = s.fase;
  const aan = s.spelers[s.aanBeurt];
  const einde = f.soort === 'einde';
  const voorbij = einde || f.soort === 'bonus';
  const spel = f.soort === 'minigame' && f.id ? zoekMinigame(f.id) : null;
  const verrassing = f.soort === 'geland' && f.verrassing ? zoekVerrassing(f.verrassing) : null;
  const kaart = f.soort === 'muziekUitslag' || f.soort === 'karaokeUitslag' || f.soort === 'geland' ? f.kaart : null;
  const goed = f.soort === 'muziekUitslag' ? f.goed : f.soort === 'geland' ? f.goed : null;
  const telefoons = new Set(Object.values(s.koppelingen).map((k) => k.spelerId));
  const kleurIndex = einde ? Math.max(0, s.spelers.findIndex((p) => p.id === s.winnaars[0])) : s.aanBeurt;

  return (
    <main className="tafelscherm tourtafel" style={{ '--spelerkleur': kleurVar(spelerNeon(kleurIndex)) } as CSSProperties}>
      {s.opening && <OpeningScherm opening={s.opening} gegevens={openingGegevens(s)} />}
      <BeurtNaam beurtNr={s.beurtNr} gooien={f.soort === 'gooien'} naam={aan?.naam ?? ''} kleur={spelerNeon(s.aanBeurt)} duur={TIJDEN[s.tempo].naam} />
      <MuntEffect spelers={s.spelers.map((p, i) => ({ id: p.id, naam: p.naam, kleur: spelerNeon(i), munten: p.munten }))} />
      {feest && <PlaatFeest key={feest.sleutel} titel="Gouden plaat!" naam={feest.naam} kleur={feest.kleur} bijWeg={weg} />}

      <header className="tafelscherm-kop">
        <Woordmerk />
        <h1 className="tafelscherm-beurt">
          <span className="tafelscherm-naam">{voorbij ? BORDEN[s.bordId].naam : f.soort === 'minigame' ? 'Minigame!' : `${aan?.naam} is aan de beurt`}</span>
          <span className="klein-tekst">
            {voorbij ? '' : `${BORDEN[s.bordId].naam} · `}
            {tourKop(s)}
          </span>
        </h1>
        <span className="klein-tekst" role="status">
          {verbinding === 'weg' ? 'Verbinding weg…' : ''}
        </span>
      </header>

      <div className="tafelscherm-inhoud">
        <Bord t={s} posities={posities} worp={worp} tel={tel} licht={licht} tempo={s.tempo} heleKaart />

        <PasIn>
          <div className={f.soort === 'minigame' && f.onthuld ? 'tourtafel-zij uitslag' : 'tourtafel-zij'}>
            {s.nieuws.length > 0 && (
              <ul className="tournieuws" role="list">
                {s.nieuws.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            )}

            <section className="kaart beurtpaneel knoppen" aria-label="Nu">
              {einde ? (
                <>
                  <Confetti aantal={64} na={1.6} />
                  <Eindstand s={s} />
                </>
              ) : f.soort === 'bonus' ? (
                <Bonusplaten t={s} bonussen={f.bonussen} />
              ) : (
                <>
                  {f.soort === 'minigame' && <h2 className="minigame-naam">{spel ? spel.naam : 'Tijd voor een minigame!'}</h2>}
                  {/* Bij een minigame staat de naam al in de kop; de zin pas weer bij de uitslag. */}
                  <p className={f.soort === 'minigame' && !f.onthuld ? 'visueel-verborgen' : 'tourtafel-tekst'} role="status">
                    {s.tekst}
                  </p>
                  {f.soort === 'minigame' && spel && !f.onthuld && <p className="beurttekst">{spel.uitleg}</p>}
                  {(('getrokken' in f && f.getrokken) || (f.soort === 'minigame' && f.gestart && !f.onthuld)) && (
                    <div className="tourtafel-muziek">
                      <Equalizer aan={s.speelt} kleuren={['violet', 'blauw', 'cyaan', 'lime', 'goud', 'oranje', 'roze']} />
                    </div>
                  )}
                  {f.soort === 'minigame' && !f.onthuld && f.geantwoord.length > 0 && (
                    <p className="klein-tekst">Binnen: {f.geantwoord.map((id) => s.spelers.find((p) => p.id === id)?.naam).join(', ')}</p>
                  )}
                  {kaart && (
                    <Onthulling
                      kaart={metSleutel(kaart)}
                      uitslag={goed === null ? undefined : { goed, tekst: goed ? 'Goed!' : 'Helaas, fout' }}
                    />
                  )}
                  {verrassing && (
                    <div className="verrassingskaart">
                      <strong>{verrassing.titel}</strong>
                      <span>{verrassing.tekst}</span>
                    </div>
                  )}
                  <MinigameUitslag s={s} />
                </>
              )}
            </section>

            {/* Aan het eind staat de stand al in de uitslag. */}
            {!einde && <TourStand s={s} />}

            {!einde && telefoons.size < s.spelers.length && (
              <section className="kaart tourtafel-meedoen" aria-label="Meedoen">
                <Suspense fallback={<div className="qrcode" />}>
                  <QrCode tekst={meedoenLink(code)} label="QR-code om mee te doen" />
                </Suspense>
                <p>
                  <strong>Speel mee op je telefoon</strong>
                  <span className="klein-tekst">{toonCode(code)}</span>
                </p>
              </section>
            )}
          </div>
        </PasIn>
      </div>
    </main>
  );
}
