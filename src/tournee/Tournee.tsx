// Speelscherm van Tournee: de tourkaart, de stand en het paneel van wie aan de
// beurt is (gooien, route kiezen, gouden plaat, muziekvakken, duel, plekken,
// verrassingen, volgende speler). Muziek speelt via Spotify, net als in het
// gewone spel; titel, artiest en jaar staan pas na het antwoord in de pagina.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { alleSets, bewaarTourneeActies, leesTourneeActies } from '../data/opslag';
import type { KaartSet } from '../data/model';
import { useBevestig } from '../onderdelen/Bevestig';
import { beweging, Confetti, MuntEffect, Tel, trillen, useVersWaar } from '../onderdelen/Effecten';
import { speel } from '../onderdelen/geluid';
import { kleurVar, type Neon } from '../onderdelen/kleuren';
import { useSchermAan } from '../onderdelen/useSchermAan';
import { ga } from '../router';
import { kaartSleutel, maakStapel, naarKaartInfo, willekeurigStart, type SpelKaart } from '../spel/stapel';
import { leesInstellingen } from '../spel/spelOpslag';
import { TijdlijnKiezen } from '../schermen/Tijdlijn';
import { SpotifyFout } from '../spotify/api';
import { afspeelstatus, GeenApparaatFout, hervatOpApparaat, maakWakker, pauzeer, speelOpApparaat, spoelNaar } from '../spotify/speler';
import { useApparaat } from '../spotify/useApparaat';
import { OnlinePaneel } from '../schermen/OnlineHost';
import TvKaart from '../schermen/TvKaart';
import { tourBeurt, tourMag } from '../online/tourneeProtocol';
import { useTourneeHost, type OpenTourVerzoek } from '../online/useTourneeHost';
import Bonusplaten from './Bonusplaten';
import { BeurtNaam, type Worp } from './Dobbelsteen';
import { TIJDEN } from './tempo';
import OpeningScherm from './OpeningScherm';
import { alGezien, isMuziekvak, openingGegevens, openingSoort, wachtOpStart, type Moment, type Opening } from './opening';
import Bord, { spelerNeon, totPlaat, VAK_INFO } from './Bord';
import { BORDEN, PLEKKEN } from './borden';
import Minigame from './Minigame';
import { MINIGAMES, VOLGORDES, zoekMinigame, type MinigameId } from './minigames';
import {
  aantalJokers,
  afstand,
  DUEL,
  duellisten,
  FINALE_RONDES,
  isFinale,
  laatsteActieTekst,
  MIKESTER,
  MUZIEK_GOED,
  MUZIEK_TITEL,
  pasToe,
  plaatKandidaten,
  speelAf,
  valstrikKandidaten,
  type Actie,
  type KaartInfo,
  type Nieuws,
  type Toestand,
  type Uitkomst,
} from './motor';
import { Afspelen, decenniumNaam, Jokers, Onthulling, PlaatFeest, SpelerKnoppen, Spelersbalk } from './Panelen';
import { GratisSpul, Platenzaak, Rugzak, RugzakIcoontjes, ValstrikKiezen } from './Platenzaak';
import { MAX_SPULLEN, zoekSpul, type SpulId } from './spullen';
import { VERRASSINGEN, zoekVerrassing } from './verrassingen';

/** Kan de browser zelf tellen (sibling-index)? Anders zet de app de index. */
const SIBLING_INDEX = typeof CSS !== 'undefined' && CSS.supports('animation-delay: calc(sibling-index() * 0.1s)');
/** Zo vaak een nieuw nummer proberen als een nummer niet (meer) afspeelt. */
const MAX_POGINGEN = 3;

/** Eerlijk toeval: 0 tot `n`. */
function toeval(n: number): number {
  const getal = new Uint32Array(1);
  crypto.getRandomValues(getal);
  return getal[0] % n;
}

const munten = (n: number) => `${n} ${n === 1 ? 'munt' : 'munten'}`;

function uitkomstTekst(t: Toestand, u: Uitkomst): string {
  const naam = (id: string | null) => t.spelers.find((s) => s.id === id)?.naam ?? '';
  const ik = t.spelers[t.aanBeurt].naam;
  switch (u.soort) {
    case 'munten':
      if (u.plek === 'bar') return `De Bar: ${munten(u.bedrag)} erbij. Proost!`;
      if (u.bedrag > 0) return `Muntvak${u.dubbel ? ', dubbel in de finale' : ''}: ${munten(u.bedrag)} erbij.`;
      return u.bedrag < 0 ? `Pechvak${u.dubbel ? ', dubbel in de finale' : ''}: ${munten(-u.bedrag)} kwijt.` : 'Pechvak, maar je had geen munten.';
    case 'joker':
      return 'Jokervak: een joker erbij. Zet hem in bij een muziekvak voor een hint.';
    case 'start':
      return 'Je staat op Start.';
    case 'niets':
      if (u.plek === 'foodtrucks') return `De Foodtrucks, maar je rugzak zit vol (${MAX_SPULLEN} spullen).`;
      return u.plek ? `Je staat bij ${PLEKKEN[u.plek].bij}.` : '';
    case 'valvak':
      return u.bedrag ? `Klap! Een valstrik van het bord: ${munten(u.bedrag)} kwijt.` : 'Klap! Een valstrik van het bord, maar je had geen munten.';
    case 'vliegveld':
      return 'Je staat op het vliegveld. In je volgende beurt kun je een vlucht nemen.';
    case 'camping':
      return 'De Camping: je valt in slaap. Je volgende beurt gaat voorbij.';
    case 'gratis':
      return `De Foodtrucks: ${zoekSpul(u.spul)?.naam.toLowerCase()} gratis in je rugzak.`;
    case 'winkel':
      return 'Je staat bij de Platenzaak.';
    case 'geenMuziek':
      return 'Er zijn geen nummers meer over. Dit vak doet nu niets.';
    case 'muziek':
      return [
        u.goed
          ? `Goed! De kaart komt in je tijdlijn: ${munten(MUZIEK_GOED)}.`
          : u.artiestFout
            ? 'De plek klopte, maar de artiest niet. De kaart is weg.'
            : 'Fout, de kaart is weg.',
        u.titel ? `Artiest en titel goed: ${munten(MUZIEK_TITEL)} extra.` : '',
      ]
        .filter(Boolean)
        .join(' ');
    case 'karaoke':
      return u.titel ? `Goed gezongen! ${munten(u.bedrag)} erbij.` : 'Helaas, geen munten deze keer.';
    case 'duel': {
      const gokken = Object.entries(u.gokken)
        .map(([id, jaar]) => `${naam(id)} ${jaar}`)
        .join(', ');
      if (!u.winnaar) return `Duel: ${gokken}. Allebei even dichtbij: niemand krijgt munten.`;
      const verliezer = Object.keys(u.gokken).find((id) => id !== u.winnaar) ?? null;
      return `Duel: ${gokken}. ${naam(u.winnaar)} zat het dichtst bij${
        u.bedrag ? ` en krijgt ${munten(u.bedrag)} van ${naam(verliezer)}` : `, maar ${naam(verliezer)} had geen munten`
      }.`;
    }
    case 'mikester':
      return u.van ? `Mikester! ${ik} steelt ${munten(u.bedrag)} van ${naam(u.van)}.` : 'Mikester!, maar er is niemand bestolen.';
    case 'verrassing': {
      const v = zoekVerrassing(u.id);
      const kop = v ? (/[!?.]$/.test(v.titel) ? v.titel : `${v.titel}:`) : '';
      if (u.id === 'ruil')
        return u.ruilMet
          ? `${kop} ${ik} ruilt van plek met ${naam(u.ruilMet)}.`
          : `${kop} ${ik} leidt al (of niemand leidt): er gebeurt niets.`;
      return `${kop} ${v?.tekst}`;
    }
    case 'later': {
      const n = VAK_INFO[u.vakSoort].naam;
      return `${n.charAt(0).toUpperCase()}${n.slice(1)}: in deze tour is hij nog dicht. Start een nieuwe tour om spullen te kopen.`;
    }
  }
}

/** Wat er onderweg gebeurde (tourgeld, gouden plaat, Jukebox, Biljart). */
function onderwegTekst(t: Toestand): string[] {
  const naam = (id: string | null) => t.spelers.find((s) => s.id === id)?.naam ?? '';
  return t.beurt
    .flatMap((g) => {
      if (g.soort === 'tourgeld') return [`Langs Start: ${munten(g.bedrag)} tourgeld.`];
      if (g.soort === 'plaat') return ['Gouden plaat gekocht! Hij verhuist naar een ander vak.'];
      if (g.soort === 'teWeinig') return [`Langs de gouden plaat, maar te weinig munten (${g.prijs} nodig).`];
      if (g.soort === 'gekocht') return [`${zoekSpul(g.spul)?.naam} gekocht.`];
      if (g.soort === 'winkelVoorbij')
        return [
          g.reden === 'vol'
            ? `Langs de Platenzaak, maar je rugzak zit vol (${MAX_SPULLEN} spullen).`
            : 'Langs de Platenzaak, maar je hebt te weinig munten.',
        ];
      if (g.soort === 'valstrik')
        return [
          g.bedrag ? `Klap! Valstrik van ${naam(g.van)}: ${munten(g.bedrag)} betaald.` : `Klap! Valstrik van ${naam(g.van)}, maar je had geen munten.`,
        ];
      if (g.soort === 'tol') return [`${BORDEN[t.bordId].routes[g.naar]}: ${munten(g.bedrag)} betaald.`];
      if (g.soort === 'routeTeDuur')
        return [`${BORDEN[t.bordId].routes[g.naar]} kost ${munten(g.prijs)}. Dat heb je niet, dus je loopt gewoon door.`];
      if (g.soort === 'minigameKeuze')
        return [g.id ? `De volgende minigame wordt ${zoekMinigame(g.id)?.naam.replace(/\?$/, '')}.` : 'Het rad kiest de volgende minigame.'];
      if (g.soort === 'jukebox') return [g.decennium ? `Jukebox: het volgende nummer is uit de ${decenniumNaam(g.decennium)}.` : ''];
      if (g.soort === 'uitdaging') return [g.tegen ? `${naam(g.tegen)} is uitgedaagd voor een duel.` : ''];
      return [];
    })
    .filter(Boolean);
}

