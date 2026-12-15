// Het speelscherm (zonder kaarten): trekken, afspelen, onthullen, volgende.
// Vóór het onthullen staat er niets over het nummer in de pagina: geen titel,
// artiest, jaar of hoes, ook niet verborgen.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { alleSets } from '../data/opslag';
import { SpotifyFout } from '../spotify/api';
import { afspeelstatus, hervat, pauzeer, speelNummer, spoelNaar } from '../spotify/speler';
import { useApparaat } from '../spotify/useApparaat';
import { kaartSleutel, maakStapel, trekKaart, willekeurigStart, type SpelKaart } from '../spel/stapel';
import {
  bewaarSpel,
  leesInstellingen,
  leesSpel,
  nieuwSpel,
  wijzigInstellingen,
  type DigitaalSpel,
} from '../spel/spelOpslag';
import { useBevestig } from '../onderdelen/Bevestig';
import { useSchermAan } from '../onderdelen/useSchermAan';
import { ga } from '../router';

const MAX_NIEUWE_POGINGEN = 3;

export default function Spel() {
  useSchermAan();
  const bevestig = useBevestig();
  const { lijst, apparaat, apparaatId, zoek } = useApparaat();
  const [spel, setSpelState] = useState<DigitaalSpel | null>(leesSpel);
  const spelRef = useRef(spel);
  const [stapel, setStapel] = useState<SpelKaart[] | null>(null);
  const [speelt, setSpeelt] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [melding, setMelding] = useState<string | null>(null);
  const [spoilertipGezien, setTipGezien] = useState(() => leesInstellingen().spoilertipGezien);
  const onthullingRef = useRef<HTMLElement>(null);
  const antwoordId = useId();

  const setSpel = useCallback((nieuw: DigitaalSpel) => {
    spelRef.current = nieuw;
    bewaarSpel(nieuw);
    setSpelState(nieuw);
  }, []);

  useEffect(() => {
    if (!spel) {
      ga('/spelen', true);
      return;
    }
    alleSets().then((sets) => setStapel(maakStapel(sets, spel.setIds).kaarten));
    // Speelt er nog iets (bijv. na terugkomen in de app)?
    afspeelstatus()
      .then((s) => setSpeelt(!!s?.is_playing))
      .catch(() => {});
    // Alleen bij het openen van het scherm.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const huidig = stapel?.find((k) => kaartSleutel(k) === spel?.huidig) ?? null;

  // Na het onthullen de focus naar het antwoord, zodat schermlezers het voorlezen.
  useEffect(() => {
    if (spel?.onthuld) onthullingRef.current?.focus();
  }, [spel?.onthuld]);

  async function doe(actie: () => Promise<void>) {
    setBezig(true);
    setFout(null);
    try {
      await actie();
    } catch (e) {
      setFout((e as Error).message);
    } finally {
      setBezig(false);
    }
  }

  /** Speelt een kaart af. Geeft false als het nummer niet beschikbaar is. */
  async function speelKaart(k: SpelKaart, startMs: number): Promise<boolean> {
    if (!apparaatId) {
      setFout('Geen Spotify-apparaat gevonden. Open eerst de Spotify-app en speel kort iets af.');
      return true;
    }
    try {
      await speelNummer(k.kaart.trackId, apparaatId, startMs);
      setSpeelt(true);
      return true;
    } catch (e) {
      const f = e as SpotifyFout;
      if (f.reden === 'NO_ACTIVE_DEVICE' || f.status === 404) {
        const gevonden = await zoek();
        const apparaatBestaat = gevonden?.some((a) => a.id === apparaatId);
        // Het apparaat is er nog, dus het ligt aan het nummer.
        if (apparaatBestaat && f.reden !== 'NO_ACTIVE_DEVICE') return false;
        setFout('Spotify is niet bereikbaar op je telefoon. Open de Spotify-app, speel kort iets af en tik op ▶.');
        return true;
      }
      if (f.status === 400) return false;
      if (f.status === 403 && f.reden !== 'PREMIUM_REQUIRED') {
        throw new Error(
          'Spotify weigert het afspelen. Staan de meldingen van Spotify uit of staat Spotify in de slaapstand (batterijbesparing)? Zet de meldingen weer aan, open Spotify en probeer opnieuw.',
        );
      }
      throw e;
    }
  }

  async function trek(poging = 0) {
    const nu = spelRef.current;
    if (!nu || !stapel) return;
    const k = trekKaart(stapel, nu.gespeeld);
    if (!k) {
      setSpel({ ...nu, huidig: null, onthuld: false });
      if (speelt) pauzeer(apparaatId).catch(() => {});
      setSpeelt(false);
      return;
    }
    const startMs = leesInstellingen().willekeurigStart ? willekeurigStart() : 0;
    setSpel({ ...nu, gespeeld: [...nu.gespeeld, kaartSleutel(k)], huidig: kaartSleutel(k), onthuld: false, startMs });
    const gelukt = await speelKaart(k, startMs);
    if (!gelukt) {
      if (poging + 1 >= MAX_NIEUWE_POGINGEN) {
        setFout('Een paar nummers konden niet worden afgespeeld. Controleer of Spotify werkt en tik op "Volgende".');
        return;
      }
      setMelding('Dat nummer is niet (meer) beschikbaar op Spotify. Er is een nieuwe kaart getrokken.');
      await trek(poging + 1);
    }
  }

  const volgende = () =>
    doe(async () => {
      setMelding(null);
      await trek();
    });

  const pauzeHervat = () =>
    doe(async () => {
      if (speelt) {
        await pauzeer(apparaatId);
        setSpeelt(false);
        return;
      }
      try {
        await hervat(apparaatId);
        setSpeelt(true);
      } catch {
        // Niets om te hervatten (bijv. Spotify was gesloten): begin het nummer opnieuw.
        if (huidig) await speelKaart(huidig, spel?.startMs ?? 0);
      }
    });

  const plusTien = () =>
    doe(async () => {
      const status = await afspeelstatus();
      await spoelNaar((status?.progress_ms ?? 0) + 10_000, apparaatId);
    });

  const opnieuw = () =>
    doe(async () => {
      await spoelNaar(spel?.startMs ?? 0, apparaatId);
      if (!speelt) {
        await hervat(apparaatId);
        setSpeelt(true);
      }
    });

  function onthul() {
    if (spel) setSpel({ ...spel, onthuld: true });
  }

  async function stoppen() {
    if (speelt) pauzeer(apparaatId).catch(() => {});
    ga('/spelen');
  }

  async function opnieuwBeginnen() {
    if (!spel) return;
    const ok = await bevestig({
      titel: 'Opnieuw beginnen?',
      tekst: 'Alle kaarten uit deze sets doen weer mee.',
      ja: 'Opnieuw beginnen',
    });
    if (ok) setSpel(nieuwSpel(spel.setIds));
  }

  if (!spel || !stapel) return <div className="laden">Laden…</div>;

  const klaar = spel.gespeeld.length > 0 && !spel.huidig;
  const nogOver = stapel.length - spel.gespeeld.filter((s) => stapel.some((k) => kaartSleutel(k) === s)).length;

  return (
    <main className="scherm speelscherm">
      <div className="speelkop">
        <button type="button" className="terug" onClick={stoppen}>
          ← Stoppen
        </button>
        <span className="klein-tekst">
          {klaar
            ? `${spel.gespeeld.length} kaarten gespeeld`
            : `${spel.huidig ? `Kaart ${spel.gespeeld.length}` : 'Klaar om te starten'} · nog ${nogOver}`}
        </span>
      </div>

      {!spoilertipGezien && (
        <div className="melding info knoppen">
          <strong>Tip voordat je begint</strong>
          <span>
            Spotify toont de titel in je meldingenbalk. Trek die tijdens het spel niet omlaag en houd Mikester
            open (dan gaat je scherm niet op slot). Leg je telefoon weg van de anderen: ook een smartwatch of een
            speaker met display kan het nummer verraden. Zet de meldingen van Spotify niet uit, want dan kan
            Spotify niet afspelen.
          </span>
          <button
            type="button"
            className="knop secundair klein"
            onClick={() => {
              wijzigInstellingen({ spoilertipGezien: true });
              setTipGezien(true);
            }}
          >
            Begrepen
          </button>
        </div>
      )}

      {lijst?.length === 0 && (
        <div className="melding info knoppen">
          Open eerst de Spotify-app en speel kort iets af. Kom daarna terug naar Mikester.
          <a className="knop klein" href="spotify:">
            Spotify openen
          </a>
          <button type="button" className="knop secundair klein" onClick={() => zoek()}>
            Opnieuw zoeken
          </button>
        </div>
      )}

      <div role="status">{melding && <div className="melding info">{melding}</div>}</div>
      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      {klaar ? (
        <section className="kaart knoppen" style={{ textAlign: 'center' }}>
          <h1 className="paginatitel" style={{ margin: 0 }}>
            Alle kaarten zijn gespeeld!
          </h1>
          <button type="button" className="knop" onClick={() => setSpel(nieuwSpel(spel.setIds))}>
            Opnieuw met dezelfde sets
          </button>
          <button type="button" className="knop secundair" onClick={() => ga('/spelen')}>
            Andere sets kiezen
          </button>
        </section>
      ) : !huidig ? (
        <div className="speelmidden">
          <div className="kaartrug" aria-hidden="true">
            ?
          </div>
          <button type="button" className="knop groot" onClick={volgende} disabled={bezig || !apparaatId}>
            Trek een kaart
          </button>
        </div>
      ) : (
        <>
          {spel.onthuld ? (
            <section
              className="onthulling"
              ref={onthullingRef}
              tabIndex={-1}
              aria-labelledby={`${antwoordId}-jaar ${antwoordId}-titel ${antwoordId}-artiest`}
            >
              {huidig.kaart.hoesUrl && (
                <img className="hoes" src={huidig.kaart.hoesUrl} alt="" width={120} height={120} decoding="async" />
              )}
              <p className="onthul-jaar" id={`${antwoordId}-jaar`}>
                {huidig.kaart.jaar}
              </p>
              <p className="onthul-titel" id={`${antwoordId}-titel`}>
                {huidig.kaart.schoneTitel}
              </p>
              <p className="onthul-artiest" id={`${antwoordId}-artiest`}>
                {huidig.kaart.artiest}
              </p>
              <p className="klein-tekst" style={{ margin: 0 }}>
                {huidig.setNaam} · #{huidig.kaart.id}
              </p>
            </section>
          ) : (
            <div className="speelmidden">
              <button
                type="button"
                className="speelknop"
                onClick={pauzeHervat}
                disabled={bezig}
                aria-label={speelt ? 'Pauze' : 'Afspelen'}
              >
                <span aria-hidden="true">{speelt ? '❚❚' : '▶'}</span>
              </button>
            </div>
          )}

          <div className="rij bedieningsrij">
            {spel.onthuld && (
              <button
                type="button"
                className="knop secundair klein"
                onClick={pauzeHervat}
                disabled={bezig}
              >
                {speelt ? 'Pauze' : 'Afspelen'}
              </button>
            )}
            <button type="button" className="knop secundair klein" onClick={plusTien} disabled={bezig}>
              +10 s
            </button>
            <button type="button" className="knop secundair klein" onClick={opnieuw} disabled={bezig}>
              Opnieuw
            </button>
          </div>

          {spel.onthuld ? (
            <button type="button" className="knop groot" onClick={volgende} disabled={bezig}>
              Volgende
            </button>
          ) : (
            <button type="button" className="knop groot onthulknop" onClick={onthul}>
              Onthul
            </button>
          )}
        </>
      )}

      <div className="speelvoet klein-tekst">
        {apparaat ? <span>Speelt op: {apparaat.name}</span> : lijst === null ? <span>Spotify zoeken…</span> : null}
        <button type="button" className="link-knop" onClick={() => ga('/instellingen')}>
          Instellingen
        </button>
        {spel.gespeeld.length > 0 && (
          <button type="button" className="link-knop" onClick={opnieuwBeginnen}>
            Opnieuw beginnen
          </button>
        )}
      </div>
    </main>
  );
}
