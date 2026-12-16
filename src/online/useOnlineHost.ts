// De host (Mike) zet zijn spel online: de spelstand gaat (zonder spoilers) naar
// Firebase, en de acties van de gasten (hun beurt, buzzer, Mikester!, joker) komen
// terug. De host voert geldige acties meteen uit.
// Lukt de verbinding niet, dan gaat het spel gewoon door op de telefoon van de host.
import { useEffect, useMemo, useRef, useState } from 'react';
import { HINTS, zoekHint } from '../spel/hints';
import type { Toestand } from '../spel/motor';
import type { Instellingen } from '../spel/spelOpslag';
import { onlineBeschikbaar } from './config';
import { schrijf, SERVERTIJD, verwijder, volg, type Verbinding } from './db';
import {
  koppelGasten,
  leesGasten,
  leesVerzoeken,
  LEVENSDUUR_MS,
  maakSpelcode,
  nieuweGasten,
  publiekeStaat,
  teBehandelen,
  type Gast,
  type PubliekeHint,
  type PubliekeStaat,
  type Verzoek,
} from './protocol';
import { OnlineFout, sessie } from './sessie';

const HOST = 'mikester.online.host';
const OUD = 'mikester.online.oud';

/** Een getypt antwoord voor de open ronde. Blijft op de telefoon van de host. */
export type Gok = { uid: string; spelerId: string; beurt: number; artiest: string; titel: string; tijd: number };

type HostOpslag = {
  code: string;
  sinds: number;
  afgehandeld: Record<string, string>;
  afgewezen: string[];
  gokken: Gok[];
};

function leesHost(): HostOpslag | null {
  try {
    const h = JSON.parse(localStorage.getItem(HOST) ?? 'null') as HostOpslag | null;
    if (!h?.code || Date.now() - h.sinds > LEVENSDUUR_MS) return null;
    return { ...h, afgehandeld: h.afgehandeld ?? {}, afgewezen: h.afgewezen ?? [], gokken: h.gokken ?? [] };
  } catch {
    return null;
  }
}

function bewaarHost(h: HostOpslag | null) {
  if (h) localStorage.setItem(HOST, JSON.stringify(h));
  else localStorage.removeItem(HOST);
}

function oudeCodes(): string[] {
  try {
    return (JSON.parse(localStorage.getItem(OUD) ?? '[]') as string[]).filter((c) => typeof c === 'string');
  } catch {
    return [];
  }
}

/** Verwijdert spellen die eerder niet opgeruimd konden worden (bijv. zonder internet). */
async function ruimOudeOp() {
  const over: string[] = [];
  for (const code of oudeCodes()) {
    try {
      await verwijder(`spellen/${code}`);
    } catch {
      over.push(code);
    }
  }
  if (over.length) localStorage.setItem(OUD, JSON.stringify(over.slice(-20)));
  else localStorage.removeItem(OUD);
}

/** Haalt het online spel van deze host weg (bij "Online stoppen" en bij een nieuw spel). */
export async function stopOnline(): Promise<void> {
  let h: HostOpslag | null = null;
  try {
    h = JSON.parse(localStorage.getItem(HOST) ?? 'null') as HostOpslag | null;
  } catch {
    // kapotte opslag: niets op te ruimen
  }
  bewaarHost(null);
  if (!h?.code || !onlineBeschikbaar()) return;
  try {
    await verwijder(`spellen/${h.code}`);
  } catch {
    // Later opnieuw proberen; de regels weigeren het spel na 24 uur sowieso.
    localStorage.setItem(OUD, JSON.stringify([...oudeCodes(), h.code].slice(-20)));
  }
}

function extraVan(t: Toestand, instellingen: Instellingen) {
  const hints: PubliekeHint[] =
    t.fase === 'luisteren' && t.kaart
      ? t.hints.flatMap((id) => {
          const h = zoekHint(id);
          return h ? [{ naam: h.naam, ...h.toon(t.kaart!, instellingen.hintOpties[id] ?? {}) }] : [];
        })
      : [];
  const hintKeuze = HINTS.filter((h) => !instellingen.hintsUit.includes(h.id) && !t.hints.includes(h.id)).map(
    ({ id, naam, beschrijving }) => ({ id, naam, beschrijving }),
  );
  return { hints, hintKeuze };
}

export type OpenVerzoek = Verzoek & { spelerId: string };

/** Wat de host live meestuurt: de gekozen plek, of de muziek speelt, en of de winnaar in beeld is. */
export type Live = { plek: number | null; speelt: boolean; winnaarTonen: boolean; /** Kaarten nog in de stapel. */ stapel: number };

