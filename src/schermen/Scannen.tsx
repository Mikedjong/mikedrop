// Spelen met geprinte kaarten: scannen → afspelen → onthullen. De app houdt in
// deze modus geen spelers of stand bij; dat gaat met de fysieke kaarten.
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Kaart, KaartSet } from '../data/model';
import { haalSet } from '../data/opslag';
import { leesKaartcode } from '../kaarten/kaartcode';
import { maakLezer, type Lezer } from '../kaarten/scanner';
import { SpoilerTip } from '../onderdelen/SpoilerTip';
import { useSchermAan } from '../onderdelen/useSchermAan';
import { ga } from '../router';
import { willekeurigStart } from '../spel/stapel';
import { leesInstellingen } from '../spel/spelOpslag';
import { isIngelogd } from '../spotify/auth';
import type { SpotifyFout } from '../spotify/api';
import { afspeelstatus, GeenApparaatFout, hervatOpApparaat, pauzeer, speelOpApparaat, spoelNaar } from '../spotify/speler';
import { useApparaat } from '../spotify/useApparaat';

type Fase = 'camera' | 'spelen' | 'onthuld';
type Gescand = { set: KaartSet; kaart: Kaart; startMs: number };
type Camera = 'uitleg' | 'starten' | 'aan' | 'geweigerd' | 'geen';

/** Zoekt de kaart van een gescande code op dit toestel. */
async function zoekKaart(tekst: string): Promise<{ set: KaartSet; kaart: Kaart } | string> {
  const code = leesKaartcode(tekst);
  if (!code) return 'Dit is geen Mike Drop-kaart. Scan de QR-code op de voorkant van een kaart.';
  const set = await haalSet(code.setId);
  if (!set) {
    return `De set "${code.setId}" staat niet op deze telefoon. Importeer hem eerst bij Kaartsets → Set importeren.`;
  }
  const kaart = set.kaarten.find((k) => k.id === code.kaartId);
  if (!kaart) return `Kaart #${code.kaartId} bestaat niet (meer) in de set "${set.naam}".`;
  return { set, kaart };
}

