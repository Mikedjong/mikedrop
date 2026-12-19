// De "kamer" van de host: een online spel aanmaken en opruimen, de gasten en hun
// verzoeken volgen, en de spelstand versturen. Gedeeld door het gewone spel
// (useOnlineHost) en Tournee (useTourneeHost).
// Lukt de verbinding niet, dan gaat het spel gewoon door op de telefoon van de host.
import { useEffect, useRef, useState } from 'react';
import { onlineBeschikbaar } from './config';
import { schrijf, SERVERTIJD, verwijder, volg, type Verbinding } from './db';
import { leesGasten, LEVENSDUUR_MS, maakSpelcode, type Gast } from './protocol';
import { OnlineFout, sessie } from './sessie';

export const KAMER_SPEL = 'mikester.online.host';
export const KAMER_TOURNEE = 'mikester.online.tournee';
const OUD = 'mikester.online.oud';

export type KamerOpslag = {
  code: string;
  sinds: number;
  /** Per gast het laatste verzoek dat is afgehandeld. */
  afgehandeld: Record<string, string>;
  /** Gasten die niet toegelaten zijn. */
  afgewezen: string[];
};

function lees<H extends KamerOpslag>(sleutel: string, leeg: Omit<H, keyof KamerOpslag>): H | null {
  try {
    const h = JSON.parse(localStorage.getItem(sleutel) ?? 'null') as H | null;
    if (!h?.code || Date.now() - h.sinds > LEVENSDUUR_MS) return null;
    return { ...leeg, ...h, afgehandeld: h.afgehandeld ?? {}, afgewezen: h.afgewezen ?? [] };
  } catch {
    return null;
  }
}

function bewaar(sleutel: string, h: KamerOpslag | null) {
  if (h) localStorage.setItem(sleutel, JSON.stringify(h));
  else localStorage.removeItem(sleutel);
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
export async function stopKamer(sleutel: string): Promise<void> {
  let code: string | undefined;
  try {
    code = (JSON.parse(localStorage.getItem(sleutel) ?? 'null') as KamerOpslag | null)?.code;
  } catch {
    // kapotte opslag: niets op te ruimen
  }
  bewaar(sleutel, null);
  if (!code || !onlineBeschikbaar()) return;
  try {
    await verwijder(`spellen/${code}`);
  } catch {
    // Later opnieuw proberen; de regels weigeren het spel na 24 uur sowieso.
    localStorage.setItem(OUD, JSON.stringify([...oudeCodes(), code].slice(-20)));
  }
}

/** `leeg` = de extra gegevens van dit soort spel bij een nieuwe kamer (een vaste waarde). */
export function useKamer<H extends KamerOpslag>(sleutel: string, leeg: Omit<H, keyof KamerOpslag>) {
  const [host, setHost] = useState<H | null>(() => (onlineBeschikbaar() ? lees<H>(sleutel, leeg) : null));
  const [verbinding, setVerbinding] = useState<Verbinding | 'uit'>('uit');
  const [fout, setFout] = useState<string | null>(null);
  const [bezig, setBezig] = useState(false);
  const [gasten, setGasten] = useState<Gast[]>([]);
  const [verzoeken, setVerzoeken] = useState<unknown>(null);

  function wijzig(f: (h: H) => H) {
    setHost((h) => {
      if (!h) return h;
      const nieuw = f(h);
      bewaar(sleutel, nieuw);
      return nieuw;
    });
  }

  // Gasten en verzoeken live volgen.
  const code = host?.code ?? null;
  useEffect(() => {
    if (!code) return;
    const pad = `spellen/${code}`;
    const stopGasten = volg(`${pad}/gasten`, (w) => setGasten(leesGasten(w)), setVerbinding);
    const stopVerzoeken = volg(`${pad}/verzoeken`, setVerzoeken, () => {});
    return () => {
      stopGasten();
      stopVerzoeken();
      setVerbinding('uit');
      setGasten([]);
      setVerzoeken(null);
    };
  }, [code]);

  // Het online spel bestaat niet meer (verlopen of elders gestopt).
  useEffect(() => {
    if (verbinding !== 'geweigerd') return;
    bewaar(sleutel, null);
    setHost(null);
    setFout('Het online spel bestaat niet meer (na 24 uur verloopt het). Zet het opnieuw online.');
  }, [verbinding, sleutel]);

  async function start(staat: unknown) {
    setBezig(true);
    setFout(null);
    try {
      const { uid } = await sessie();
      await ruimOudeOp();
      const nieuweCode = maakSpelcode();
      await schrijf(`spellen/${nieuweCode}`, { host: uid, aangemaakt: SERVERTIJD, staat });
      const nieuw = { ...leeg, code: nieuweCode, sinds: Date.now(), afgehandeld: {}, afgewezen: [] } as unknown as H;
      bewaar(sleutel, nieuw);
      setHost(nieuw);
    } catch (e) {
      setFout(e instanceof OnlineFout ? e.message : 'Het spel kon niet online worden gezet.');
    } finally {
      setBezig(false);
    }
  }

  async function stop() {
    setBezig(true);
    await stopKamer(sleutel);
    setHost(null);
    setBezig(false);
  }

  return { beschikbaar: onlineBeschikbaar(), host, code, verbinding, fout, bezig, gasten, verzoeken, wijzig, start, stop };
}

/** De spelstand versturen als hij verandert (en opnieuw na een fout). Geeft false als dat niet lukt. */
export function useVerstuur(code: string | null, staat: unknown): boolean {
  const [verstuurd, setVerstuurd] = useState(true);
  const laatste = useRef('');
  useEffect(() => {
    if (!code || !staat) return;
    const json = code + JSON.stringify(staat);
    if (json === laatste.current) return;
    let geannuleerd = false;
    let opnieuw: ReturnType<typeof setTimeout> | undefined;
    const stuur = () =>
      schrijf(`spellen/${code}/staat`, staat)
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
  }, [code, staat]);
  return verstuurd;
}