export function useOnlineHost(t: Toestand | null, instellingen: Instellingen, live: Live) {
  const [host, setHost] = useState<HostOpslag | null>(() => (onlineBeschikbaar() ? leesHost() : null));
  const [verbinding, setVerbinding] = useState<Verbinding | 'uit'>('uit');
  const [verstuurd, setVerstuurd] = useState(true);
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  const [gasten, setGasten] = useState<Gast[]>([]);
  const [verzoeken, setVerzoeken] = useState<Verzoek[]>([]);
  const laatste = useRef<string>('');

  function wijzigHost(f: (h: HostOpslag) => HostOpslag) {
    setHost((h) => {
      if (!h) return h;
      const nieuw = f(h);
      bewaarHost(nieuw);
      return nieuw;
    });
  }

  const koppelingen = useMemo(() => (t ? koppelGasten(t, gasten) : {}), [t, gasten]);

  const gokken = useMemo(() => (host && t ? host.gokken.filter((g) => g.beurt === t.beurten) : []), [host, t]);

  const { plek, speelt, winnaarTonen, stapel } = live;
  const publiek: PubliekeStaat | null = useMemo(() => {
    if (!t || !host) return null;
    return publiekeStaat(t, {
      ...extraVan(t, instellingen),
      koppelingen,
      afgehandeld: host.afgehandeld,
      plek,
      speelt,
      winnaarTonen,
      buzzers: [...gokken].sort((a, b) => a.tijd - b.tijd).map((g) => g.spelerId),
      stapel,
    });
  }, [t, host, instellingen, koppelingen, plek, speelt, winnaarTonen, gokken, stapel]);

  // Gasten en verzoeken live volgen.
  const code = host?.code ?? null;
  useEffect(() => {
    if (!code) return;
    const pad = `spellen/${code}`;
    const stopGasten = volg(`${pad}/gasten`, (w) => setGasten(leesGasten(w)), setVerbinding);
    const stopVerzoeken = volg(`${pad}/verzoeken`, (w) => setVerzoeken(leesVerzoeken(w)), () => {});
    return () => {
      stopGasten();
      stopVerzoeken();
      setVerbinding('uit');
      setGasten([]);
      setVerzoeken([]);
    };
  }, [code]);

  // Het online spel bestaat niet meer (verlopen of elders gestopt).
  useEffect(() => {
    if (verbinding !== 'geweigerd') return;
    bewaarHost(null);
    setHost(null);
    setFout('Het online spel bestaat niet meer (na 24 uur verloopt het). Zet het opnieuw online.');
  }, [verbinding]);

  // De spelstand versturen als hij verandert (en opnieuw na een fout).
  useEffect(() => {
    if (!code || !publiek) return;
    const json = JSON.stringify(publiek);
    if (json === laatste.current) return;
    let geannuleerd = false;
    let opnieuw: ReturnType<typeof setTimeout> | undefined;
    const stuur = () =>
      schrijf(`spellen/${code}/staat`, publiek)
        .then(() => {
          laatste.current = json;
          if (!geannuleerd) setVerstuurd(true);
        })
        .catch(() => {
          if (geannuleerd) return;
          setVerstuurd(false);
          opnieuw = setTimeout(stuur, 5000);
        });
    const wacht = setTimeout(stuur, 120);
    return () => {
      geannuleerd = true;
      clearTimeout(wacht);
      clearTimeout(opnieuw);
    };
  }, [code, publiek]);

  async function start() {
    if (!t) return;
    setBezig(true);
    setFout(null);
    try {
      const { uid } = await sessie();
      await ruimOudeOp();
      const nieuweCode = maakSpelcode();
      const nieuw: HostOpslag = { code: nieuweCode, sinds: Date.now(), afgehandeld: {}, afgewezen: [], gokken: [] };
      const staat = publiekeStaat(t, { ...extraVan(t, instellingen), koppelingen: {}, afgehandeld: {} });
      await schrijf(`spellen/${nieuweCode}`, { host: uid, aangemaakt: SERVERTIJD, staat });
      laatste.current = JSON.stringify(staat);
      bewaarHost(nieuw);
      setHost(nieuw);
    } catch (e) {
      setFout(e instanceof OnlineFout ? e.message : 'Het spel kon niet online worden gezet.');
    } finally {
      setBezig(false);
    }
  }

  async function stop() {
    setBezig(true);
    await stopOnline();
    setHost(null);
    setBezig(false);
  }

  // Alles wat nog behandeld moet worden (ook ongeldige verzoeken: die worden afgehandeld zonder iets te doen).
  const open: OpenVerzoek[] = publiek && host ? teBehandelen(publiek, verzoeken, koppelingen, host.afgehandeld) : [];
  const nieuw = host ? nieuweGasten(gasten, koppelingen).filter((g) => !host.afgewezen.includes(g.uid)) : [];

  return {
    beschikbaar: onlineBeschikbaar(),
    code,
    verbinding,
    verstuurd,
    fout,
    bezig,
    gasten,
    koppelingen,
    publiek,
    open,
    gokken,
    nieuw,
    start,
    stop,
    /** Verzoek is behandeld (goed, fout, toegestaan of geweigerd). */
    handelAf: (v: Verzoek) => wijzigHost((h) => ({ ...h, afgehandeld: { ...h.afgehandeld, [v.uid]: v.id } })),
    /** Een getypt antwoord bewaren (alleen van deze beurt; oude gokken gaan weg). */
    bewaarGok: (v: OpenVerzoek) =>
      wijzigHost((h) => ({
        ...h,
        afgehandeld: { ...h.afgehandeld, [v.uid]: v.id },
        gokken: [
          ...h.gokken.filter((g) => g.beurt === v.beurt && g.spelerId !== v.spelerId),
          { uid: v.uid, spelerId: v.spelerId, beurt: v.beurt, artiest: v.artiest ?? '', titel: v.titel ?? '', tijd: v.tijd },
        ],
      })),
    /** Een nieuwe gast niet toelaten. */
    wijsAf: (uid: string) => wijzigHost((h) => ({ ...h, afgewezen: [...h.afgewezen, uid] })),
  };
}