export default function Scannen() {
  useSchermAan();
  const id = useId();
  const { lijst, apparaat, apparaatId, zoek, gebruik } = useApparaat();
  const [fase, setFase] = useState<Fase>('camera');
  const [camera, setCamera] = useState<Camera>('starten');
  const [gescand, setGescand] = useState<Gescand | null>(null);
  const [speelt, setSpeelt] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [scanMelding, setScanMelding] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const onthullingRef = useRef<HTMLElement>(null);
  /** De vorige kaart: die nog even negeren, want hij ligt vaak nog in beeld. */
  const vorigeRef = useRef({ code: '', tot: 0 });
  /** De camera heeft in dit scherm al gewerkt: daarna niet steeds opnieuw uitleggen. */
  const camWerkteRef = useRef(false);
  const apparaatRef = useRef(apparaatId);
  apparaatRef.current = apparaatId;

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera('geen');
      return;
    }
    setCamera('starten');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCamera();
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => {});
      camWerkteRef.current = true;
      setCamera('aan');
    } catch (e) {
      setCamera((e as DOMException).name === 'NotAllowedError' ? 'geweigerd' : 'geen');
    }
  }, [stopCamera]);

  // Camera aan zodra er gescand moet worden. Was de camera al toegestaan, dan meteen;
  // anders eerst uitleggen waarvoor (de browser vraagt daarna om toestemming).
  useEffect(() => {
    if (fase !== 'camera') return;
    let weg = false;
    (async () => {
      let toegestaan = camWerkteRef.current;
      if (!toegestaan) try {
        const status = await navigator.permissions?.query({ name: 'camera' as PermissionName });
        toegestaan = status?.state === 'granted';
      } catch {
        // Niet elke browser kan dit vragen: dan eerst uitleggen.
      }
      if (weg) return;
      if (toegestaan) startCamera();
      else setCamera('uitleg');
    })();
    // Camera uit als de app naar de achtergrond gaat, weer aan bij terugkomen.
    const zichtbaar = () => {
      if (document.visibilityState === 'hidden') stopCamera();
      else if (!streamRef.current && camWerkteRef.current) startCamera();
    };
    document.addEventListener('visibilitychange', zichtbaar);
    return () => {
      weg = true;
      document.removeEventListener('visibilitychange', zichtbaar);
      stopCamera();
    };
  }, [fase, startCamera, stopCamera]);

  async function speel(trackId: string, startMs: number) {
    const deviceId = apparaatRef.current;
    try {
      // Zoekt zelf opnieuw naar Spotify en maakt een slapende Spotify-app wakker.
      const gebruikt = await speelOpApparaat(trackId, deviceId, startMs);
      if (gebruikt !== deviceId) gebruik(gebruikt);
      setSpeelt(true);
    } catch (e) {
      const f = e as SpotifyFout;
      if (e instanceof GeenApparaatFout) {
        zoek();
        setFout(`${e.message} Tik daarna op ▶.`);
      } else if (f.status === 400 || f.status === 404) {
        setFout('Dit nummer is niet (meer) beschikbaar op Spotify. Leg de kaart weg en scan een andere.');
      } else if (f.status === 403 && f.reden !== 'PREMIUM_REQUIRED') {
        setFout(
          'Spotify weigert het afspelen. Staan de meldingen van Spotify uit of staat Spotify in de slaapstand (batterijbesparing)? Zet de meldingen weer aan, open Spotify en probeer opnieuw.',
        );
      } else {
        setFout(f.message);
      }
    }
  }

  // Het scannen zelf: een paar keer per seconde een beeld bekijken.
  useEffect(() => {
    if (fase !== 'camera' || camera !== 'aan') return;
    let actief = true;
    let lezer: Lezer | null = null;
    let laatste = '';
    let timer = 0;
    const kijk = async () => {
      if (!actief) return;
      const video = videoRef.current;
      try {
        lezer ??= await maakLezer();
        const tekst = video && video.readyState >= 2 ? await lezer(video) : null;
        const vorige = vorigeRef.current;
        const zelfdeAlsVorige = tekst === vorige.code && Date.now() < vorige.tot;
        if (actief && tekst && tekst !== laatste && !zelfdeAlsVorige) {
          laatste = tekst;
          const uitkomst = await zoekKaart(tekst);
          if (!actief) return;
          if (typeof uitkomst === 'string') {
            setScanMelding(uitkomst);
          } else {
            actief = false;
            vorigeRef.current = { code: tekst, tot: Infinity };
            navigator.vibrate?.(40);
            stopCamera();
            const startMs = leesInstellingen().willekeurigStart ? willekeurigStart() : 0;
            setScanMelding(null);
            setFout(null);
            setGescand({ ...uitkomst, startMs });
            setFase('spelen');
            setBezig(true);
            await speel(uitkomst.kaart.trackId, startMs);
            setBezig(false);
            return;
          }
        }
      } catch (e) {
        setScanMelding((e as Error).message);
      }
      if (actief) timer = window.setTimeout(kijk, 200);
    };
    kijk();
    return () => {
      actief = false;
      clearTimeout(timer);
    };
    // speel en zoek veranderen niet van betekenis; het apparaat staat in een ref.
  }, [fase, camera, stopCamera]);

  useEffect(() => {
    if (fase === 'onthuld') onthullingRef.current?.focus();
  }, [fase]);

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

  const pauzeHervat = () =>
    doe(async () => {
      if (speelt) {
        await pauzeer(apparaatId);
        setSpeelt(false);
        return;
      }
      try {
        await hervatOpApparaat(apparaatId);
        setSpeelt(true);
      } catch {
        if (gescand) await speel(gescand.kaart.trackId, gescand.startMs);
      }
    });

  const plusTien = () =>
    doe(async () => {
      const status = await afspeelstatus();
      await spoelNaar((status?.progress_ms ?? 0) + 10_000, apparaatId);
    });

  const opnieuw = () =>
    doe(async () => {
      await spoelNaar(gescand?.startMs ?? 0, apparaatId);
      if (!speelt) {
        await hervatOpApparaat(apparaatId);
        setSpeelt(true);
      }
    });

  function volgende() {
    vorigeRef.current = { ...vorigeRef.current, tot: Date.now() + 4000 };
    if (speelt) pauzeer(apparaatId).catch(() => {});
    setSpeelt(false);
    setGescand(null);
    setFout(null);
    setFase('camera');
  }

  function stoppen() {
    if (speelt) pauzeer(apparaatId).catch(() => {});
    ga('/spelen');
  }

  if (!isIngelogd()) {
    return (
      <main className="scherm">
        <button type="button" className="terug" onClick={() => ga('/spelen')}>
          ← Spelen
        </button>
        <div className="melding info">Log eerst in bij Spotify (op het startscherm).</div>
      </main>
    );
  }

  const kaart = gescand?.kaart;

  return (
    <main className="scherm speelscherm">
      <div className="speelkop">
        <button type="button" className="terug" onClick={stoppen}>
          ← Stoppen
        </button>
        <span className="klein-tekst">Met kaarten (QR)</span>
      </div>

      <SpoilerTip />

      {lijst?.length === 0 && (
        <div className="melding info knoppen">
          Open eerst de Spotify-app en speel kort iets af. Kom daarna terug naar Mike Drop.
          <a className="knop klein" href="spotify:">
            Spotify openen
          </a>
          <button type="button" className="knop secundair klein" onClick={() => zoek()}>
            Opnieuw zoeken
          </button>
        </div>
      )}

      {fase === 'camera' ? (
        <section className="knoppen" aria-labelledby={`${id}-kop`}>
          <h1 className="beurtkop" id={`${id}-kop`}>
            Scan een kaart
          </h1>
          <div className="scanvak" hidden={camera !== 'aan' && camera !== 'starten'}>
            <video ref={videoRef} className="scanbeeld" playsInline muted aria-label="Camerabeeld" />
            <div className="scankader" aria-hidden="true" />
          </div>
          {camera === 'aan' && (
            <p className="klein-tekst" style={{ margin: 0, textAlign: 'center' }}>
              Houd de QR-code van de kaart in het kader. Het nummer begint vanzelf.
            </p>
          )}
          {camera === 'uitleg' && (
            <div className="melding info knoppen">
              <span>
                Mike Drop gebruikt de camera alleen om de QR-code op de kaart te lezen. Het camerabeeld blijft op je
                telefoon en wordt nergens bewaard of naartoe gestuurd. Je browser vraagt zo om toestemming.
              </span>
              <button type="button" className="knop" onClick={startCamera}>
                Camera aanzetten
              </button>
            </div>
          )}
          {camera === 'geweigerd' && (
            <div className="melding fout knoppen">
              <span>
                Mike Drop mag de camera niet gebruiken. Tik in Chrome op het icoontje links van het adres →
                Machtigingen → Camera → Toestaan. Probeer het daarna opnieuw.
              </span>
              <button type="button" className="knop secundair klein" onClick={startCamera}>
                Opnieuw proberen
              </button>
            </div>
          )}
          {camera === 'geen' && (
            <div className="melding fout">Er is geen camera gevonden, of de camera is in gebruik door een andere app.</div>
          )}
          <div role="status">{scanMelding && <div className="melding fout">{scanMelding}</div>}</div>
        </section>
      ) : fase === 'onthuld' && kaart && gescand ? (
        <>
          <section
            className="onthulling"
            ref={onthullingRef}
            tabIndex={-1}
            aria-labelledby={`${id}-jaar ${id}-titel ${id}-artiest`}
          >
            <p className="onthul-jaar" id={`${id}-jaar`}>
              {kaart.jaar}
            </p>
            <p className="onthul-titel" id={`${id}-titel`}>
              {kaart.schoneTitel || kaart.titel}
            </p>
            <p className="onthul-artiest" id={`${id}-artiest`}>
              {kaart.schoneArtiest || kaart.artiest}
            </p>
            <p className="klein-tekst" style={{ margin: 0 }}>
              {gescand.set.naam} · #{kaart.id}
            </p>
          </section>
          <button type="button" className="knop groot" onClick={volgende}>
            Volgende kaart
          </button>
          <div className="rij bedieningsrij">
            <button type="button" className="knop secundair klein" onClick={pauzeHervat} disabled={bezig}>
              {speelt ? 'Pauze' : 'Afspelen'}
            </button>
            <button type="button" className="knop secundair klein" onClick={opnieuw} disabled={bezig}>
              Opnieuw
            </button>
          </div>
        </>
      ) : (
        <>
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
          <div className="rij bedieningsrij">
            <button type="button" className="knop secundair klein" onClick={plusTien} disabled={bezig}>
              +10 s
            </button>
            <button type="button" className="knop secundair klein" onClick={opnieuw} disabled={bezig}>
              Opnieuw
            </button>
          </div>
          <button type="button" className="knop groot onthulknop" onClick={() => setFase('onthuld')}>
            Onthul
          </button>
          <button type="button" className="knop secundair" onClick={volgende}>
            Andere kaart scannen
          </button>
        </>
      )}

      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      <div className="speelvoet klein-tekst">
        {apparaat ? <span>Speelt op: {apparaat.name}</span> : lijst === null ? <span>Spotify zoeken…</span> : null}
        <button type="button" className="link-knop" onClick={() => ga('/instellingen')}>
          Instellingen
        </button>
      </div>
    </main>
  );
}