/** Wat er tussen twee beurten gebeurde (slapen, optreden, gouden plaat, finale). */
function nieuwsTekst(t: Toestand, n: Nieuws): string {
  switch (n.soort) {
    case 'slaapt':
      return `${t.spelers.find((s) => s.id === n.wie)?.naam} slaapt uit op de Camping en slaat deze beurt over.`;
    case 'optreden':
      return `Optreden op het Hoofdpodium: iedereen krijgt ${munten(n.bedrag)}.`;
    case 'plaatVerhuist':
      return 'De gouden plaat is verhuisd naar een ander vak.';
    case 'finale':
      return `De finale! In de laatste ${FINALE_RONDES} rondes tellen munt- en pechvakken dubbel.`;
  }
}

/** Het nummer dat nu bij de fase hoort (of null). */
function kaartVan(t: Toestand): KaartInfo | null {
  const f = t.fase;
  return 'kaart' in f ? f.kaart : null;
}

/** Wat er nu gemeld wordt: in het paneel, voor schermlezers en op de telefoons (zonder spoilers). */
function beurtTekst(getoond: Toestand, t: Toestand, { vorige, rolt, draait }: { vorige: boolean; rolt: boolean; draait: string | null }): string {
  const bord = BORDEN[getoond.bordId];
  const f = getoond.fase;
  const aan = getoond.spelers[getoond.aanBeurt];
  const minigame = f.soort === 'minigame' ? f : null;
  const metArtiest = bord.muziekvraag === 'artiest';
  const naam = (id: string) => getoond.spelers.find((s) => s.id === id)?.naam ?? '';
  const gooide = getoond.worp ? [`${aan.naam} gooide ${getoond.worp}.`, ...onderwegTekst(getoond)] : [];
  let tekst = '';
  if (rolt) tekst = `${aan.naam} gooit…`;
  else if (vorige && t.worp) tekst = `${aan.naam} gooit ${t.worp}.`;
  else if (f.soort === 'gooien') tekst = `${aan.naam} is aan de beurt.`;
  else if (f.soort === 'route') tekst = `Welke kant op? Nog ${f.rest} ${f.rest === 1 ? 'stap' : 'stappen'}.`;
  else if (f.soort === 'plaat') tekst = `De gouden plaat! Koop je hem voor ${bord.plaatPrijs} munten?`;
  else if (f.soort === 'winkel') tekst = 'De Platenzaak! Wil je iets kopen?';
  else if (f.soort === 'danstent') tekst = 'Danstent! Kies de minigame na deze ronde.';
  else if (f.soort === 'foodtrucks') tekst = [...gooide, 'Foodtrucks! Kies één spul, gratis.'].join(' ');
  else if (f.soort === 'bonus') tekst = 'De tour is voorbij. Tijd voor de bonusplaten!';
  else if (f.soort === 'jukebox') tekst = 'Jukebox! Kies het decennium van het volgende nummer.';
  else if (f.soort === 'biljart')
    tekst = `Biljart! Daag iemand uit voor een duel na je beurt: wie het dichtst bij het jaartal zit, krijgt ${munten(DUEL)} van de ander.`;
  else if (f.soort === 'muziek')
    tekst = [
      ...gooide,
      f.vraag.soort === 'voorNa'
        ? `Muziekvak! Is dit nummer van vóór of na ${f.vraag.ref.jaar}?`
        : f.vraag.soort === 'artiest'
          ? 'Muziekvak! Waar hoort dit nummer in je tijdlijn, en wie is de artiest? Je moet het allebei goed hebben.'
          : 'Muziekvak! Waar hoort dit nummer in je tijdlijn?',
    ].join(' ');
  else if (f.soort === 'muziekUitslag') 
    tekst = f.goed && metArtiest ? `De plek klopt! Wat wist ${aan.naam} nog meer?` : `${f.goed ? 'Goed!' : 'Fout.'} Wist ${aan.naam} ook artiest én titel?`;
  else if (f.soort === 'karaoke') tekst = [...gooide, `Karaoke! Zing mee en noem artiest en titel. Goed = ${munten(bord.karaoke)}.`].join(' ');
  else if (f.soort === 'karaokeUitslag') tekst = `Had ${aan.naam} artiest én titel goed?`;
  else if (f.soort === 'duel')
    tekst = !f.tegen
      ? [...gooide, `Duel! Kies je tegenstander. Wie het dichtst bij het jaartal zit, krijgt ${munten(DUEL)} van de ander.`].join(' ')
      : `Duel tussen ${aan.naam} en ${naam(f.tegen)}: raad het jaartal.`;
  else if (f.soort === 'mikester') tekst = [...gooide, `Mikester! Steel ${munten(MIKESTER)} van iemand anders.`].join(' ');
  else if (f.soort === 'verrassing') tekst = [...gooide, 'Verrassingsvak! Trek een kaart.'].join(' ');
  else if (f.soort === 'geland') tekst = [...gooide, uitkomstTekst(getoond, f.uitkomst)].join(' ');
  else if (draait !== null) tekst = `Het rad draait: ${draait}`;
  else if (minigame && !minigame.id) tekst = 'Tijd voor een minigame!';
  else if (minigame?.id && minigame.antwoorden === null) tekst = `Minigame: ${zoekMinigame(minigame.id)!.naam}.`;
  else if (minigame?.antwoorden && !minigame.munten) tekst = 'Wie had het als eerste goed?';
  else if (minigame?.antwoorden && minigame.munten) {
    const winst = Object.entries(minigame.munten);
    tekst = winst.length ? winst.map(([id, n]) => `${naam(id)} +${n}`).join(', ') : 'Niemand krijgt munten.';
  }
  return tekst;
}

/** De knop onder een afgelopen beurt of minigame. Leeg als die er niet is. */
function volgendeKnop(getoond: Toestand): string {
  const f = getoond.fase;
  const minigame = f.soort === 'minigame' ? f : null;
  const aan = getoond.spelers[getoond.aanBeurt];
  const naam = (id: string) => getoond.spelers.find((s) => s.id === id)?.naam ?? '';
  // Wat er na deze beurt (of minigame) komt, vraag je gewoon aan de spelregels.
  const hierna = f.soort === 'geland' || minigame?.munten ? pasToe(getoond, { type: 'volgende' }) : null;
  return !hierna
    ? ''
    : hierna.fase.soort === 'duel'
      ? `Duel: ${aan.naam} tegen ${naam(hierna.fase.tegen)}`
      : hierna.fase.soort === 'minigame'
        ? 'Naar de minigame'
        : hierna.fase.soort === 'bonus'
          ? 'Naar de bonusplaten'
          : hierna.fase.soort === 'einde'
            ? 'Naar de uitslag'
            : `${minigame && !minigame.extra ? 'Volgende ronde' : 'Volgende'}: ${hierna.spelers[hierna.aanBeurt].naam}`;
}

