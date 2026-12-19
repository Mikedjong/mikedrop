// De host (Mike) zet zijn spel online: de spelstand gaat (zonder spoilers) naar
// Firebase, en de acties van de gasten (hun beurt, buzzer, Mikester!, joker) komen
// terug. De host voert geldige acties meteen uit.
// Lukt de verbinding niet, dan gaat het spel gewoon door op de telefoon van de host.
import { useMemo } from 'react';
import { HINTS, zoekHint } from '../spel/hints';
import type { Toestand } from '../spel/motor';
import type { Instellingen } from '../spel/spelOpslag';
import {
  koppelGasten,
  leesVerzoeken,
  nieuweGasten,
  publiekeStaat,
  teBehandelen,
  type PubliekeHint,
  type PubliekeStaat,
  type Verzoek,
} from './protocol';
import { KAMER_SPEL, stopKamer, useKamer, useVerstuur, type KamerOpslag } from './useKamer';

/** Een getypt antwoord voor de open ronde. Blijft op de telefoon van de host. */
export type Gok = { uid: string; spelerId: string; beurt: number; artiest: string; titel: string; tijd: number };

type HostOpslag = KamerOpslag & { gokken: Gok[] };
const LEEG = { gokken: [] as Gok[] };

/** Haalt het online spel weg (bij een nieuw spel). */
export const stopOnline = () => stopKamer(KAMER_SPEL);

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
  const kamer = useKamer<HostOpslag>(KAMER_SPEL, LEEG);
  const { host, code, gasten, wijzig: wijzigHost } = kamer;
  const verzoeken = useMemo(() => leesVerzoeken(kamer.verzoeken), [kamer.verzoeken]);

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

  const verstuurd = useVerstuur(code, publiek);

  async function start() {
    if (!t) return;
    await kamer.start(publiekeStaat(t, { ...extraVan(t, instellingen), koppelingen: {}, afgehandeld: {} }));
  }

  // Alles wat nog behandeld moet worden (ook ongeldige verzoeken: die worden afgehandeld zonder iets te doen).
  const open: OpenVerzoek[] = publiek && host ? teBehandelen(publiek, verzoeken, koppelingen, host.afgehandeld) : [];
  const nieuw = host ? nieuweGasten(gasten, koppelingen).filter((g) => !host.afgewezen.includes(g.uid)) : [];

  return {
    beschikbaar: kamer.beschikbaar,
    code,
    verbinding: kamer.verbinding,
    verstuurd,
    fout: kamer.fout,
    bezig: kamer.bezig,
    gasten,
    koppelingen,
    publiek,
    open,
    gokken,
    nieuw,
    start,
    stop: kamer.stop,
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
