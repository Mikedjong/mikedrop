// Het speelscherm (zonder kaarten), met spelers en tijdlijnen.
// Vóór het onthullen staat er niets over het nummer in de pagina: geen titel,
// artiest, jaar of hoes, ook niet verborgen.
import { useEffect, useId, useRef, useState, type CSSProperties, type MouseEvent as MuisEvent } from 'react';
import { alleSets, bewaarSpelActies, leesSpelActies } from '../data/opslag';
import { SpotifyFout } from '../spotify/api';
import { afspeelstatus, GeenApparaatFout, hervatOpApparaat, pauzeer, speelOpApparaat, spoelNaar } from '../spotify/speler';
import { useApparaat } from '../spotify/useApparaat';
import { kaartSleutel, maakStapel, naarKaartInfo, trekKaart, willekeurigStart, type SpelKaart } from '../spel/stapel';
import { tafelVanToestand } from '../spel/tafel';
import { Tafel } from '../onderdelen/Tafel';
import {
  aanvoerderVan,
  laatsteActieTekst,
  MAX_SPELERS,
  MIN_SPELERS,
  ongedaan,
  pasToe,
  speelAf,
  type Actie,
  type Antwoord,
  type Toestand,
} from '../spel/motor';
import { leesInstellingen, wijzigInstellingen } from '../spel/spelOpslag';
import { SpoilerTip } from '../onderdelen/SpoilerTip';
import { useBevestig } from '../onderdelen/Bevestig';
import { BeurtNaam, naamVan, SpelerNaam, TeamIcoon } from '../onderdelen/Team';
import { isEnter } from '../onderdelen/toetsen';
import { useSchermAan } from '../onderdelen/useSchermAan';
import { ga } from '../router';
import { TijdlijnKiezen, TijdlijnTonen, TijdlijnUitslag } from './Tijdlijn';
import { HintsTonen, JokerKiezen, Munten, plekTekst, Stand, Stelen, StelUitslag } from './SpelOnderdelen';
import { OnlinePaneel } from './OnlineHost';
import TvKaart from './TvKaart';
import { useOnlineHost, type OpenVerzoek } from '../online/useOnlineHost';
import { gastSpelerId, verzoekGeldig, type Gast } from '../online/protocol';
import { antwoordKlopt } from '../spel/vergelijk';
import { decenniumKleur, kleurVar, spelerKleur } from '../onderdelen/kleuren';
import { Confetti, Equalizer, metOvergang, MuntEffect, RollendJaar, trillen, useVersWaar } from '../onderdelen/Effecten';
import { speel } from '../onderdelen/geluid';

const MAX_NIEUWE_POGINGEN = 3;

const aantalKaarten = (n: number) => (n === 1 ? '1 kaart' : `${n} kaarten`);