export default function Tournee() {
  const bevestig = useBevestig();
  const { lijst, apparaatId, zoek, gebruik } = useApparaat();
  const [acties, setActies] = useState<Actie[] | null | undefined>(undefined);
  const actiesRef = useRef<Actie[] | null>(null);
  const t = useMemo(() => (acties ? speelAf(acties) : null), [acties]);
  const [sets, setSets] = useState<KaartSet[] | null>(null);
  /** Tijdens het lopen: de stand van vóór de actie (munten tellen pas bij aankomst). */
  const [vorige, setVorige] = useState<Toestand | null>(null);
  const [loper, setLoper] = useState<{ id: string; vak: number } | null>(null);
  /** De grote dobbelsteen over het bord: rolt, of blijft even stil liggen. */
  const [worp, setWorp] = useState<Worp | null>(null);
  /** Aftellen boven de lopende pion, en het vak waar hij net landde. */
  const [tel, setTel] = useState(0);
  const [licht, setLicht] = useState<number | null>(null);
  /** Timers van de worp en het lopen, apart zodat je ze kunt overslaan. */
  const loopTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const slaOver = useRef<(() => void) | null>(null);
  /** Een spul dat nog een keuze vraagt: een vak voor de valstrik, of van wie je een plaat steelt. */
  const [kiest, setKiest] = useState<{ soort: 'valstrik'; vak: number } | { soort: 'roof' } | null>(null);
  const bordRef = useRef<HTMLDivElement>(null);
  const [speelt, setSpeelt] = useState(false);
  const [bezigMuziek, setBezigMuziek] = useState(false);
  const [fout, setFout] = useState<string | null>(null);
  const [melding, setMelding] = useState<string | null>(null);
  const [plek, setPlek] = useState<number | null>(null);
  const [gokInvoer, setGokInvoer] = useState('');
  const [gokFout, setGokFout] = useState<string | null>(null);
  const gokRef = useRef<HTMLInputElement>(null);
  const [instellingen] = useState(leesInstellingen);
  /** Danstent en Theater: deze minigames kunnen nu (er zijn genoeg nummers). */
  const kanMinigames = (over: number) => MINIGAMES.filter((m) => m.nummers <= over).map((m) => m.id);
  /** Online duel: toch het jaartal van iemand met een telefoon hier invullen. */
  const [hierRaden, setHierRaden] = useState('');
  /** Feest in beeld: iemand kocht (of stal) een gouden plaat. */
  const [feest, setFeest] = useState<{ sleutel: number; titel: string; naam: string; kleur: Neon } | null>(null);
  /** Minigame kiezen: de naam die nu op het rad staat. */
  const [draait, setDraait] = useState<string | null>(null);
  /** Tijdlijn-sprint: welk fragment er speelt (0 = A). */
  const [fragment, setFragment] = useState(0);
  const fragmentRef = useRef(0);
  fragmentRef.current = fragment;
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** De opening van een minigame: aankomst, uitleg, 3-2-1 en "Start!". */
  const [opening, setOpening] = useState<Opening | null>(null);
  const openingTimers = useRef<ReturnType<typeof setTimeout>[]>([]);
  /** Verandert als de opening stopt: wat er nog liep, doet dan niets meer. */
  const openingNr = useRef(0);
  /** Meteen door naar het volgende moment (tikken of Start). */
  const openingDoor = useRef<(() => void) | null>(null);
  const rolt = !!worp?.rolt;
  const bezig = vorige !== null || worp !== null || draait !== null || opening !== null;
  const getoond = vorige ?? t;

  const setKey = t?.setIds.join(',') ?? '';
  const stapel = useMemo(() => (sets && setKey ? maakStapel(sets, setKey.split(',')).kaarten : []), [sets, setKey]);
  const stapelRef = useRef<SpelKaart[]>([]);
  stapelRef.current = stapel;
  const apparaatRef = useRef(apparaatId);
  apparaatRef.current = apparaatId;
  const speeltRef = useRef(false);
  speeltRef.current = speelt;

  useSchermAan(true);

  // Einde van de tour: eerst "En de winnaar is…" met tromgeroffel, dan de naam met fanfare.
  // Alleen bij een verse winst; na herladen staat de uitslag er meteen.
  const verseWinst = useVersWaar(t?.fase.soort === 'einde', !!t);
  useEffect(() => {
    if (!verseWinst) return;
    speel('tromgeroffel');
    speel('fanfare', 1.6);
    const timer = setTimeout(() => trillen([90, 50, 90, 50, 250]), 1600);
    return () => clearTimeout(timer);
  }, [verseWinst]);

  useEffect(() => {
    Promise.all([leesTourneeActies(), alleSets()]).then(([a, s]) => {
      actiesRef.current = a ?? null;
      setActies(a ?? null);
      setSets(s);
    });
    const lopend = timers.current;
    return () => {
      lopend.forEach(clearTimeout);
      loopTimers.current.forEach(clearTimeout);
      openingNr.current++;
      openingTimers.current.forEach(clearTimeout);
      // Muziek stoppen als je het speelscherm verlaat.
      if (speeltRef.current && apparaatRef.current) pauzeer(apparaatRef.current).catch(() => {});
    };
  }, []);

  function stopAnimatie() {
    timers.current.forEach(clearTimeout);
    timers.current.length = 0;
    stopLopen();
    stopOpening();
    setVorige(null);
    setFeest(null);
    setDraait(null);
    setKiest(null);
  }

  function later(ms: number, doe: () => void) {
    timers.current.push(setTimeout(doe, ms));
  }

  function straks(ms: number, doe: () => void) {
    loopTimers.current.push(setTimeout(doe, ms));
  }

  /** Worp en lopen stoppen; de pion staat dan op zijn echte plek. */
  function stopLopen() {
    loopTimers.current.forEach(clearTimeout);
    loopTimers.current.length = 0;
    slaOver.current = null;
    setWorp(null);
    setLoper(null);
    setTel(0);
    setLicht(null);
  }

  function zetActies(lijst: Actie[]) {
    actiesRef.current = lijst;
    setActies(lijst);
    void bewaarTourneeActies(lijst);
  }

  /** Klaar met lopen: speelt er op dit vak muziek, dan eerst de opening. */
  function naAankomst(nieuw: Toestand) {
    if (nieuw.fase.soort !== 'minigame' && openingSoort(nieuw)) void openOpening('aankomst');
  }

  // ---------- Opening van een minigame ----------

  function stopOpening() {
    openingNr.current++;
    openingTimers.current.forEach(clearTimeout);
    openingTimers.current.length = 0;
    openingDoor.current = null;
    setOpening(null);
  }

  /** Wacht `ms`, of zonder `ms` tot iemand doorgaat. */
  function moment(ms?: number) {
    return new Promise<void>((klaar) => {
      openingDoor.current = klaar;
      if (ms !== undefined) openingTimers.current.push(setTimeout(klaar, ms));
    });
  }

  const slaap = (ms: number) => new Promise<void>((klaar) => openingTimers.current.push(setTimeout(klaar, ms)));

  /**
   * Aankomst, uitleg, 3-2-1 en "Start!". Pas bij "Start!" wordt het nummer
   * getrokken, dus tot dan staat er niets over in de stand.
   */
  async function openOpening(vanaf: 'aankomst' | 'tel') {
    const lijst = actiesRef.current;
    const nu = lijst && speelAf(lijst);
    const soort = nu && openingSoort(nu);
    if (!lijst || !nu || !soort) return;
    const trek = nu.fase.soort === 'minigame' ? trekMinigame : trekNummer;
    const over = stapelRef.current.filter((k) => !nu.gespeeld.includes(kaartSleutel(k)));
    // Te weinig nummers: dan slaat trekken dit vak over, zonder af te tellen.
    if (over.length < (zoekMinigame(soort)?.nummers ?? 1)) return void trek();

    stopOpening();
    const nr = openingNr.current;
    const gestopt = () => nr !== openingNr.current;
    stopMuziek();
    setFout(null);
    const wakker = maakWakker(apparaatRef.current).then(
      () => null,
      (e: Error) => e,
    );
    const tijd = TIJDEN[leesInstellingen().tempo];
    const gezien = alGezien(lijst, soort);
    const kort = gezien && isMuziekvak(soort);
    const decennium =
      nu.fase.soort !== 'minigame' && nu.jukebox && over.some((k) => Math.floor(k.kaart.jaar / 10) * 10 === nu.jukebox)
        ? nu.jukebox
        : null;
    const toon = (m: Moment, n = 3) => setOpening({ soort, moment: m, tel: n, kort, decennium });

    if (vanaf === 'aankomst') {
      toon('aankomst');
      await moment(kort ? tijd.aankomstKort : tijd.aankomst);
      if (gestopt()) return;
      if (!kort) {
        toon('uitleg');
        await moment(wachtOpStart(soort) ? undefined : gezien ? tijd.uitlegKort : tijd.uitleg);
        if (gestopt()) return;
      }
    } else toon('tel');

    const fout = await wakker;
    if (gestopt()) return;
    if (fout) {
      stopOpening();
      setFout(`${fout.message} Probeer het daarna nog eens.`);
      return;
    }
    for (const n of [3, 2, 1]) {
      toon('tel', n);
      await slaap(tijd.tel);
      if (gestopt()) return;
    }
    toon('start');
    const begin = Date.now();
    await trek();
    // "Start!" blijft staan tot de muziek echt speelt (hooguit 2 s extra).
    for (let poging = 0; poging < 10 && !gestopt(); poging++) {
      const status = await afspeelstatus().catch(() => undefined);
      if (status === undefined || status?.is_playing) break;
      await slaap(200);
    }
    await slaap(Math.max(0, tijd.startFlits - (Date.now() - begin)));
    if (!gestopt()) stopOpening();
  }

  /** Voert een actie uit, bewaart hem en laat de pion de stappen lopen. */
  function doe(a: Actie): Toestand | null {
    const oudLijst = actiesRef.current;
    const oud = oudLijst ? speelAf(oudLijst) : null;
    if (!oud || !oudLijst) return null;
    const nieuw = pasToe(oud, a);
    if (nieuw === oud) return null;
    zetActies([...oudLijst, a]);
    setPlek(null);
    setKiest(null);

    const vanaf = a.type === 'gooi' ? 0 : oud.beurt.length;
    const stappen = nieuw.beurt.slice(vanaf).flatMap((g) => (g.soort === 'stap' ? [g.vak] : []));
    const id = nieuw.spelers[nieuw.aanBeurt].id;
    // De gouden plaat gekocht: meteen feest (de pion loopt daarna gewoon verder).
    if (a.type === 'koop' && nieuw.beurt.slice(vanaf).some((g) => g.soort === 'plaat')) {
      speel('kassa');
      vierPlaat('Gouden plaat!', nieuw);
    }
    const inVal =
      nieuw.beurt.slice(vanaf).some((g) => g.soort === 'valstrik') ||
      (nieuw.fase.soort === 'geland' && oud.fase.soort !== 'geland' && nieuw.fase.uitkomst.soort === 'valvak');
    const klaar = () => {
      if (inVal) {
        speel('klap');
        trillen([80, 40, 80]);
      }
      stopLopen();
      setVorige(null);
      naAankomst(nieuw);
    };
    const gegooid = a.type === 'gooi';
    if ((!stappen.length && !gegooid) || !beweging()) {
      klaar();
      return nieuw;
    }
    // Eerst blijft de dobbelsteen liggen, dan loopt de pion en licht het vak op.
    stopLopen();
    setVorige(oud);
    const tijd = TIJDEN[leesInstellingen().tempo];
    const begin = gegooid ? tijd.rust : 0;
    const totaal = stappen.length + ('rest' in nieuw.fase ? nieuw.fase.rest : 0);
    if (gegooid) setWorp({ ogen: nieuw.stenen, rolt: false });
    if (stappen.length) setTel(totaal);
    stappen.forEach((vak, k) =>
      straks(begin + k * tijd.stap, () => {
        setWorp(null);
        setLoper({ id, vak });
        setTel(totaal - 1 - k);
        speel('stap');
      }),
    );
    const aankomst = begin + stappen.length * tijd.stap;
    if (stappen.length) straks(aankomst, () => setLicht(stappen[stappen.length - 1]));
    straks(aankomst + (stappen.length ? tijd.landen : 0), klaar);
    slaOver.current = klaar;
    return nieuw;
  }

  /** Feestmoment voor wie er een gouden plaat bij krijgt. */
  function vierPlaat(titel: string, nieuw: Toestand) {
    const i = nieuw.aanBeurt;
    speel('fanfare', 0.35);
    trillen([60, 40, 120]);
    setFeest({ sleutel: Date.now(), titel, naam: nieuw.spelers[i].naam, kleur: spelerNeon(i) });
    later(3000, () => setFeest(null));
  }

  // ---------- Muziek (Spotify) ----------

  async function metMuziek(actie: () => Promise<void>) {
    setBezigMuziek(true);
    setFout(null);
    try {
      await actie();
    } catch (e) {
      setFout((e as Error).message);
    } finally {
      setBezigMuziek(false);
    }
  }

  /** Speelt een kaart af. Geeft false als dit nummer niet (meer) afspeelt. */
  async function speelKaart(k: SpelKaart, startMs: number): Promise<boolean> {
    try {
      const gebruikt = await speelOpApparaat(k.kaart.trackId, apparaatRef.current, startMs);
      if (gebruikt !== apparaatRef.current) gebruik(gebruikt);
      setSpeelt(true);
      return true;
    } catch (e) {
      if (e instanceof GeenApparaatFout) {
        zoek();
        setFout(`${e.message} Tik daarna op ▶.`);
        return true;
      }
      const f = e as SpotifyFout;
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
    if (speeltRef.current && apparaatRef.current) pauzeer(apparaatRef.current).catch(() => {});
    setSpeelt(false);
  }

  /** Trekt een nummer voor dit vak (bij de Jukebox uit het gekozen decennium) en speelt het af. */
  async function trekNummer(): Promise<void> {
    await metMuziek(async () => {
      for (let poging = 0; poging < MAX_POGINGEN; poging++) {
        const nu = actiesRef.current && speelAf(actiesRef.current);
        if (!nu) return;
        const over = stapelRef.current.filter((k) => !nu.gespeeld.includes(kaartSleutel(k)));
        if (!over.length) {
          stopMuziek();
          doe({ type: 'overslaan' });
          return;
        }
        const uitDecennium = nu.jukebox ? over.filter((k) => Math.floor(k.kaart.jaar / 10) * 10 === nu.jukebox) : [];
        const keus = uitDecennium.length ? uitDecennium : over;
        const k = keus[toeval(keus.length)];
        const startMs = leesInstellingen().willekeurigStart ? willekeurigStart() : 0;
        if (!doe({ type: 'trek', kaart: naarKaartInfo(k), startMs })) return;
        if (await speelKaart(k, startMs)) return;
        setMelding('Dat nummer is niet (meer) beschikbaar op Spotify. Er is een ander nummer gekozen.');
      }
      setFout('Een paar nummers konden niet worden afgespeeld. Controleer of Spotify werkt en tik op ▶.');
    });
  }

  const huidigeSpelKaart = () => {
    const nu = actiesRef.current && speelAf(actiesRef.current);
    const mg = nu?.fase.soort === 'minigame' ? nu.fase : null;
    const k = mg ? mg.kaarten[fragmentRef.current] : nu && kaartVan(nu);
    const start = mg ? mg.startMs[fragmentRef.current] : nu && 'startMs' in nu.fase ? nu.fase.startMs : 0;
    return {
      kaart: stapelRef.current.find((s) => kaartSleutel(s) === k?.sleutel) ?? null,
      startMs: typeof start === 'number' ? start : 0,
    };
  };

  // ---------- Minigame ----------

  /** Minigames die nu kunnen: genoeg nummers, en niet dezelfde als de vorige keer. */
  function mogelijkeMinigames(nu: Toestand, over: number): MinigameId[] {
    const kan = MINIGAMES.filter((m) => m.nummers <= over).map((m) => m.id);
    const anders = kan.filter((id) => id !== nu.vorigeMinigame);
    return anders.length ? anders : kan;
  }

  /** Het rad draait langs de namen en stopt op de minigame die al geloot is. */
  function draaiMinigame() {
    const nu = actiesRef.current && speelAf(actiesRef.current);
    if (!nu || bezig) return;
    const over = stapelRef.current.filter((k) => !nu.gespeeld.includes(kaartSleutel(k))).length;
    const kan = mogelijkeMinigames(nu, over);
    if (!kan.length) return;
    const keus = kan[toeval(kan.length)];
    if (!beweging()) {
      if (doe({ type: 'minigame', id: keus })) speel('doel');
      return;
    }
    const namen = MINIGAMES.map((m) => m.naam);
    const eind = namen.indexOf(zoekMinigame(keus)!.naam);
    const rondjes = namen.length * 2 + eind;
    for (let k = 0; k <= rondjes; k++) {
      // Steeds iets trager, zoals een rad dat uitdraait.
      later(60 * k + 4 * k * k, () => {
        setDraait(namen[k % namen.length]);
        speel('tik');
      });
    }
    later(60 * rondjes + 4 * rondjes * rondjes + 650, () => {
      setDraait(null);
      if (doe({ type: 'minigame', id: keus })) speel('doel');
    });
  }

  /** Trekt de nummers voor de minigame en speelt het eerste af. */
  async function trekMinigame(): Promise<void> {
    await metMuziek(async () => {
      for (let poging = 0; poging < MAX_POGINGEN; poging++) {
        const nu = actiesRef.current && speelAf(actiesRef.current);
        if (!nu || nu.fase.soort !== 'minigame' || !nu.fase.id) return;
        const nodig = zoekMinigame(nu.fase.id)!.nummers;
        const over = [...stapelRef.current.filter((k) => !nu.gespeeld.includes(kaartSleutel(k)))];
        if (over.length < nodig) {
          stopMuziek();
          doe({ type: 'overslaan' });
          return;
        }
        const gekozen: SpelKaart[] = [];
        while (gekozen.length < nodig) {
          // Bij de sprint liefst drie verschillende jaartallen.
          const anders = over.filter((k) => !gekozen.some((g) => g.kaart.jaar === k.kaart.jaar));
          const uit = anders.length ? anders : over;
          const k = uit[toeval(uit.length)];
          gekozen.push(k);
          over.splice(over.indexOf(k), 1);
        }
        const startMs = gekozen.map(() => (leesInstellingen().willekeurigStart ? willekeurigStart() : 0));
        if (!doe({ type: 'mgKaarten', kaarten: gekozen.map(naarKaartInfo), startMs })) return;
        setFragment(0);
        fragmentRef.current = 0;
        if (await speelKaart(gekozen[0], startMs[0])) return;
        setMelding('Dat nummer is niet (meer) beschikbaar op Spotify. Er zijn andere nummers gekozen.');
      }
      setFout('Een paar nummers konden niet worden afgespeeld. Controleer of Spotify werkt en tik op ▶.');
    });
  }

  /** Tijdlijn-sprint: een ander fragment laten horen. */
  const speelFragment = (i: number) =>
    metMuziek(async () => {
      setFragment(i);
      fragmentRef.current = i;
      const { kaart, startMs } = huidigeSpelKaart();
      if (kaart && !(await speelKaart(kaart, startMs))) {
        setMelding('Dit fragment speelt niet (meer) op Spotify. Er worden nieuwe fragmenten gekozen.');
        void trekMinigame();
      }
    });

  function onthulMinigame(antwoorden: Record<string, number>) {
    const n = doe({ type: 'mgOnthul', antwoorden });
    if (n?.fase.soort !== 'minigame') return;
    speel(n.fase.id === 'snelste' ? 'buzzer' : 'omdraai');
    if (n.fase.munten) uitslagGeluid(n.fase.munten);
  }

  function winnaarMinigame(id: string | null) {
    const n = doe({ type: 'mgWinnaar', speler: id });
    if (n?.fase.soort === 'minigame' && n.fase.munten) uitslagGeluid(n.fase.munten);
  }

  function uitslagGeluid(uit: Record<string, number>) {
    if (Object.keys(uit).length) {
      speel('munt', 0.3);
      trillen(60);
    } else speel('fout', 0.3);
  }

  const pauzeHervat = () =>
    metMuziek(async () => {
      if (speelt) {
        await pauzeer(apparaatId);
        setSpeelt(false);
        return;
      }
      try {
        await hervatOpApparaat(apparaatId);
        setSpeelt(true);
      } catch {
        const { kaart, startMs } = huidigeSpelKaart();
        if (kaart) await speelKaart(kaart, startMs);
      }
    });

  const plusTien = () =>
    metMuziek(async () => {
      const status = await afspeelstatus();
      await spoelNaar((status?.progress_ms ?? 0) + 10_000, apparaatId);
    });

  const opnieuw = () =>
    metMuziek(async () => {
      const { kaart, startMs } = huidigeSpelKaart();
      if (!speelt && kaart) {
        await speelKaart(kaart, startMs);
        return;
      }
      await spoelNaar(startMs, apparaatId);
    });

  // ---------- Acties van de speler ----------

  function gooi() {
    if (!t || bezig) return;
    setMelding(null);
    stopMuziek();
    const steen = () => toeval(6) + 1;
    const stenen: [number, number] | null = t.dubbel ? [steen(), steen()] : null;
    const actie: Actie = stenen ? { type: 'gooi', worp: stenen[0] + stenen[1], stenen } : { type: 'gooi', worp: steen() };
    setKiest(null);
    if (!beweging()) {
      doe(actie);
      return;
    }
    const tijd = TIJDEN[leesInstellingen().tempo];
    const willekeurig = () => (stenen ? [steen(), steen()] : [steen()]);
    stopLopen();
    // De plof van het geluid valt samen met het neerkomen.
    speel('dobbel', Math.max(0, tijd.rollen - 600) / 1000);
    setWorp({ ogen: willekeurig(), rolt: true });
    for (let ms = 90; ms < tijd.rollen; ms += 90) straks(ms, () => setWorp({ ogen: willekeurig(), rolt: true }));
    const land = () => {
      stopLopen();
      doe(actie);
    };
    straks(tijd.rollen, land);
    slaOver.current = land;
  }

  /** Een spul uit de rugzak. Valstrik en platenroof vragen eerst nog een keuze. */
  function gebruikSpul(spul: SpulId) {
    if (!t || bezig) return;
    setMelding(null);
    if (spul === 'roof') return setKiest({ soort: 'roof' });
    if (spul === 'valstrik') {
      // Begin bij het eerste vrije vak vóór de speler: daar komen de anderen achter hem langs.
      const hier = t.spelers[t.aanBeurt].vak;
      const vrij = valstrikKandidaten(t);
      const vak = [...vrij].sort((x, y) => (afstand(t.bordId, hier, x) || Infinity) - (afstand(t.bordId, hier, y) || Infinity))[0];
      setKiest({ soort: 'valstrik', vak });
      // De tourkaart hoort bij deze keuze: zorg dat hij in beeld is.
      requestAnimationFrame(() => bordRef.current?.scrollIntoView({ block: 'nearest', behavior: beweging() ? 'smooth' : 'auto' }));
      return;
    }
    if (!doe({ type: 'gebruik', spul })) return;
    if (spul === 'tourbus') {
      speel('toeter');
      setMelding(`${t.spelers[t.aanBeurt].naam} rijdt met de tourbus tot vlak voor de gouden plaat.`);
    } else speel('joker');
  }

  function legValstrik(vak: number) {
    if (!t || !doe({ type: 'gebruik', spul: 'valstrik', vak })) return;
    speel('klap');
    setMelding('De valstrik ligt klaar.');
  }

  function steelPlaat(van: string) {
    const n = doe({ type: 'gebruik', spul: 'roof', van });
    if (!n) return;
    speel('stelen');
    vierPlaat('Platenroof!', n);
    setMelding(`${n.spelers[n.aanBeurt].naam} steelt een gouden plaat van ${n.spelers.find((s) => s.id === van)?.naam}.`);
  }

  function koopSpul(spul: SpulId) {
    if (doe({ type: 'winkelKoop', spul })) speel('kassa');
  }

  function koop(ja: boolean) {
    if (!t) return;
    const kandidaten = plaatKandidaten(t);
    doe(ja ? { type: 'koop', ja, naar: kandidaten[toeval(kandidaten.length)] } : { type: 'koop', ja });
  }

  /** Antwoord op een muziekvak: met geluid en trilling. */
  function antwoord(gekozen: number | null) {
    if (gekozen === null) {
      setFout('Kies eerst een plek in je tijdlijn.');
      return;
    }
    setFout(null);
    const n = doe({ type: 'leg', plek: gekozen });
    if (n?.fase.soort !== 'muziekUitslag') return;
    speel('omdraai');
    speel(n.fase.goed ? 'goed' : 'fout', 0.25);
    trillen(n.fase.goed ? 60 : [40, 60, 40]);
  }

  function titel(ja: boolean, artiest = false) {
    if (doe(artiest ? { type: 'titel', ja, artiest } : { type: 'titel', ja }) && (ja || artiest)) speel('munt');
  }

  function gok(e: FormEvent<HTMLFormElement>, speler: string) {
    e.preventDefault();
    const jaar = Number(gokInvoer.trim());
    if (!/^\d{4}$/.test(gokInvoer.trim()) || jaar < 1900 || jaar > 2100) {
      setGokFout('Typ een jaartal van vier cijfers, bijvoorbeeld 1984.');
      gokRef.current?.focus();
      return;
    }
    setGokFout(null);
    setGokInvoer('');
    raad(speler, jaar);
  }

  function raad(speler: string, jaar: number) {
    const n = doe({ type: 'gok', speler, jaar });
    if (n?.fase.soort === 'geland') {
      speel('omdraai');
      speel('goed', 0.25);
    }
  }

  function volgende() {
    setMelding(null);
    setFout(null);
    stopMuziek();
    const nu = actiesRef.current && speelAf(actiesRef.current);
    if (!nu) return;
    // Op de Wereldtournee verhuist de gouden plaat af en toe vanzelf: loot hier alvast waarheen.
    const kandidaten = BORDEN[nu.bordId].plaatElke ? plaatKandidaten(nu) : [];
    const n = doe(kandidaten.length ? { type: 'volgende', plaatNaar: kandidaten[toeval(kandidaten.length)] } : { type: 'volgende' });
    if (n?.nieuws.some((x) => x.soort === 'finale')) speel('fanfare');
    else if (n?.nieuws.some((x) => x.soort === 'optreden')) speel('munt');
  }

  function maakOngedaan() {
    const nu = actiesRef.current;
    if (!nu || nu.length < 2) return;
    stopAnimatie();
    setMelding(null);
    setFout(null);
    const weg = nu[nu.length - 1];
    if (weg.type === 'trek' || weg.type === 'volgende' || weg.type === 'mgKaarten') stopMuziek();
    zetActies(nu.slice(0, -1));
    if (weg.type === 'leg') setPlek(weg.plek);
  }

  async function stoppen() {
    const ok = await bevestig({
      titel: 'Tour stoppen?',
      tekst: 'De stand gaat verloren. Dit kun je niet ongedaan maken.',
      ja: 'Stoppen',
      gevaarlijk: true,
    });
    if (!ok) return;
    stopAnimatie();
    stopMuziek();
    actiesRef.current = null;
    await bewaarTourneeActies(null);
    void online.stop();
    ga('/spelen');
  }

  // ---------- Meespelen op eigen telefoon ----------

  const over = t ? stapel.filter((k) => !t.gespeeld.includes(kaartSleutel(k))) : [];
  const zichtbaar = vorige ?? t;
  const statusNieuws = t && !bezig ? t.nieuws.map((n) => nieuwsTekst(t, n)) : [];
  const online = useTourneeHost(t, instellingen, {
    tekst: zichtbaar && t ? beurtTekst(zichtbaar, t, { vorige: vorige !== null, rolt, draait }) : '',
    rolt: worp?.rolt ? worp.ogen.length : 0,
    tempo: leesInstellingen().tempo,
    nieuws: statusNieuws,
    volgende: t && !bezig ? volgendeKnop(t) : '',
    speelt,
    bezig,
    opening,
    decennia: [...new Set(over.map((k) => Math.floor(k.kaart.jaar / 10) * 10))].sort((a, b) => a - b),
    keuzes: kanMinigames(over.length),
    fragment,
  });
  const opTelefoon = (id: string) => !!online.code && Object.values(online.koppelingen).some((k) => k.spelerId === id);

  /** Een zet van een telefoon uitvoeren. Of de keuze zelf kan, controleert de spelmotor. */
  function voerUit(v: OpenTourVerzoek) {
    const nu = actiesRef.current && speelAf(actiesRef.current);
    if (!nu || !online.publiek || !tourMag(online.publiek, v.spelerId, v.actie)) return online.handelAf(v);
    const f = nu.fase;
    // Antwoorden bij een minigame blijven bij de host tot het onthullen.
    if (v.actie === 'mgAntwoord') {
      const n = v.getal ?? -1;
      const geldig = f.soort === 'minigame' && (f.id === 'dichtst' ? n >= 1900 && n <= 2100 : n >= 0 && n < VOLGORDES.length);
      return geldig ? online.bewaarAntwoord(v, n) : online.handelAf(v);
    }
    if (v.actie === 'mgBuzz') {
      online.bewaarBuzz(v);
      speel('buzzer');
      return onthulMinigame({});
    }
    online.handelAf(v);
    const samen = f.soort === 'duel' || f.soort === 'minigame';
    switch (v.actie) {
      case 'gooi':
        return gooi();
      case 'route':
        if (doe({ type: 'route', naar: v.getal ?? -1 }) && BORDEN[nu.bordId].tol[v.getal ?? -1]) speel('kassa');
        return;
      case 'plaat':
        return koop(v.keuze === 'ja');
      case 'koop':
        return koopSpul(v.keuze as SpulId);
      case 'winkelUit':
        doe({ type: 'winkelUit' });
        return;
      case 'gebruik':
        if (v.keuze === 'valstrik') return legValstrik(v.getal ?? -1);
        if (v.keuze === 'roof') return steelPlaat(v.doel ?? '');
        return gebruikSpul(v.keuze as SpulId);
      case 'trek':
        void openOpening('tel');
        return;
      case 'leg':
        return antwoord(v.getal ?? -1);
      case 'onthul':
        if (doe({ type: 'onthul' })) speel('omdraai');
        return;
      case 'titel':
        return titel(v.keuze === 'ja', v.keuze === 'artiest');
      case 'joker':
        if (doe({ type: 'joker', hint: v.keuze ?? '', ...(samen && { speler: v.spelerId, nr: f.soort === 'minigame' ? fragmentRef.current : 0 }) })) speel('joker');
        return;
      case 'decennium':
        doe({ type: 'decennium', decennium: v.getal || null });
        return;
      case 'uitdagen':
        doe({ type: 'uitdagen', tegen: v.doel || null });
        return;
      case 'gok':
        return raad(v.spelerId, v.getal ?? 0);
      case 'steel':
        if (doe({ type: 'steel', van: v.doel || null })) speel('stelen');
        return;
      case 'verrassing':
        if (doe({ type: 'verrassing', id: VERRASSINGEN[toeval(VERRASSINGEN.length)].id })) speel('omdraai');
        return;
      case 'kiesMinigame':
        doe({ type: 'kiesMinigame', id: v.keuze === 'rad' ? null : (v.keuze as MinigameId) });
        return;
      case 'gratis':
        if (doe({ type: 'gratis', spul: v.keuze as SpulId })) speel('joker');
        return;
      case 'volgende':
        return volgende();
      case 'mgDraai':
        return draaiMinigame();
      case 'mgKies':
        if (doe({ type: 'minigame', id: v.keuze as MinigameId })) speel('doel');
        return;
      case 'mgStart':
        void openOpening('aankomst');
        return;
      case 'openingStart':
        openingDoor.current?.();
        return;
      case 'mgFragment':
        if (f.soort === 'minigame' && v.getal !== undefined && v.getal >= 0 && v.getal < f.kaarten.length) void speelFragment(v.getal);
        return;
      case 'muziek':
        if (v.keuze === 'plus10') void plusTien();
        else if (v.keuze === 'opnieuw') void opnieuw();
        else if ((v.keuze === 'pauze') === speelt) void pauzeHervat();
    }
  }

  // Zetten van telefoons één voor één uitvoeren, en niet tijdens een animatie.
  const openSleutel = online.open.map((v) => `${v.uid}:${v.id}`).join(',');
  useEffect(() => {
    // "Start" bij een opening mag terwijl de rest nog even moet wachten.
    const start = online.open.find((x) => x.actie === 'openingStart');
    const v = start ?? online.open[0];
    if (v && (start || (!bezig && !bezigMuziek))) voerUit(v);
    // Alleen opnieuw kijken als er iets nieuws is of de host weer vrij is.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openSleutel, bezig, bezigMuziek, online.publiek]);

  // Heeft iedereen zijn antwoord ingestuurd, dan meteen onthullen (één keer per
  // minigame, zodat "Ongedaan maken" niet direct weer onthult).
  const vanzelfOnthuld = useRef('');
  useEffect(() => {
    if (bezig || !online.code || t?.fase.soort !== 'minigame' || t.fase.antwoorden !== null || !t.fase.kaarten.length) return;
    if (t.fase.id !== 'dichtst' && t.fase.id !== 'sprint') return;
    if (!t.spelers.every((s) => s.id in online.telefoonAntwoorden)) return;
    const sleutel = t.fase.kaarten.map((k) => k.sleutel).join();
    if (vanzelfOnthuld.current === sleutel) return;
    vanzelfOnthuld.current = sleutel;
    onthulMinigame(online.telefoonAntwoorden);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, online.telefoonAntwoorden, bezig]);

  if (acties === undefined) return <div className="laden">Laden…</div>;
  if (!t || !getoond) {
    return (
      <main className="scherm">
        <button type="button" className="terug" onClick={() => ga('/spelen')}>
          ← Spelen
        </button>
        <h1 className="paginatitel">Tournee</h1>
        <div className="melding info">Er is geen tour bezig.</div>
        <button type="button" className="knop groot" onClick={() => ga('/tournee/instellen/1')}>
          Tour instellen
        </button>
      </main>
    );
  }

  const bord = BORDEN[getoond.bordId];
  const f = getoond.fase;
  const aan = getoond.spelers[getoond.aanBeurt];
  const posities = loper ? { [loper.id]: loper.vak } : {};
  const einde = f.soort === 'einde';
  // Aan het eind kleurt het scherm in de kleur van de (eerste) winnaar.
  const kleurIndex = einde ? Math.max(0, getoond.spelers.findIndex((s) => s.id === getoond.winnaars[0])) : getoond.aanBeurt;
  const aanKleur = kleurVar(spelerNeon(kleurIndex));
  const ongedaanTekst = laatsteActieTekst(acties?.at(-1));
  const tot = totPlaat(getoond, aan.vak, aan.munten);
  const metArtiest = bord.muziekvraag === 'artiest';
  const kaart = kaartVan(getoond);
  const naam = (id: string) => getoond.spelers.find((s) => s.id === id)?.naam ?? '';
  const nogOver = stapel.filter((k) => !getoond.gespeeld.includes(kaartSleutel(k)));
  const decennia = [...new Set(nogOver.map((k) => Math.floor(k.kaart.jaar / 10) * 10))].sort((a, b) => a - b);
  const minigame = f.soort === 'minigame' ? f : null;
  const muziekFase = f.soort === 'muziek' || f.soort === 'karaoke' || f.soort === 'duel' || (minigame !== null && minigame.antwoorden === null);
  const nodigVoorMinigame = minigame?.id ? zoekMinigame(minigame.id)!.nummers : Math.min(...MINIGAMES.map((m) => m.nummers));

  // Wat er gemeld wordt (zichtbaar in het paneel, en voorgelezen via de statusregel).
  const tekst = beurtTekst(getoond, t, { vorige: vorige !== null, rolt, draait });

  const winnaars = getoond.spelers.filter((s) => getoond.winnaars.includes(s.id));
  const eindstand = [...getoond.spelers].sort((a, b) => b.platen - a.platen || b.munten - a.munten);
  // Het onthulde nummer staat op één plek, zodat het jaartal niet opnieuw rolt na het antwoord.
  const onthuld =
    f.soort === 'muziekUitslag' || f.soort === 'karaokeUitslag'
      ? f.kaart
      : f.soort === 'geland' && 'kaart' in f.uitkomst
        ? f.uitkomst.kaart
        : null;
  const goedFout =
    f.soort === 'muziekUitslag' ? f.goed : f.soort === 'geland' && f.uitkomst.soort === 'muziek' ? f.uitkomst.goed : null;
  const verrassing = f.soort === 'geland' && f.uitkomst.soort === 'verrassing' ? zoekVerrassing(f.uitkomst.id) : null;
  const tegen = f.soort === 'duel' ? f.tegen : '';
  const nogGokken = f.soort === 'duel' && f.kaart ? duellisten(getoond).filter((id) => !(id in f.gokken)) : [];
  const volgendeTekst = volgendeKnop(getoond);
  const nieuws = getoond.nieuws.length > 0 && !bezig && (f.soort === 'gooien' || f.soort === 'bonus' || (minigame && !minigame.kaarten.length)) && (
    <ul className="tournieuws" role="list">
      {getoond.nieuws.map((n, i) => (
        <li key={i} className={n.soort === 'finale' ? 'finale' : undefined}>
          {nieuwsTekst(getoond, n)}
        </li>
      ))}
    </ul>
  );
  const hostGokker = nogGokken.find((id) => !opTelefoon(id) || id === hierRaden) ?? '';
  const meldingen = (
    <>
      <div role="status">{melding && <p className="melding info">{melding}</p>}</div>
      <div role="alert">{fout && <p className="melding fout">{fout}</p>}</div>
    </>
  );

  return (
    <main className="scherm tournee" style={{ '--spelerkleur': aanKleur } as CSSProperties}>
      <div className="tournee-kop">
        <button type="button" className="terug" onClick={() => ga('/spelen')}>
          ← Spelen
        </button>
        <h1 className="tournee-titel">
          {bord.naam}
          <span className="klein-tekst">
            {einde || f.soort === 'bonus' ? 'Tour voorbij' : `Ronde ${getoond.ronde} van ${getoond.rondes}${isFinale(getoond) ? ' · finale' : minigame ? ' · minigame' : ''}`}
          </span>
        </h1>
      </div>

      <Spelersbalk
        spelers={getoond.spelers.map((s, i) => ({ id: s.id, naam: s.naam, kleur: spelerNeon(i), munten: s.munten, platen: s.platen }))}
        aanId={einde || minigame || f.soort === 'bonus' ? null : aan.id}
      />

      <BeurtNaam
        beurtNr={tourBeurt(t)}
        gooien={t.fase.soort === 'gooien'}
        naam={t.spelers[t.aanBeurt].naam}
        kleur={spelerNeon(t.aanBeurt)}
        duur={TIJDEN[leesInstellingen().tempo].naam}
      />

      <MuntEffect spelers={getoond.spelers.map((s, i) => ({ id: s.id, naam: s.naam, kleur: spelerNeon(i), munten: s.munten }))} />

      {opening && (
        <OpeningScherm
          opening={opening}
          gegevens={openingGegevens(getoond)}
          bijStart={() => openingDoor.current?.()}
          bijDoor={() => openingDoor.current?.()}
          bijSluiten={stopOpening}
        />
      )}

      {feest && <PlaatFeest key={feest.sleutel} titel={feest.titel} naam={feest.naam} kleur={feest.kleur} bijWeg={() => setFeest(null)} />}

      {muziekFase && lijst?.length === 0 && (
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

      {nieuws}

      {einde ? (
        <section className={`winnaar kaart knoppen${verseWinst ? ' opbouw' : ''}`} aria-labelledby="tour-winnaar">
          <Confetti aantal={64} na={verseWinst ? 1.6 : 0} />
          {verseWinst && (
            <p className="winnaar-intro" aria-hidden="true">
              En de winnaar is…
            </p>
          )}
          <svg className="winnaar-beker" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
            <path d="M7 4h10v5a5 5 0 0 1-10 0z M7 6H4a3 3 0 0 0 3 4 M17 6h3a3 3 0 0 1-3 4 M12 14v4 M8 21h8 M9 18h6" />
          </svg>
          <h2 id="tour-winnaar" className="paginatitel">
            {winnaars.length > 1 ? `Gedeelde winst: ${winnaars.map((s) => s.naam).join(' en ')}` : `${winnaars[0]?.naam} wint de tour!`}
          </h2>
          <ol className="eindstand stagger">
            {eindstand.map((s, i) => (
              <li key={s.id} style={SIBLING_INDEX ? undefined : ({ '--sibling-index': i + 1 } as CSSProperties)}>
                {s.naam}: {s.platen} {s.platen === 1 ? 'gouden plaat' : 'gouden platen'} · {munten(s.munten)} · {s.tijdlijn.length}{' '}
                {s.tijdlijn.length === 1 ? 'kaart' : 'kaarten'}
              </li>
            ))}
          </ol>
          <button type="button" className="knop groot" onClick={() => ga('/tournee/instellen/1')}>
            Nieuwe tour
          </button>
          <button type="button" className="knop secundair" onClick={() => ga('/')}>
            Naar start
          </button>
        </section>
      ) : f.soort === 'bonus' ? (
        <Bonusplaten t={getoond} bonussen={f.bonussen} bijVerder={volgende} />
      ) : minigame ? (
        <Minigame
          t={getoond}
          fase={minigame}
          draait={draait}
          genoegNummers={sets === null || nogOver.length >= nodigVoorMinigame}
          kanAfspelen={!bezigMuziek && !!apparaatId}
          fragment={fragment}
          afspelen={<Afspelen speelt={speelt} bezig={bezigMuziek} bijPauze={pauzeHervat} bijPlusTien={plusTien} bijOpnieuw={opnieuw} />}
          voet={meldingen}
          volgendeTekst={volgendeTekst}
          instellingen={instellingen}
          bijJoker={(speler, hint, nr) => {
            if (doe({ type: 'joker', hint, speler, nr })) speel('joker');
          }}
          keuzes={kanMinigames(nogOver.length)}
          vanTelefoon={online.telefoonAntwoorden}
          gebuzzd={online.gebuzzd}
          bijKies={(id) => {
            if (doe({ type: 'minigame', id })) speel('doel');
          }}
          bijDraaien={draaiMinigame}
          bijStart={() => void openOpening('aankomst')}
          bijFragment={(i) => void speelFragment(i)}
          bijOnthul={onthulMinigame}
          bijWinnaar={winnaarMinigame}
          bijOverslaan={() => doe({ type: 'overslaan' })}
          bijVolgende={volgende}
        />
      ) : (
        <section className="kaart beurtpaneel knoppen" aria-labelledby="tour-beurt">
          <h2 id="tour-beurt" className="beurtnaam">
            {aan.naam}
            <span className="klein-tekst"> is aan de beurt</span>
          </h2>
          {opTelefoon(aan.id) && <p className="klein-tekst">{aan.naam} speelt op de eigen telefoon. Je kunt hier ook zelf tikken.</p>}

          {(bezig || !['gooien', 'muziekUitslag', 'karaokeUitslag'].includes(f.soort)) && (
            <p className="beurttekst" aria-hidden="true">
              {tekst}
            </p>
          )}

          {!bezig && f.soort === 'gooien' && kiest?.soort === 'valstrik' && (
            <ValstrikKiezen
              t={getoond}
              kandidaten={valstrikKandidaten(getoond)}
              vak={kiest.vak}
              bijVak={(vak) => setKiest({ soort: 'valstrik', vak })}
              bijLeg={() => legValstrik(kiest.vak)}
              bijTerug={() => setKiest(null)}
            />
          )}

          {!bezig && f.soort === 'gooien' && kiest?.soort === 'roof' && (
            <>
              <p className="label">Van wie steel je een gouden plaat?</p>
              <SpelerKnoppen
                spelers={getoond.spelers}
                behalve={aan.id}
                extra={(s) => `${s.platen} ${s.platen === 1 ? 'plaat' : 'platen'}`}
                uit={(s) => s.platen === 0}
                bijKiezen={steelPlaat}
              />
              <button type="button" className="knop secundair" onClick={() => setKiest(null)}>
                Toch niet
              </button>
            </>
          )}

          {!bezig && f.soort === 'gooien' && !kiest && (
            <>
              <p className="klein-tekst">
                De gouden plaat ligt {tot} {tot === 1 ? 'vak' : 'vakken'} verder · je hebt {aan.munten} van de {bord.plaatPrijs} munten.
              </p>
              <button type="button" className="knop groot" onClick={gooi}>
                {getoond.dubbel ? 'Dubbel gooien' : 'Gooien'}
              </button>
              {/* Na elke actie opnieuw dicht (key), zodat "Gooien" weer de hoofdzaak is. */}
              <Rugzak key={acties?.length} t={getoond} bijGebruik={gebruikSpul} />
            </>
          )}

          {!bezig && f.soort === 'winkel' && (
            <Platenzaak t={getoond} rest={f.rest} bijKopen={koopSpul} bijKlaar={() => doe({ type: 'winkelUit' })} />
          )}

          {!bezig && f.soort === 'route' && (
            <div className="knoppen">
              {f.opties.map((n) => (
                <button key={n} type="button" className="knop routeknop" onClick={() => {
                  if (doe({ type: 'route', naar: n }) && bord.tol[n]) speel('kassa');
                }}>
                  {bord.routes[n]}
                  {bord.tol[n] && <span className="klein-tekst">kost {munten(bord.tol[n])} (je hebt er {aan.munten})</span>}
                  {afstand(getoond.bordId, n, getoond.plaatVak) < afstand(getoond.bordId, n, bord.start) && (
                    <span className="klein-tekst">langs de gouden plaat</span>
                  )}
                </button>
              ))}
            </div>
          )}

          {!bezig && f.soort === 'plaat' && (
            <div className="knoppen">
              <button type="button" className="knop groot plaatknop" onClick={() => koop(true)}>
                Kopen voor {bord.plaatPrijs}
              </button>
              <button type="button" className="knop secundair" onClick={() => koop(false)}>
                Niet kopen (je hebt {aan.munten})
              </button>
            </div>
          )}

          {!bezig && f.soort === 'danstent' && (
            <>
              {kanMinigames(nogOver.length).map((id) => (
                <button key={id} type="button" className="knop secundair" onClick={() => doe({ type: 'kiesMinigame', id })}>
                  {zoekMinigame(id)!.naam}
                </button>
              ))}
              <button type="button" className="knop secundair" onClick={() => doe({ type: 'kiesMinigame', id: null })}>
                Laat het rad kiezen
              </button>
            </>
          )}

          {!bezig && f.soort === 'foodtrucks' && (
            <GratisSpul
              bijKiezen={(spul) => {
                if (doe({ type: 'gratis', spul })) speel('joker');
              }}
            />
          )}

          {!bezig && f.soort === 'jukebox' && (
            <div className="decenniumknoppen">
              {decennia.map((d) => (
                <button key={d} type="button" className="knop secundair" onClick={() => doe({ type: 'decennium', decennium: d })}>
                  {decenniumNaam(d)}
                </button>
              ))}
              <button type="button" className="knop secundair" onClick={() => doe({ type: 'decennium', decennium: null })}>
                Maakt niet uit
              </button>
            </div>
          )}

          {!bezig && f.soort === 'biljart' && (
            <>
              <SpelerKnoppen spelers={getoond.spelers} behalve={aan.id} bijKiezen={(id) => doe({ type: 'uitdagen', tegen: id })} />
              <button type="button" className="knop secundair" onClick={() => doe({ type: 'uitdagen', tegen: null })}>
                Niemand uitdagen
              </button>
            </>
          )}

          {!bezig && f.soort === 'duel' && !tegen && (
            <SpelerKnoppen spelers={getoond.spelers} behalve={aan.id} bijKiezen={(id) => doe({ type: 'uitdagen', tegen: id })} />
          )}

          {!bezig && muziekFase && !kaart && (f.soort !== 'duel' || tegen) && sets !== null && nogOver.length === 0 && (
            <>
              <p className="klein-tekst">
                {getoond.setIds.length ? 'Alle nummers zijn gespeeld.' : 'Deze tour heeft geen kaartsets.'} Dit vak slaat je over.
              </p>
              <button type="button" className="knop groot" onClick={() => doe({ type: 'overslaan' })}>
                Verder
              </button>
            </>
          )}

          {!bezig && muziekFase && !kaart && (f.soort !== 'duel' || tegen) && nogOver.length > 0 && (
            <button type="button" className="knop groot" onClick={() => void openOpening('tel')} disabled={bezigMuziek || !apparaatId}>
              {bezigMuziek ? 'Nummer zoeken…' : 'Speel het nummer'}
            </button>
          )}

          {!bezig && muziekFase && kaart && (
            <Afspelen speelt={speelt} bezig={bezigMuziek} bijPauze={pauzeHervat} bijPlusTien={plusTien} bijOpnieuw={opnieuw} />
          )}

          {!bezig && (f.soort === 'muziek' || f.soort === 'karaoke') && f.kaart && (
            <Jokers
              kaart={f.kaart}
              jokers={aantalJokers(aan)}
              hints={f.hints}
              instellingen={instellingen}
              bijKiezen={(hint) => {
                if (doe({ type: 'joker', hint })) speel('joker');
              }}
            />
          )}

          {!bezig && f.soort === 'muziek' && f.kaart && f.vraag.soort === 'voorNa' && (
            <>
              <p className="klein-tekst" style={{ margin: 0 }}>
                Vergelijk met {f.vraag.ref.titel} van {f.vraag.ref.artiest} ({f.vraag.ref.jaar}) uit je tijdlijn.
              </p>
              <div className="voorna">
                <button type="button" className="knop groot" onClick={() => antwoord(0)}>
                  Vóór {f.vraag.ref.jaar}
                </button>
                <button type="button" className="knop groot" onClick={() => antwoord(1)}>
                  Na {f.vraag.ref.jaar}
                </button>
              </div>
            </>
          )}

          {!bezig && f.soort === 'muziek' && f.kaart && f.vraag.soort !== 'voorNa' && (
            <>
              {metArtiest && <p className="klein-tekst">Zeg ook hardop wie de artiest is, vóór je de kaart legt.</p>}
              {aan.tijdlijn.length > 0 ? (
                <TijdlijnKiezen tijdlijn={aan.tijdlijn} plek={plek} bijKiezen={setPlek} legend={`Tijdlijn van ${aan.naam}`} />
              ) : (
                <p className="klein-tekst">Je tijdlijn is nog leeg: dit nummer is altijd goed.</p>
              )}
              <button type="button" className="knop groot" onClick={() => antwoord(aan.tijdlijn.length ? plek : 0)}>
                Leg de kaart hier
              </button>
            </>
          )}

          {!bezig && onthuld && (
            <Onthulling
              key={onthuld.sleutel}
              kaart={onthuld}
              uitslag={
                goedFout === null
                  ? undefined
                  : {
                      goed: goedFout,
                      tekst: goedFout ? (f.soort === 'muziekUitslag' && metArtiest ? 'De plek klopt!' : `Goed! ${munten(MUZIEK_GOED)}`) : 'Helaas, fout',
                    }
              }
            />
          )}

          {!bezig && f.soort === 'muziekUitslag' && f.goed && metArtiest && (
            <>
              <p className="label">Wat wist {aan.naam}?</p>
              <button type="button" className="knop goedknop" onClick={() => titel(true)}>
                Artiest én titel (+{MUZIEK_GOED + MUZIEK_TITEL})
              </button>
              <button type="button" className="knop goedknop" onClick={() => titel(false, true)}>
                Alleen de artiest (+{MUZIEK_GOED})
              </button>
              <button type="button" className="knop secundair" onClick={() => titel(false)}>
                De artiest niet: kaart weg
              </button>
            </>
          )}

          {!bezig && f.soort === 'muziekUitslag' && !(f.goed && metArtiest) && (
            <>
              <p className="label">Wist {aan.naam} ook artiest én titel?</p>
              <div className="voorna">
                <button type="button" className="knop goedknop" onClick={() => titel(true)}>
                  Ja (+{MUZIEK_TITEL})
                </button>
                <button type="button" className="knop secundair" onClick={() => titel(false)}>
                  Nee
                </button>
              </div>
            </>
          )}

          {!bezig && f.soort === 'karaoke' && f.kaart && (
            <button
              type="button"
              className="knop groot"
              onClick={() => {
                if (doe({ type: 'onthul' })) speel('omdraai');
              }}
            >
              Onthul
            </button>
          )}

          {!bezig && f.soort === 'karaokeUitslag' && (
            <>
              <p className="label">Had {aan.naam} artiest én titel goed?</p>
              <div className="voorna">
                <button type="button" className="knop goedknop" onClick={() => titel(true)}>
                  Ja (+{bord.karaoke})
                </button>
                <button type="button" className="knop secundair" onClick={() => titel(false)}>
                  Nee
                </button>
              </div>
            </>
          )}

          {!bezig && f.soort === 'duel' && f.kaart && hostGokker && (
            <Jokers
              key={hostGokker}
              kaart={f.kaart}
              jokers={aantalJokers(getoond.spelers.find((s) => s.id === hostGokker)!)}
              hints={f.hints.filter((h) => h.speler === hostGokker).map((h) => h.hint)}
              instellingen={instellingen}
              bijKiezen={(hint) => {
                if (doe({ type: 'joker', hint, speler: hostGokker })) speel('joker');
              }}
            />
          )}

          {!bezig && f.soort === 'duel' && f.kaart && hostGokker && (
            <form className="knoppen gokformulier" onSubmit={(e) => gok(e, hostGokker)} noValidate>
              <p className="klein-tekst" id="tour-gok-hulp" style={{ margin: 0 }}>
                Geef de telefoon aan {naam(hostGokker)}. Typ het jaartal zonder dat de ander kijkt.
                {nogGokken.length === 1 && ` ${naam(duellisten(getoond).find((id) => id !== hostGokker) ?? '')} heeft al geraden.`}
              </p>
              <label className="label" htmlFor="tour-gok">
                Jaartal van {naam(hostGokker)}
              </label>
              <input
                ref={gokRef}
                id="tour-gok"
                name="jaartal"
                type="text"
                inputMode="numeric"
                pattern="[0-9]{4}"
                maxLength={4}
                required
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                aria-describedby={gokFout ? 'tour-gok-hulp tour-gok-fout' : 'tour-gok-hulp'}
                aria-invalid={gokFout ? true : undefined}
                value={gokInvoer}
                onChange={(e) => {
                  setGokInvoer(e.target.value);
                  setGokFout(null);
                }}
              />
              <p id="tour-gok-fout" className="melding fout" hidden={!gokFout} aria-live="polite">
                {gokFout}
              </p>
              <button type="submit" className="knop groot">
                Raden
              </button>
            </form>
          )}

          {!bezig && f.soort === 'duel' && f.kaart && !hostGokker && nogGokken.length > 0 && (
            <>
              <p className="klein-tekst" role="status">
                Wacht op de telefoon van {nogGokken.map(naam).join(' en ')}.
              </p>
              {nogGokken.map((id) => (
                <button key={id} type="button" className="knop secundair klein" onClick={() => setHierRaden(id)}>
                  Toch hier invullen voor {naam(id)}
                </button>
              ))}
            </>
          )}

          {!bezig && f.soort === 'mikester' && (
            <>
              <SpelerKnoppen
                spelers={getoond.spelers}
                behalve={aan.id}
                extra={(s) => munten(s.munten)}
                uit={(s) => s.munten === 0}
                bijKiezen={(id) => {
                  if (doe({ type: 'steel', van: id })) speel('stelen');
                }}
              />
              {getoond.spelers.every((s) => s.id === aan.id || s.munten === 0) && (
                <button type="button" className="knop secundair" onClick={() => doe({ type: 'steel', van: null })}>
                  Niemand heeft munten
                </button>
              )}
            </>
          )}

          {!bezig && f.soort === 'verrassing' && (
            <button
              type="button"
              className="knop groot"
              onClick={() => {
                if (doe({ type: 'verrassing', id: VERRASSINGEN[toeval(VERRASSINGEN.length)].id })) speel('omdraai');
              }}
            >
              Trek een verrassingskaart
            </button>
          )}

          {!bezig && verrassing && (
            <div className="verrassingskaart">
              <strong>{verrassing.titel}</strong>
              <span>{verrassing.tekst}</span>
            </div>
          )}

          {!bezig && f.soort === 'geland' && (
            <button type="button" className="knop groot" onClick={volgende}>
              {volgendeTekst}
            </button>
          )}

          {meldingen}
        </section>
      )}

      <p role="status" className="visueel-verborgen">
        {tekst}
      </p>

      <div ref={bordRef} className="bordplek">
        <Bord
          t={getoond}
          posities={posities}
          worp={worp}
          tel={tel}
          licht={licht}
          tempo={leesInstellingen().tempo}
          bijOverslaan={vorige !== null || rolt ? () => slaOver.current?.() : null}
          kies={
            !bezig && kiest?.soort === 'valstrik'
              ? { kandidaten: valstrikKandidaten(getoond), vak: kiest.vak, bijKiezen: (vak) => setKiest({ soort: 'valstrik', vak }) }
              : null
          }
        />
      </div>

      <table className="stand" aria-labelledby="tour-stand">
        <caption id="tour-stand" className="visueel-verborgen">
          Stand
        </caption>
        <thead>
          <tr>
            <th scope="col">Speler</th>
            <th scope="col">Platen</th>
            <th scope="col">Munten</th>
            <th scope="col">Kaarten</th>
            <th scope="col">Jokers</th>
          </tr>
        </thead>
        <tbody>
          {getoond.spelers.map((s, i) => (
            <tr
              key={s.id}
              className={!einde && f.soort !== 'bonus' && i === getoond.aanBeurt ? 'aan-beurt' : undefined}
              style={{ '--rijkleur': kleurVar(spelerNeon(i)) } as CSSProperties}
            >
              <th scope="row">
                {s.naam}
                <RugzakIcoontjes spullen={s.spullen} />
              </th>
              <td className="getal-platen">
                <Tel n={s.platen} />
              </td>
              <td className="getal-munten">
                <Tel n={s.munten} />
              </td>
              <td>
                <Tel n={s.tijdlijn.length} />
              </td>
              <td>
                <Tel n={aantalJokers(s)} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <TvKaart online={online} />

      <OnlinePaneel
        spelers={getoond.spelers}
        online={online}
        uitleg="Vrienden scannen een QR-code en spelen op hun eigen telefoon mee: gooien, route kiezen, spullen kopen en de minigames. Titel, artiest en jaar gaan pas na het onthullen naar hun telefoon. Alleen jouw telefoon speelt muziek."
        tafelUitleg="Open dit adres op een laptop, tablet of tv: dat scherm laat de hele tourkaart zien met de stand. Het kijkt alleen mee en speelt geen muziek."
      />

      <div className="knoppen tournee-voet">
        {ongedaanTekst && (
          <button type="button" className="knop secundair" onClick={maakOngedaan} disabled={bezigMuziek}>
            Ongedaan maken: {ongedaanTekst}
          </button>
        )}
        <button type="button" className="knop secundair gevaar" onClick={() => void stoppen()}>
          Tour stoppen
        </button>
      </div>
    </main>
  );
}
