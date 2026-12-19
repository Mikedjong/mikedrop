// De tv (…/tv): een vast adres zonder spelcode. De tv heeft een eigen code, toont
// die als QR-code om te koppelen, en wacht tot de telefoon van de host er een spel
// op zet. Dan verschijnt het gewone tafelscherm. Kijkt alleen: stuurt niets.
import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { firebaseConfig, koppelLink } from '../online/config';
import { volg, type Verbinding } from '../online/db';
import { toonCode } from '../online/protocol';
import { eigenTvCode, leesTvStand, spelOpTv, tvPad, type TvStand } from '../online/tv';
import { usePijltjes } from '../onderdelen/pijltjes';
import { TvVlak } from '../onderdelen/TvVlak';
import { useSchermAan } from '../onderdelen/useSchermAan';
import Woordmerk from '../onderdelen/Woordmerk';
import { NIEUWE_VERSIE, nieuweVersieKlaar } from '../serviceWorker';
import { TafelLive } from './Tafelscherm';

const QrCode = lazy(() => import('../onderdelen/QrCode'));

const EIGEN = 'mikester.tv.eigen';

export default function TvScherm() {
  if (!firebaseConfig()) {
    return (
      <main className="tvscherm">
        <Woordmerk />
        <div className="melding info">Het tv-scherm hoort bij meespelen op eigen telefoon, en dat is in deze versie niet ingesteld.</div>
      </main>
    );
  }
  return <Tv />;
}

/** De code van deze tv; ook in het adres, zodat hij in de bladwijzer zit. */
function onthoudCode(): string {
  const code = eigenTvCode(location.hash, localStorage.getItem(EIGEN));
  localStorage.setItem(EIGEN, code);
  history.replaceState(null, '', `${location.pathname}${location.search}#${code}`);
  return code;
}

function Tv() {
  useSchermAan();
  usePijltjes();
  const [code] = useState(onthoudCode);
  const [gestart, setGestart] = useState(false);
  const [stand, setStand] = useState<TvStand | null>(null);
  const [geladen, setGeladen] = useState(false);
  const [verbinding, setVerbinding] = useState<Verbinding>('verbinden');
  /** De stand waarvan het spel niet (meer) bleek te bestaan. */
  const [weg, setWeg] = useState<TvStand | null>(null);
  const [toonQr, setToonQr] = useState(false);
  const [netGekoppeld, setNetGekoppeld] = useState(false);
  const knop = useRef<HTMLButtonElement>(null);

  useEffect(
    () =>
      volg(
        tvPad(code),
        (w) => {
          setStand(leesTvStand(w));
          setGeladen(true);
        },
        setVerbinding,
      ),
    [code],
  );

  // Meldde een telefoon zich terwijl de QR-code in beeld stond? Dan is het gelukt.
  const vorige = useRef<TvStand | null | undefined>(undefined);
  useEffect(() => {
    if (!geladen) return;
    const v = vorige.current;
    vorige.current = stand;
    if (v === undefined || !stand || v?.tijd === stand.tijd) return;
    if (!stand.spel && (v === null || toonQr)) setNetGekoppeld(true);
    setToonQr(false);
    // Alleen als de stand verandert.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geladen, stand]);

  const klaar = spelOpTv(stand, weg);
  const spel = gestart ? klaar : null;

  useEffect(() => {
    if (spel) setNetGekoppeld(false);
  }, [spel]);

  // Een nieuwe versie van de app: op het wachtscherm vanzelf verversen.
  useEffect(() => {
    if (spel) return;
    const ververs = () => location.reload();
    if (nieuweVersieKlaar()) ververs();
    window.addEventListener(NIEUWE_VERSIE, ververs);
    return () => window.removeEventListener(NIEUWE_VERSIE, ververs);
  }, [spel]);

  // Voor de afstandsbediening: de focus staat op de belangrijkste knop.
  useEffect(() => {
    knop.current?.focus();
  }, [gestart, geladen, spel]);

  if (spel) return <TafelLive key={spel} code={spel} bijWeg={() => setWeg(stand)} />;

  const qr = geladen && (!stand || toonQr);

  return (
    <TvVlak>
      <main className="tvscherm">
        <Woordmerk />
        <h1 className="paginatitel">{gestart ? 'Wachten op een spel' : 'Druk op OK om te beginnen'}</h1>

        {!gestart && (
          <>
            <button
              ref={knop}
              type="button"
              className="knop groot"
              onClick={() => {
                setGestart(true);
                // Beeldvullend als het kan; anders gewoon in het venster.
                document.documentElement.requestFullscreen?.().catch(() => {});
              }}
            >
              Start
            </button>
            <p className="klein-tekst">
              {klaar ? 'Er staat al een spel klaar. ' : ''}Het beeld gaat op volledig scherm en het geluid staat aan.
            </p>
          </>
        )}

        <div role="status">
          {netGekoppeld && (
            <div className="melding info">
              Telefoon gekoppeld. Tik in het spel op <strong>Op tv tonen</strong>.
            </div>
          )}
          {verbinding === 'weg' && <div className="melding fout">Geen verbinding. Ik probeer het opnieuw…</div>}
          {verbinding === 'geweigerd' && (
            <div className="melding fout">De tv mag de koppeling niet lezen. Staan de nieuwe regels in Firebase?</div>
          )}
        </div>

        {verbinding === 'geweigerd' && (
          <button type="button" className="knop secundair" onClick={() => location.reload()}>
            Opnieuw proberen
          </button>
        )}

        {!geladen && verbinding !== 'geweigerd' && <p className="klein-tekst">Verbinden…</p>}

        {qr && (
          <section className="tv-koppel" aria-label="Tv koppelen">
            <Suspense fallback={<div className="qrcode" />}>
              <QrCode tekst={koppelLink(code)} label="QR-code om deze tv te koppelen" />
            </Suspense>
            <div>
              <p className="tv-koppel-kop">Koppel deze tv aan je telefoon</p>
              <p>Alleen voor de host: scan met je telefoon. Eén keer is genoeg.</p>
              <p>Bewaar daarna deze pagina als bladwijzer.</p>
              <p className="klein-tekst">Tv-code {toonCode(code)}</p>
            </div>
          </section>
        )}

        {geladen && stand && (
          <>
            {!toonQr && gestart && !netGekoppeld && (
              <p>
                Tik in het spel op je telefoon op <strong>Op tv tonen</strong>.
              </p>
            )}
            <button
              ref={gestart ? knop : undefined}
              type="button"
              className="knop secundair klein"
              onClick={() => {
                setNetGekoppeld(false);
                setToonQr(!toonQr);
              }}
            >
              {toonQr ? 'QR-code verbergen' : 'Andere telefoon koppelen'}
            </button>
          </>
        )}
      </main>
    </TvVlak>
  );
}
