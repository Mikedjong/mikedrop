// Op de telefoon van de host, in het gewone spel en in Tournee: het spel met één
// tik op de gekoppelde tv zetten. Zolang de tv meeloopt (24 uur na de laatste
// tik) gaat een volgend spel of een volgende tour vanzelf online en naar die tv.
import { useEffect, useId, useRef, useState } from 'react';
import { GeenToegang } from '../online/db';
import { haalVanTv, toonOpTv, zetActieveTv, type Tv } from '../online/tv';
import { useTvs } from '../onderdelen/useTvs';
import { ga } from '../router';

type Online = {
  beschikbaar: boolean;
  code: string | null;
  bezig: boolean;
  fout: string | null;
  start: () => void;
};

export const TV_REGELS = 'Firebase weigert de koppeling met de tv. Staan de nieuwe regels in Firebase? (docs/firebase-instellen.md, stap 4)';

export default function TvKaart({ online }: { online: Online }) {
  const id = useId();
  const { tvs, actief } = useTvs();
  const tv = tvs.find((t) => t.code === actief?.code);
  const [verstuurd, setVerstuurd] = useState<string | null>(null);
  const [fout, setFout] = useState<string | null>(null);

  // Eén keer per scherm, zodat "Online stoppen" daarna gewoon blijft gelden.
  const geprobeerd = useRef(false);
  useEffect(() => {
    if (geprobeerd.current) return;
    geprobeerd.current = true;
    if (actief && online.beschikbaar && !online.code) online.start();
    // Alleen bij het openen van het scherm.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // De spelcode naar de tv sturen; zonder internet blijven proberen.
  const sleutel = online.code && actief ? `${actief.code}:${online.code}:${actief.tot}` : null;
  useEffect(() => {
    const spel = online.code;
    if (!sleutel || !spel || !actief) return;
    let weg = false;
    let opnieuw: ReturnType<typeof setTimeout> | undefined;
    setFout(null);
    const stuur = () =>
      toonOpTv(actief.code, spel)
        .then(() => {
          if (weg) return;
          setVerstuurd(sleutel);
          setFout(null);
        })
        .catch((e) => {
          if (weg) return;
          if (e instanceof GeenToegang) return setFout(TV_REGELS);
          setFout('Naar de tv sturen lukt nu niet. Ik probeer het opnieuw.');
          opnieuw = setTimeout(stuur, 5000);
        });
    void stuur();
    return () => {
      weg = true;
      clearTimeout(opnieuw);
    };
    // De sleutel bevat de tv, het spel en de laatste tik.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleutel]);

  if (!online.beschikbaar) return null;

  function toon(doel: Tv) {
    setFout(null);
    if (actief && actief.code !== doel.code) haalVanTv(actief.code).catch(() => {});
    zetActieveTv(doel.code);
    if (!online.code && !online.bezig) online.start();
  }

  function stopTv() {
    setFout(null);
    if (actief) haalVanTv(actief.code).catch(() => setFout('De tv kon niet worden leeggemaakt. Controleer je internet.'));
    zetActieveTv(null);
  }

  const melding =
    fout ??
    (!actief
      ? ''
      : (online.fout ??
        (verstuurd === sleutel && sleutel
          ? `Staat op ${tv?.naam || 'de tv'}. Een volgend spel verschijnt daar vanzelf.`
          : 'Naar de tv sturen…')));

  return (
    <section className="kaart knoppen" aria-labelledby={`${id}-kop`}>
      <h2 id={`${id}-kop`} className="paneelkop">
        Op de tv
      </h2>
      {tvs.length === 0 ? (
        <>
          <p className="klein-tekst" style={{ margin: 0 }}>
            Koppel je tv één keer; daarna staat het spel er met één tik op.
          </p>
          <button type="button" className="knop secundair" onClick={() => ga('/koppel')}>
            Tv koppelen
          </button>
        </>
      ) : (
        <>
          {tvs.map((t) => (
            <button key={t.code} type="button" className="knop secundair" onClick={() => toon(t)} disabled={online.bezig}>
              {tvs.length === 1 ? 'Op tv tonen' : `Toon op ${t.naam || 'Tv'}`}
            </button>
          ))}
        </>
      )}
      <p className="klein-tekst" role="status" style={{ margin: 0 }}>
        {melding}
      </p>
      {tvs.length > 0 && (
        <div className="rij">
          {actief && (
            <button type="button" className="knop secundair klein" onClick={stopTv}>
              Niet meer op tv
            </button>
          )}
          <button type="button" className="link-knop" onClick={() => ga('/koppel')}>
            Tv’s beheren
          </button>
        </div>
      )}
    </section>
  );
}
