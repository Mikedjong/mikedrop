// Het grote scherm zonder scrollen. `TvVlak` is het ontwerpvlak dat meeschaalt,
// `PasIn` verkleint een blok dat er dan nog niet in past (veel spelers, lange
// tijdlijnen). Op een telefoon doen beide niets (display: contents).
// Schalen met `transform`, niet met `scale`: oudere tv-browsers kennen dat niet.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { tvMaat } from './tvMaat';

export function TvVlak({ children }: { children: ReactNode }) {
  const [maat, setMaat] = useState(() => tvMaat(innerWidth, innerHeight));
  useEffect(() => {
    const meet = () => setMaat(tvMaat(innerWidth, innerHeight));
    window.addEventListener('resize', meet);
    return () => window.removeEventListener('resize', meet);
  }, []);
  return (
    <div
      className={maat ? 'tv-vlak aan' : 'tv-vlak'}
      style={maat ? ({ '--tv-s': maat.schaal, '--tv-b': `${maat.breedte}px`, '--tv-h': `${maat.hoogte}px` } as CSSProperties) : undefined}
    >
      {children}
    </div>
  );
}

export function PasIn({ children }: { children: ReactNode }) {
  const buiten = useRef<HTMLDivElement>(null);
  const binnen = useRef<HTMLDivElement>(null);
  const meet = useRef(() => {});

  useLayoutEffect(() => {
    const b = buiten.current;
    const i = binnen.current;
    if (!b || !i) return;
    // Verkleinen en tegelijk breder maken, zodat de kolom gevuld blijft. Breder
    // betekent vaak ook lager, dus de grootste passende schaal wordt gezocht.
    const zet = (schaal: number) => {
      i.style.width = schaal < 1 ? `${100 / schaal}%` : '';
      i.style.transform = schaal < 1 ? `scale(${schaal})` : '';
    };
    meet.current = () => {
      zet(1);
      const ruimte = b.clientHeight;
      if (!ruimte || i.offsetHeight <= ruimte) return;
      let past = 0.3;
      let teGroot = 1;
      for (let poging = 0; poging < 7; poging++) {
        const midden = (past + teGroot) / 2;
        zet(midden);
        if (i.offsetHeight * midden <= ruimte) past = midden;
        else teGroot = midden;
      }
      zet(past);
    };
    // Pas in het volgende beeld meten: meten verandert zelf de maat.
    let beeld = 0;
    const waarnemer = new ResizeObserver(() => {
      cancelAnimationFrame(beeld);
      beeld = requestAnimationFrame(() => meet.current());
    });
    waarnemer.observe(b);
    waarnemer.observe(i);
    return () => {
      cancelAnimationFrame(beeld);
      waarnemer.disconnect();
    };
  }, []);

  // Ook na elke nieuwe stand: de inhoud kan kleiner zijn zonder dat de maat verandert.
  useLayoutEffect(() => meet.current());

  return (
    <div className="pas-in" ref={buiten}>
      <div ref={binnen}>{children}</div>
    </div>
  );
}