export default function Spel() {
  useSchermAan();
  const bevestig = useBevestig();
  const id = useId();
  const { lijst, apparaat, apparaatId, zoek, gebruik } = useApparaat();
  const [acties, setActiesState] = useState<Actie[] | null>(null);
  const [t, setT] = useState<Toestand | null>(null);
  const actiesRef = useRef<Actie[] | null>(null);
  const tRef = useRef<Toestand | null>(null);
  const [stapel, setStapel] = useState<SpelKaart[] | null>(null);
  const [plek, setPlek] = useState<number | null>(null);
  /** De host speelt de beurt van een gast toch zelf (telefoon van de gast werkt niet): beurtnummer. */
  const [hierSpelen, setHierSpelen] = useState<number | null>(null);
  const [speelt, setSpeelt] = useState(false);
  const [bezig, setBezig] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [melding, setMelding] = useState<string | null>(null);
  const [nieuweNaam, setNieuweNaam] = useState('');
  const [nieuwTeam, setNieuwTeam] = useState<string | null>(null);
  const [instellingen, setInstellingen] = useState(leesInstellingen);
  const [mikeDrop, setMikeDrop] = useState(false);
  const onthullingRef = useRef<HTMLElement>(null);
  const menuRef = useRef<HTMLDialogElement>(null);
  const menuKopId = useId();
  // Muziek stoppen als je het speelscherm verlaat (ook met de terugknop van Android).
  const speeltRef = useRef(false);
  speeltRef.current = speelt;
  const apparaatRef = useRef(apparaatId);
  apparaatRef.current = apparaatId;
  useEffect(
    () => () => {
      if (speeltRef.current) pauzeer(apparaatRef.current).catch(() => {});
    },
    [],
  );
  // Winst: eerst het antwoord laten zien, daarna pas de winnaar (op een tik).
  const verseWinst = useVersWaar(!!t?.winnaar, !!t);
  const [naarWinnaar, setNaarWinnaar] = useState(false);
  useEffect(() => {
    if (!t?.winnaar) setNaarWinnaar(false);
  }, [t?.winnaar]);
  // Het winnaarsscherm staat in beeld (meteen, of na "Naar de winnaar"): muziek uit.
  const winnaarInBeeld = !!t?.winnaar && (!verseWinst || naarWinnaar);
  const nogOver = stapel && t ? stapel.filter((k) => !t.gespeeld.includes(kaartSleutel(k))).length : 0;
  const online = useOnlineHost(t, instellingen, { plek, speelt, winnaarTonen: winnaarInBeeld, stapel: nogOver });
  // Tafel: het antwoord eronder pas tonen als de kaart in het midden is weggevlogen.
  const verseOnthulling = useVersWaar(t?.fase === 'onthuld', !!t);
  useEffect(() => {
    if (!winnaarInBeeld || !speeltRef.current) return;
    pauzeer(apparaatRef.current).catch(() => {});
    setSpeelt(false);
  }, [winnaarInBeeld]);
  // Doel gehaald: een akkoord na het "Goed!"-geluid.
  useEffect(() => {
    if (verseWinst) speel('doel', 0.8);
  }, [verseWinst]);
  // Trillen zodra de naam van de winnaar verschijnt (na de opbouw).
  useEffect(() => {
    if (!naarWinnaar) return;
    const timer = setTimeout(() => trillen([90, 50, 90, 50, 250]), 1600);
    return () => clearTimeout(timer);
  }, [naarWinnaar]);

  function zetActies(nieuw: Actie[]) {
    const toestand = speelAf(nieuw);
    actiesRef.current = nieuw;
    tRef.current = toestand;
    setActiesState(nieuw);
    setT(toestand);
    bewaarSpelActies(nieuw).catch(() => setFout('Het spel kon niet worden bewaard op dit toestel.'));
  }

  /** Voert een actie uit. False als de spelmotor hem weigert (bijv. verkeerde fase). */
  function doeActie(a: Actie): boolean {
    const nu = actiesRef.current;
    if (!nu) return false;
    const voor = tRef.current;
    if (pasToe(voor, a) === voor) return false;
    zetActies([...nu, a]);
    if (a.type === 'trek') speel('trek');
    else if (a.type === 'joker') speel('joker');
    else if (a.type === 'steel') speel('stelen');
    return true;
  }

  useEffect(() => {
    Promise.all([leesSpelActies(), alleSets()]).then(([bewaard, sets]) => {
      const toestand = bewaard && speelAf(bewaard);
      if (!bewaard || !toestand) {
        ga('/spelen', true);
        return;
      }
      actiesRef.current = bewaard;
      tRef.current = toestand;
      setActiesState(bewaard);
      setT(toestand);
      setStapel(maakStapel(sets, toestand.setIds).kaarten);
    });
    // Speelt er nog iets (bijv. na terugkomen in de app)?
    afspeelstatus()
      .then((s) => setSpeelt(!!s?.is_playing))
      .catch(() => {});
  }, []);

  // Na het onthullen de focus naar het antwoord, zodat schermlezers het voorlezen.
  const onthuld = t?.fase === 'onthuld';
  useEffect(() => {
    if (onthuld) onthullingRef.current?.focus();
  }, [onthuld]);

  const spelKaart = (sleutel?: string) => stapel?.find((k) => kaartSleutel(k) === sleutel) ?? null;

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
    try {
      // Zoekt zelf opnieuw naar Spotify en maakt een slapende Spotify-app wakker.
      const gebruikt = await speelOpApparaat(k.kaart.trackId, apparaatId, startMs);
      if (gebruikt !== apparaatId) gebruik(gebruikt);
      setSpeelt(true);
      return true;
    } catch (e) {
      if (e instanceof GeenApparaatFout) {
        zoek();
        setFout(`${e.message} Tik daarna op ▶.`);
        return true;
      }
      const f = e as SpotifyFout;
      // Spotify is wel bereikbaar, maar dit nummer speelt niet: het ligt aan het nummer.
      if (f.status === 400 || f.status === 404) return false;
      if (f.status === 403 && f.reden !== 'PREMIUM_REQUIRED') {
        throw new Error(
          'Spotify weigert het afspelen. Staan de meldingen van Spotify uit of staat Spotify in de slaapstand (batterijbesparing)? Zet de meldingen weer aan, open Spotify en probeer opnieuw.',
        );
      }
      throw e;
    }
  }

  function stopMuziek() {
    pauzeer(apparaatId).catch(() => {});
    setSpeelt(false);
  }

  /** Trekt een kaart voor de speler aan de beurt en speelt hem af. */
  async function trek(poging = 0) {
    const nu = tRef.current;
    if (!nu || !stapel) return;
    const k = trekKaart(stapel, nu.gespeeld);
    if (!k) {
      stopMuziek();
      return;
    }
    const startMs = leesInstellingen().willekeurigStart ? willekeurigStart() : 0;
    if (!doeActie({ type: 'trek', kaart: naarKaartInfo(k), startMs })) return;
    setPlek(null);
    const gelukt = await speelKaart(k, startMs);
    if (!gelukt) {
      if (poging + 1 >= MAX_NIEUWE_POGINGEN) {
        setFout('Een paar nummers konden niet worden afgespeeld. Controleer of Spotify werkt en tik op ▶.');
        return;
      }
      setMelding('Dat nummer is niet (meer) beschikbaar op Spotify. Er is een nieuwe kaart getrokken.');
      await trek(poging + 1);
    }
  }

  const trekEerste = () =>
    doe(async () => {
      setMelding(null);
      await trek();
    });

  const volgende = () =>
    doe(async () => {
      setMelding(null);
      if (!doeActie({ type: 'volgende' })) return;
      if (tRef.current?.fase === 'trekken') await trek();
      else stopMuziek(); // Spel afgelopen.
    });

  /** Wie aan de beurt is, legt de kaart neer; daarna kunnen anderen Mikester! doen. */
  function leg(gekozen = plek) {
    if (gekozen === null) {
      setFout('Kies eerst een plek in de tijdlijn.');
      return;
    }
    setFout(null);
    if (doeActie({ type: 'leg', plek: gekozen })) speel('landen');
  }

  function onthul(gekozen = plek) {
    if (gekozen === null) {
      setFout('Kies eerst een plek in de tijdlijn.');
      return;
    }
    setFout(null);
    setMelding(null);
    // De kaarten in de tijdlijn schuiven op hun plek (View Transition, als de browser het kent).
    metOvergang(() => {
      if (!doeActie({ type: 'onthul', plek: gekozen })) return;
      const u = tRef.current?.uitslag;
      if (u) trillen(u.goed ? 60 : [40, 60, 40]);
      speel('omdraai');
      if (u) speel(u.goed ? 'goed' : 'fout', 0.25);
    });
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
        // Niets om te hervatten (bijv. Spotify was gesloten): begin het nummer opnieuw.
        const k = spelKaart(tRef.current?.kaart?.sleutel);
        if (k) await speelKaart(k, tRef.current?.startMs ?? 0);
      }
    });

  const plusTien = () =>
    doe(async () => {
      const status = await afspeelstatus();
      await spoelNaar((status?.progress_ms ?? 0) + 10_000, apparaatId);
    });

  const opnieuw = () =>
    doe(async () => {
      await spoelNaar(tRef.current?.startMs ?? 0, apparaatId);
      if (!speelt) {
        await hervatOpApparaat(apparaatId);
        setSpeelt(true);
      }
    });

  const maakOngedaan = () =>
    doe(async () => {
      const nu = actiesRef.current;
      if (!nu) return;
      const terug = ongedaan(nu);
      const weg = nu.slice(terug.length);
      zetActies(terug);
      setMelding(null);
      const laatste = weg[weg.length - 1];
      if (laatste?.type === 'onthul') setPlek(laatste.plek);
      // Hoorde er een andere kaart bij? Dan klopt de muziek niet meer.
      if (weg.some((a) => a.type === 'trek')) {
        const k = spelKaart(tRef.current?.kaart?.sleutel);
        if (k && tRef.current?.fase !== 'afgelopen') await speelKaart(k, tRef.current?.startMs ?? 0);
        else stopMuziek();
      }
    });

  function antwoord(uitkomst: Antwoord) {
    if (!doeActie({ type: 'antwoord', uitkomst })) return;
    if (uitkomst === 'mikedrop') {
      trillen([80, 40, 80, 40, 200]);
      speel('mikedrop');
      setMikeDrop(true);
      setTimeout(() => setMikeDrop(false), 2800);
    }
  }

  async function stoppen() {
    menuRef.current?.close();
    stopMuziek();
    ga('/spelen');
  }

  function bekijkWinnaar() {
    stopMuziek();
    // Tromgeroffel bij "En de winnaar is…", fanfare zodra de naam verschijnt.
    speel('tromgeroffel', 0.2);
    speel('fanfare', 1.65);
    metOvergang(() => setNaarWinnaar(true));
    window.scrollTo(0, 0);
  }

  /** Tik buiten het menu: sluiten. Alleen nodig waar `closedby` nog ontbreekt (Safari). */
  function lichtSluiten(e: MuisEvent<HTMLDialogElement>) {
    if ('closedBy' in HTMLDialogElement.prototype) return;
    const d = e.currentTarget;
    if (e.target !== d) return;
    const r = d.getBoundingClientRect();
    const binnen = r.top <= e.clientY && e.clientY <= r.bottom && r.left <= e.clientX && e.clientX <= r.right;
    if (!binnen) d.close();
  }

  function openMenu() {
    const d = menuRef.current;
    if (d && !d.open) d.showModal();
  }

  function voegSpelerToe() {
    const naam = nieuweNaam.trim();
    const nu = tRef.current;
    if (!naam || !nu || !stapel) return;
    if (nu.spelers.some((s) => s.naam.toLowerCase() === naam.toLowerCase())) {
      setFout(`"${naam}" speelt al mee. Kies een andere naam.`);
      return;
    }
    const k = trekKaart(stapel, nu.gespeeld);
    if (!k) {
      setFout('Er zijn geen kaarten meer over voor een nieuwe speler.');
      return;
    }
    setFout(null);
    doeActie({ type: 'voegSpelerToe', speler: { id: crypto.randomUUID().slice(0, 8), naam, startkaart: naarKaartInfo(k) } });
    setNieuweNaam('');
  }

  function voegLidToe() {
    const naam = nieuweNaam.trim();
    const nu = tRef.current;
    const teamId = nieuwTeam ?? nu?.spelers[0]?.id;
    if (!naam || !nu || !teamId) return;
    if (nu.spelers.some((s) => s.leden?.some((l) => l.naam.toLowerCase() === naam.toLowerCase()))) {
      setFout(`"${naam}" speelt al mee. Kies een andere naam.`);
      return;
    }
    setFout(null);
    doeActie({ type: 'voegLidToe', teamId, lid: { id: crypto.randomUUID().slice(0, 8), naam } });
    setNieuweNaam('');
  }

  async function verwijderLid(teamId: string, lidId: string, naam: string, team: string) {
    const ok = await bevestig({
      titel: `${naam} verwijderen?`,
      tekst: `${naam} gaat uit ${team}. De tijdlijn, munten en jokers van het team blijven. Met "Ongedaan maken" haal je ${naam} terug.`,
      ja: 'Verwijderen',
    });
    if (ok) doeActie({ type: 'verwijderLid', teamId, lidId });
  }

  async function verwijderSpeler(spelerId: string, naam: string) {
    const ok = await bevestig({
      titel: `${naam} verwijderen?`,
      tekst: 'De tijdlijn van deze speler verdwijnt. Met "Ongedaan maken" haal je hem terug.',
      ja: 'Verwijderen',
    });
    if (!ok) return;
    const wasAanBeurt = tRef.current?.spelers[tRef.current.beurt]?.id === spelerId;
    if (doeActie({ type: 'verwijderSpeler', spelerId }) && wasAanBeurt) {
      setPlek(null);
      stopMuziek();
    }
  }

  /** Een (geldige) actie van de telefoon van een gast uitvoeren. */
  function voerUit(v: OpenVerzoek) {
    switch (v.soort) {
      case 'steel':
        doeActie({ type: 'steel', spelerId: v.spelerId, plek: v.plek ?? -1 });
        break;
      case 'joker':
        doeActie({ type: 'joker', hintId: v.hint ?? '' });
        break;
      case 'trek':
        trekEerste();
        break;
      case 'plek':
        setPlek(v.plek ?? null);
        setFout(null);
        // Nieuwe spellen: de gast legt de kaart neer. Oudere: alleen de gekozen plek.
        if (tRef.current?.eerstLeggen) leg(v.plek ?? null);
        else speel('tik');
        break;
      case 'onthul':
        setPlek(v.plek ?? null);
        onthul(v.plek ?? null);
        break;
      case 'antwoord':
        if (v.waarde === 'goed' || v.waarde === 'fout' || v.waarde === 'mikedrop') antwoord(v.waarde);
        break;
      case 'muziek':
        if (v.waarde === 'plus10') plusTien();
        else if (v.waarde === 'opnieuw') opnieuw();
        else if ((v.waarde === 'pauze') === speeltRef.current) pauzeHervat();
        break;
      case 'volgende':
        volgende();
        break;
      case 'winnaar':
        if (tRef.current?.winnaar && !naarWinnaar) bekijkWinnaar();
        break;
    }
  }

  /** Een gast die er nog niet bij stond, toevoegen als speler (of als teamlid). */
  function voegGastToe(g: Gast): string | null {
    const nu = tRef.current;
    if (!nu || !stapel) return null;
    const id = gastSpelerId(g.uid);
    const naam = g.naam.trim();
    if (nu.modus === 'teams') {
      if (nu.spelers.some((s) => s.leden?.some((l) => l.naam.toLowerCase() === naam.toLowerCase()))) {
        return `"${naam}" speelt al mee. Vraag ${naam} om zijn naam in de lijst te kiezen.`;
      }
      const gekozen = nu.spelers.find((s) => s.id === g.team);
      const kleinste = [...nu.spelers].sort((a, b) => (a.leden?.length ?? 0) - (b.leden?.length ?? 0))[0];
      const team = gekozen ?? kleinste;
      return doeActie({ type: 'voegLidToe', teamId: team.id, lid: { id, naam } }) ? null : `${naam} kon niet worden toegevoegd (team vol?).`;
    }
    if (nu.spelers.some((s) => s.naam.toLowerCase() === naam.toLowerCase())) {
      return `"${naam}" speelt al mee. Vraag ${naam} om zijn naam in de lijst te kiezen.`;
    }
    if (nu.spelers.length >= MAX_SPELERS) return `Er doen al ${MAX_SPELERS} spelers mee.`;
    const k = trekKaart(stapel, nu.gespeeld);
    if (!k) return 'Er zijn geen kaarten meer over voor een nieuwe speler.';
    return doeActie({ type: 'voegSpelerToe', speler: { id, naam, startkaart: naarKaartInfo(k) } })
      ? null
      : `${naam} kon niet worden toegevoegd.`;
  }

  // Acties van de telefoons van gasten: geldige meteen uitvoeren, ongeldige alleen afhandelen.
  const behandeld = useRef(new Set<string>());
  const openSleutel = online.open.map((v) => `${v.uid}:${v.id}`).join(',');
  useEffect(() => {
    const p = online.publiek;
    if (!p || !openSleutel) return;
    for (const v of online.open) {
      const sleutel = `${v.uid}:${v.id}`;
      if (behandeld.current.has(sleutel)) continue;
      behandeld.current.add(sleutel);
      if (!verzoekGeldig(p, v)) {
        online.handelAf(v);
      } else if (v.soort === 'buzz') {
        online.bewaarGok(v);
        speel('buzzer');
      } else {
        online.handelAf(v);
        voerUit(v);
      }
    }
    // Alleen opnieuw kijken als er nieuwe verzoeken zijn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSleutel, online.publiek]);

  // Open ronde met getypte antwoorden: het spel beoordeelt zelf, in de volgorde van drukken.
  // Fout = munt kwijt, de eerste die goed is krijgt een munt. Daarna is de ronde klaar.
  const beoordeeld = useRef<number | null>(null);
  useEffect(() => {
    if (!t || t.fase !== 'onthuld' || t.antwoord !== 'fout' || !t.instellingen.openRonde || !t.kaart) return;
    if (beoordeeld.current === t.beurten || !online.gokken.length) return;
    beoordeeld.current = t.beurten;
    const kaart = t.kaart;
    for (const g of [...online.gokken].sort((a, b) => a.tijd - b.tijd)) {
      const goed = antwoordKlopt(g, kaart);
      if (doeActie({ type: 'openRonde', spelerId: g.spelerId, goed }) && goed) break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, online.gokken]);

  if (!t || !acties || !stapel) return <div className="laden">Laden…</div>;

  const aanBeurt = t.spelers[t.beurt];
  const kaart = t.kaart;
  const huidig = spelKaart(kaart?.sleutel);
  const kaartenOp = t.fase === 'trekken' && nogOver === 0;
  const ongedaanTekst = laatsteActieTekst(acties);
  const winnaar = t.winnaar && t.spelers.find((s) => s.id === t.winnaar!.spelerId);
  const stand = [...t.spelers].sort((a, b) => b.tijdlijn.length - a.tijdlijn.length || b.munten - a.munten);
  const steler =
    t.uitslag?.kaartNaar && t.uitslag.kaartNaar !== aanBeurt.id
      ? t.spelers.find((s) => s.id === t.uitslag!.kaartNaar)
      : undefined;
  const stelPlekken = new Map(
    t.stelers.map((st) => [st.plek, `Mikester! ${naamVan(t.spelers.find((s) => s.id === st.spelerId) ?? { naam: '' })}`]),
  );
  // Nieuwe spellen: eerst legt wie aan de beurt is de kaart neer, daarna kan er gestolen worden.
  const eerstLeggen = !!t.eerstLeggen;
  const gelegd = eerstLeggen ? (t.gelegd ?? null) : null;
  const kanGestolenWorden =
    t.instellingen.stelen && t.spelers.some((s) => s.id !== aanBeurt.id && s.munten > 0 && !t.stelers.some((st) => st.spelerId === s.id));
  // Speelt wie aan de beurt is (bij teams: wie de kaart legt) op een eigen telefoon? Dan legt
  // hij daar, niet de host. Alleen als die telefoon het niet doet, neemt de host het over (spelmenu).
  const legger = aanvoerderVan(aanBeurt);
  const opTelefoon =
    !!online.code &&
    Object.values(online.koppelingen).some(
      (k) => k.spelerId === aanBeurt.id && (!legger || !k.lidId || k.lidId === legger.id),
    );
  const legtElders = opTelefoon && hierSpelen !== t.beurten;
  const legtNaam = legger?.naam ?? naamVan(aanBeurt);

  const toonUitstel = !!winnaar && verseWinst && !naarWinnaar && !!kaart && !!t.uitslag;
  const alsTafel = instellingen.tafel && !winnaar && !kaartenOp;
  const tafel = alsTafel && (
    <Tafel
      stand={tafelVanToestand(t, {
        stapel: nogOver,
        speelt,
        buzzers: [...online.gokken].sort((a, b) => a.tijd - b.tijd).map((g) => g.spelerId),
      })}
      bijStapel={apparaatId ? trekEerste : undefined}
      bijKaart={pauzeHervat}
      bezig={bezig}
    />
  );
  const beurtkop = (
    <h1 className={alsTafel ? 'visueel-verborgen' : 'beurtkop'} key={aanBeurt.id}>
      <span className="klein-tekst">Aan de beurt</span>
      <BeurtNaam s={aanBeurt} />
    </h1>
  );

  // Het omgedraaide antwoord: jaar, titel en artiest (pas na het onthullen in de pagina).
  const onthullingKaart = kaart && t.uitslag && (
    <div className={`onthul-podium${alsTafel && verseOnthulling ? ' na-vlucht' : ''}`}>
      <section
        className="onthulling"
        style={{ '--jaarkleur': kleurVar(decenniumKleur(kaart.jaar)) } as CSSProperties}
        ref={onthullingRef}
        tabIndex={-1}
        aria-labelledby={`${id}-uitslag ${id}-jaar ${id}-titel ${id}-artiest`}
      >
        <p className={`uitslag ${t.uitslag.goed ? 'goed' : 'fout'}`} id={`${id}-uitslag`}>
          {t.uitslag.goed ? 'Goed!' : 'Helaas, fout'}
        </p>
        <StelUitslag t={t} />
        {huidig?.kaart.hoesUrl && (
          <img className="hoes" src={huidig.kaart.hoesUrl} alt="" width={120} height={120} decoding="async" />
        )}
        <p className="onthul-jaar" id={`${id}-jaar`}>
          <RollendJaar jaar={kaart.jaar} />
        </p>
        <p className="onthul-titel" id={`${id}-titel`}>
          {kaart.titel}
        </p>
        <p className="onthul-artiest" id={`${id}-artiest`}>
          {kaart.artiest}
        </p>
        {huidig && (
          <p className="klein-tekst" style={{ margin: 0 }}>
            {huidig.setNaam} · #{huidig.kaart.id}
          </p>
        )}
      </section>
    </div>
  );

  return (
    <main className="scherm speelscherm" style={{ '--spelerkleur': kleurVar(spelerKleur(t.spelers, (winnaar || aanBeurt).id)) } as CSSProperties}>
      <div className="speelkop">
        <span className="klein-tekst">
          Doel: {t.instellingen.doelKaarten} kaarten of {t.instellingen.doelMunten} munten · nog {nogOver} nummers
        </span>
        {!winnaar && !kaartenOp && (
          <button
            type="button"
            className="weergaveknop"
            aria-pressed={instellingen.tafel}
            onClick={() => {
              speel('tik');
              metOvergang(() => setInstellingen(wijzigInstellingen({ tafel: !instellingen.tafel })));
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <ellipse cx="12" cy="12" rx="9" ry="6.5" />
              <rect x="10" y="9.5" width="4" height="5" rx="1" />
            </svg>
            Tafel
          </button>
        )}
        <button type="button" className="menuknop" onClick={openMenu} aria-haspopup="dialog">
          {online.code && <span className="online-stip" aria-hidden="true" />}
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
          Menu
          {online.code && <span className="visueel-verborgen"> (online)</span>}
        </button>
      </div>

      {!alsTafel && <Stand t={t} />}
      <MuntEffect
        spelers={t.spelers.map((s) => ({
          id: s.id,
          naam: naamVan(s),
          munten: s.munten,
          kleur: spelerKleur(t.spelers, s.id),
        }))}
      />

      <SpoilerTip />

      {lijst?.length === 0 && !winnaar && (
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

      <div role="status">{melding && <div className="melding info">{melding}</div>}</div>
      <div role="status" className="mikedrop-plek">
        {mikeDrop && (
          <>
            <Confetti />
            <p className="mikedrop" onClick={() => setMikeDrop(false)}>
              <svg className="mikedrop-microfoon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor" />
                <path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              MIKE DROP!
            </p>
          </>
        )}
      </div>

      {winnaar && toonUitstel ? (
        <>
          {onthullingKaart}
          <section className="kaart knoppen winst-aankondiging" aria-labelledby={`${id}-winst`}>
            <svg className="winnaar-beker" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
              <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
            </svg>
            <h2 className="winst-titel" id={`${id}-winst`}>
              <SpelerNaam s={winnaar} />{' '}
              {t.winnaar!.manier === 'kaarten'
                ? `heeft ${aantalKaarten(winnaar.tijdlijn.length)}!`
                : `heeft ${winnaar.munten} munten!`}
            </h2>
            <p className="klein-tekst" style={{ margin: 0 }}>
              Het doel is gehaald. Laat het nummer nog even uitklinken…
            </p>
            <button type="button" className="knop groot" onClick={bekijkWinnaar}>
              Naar de winnaar
            </button>
          </section>
          {kaart && t.uitslag && (
            <TijdlijnUitslag
              tijdlijn={aanBeurt.tijdlijn}
              kaart={kaart}
              uitslag={t.uitslag}
              titel={`Tijdlijn van ${naamVan(aanBeurt)}`}
              overgang
            />
          )}
        </>
      ) : winnaar ? (
        <section className={`kaart knoppen winnaar${verseWinst ? ' opbouw' : ''}`} aria-labelledby={`${id}-winnaar`}>
          <Confetti aantal={64} na={verseWinst ? 1.6 : 0} />
          {verseWinst && (
            <p className="winnaar-intro" aria-hidden="true">
              En de winnaar is…
            </p>
          )}
          <svg className="winnaar-beker" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z" />
            <path d="M7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3" />
          </svg>
          <h1 className="paginatitel" id={`${id}-winnaar`} style={{ margin: 0 }}>
            <SpelerNaam s={winnaar} /> wint!
          </h1>
          {winnaar.leden && (
            <p className="klein-tekst" style={{ margin: 0 }}>
              {winnaar.leden.map((l) => l.naam).join(', ')}
            </p>
          )}
          <p className="winnaar-manier" style={{ margin: 0 }}>
            {t.winnaar!.manier === 'kaarten'
              ? `Gewonnen met kaarten · ${aantalKaarten(winnaar.tijdlijn.length)} in de tijdlijn`
              : `Gewonnen met munten · ${winnaar.munten} munten`}
          </p>
          <h2 className="label">Eindstand</h2>
          <ol className="eindstand">
            {stand.map((s) => (
              <li key={s.id}>
                <SpelerNaam s={s} />: {aantalKaarten(s.tijdlijn.length)} · {s.munten === 1 ? '1 munt' : `${s.munten} munten`}
              </li>
            ))}
          </ol>
          {t.kaart && t.uitslag?.goed && winnaar.id === aanBeurt.id ? (
            <TijdlijnUitslag
              tijdlijn={winnaar.tijdlijn}
              kaart={t.kaart}
              uitslag={t.uitslag}
              titel={`Tijdlijn van ${naamVan(winnaar)}`}
              stagger
            />
          ) : (
            <TijdlijnTonen tijdlijn={winnaar.tijdlijn} titel={`Tijdlijn van ${naamVan(winnaar)}`} stagger />
          )}
          <button type="button" className="knop groot" onClick={() => ga('/spelen')}>
            Nieuw spel
          </button>
        </section>
      ) : kaartenOp ? (
        <section className="kaart knoppen" style={{ textAlign: 'center' }}>
          <h1 className="paginatitel" style={{ margin: 0 }}>
            Alle kaarten zijn gespeeld!
          </h1>
          <p style={{ margin: 0 }}>
            Niemand haalde {t.instellingen.doelKaarten} kaarten. De meeste kaarten:{' '}
            <strong>{naamVan(stand[0])}</strong> ({stand[0].tijdlijn.length}).
          </p>
          <button type="button" className="knop" onClick={() => ga('/spelen')}>
            Nieuw spel
          </button>
        </section>
      ) : t.fase === 'trekken' ? (
        <div className="speelmidden">
          {beurtkop}
          {tafel || (
            <div className="kaartrug" key={t.gespeeld.length} aria-hidden="true">
              ?
            </div>
          )}
          <button type="button" className="knop groot" onClick={trekEerste} disabled={bezig || !apparaatId}>
            Trek een kaart
          </button>
          <TijdlijnTonen tijdlijn={aanBeurt.tijdlijn} titel={`Tijdlijn van ${naamVan(aanBeurt)}`} />
        </div>
      ) : (
        <>
          {beurtkop}
          {tafel}

          {t.fase === 'onthuld' && kaart && t.uitslag ? (
            <>
              {onthullingKaart}
              <Munten
                t={t}
                bijAntwoord={antwoord}
                bijOpenRonde={(spelerId, goed) => doeActie({ type: 'openRonde', spelerId, goed })}
              />
              {t.antwoord === 'fout' && online.gokken.length > 0 && (
                <section className="kaart knoppen" aria-labelledby={`${id}-gokken`}>
                  <h2 id={`${id}-gokken`} className="paneelkop">
                    Getypt op de telefoons
                  </h2>
                  <ol className="kale-lijst gokken" role="list">
                    {[...online.gokken]
                      .sort((a, b) => a.tijd - b.tijd)
                      .map((g) => {
                        const r = t.openRonde.find((o) => o.spelerId === g.spelerId);
                        return (
                          <li key={g.uid}>
                            <strong>{naamVan(t.spelers.find((s) => s.id === g.spelerId) ?? { naam: '' })}:</strong> {g.artiest} – {g.titel}
                            {r ? (r.goed ? ' · goed' : ' · fout') : ' · niet meer aan de beurt'}
                          </li>
                        );
                      })}
                  </ol>
                  <p className="klein-tekst" style={{ margin: 0 }}>
                    Het spel keurt dit zelf. Klopt het niet? Tik op Ongedaan maken en kies hierboven bij de open ronde.
                  </p>
                </section>
              )}
              <button type="button" className="knop groot" onClick={volgende} disabled={bezig}>
                Volgende
              </button>
              <div className="rij bedieningsrij">
                <button type="button" className="knop secundair klein" onClick={pauzeHervat} disabled={bezig}>
                  {speelt ? 'Pauze' : 'Afspelen'}
                </button>
                <button type="button" className="knop secundair klein" onClick={opnieuw} disabled={bezig}>
                  Opnieuw
                </button>
              </div>
              <TijdlijnUitslag
                tijdlijn={aanBeurt.tijdlijn}
                kaart={kaart}
                uitslag={t.uitslag}
                titel={`Tijdlijn van ${naamVan(aanBeurt)}`}
                overgang
              />
              {steler && (
                <TijdlijnUitslag
                  tijdlijn={steler.tijdlijn}
                  kaart={kaart}
                  uitslag={{ ...t.uitslag, goed: true }}
                  titel={`Tijdlijn van ${naamVan(steler)}`}
                />
              )}
            </>
          ) : (
            <>
              {!alsTafel && (
              <div className="speelmidden speelzone">
                <Equalizer aan={speelt} kleuren={['violet', 'blauw', 'cyaan', 'lime', 'goud']} />
                <button
                  type="button"
                  className="speelknop"
                  onClick={pauzeHervat}
                  disabled={bezig}
                  aria-label={speelt ? 'Pauze' : 'Afspelen'}
                >
                  {speelt ? (
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <rect x="6" y="5" width="4" height="14" rx="1" />
                      <rect x="14" y="5" width="4" height="14" rx="1" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>
                <Equalizer aan={speelt} kleuren={['oranje', 'roze', 'violet', 'cyaan', 'blauw']} />
              </div>
              )}
              <div className="rij bedieningsrij">
                <button type="button" className="knop secundair klein" onClick={plusTien} disabled={bezig}>
                  +10 s
                </button>
                <button type="button" className="knop secundair klein" onClick={opnieuw} disabled={bezig}>
                  Opnieuw
                </button>
              </div>
              {kaart && <HintsTonen kaart={kaart} hints={t.hints} instellingen={instellingen} />}
              {/* Altijd aanwezig, zodat schermlezers de wissel ("… heeft de kaart gelegd") voorlezen. */}
              <div role="status">
                {(legtElders || gelegd !== null) && (
                  <p className="melding info legt-elders">
                    {legtElders && !eerstLeggen
                      ? plek === null
                        ? `${legtNaam} kiest een plek op de eigen telefoon.`
                        : `${legtNaam} legt de kaart ${plekTekst(aanBeurt.tijdlijn, plek)}.`
                      : gelegd === null
                        ? `${legtNaam} legt de kaart op de eigen telefoon.`
                        : `${legtNaam} heeft de kaart gelegd: ${plekTekst(aanBeurt.tijdlijn, gelegd)}.${
                            kanGestolenWorden ? ' Nu kunnen de anderen Mikester! doen.' : ''
                          }`}
                  </p>
                )}
              </div>
              {legtElders || gelegd !== null ? null : (
                <TijdlijnKiezen
                  tijdlijn={aanBeurt.tijdlijn}
                  plek={plek}
                  bezet={stelPlekken}
                  bijKiezen={(p) => {
                    speel('tik');
                    setPlek(p);
                    setFout(null);
                  }}
                  legend={`Waar legt ${naamVan(aanBeurt)} de kaart?`}
                  overgang
                />
              )}
              {!legtElders && eerstLeggen && gelegd === null && kanGestolenWorden ? (
                <button type="button" className="knop groot onthulknop" onClick={() => leg()}>
                  Leg de kaart hier
                </button>
              ) : null}
              <Stelen
                t={t}
                plek={eerstLeggen ? gelegd : plek}
                bijStelen={(spelerId, p) => doeActie({ type: 'steel', spelerId, plek: p })}
              />
              {online.gokken.length > 0 && (
                <p className="klein-tekst buzzerrij" role="status">
                  <strong>Ik weet het!</strong>{' '}
                  {[...online.gokken]
                    .sort((a, b) => a.tijd - b.tijd)
                    .map((g, i) => `${i + 1}. ${naamVan(t.spelers.find((s) => s.id === g.spelerId) ?? { naam: '' })}`)
                    .join(' · ')}
                </p>
              )}
              {!legtElders && !(eerstLeggen && gelegd === null && kanGestolenWorden) && (
                <button type="button" className="knop groot onthulknop" onClick={() => onthul(gelegd ?? plek)}>
                  Onthul
                </button>
              )}
              {!legtElders && (
                <JokerKiezen t={t} instellingen={instellingen} bijKiezen={(hintId) => doeActie({ type: 'joker', hintId })} />
              )}
            </>
          )}
        </>
      )}

      <div role="alert">{fout && <div className="melding fout">{fout}</div>}</div>

      {ongedaanTekst && (
        <button type="button" className="knop secundair klein ongedaanknop" onClick={maakOngedaan} disabled={bezig}>
          ↶ Ongedaan maken: {ongedaanTekst}
        </button>
      )}

      {/* Bijzaken die niets met de beurt te maken hebben: in het spelmenu. */}
      <dialog ref={menuRef} className="spelmenu" closedby="any" aria-labelledby={menuKopId} onClick={lichtSluiten}>
        <div className="spelmenu-kop">
          <h1 id={menuKopId} className="paneelkop">
            Spelmenu
          </h1>
          <form method="dialog">
            <button type="submit" className="knop secundair klein">
              Sluiten
            </button>
          </form>
        </div>

      {opTelefoon && t.fase === 'luisteren' && !winnaar && (
        <section className="kaart knoppen" aria-labelledby={`${id}-hier`}>
          <h2 id={`${id}-hier`} className="paneelkop">
            Beurt van {legtNaam}
          </h2>
          <p className="klein-tekst" style={{ margin: 0 }}>
            {legtNaam} speelt deze beurt op de eigen telefoon. Werkt die niet? Dan kun je de beurt hier spelen.
          </p>
          <button
            type="button"
            className="knop secundair"
            onClick={() => {
              setHierSpelen(legtElders ? t.beurten : null);
              menuRef.current?.close();
            }}
          >
            {legtElders ? 'Beurt hier spelen' : `Terug naar de telefoon van ${legtNaam}`}
          </button>
        </section>
      )}

      <TvKaart online={online} />

      <OnlinePaneel spelers={t.spelers} online={online} bijToevoegen={voegGastToe} />

      {!winnaar && t.modus === 'teams' && (
        <details className="kaart spelersbeheer">
          <summary>Spelers aanpassen</summary>
          {t.spelers.map((team) => {
            const legt = aanvoerderVan(team);
            return (
              <section key={team.id} className="knoppen" aria-labelledby={`${id}-team-${team.id}`}>
                <h3 className="label" id={`${id}-team-${team.id}`} style={{ margin: 0 }}>
                  <SpelerNaam s={team} />
                </h3>
                <ul className="ledenlijst" role="list">
                  {team.leden?.map((l) => (
                    <li key={l.id} className="spelerregel">
                      <span>
                        {l.naam}
                        {legt?.id === l.id && (
                          <span className="klein-tekst">
                            {team.id === aanBeurt.id ? ' · legt nu' : ' · legt als volgende'}
                          </span>
                        )}
                      </span>
                      {team.leden!.length > 1 && (
                        <button
                          type="button"
                          className="knop secundair klein"
                          onClick={() => verwijderLid(team.id, l.id, l.naam, naamVan(team))}
                        >
                          Verwijderen
                          <span className="visueel-verborgen"> {l.naam}</span>
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
          <div className="spelerregel">
            <label className="visueel-verborgen" htmlFor={`${id}-nieuw`}>
              Naam nieuwe speler
            </label>
            <input
              id={`${id}-nieuw`}
              name="nieuweSpeler"
              type="text"
              value={nieuweNaam}
              placeholder="Naam nieuwe speler"
              maxLength={20}
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              onChange={(e) => setNieuweNaam(e.target.value)}
              onKeyDown={(e) => {
                if (isEnter(e)) voegLidToe();
              }}
            />
          </div>
          <fieldset className="kale-groep chips">
            <legend className="label">In welk team?</legend>
            {t.spelers.map((team) => (
              <label key={team.id} className={`chip teamchip team-${team.kleur}`}>
                <input
                  type="radio"
                  className="visueel-verborgen"
                  name="nieuwTeam"
                  value={team.id}
                  checked={(nieuwTeam ?? t.spelers[0].id) === team.id}
                  onChange={() => setNieuwTeam(team.id)}
                />
                {team.kleur && <TeamIcoon kleur={team.kleur} />}
                {team.naam}
              </label>
            ))}
          </fieldset>
          <button type="button" className="knop secundair klein" onClick={voegLidToe}>
            Toevoegen
          </button>
          <p className="klein-tekst" style={{ margin: 0 }}>
            Een nieuwe speler sluit achteraan aan in zijn team. De teams zelf blijven het hele spel hetzelfde.
          </p>
        </details>
      )}

      {!winnaar && t.modus !== 'teams' && (
        <details className="kaart spelersbeheer">
          <summary>Spelers aanpassen</summary>
          <ul className="knoppen kale-lijst" role="list">
            {t.spelers.map((s) => (
              <li key={s.id} className="spelerregel">
                <span>
                  {s.naam} <span className="klein-tekst">· {aantalKaarten(s.tijdlijn.length)}</span>
                </span>
                {t.spelers.length > MIN_SPELERS && (
                  <button
                    type="button"
                    className="knop secundair klein"
                    onClick={() => verwijderSpeler(s.id, s.naam)}
                  >
                    Verwijderen
                    <span className="visueel-verborgen"> {s.naam}</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
          {t.spelers.length < MAX_SPELERS && (
            <div className="spelerregel">
              <label className="visueel-verborgen" htmlFor={`${id}-nieuw`}>
                Naam nieuwe speler
              </label>
              <input
                id={`${id}-nieuw`}
                name="nieuweSpeler"
                type="text"
                value={nieuweNaam}
                placeholder="Naam nieuwe speler"
                maxLength={20}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="done"
                onChange={(e) => setNieuweNaam(e.target.value)}
                onKeyDown={(e) => {
                  if (isEnter(e)) voegSpelerToe();
                }}
              />
              <button type="button" className="knop secundair klein" onClick={voegSpelerToe}>
                Toevoegen
              </button>
            </div>
          )}
          <p className="klein-tekst" style={{ margin: 0 }}>
            Een nieuwe speler begint met één open kaart en komt als laatste aan de beurt.
          </p>
        </details>
      )}

        <label className="keuze">
          <input
            type="checkbox"
            name="geluid"
            checked={instellingen.geluidAan}
            onChange={(e) => {
              setInstellingen(wijzigInstellingen({ geluidAan: e.target.checked }));
              if (e.target.checked) speel('munt');
            }}
          />
          <span>Geluidseffecten</span>
        </label>
        <div className="speelvoet klein-tekst">
          {apparaat ? <span>Speelt op: {apparaat.name}</span> : lijst === null ? <span>Spotify zoeken…</span> : null}
          <button type="button" className="link-knop" onClick={() => ga('/instellingen')}>
            Instellingen
          </button>
        </div>
        <button type="button" className="knop secundair gevaar" onClick={stoppen}>
          Spel verlaten
        </button>
        <p className="klein-tekst" style={{ margin: 0 }}>
          Het spel blijft bewaard. Bij Spelen kies je later Verder spelen.
        </p>
      </dialog>
    </main>
  );
}
