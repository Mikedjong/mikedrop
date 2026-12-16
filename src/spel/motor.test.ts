import { describe, expect, it } from 'vitest';
import {
  aanvoerderVan,
  juistePlek,
  laatsteActieTekst,
  ongedaan,
  pasToe,
  plekKlopt,
  speelAf,
  STANDAARD_SPELINSTELLINGEN,
  type Actie,
  type KaartInfo,
} from './motor';

const kaart = (jaar: number, nr = jaar): KaartInfo => ({
  sleutel: `s:${nr}`,
  jaar,
  titel: `Titel ${nr}`,
  artiest: `Artiest ${nr}`,
});

const start = (doelKaarten = 10): Actie => ({
  type: 'start',
  setIds: ['s'],
  instellingen: { ...STANDAARD_SPELINSTELLINGEN, doelKaarten },
  spelers: [
    { id: 'a', naam: 'Anna', startkaart: kaart(1980) },
    { id: 'b', naam: 'Bram', startkaart: kaart(2000) },
  ],
});

describe('plekKlopt', () => {
  const tijdlijn = [kaart(1970), kaart(1990)];
  it('controleert de plek tussen twee jaartallen', () => {
    expect(plekKlopt(tijdlijn, 0, 1960)).toBe(true);
    expect(plekKlopt(tijdlijn, 1, 1980)).toBe(true);
    expect(plekKlopt(tijdlijn, 2, 2000)).toBe(true);
    expect(plekKlopt(tijdlijn, 0, 1980)).toBe(false);
    expect(plekKlopt(tijdlijn, 2, 1980)).toBe(false);
  });
  it('gelijk jaartal telt als goed, aan beide kanten', () => {
    expect(plekKlopt(tijdlijn, 0, 1970)).toBe(true);
    expect(plekKlopt(tijdlijn, 1, 1970)).toBe(true);
    expect(plekKlopt(tijdlijn, 1, 1990)).toBe(true);
    expect(plekKlopt(tijdlijn, 2, 1990)).toBe(true);
  });
  it('weigert plekken buiten de tijdlijn', () => {
    expect(plekKlopt(tijdlijn, -1, 1960)).toBe(false);
    expect(plekKlopt(tijdlijn, 3, 2020)).toBe(false);
  });
  it('vindt de juiste plek', () => {
    expect(juistePlek(tijdlijn, 1960)).toBe(0);
    expect(juistePlek(tijdlijn, 1980)).toBe(1);
    expect(juistePlek(tijdlijn, 2020)).toBe(2);
  });
});

describe('spelverloop', () => {
  it('start met een open kaart per speler', () => {
    const t = speelAf([start()])!;
    expect(t.spelers.map((s) => s.tijdlijn.length)).toEqual([1, 1]);
    expect(t.gespeeld).toEqual(['s:1980', 's:2000']);
    expect(t.fase).toBe('trekken');
  });

  it('weigert een start met te weinig spelers', () => {
    const a = start() as Extract<Actie, { type: 'start' }>;
    expect(pasToe(null, { ...a, spelers: a.spelers.slice(0, 1) })).toBeNull();
  });

  it('goede plek: kaart in de tijdlijn; fout: kaart weg', () => {
    const goed = speelAf([start(), { type: 'trek', kaart: kaart(1990), startMs: 0 }, { type: 'onthul', plek: 1 }])!;
    expect(goed.uitslag?.goed).toBe(true);
    expect(goed.spelers[0].tijdlijn.map((k) => k.jaar)).toEqual([1980, 1990]);

    const fout = speelAf([start(), { type: 'trek', kaart: kaart(1990), startMs: 0 }, { type: 'onthul', plek: 0 }])!;
    expect(fout.uitslag).toMatchObject({ goed: false, plek: 0, juistePlek: 1, kaartNaar: null });
    expect(fout.spelers[0].tijdlijn.map((k) => k.jaar)).toEqual([1980]);
  });

  it('geeft de beurt door en begint weer bij de eerste speler', () => {
    const t = speelAf([
      start(),
      { type: 'trek', kaart: kaart(1990), startMs: 0 },
      { type: 'onthul', plek: 1 },
      { type: 'volgende' },
      { type: 'trek', kaart: kaart(2010), startMs: 0 },
      { type: 'onthul', plek: 1 },
      { type: 'volgende' },
    ])!;
    expect(t.beurt).toBe(0);
    expect(t.beurten).toBe(2);
    expect(t.spelers[1].tijdlijn.map((k) => k.jaar)).toEqual([2000, 2010]);
  });

  it('een kaart vervangen die niet afspeelt', () => {
    const t = speelAf([start(), { type: 'trek', kaart: kaart(1990), startMs: 0 }, { type: 'trek', kaart: kaart(1995), startMs: 0 }])!;
    expect(t.kaart?.jaar).toBe(1995);
    expect(t.gespeeld).toContain('s:1990');
  });

  it('negeert acties in de verkeerde fase', () => {
    const t = speelAf([start()])!;
    expect(pasToe(t, { type: 'onthul', plek: 0 })).toBe(t);
    expect(pasToe(t, { type: 'volgende' })).toBe(t);
  });
});

describe('winnaar', () => {
  it('wie als eerste het aantal kaarten haalt, wint meteen', () => {
    const t = speelAf([start(2), { type: 'trek', kaart: kaart(1990), startMs: 0 }, { type: 'onthul', plek: 1 }])!;
    expect(t.fase).toBe('afgelopen');
    expect(t.winnaar).toEqual({ spelerId: 'a', manier: 'kaarten' });
    expect(pasToe(t, { type: 'trek', kaart: kaart(1999), startMs: 0 })).toBe(t);
  });

  it('wint niet bij een foute plek', () => {
    const t = speelAf([start(2), { type: 'trek', kaart: kaart(1990), startMs: 0 }, { type: 'onthul', plek: 0 }])!;
    expect(t.winnaar).toBeNull();
  });
});

describe('spelers wijzigen tijdens het spel', () => {
  const nieuw = { id: 'c', naam: 'Cas', startkaart: kaart(1975) };

  it('voegt een speler toe met een eigen startkaart', () => {
    const t = speelAf([start(), { type: 'voegSpelerToe', speler: nieuw }])!;
    expect(t.spelers.map((s) => s.naam)).toEqual(['Anna', 'Bram', 'Cas']);
    expect(t.gespeeld).toContain('s:1975');
  });

  it('verwijdert een speler en houdt de beurt kloppend', () => {
    const basis = [start(), { type: 'voegSpelerToe', speler: nieuw } as Actie];
    // Anna (0) is aan de beurt; Bram weg → Anna blijft aan de beurt.
    expect(speelAf([...basis, { type: 'verwijderSpeler', spelerId: 'b' }])!.beurt).toBe(0);
    // Anna weg terwijl zij aan de beurt is en een kaart heeft → Bram is aan de beurt, kaart vervalt.
    const t = speelAf([
      ...basis,
      { type: 'trek', kaart: kaart(1990), startMs: 0 },
      { type: 'verwijderSpeler', spelerId: 'a' },
    ])!;
    expect(t.spelers[t.beurt].naam).toBe('Bram');
    expect(t.fase).toBe('trekken');
    expect(t.kaart).toBeNull();
  });

  it('houdt minstens twee spelers', () => {
    const t = speelAf([start()])!;
    expect(pasToe(t, { type: 'verwijderSpeler', spelerId: 'a' })).toBe(t);
  });
});

const t0 = (extra: Partial<typeof STANDAARD_SPELINSTELLINGEN> = {}, ...acties: Actie[]) => {
  const s = start() as Extract<Actie, { type: 'start' }>;
  return speelAf([{ ...s, instellingen: { ...s.instellingen, ...extra } }, ...acties])!;
};
const trek = (jaar: number): Actie => ({ type: 'trek', kaart: kaart(jaar), startMs: 0 });

describe('munten', () => {
  it('artiest + titel goed geeft een munt, fout geen straf', () => {
    const goed = t0({}, trek(1990), { type: 'onthul', plek: 0 }, { type: 'antwoord', uitkomst: 'goed' });
    expect(goed.spelers[0].munten).toBe(1);
    expect(goed.spelers[0].tijdlijn).toHaveLength(1); // jaartal fout: geen kaart, wel munt
    const fout = t0({}, trek(1990), { type: 'onthul', plek: 1 }, { type: 'antwoord', uitkomst: 'fout' });
    expect(fout.spelers[0].munten).toBe(0);
  });

  it('antwoord kan maar één keer per beurt', () => {
    const t = t0({}, trek(1990), { type: 'onthul', plek: 1 }, { type: 'antwoord', uitkomst: 'goed' });
    expect(pasToe(t, { type: 'antwoord', uitkomst: 'goed' })).toBe(t);
  });

  it('wint met munten', () => {
    const t = t0({ doelMunten: 1 }, trek(1990), { type: 'onthul', plek: 0 }, { type: 'antwoord', uitkomst: 'goed' });
    expect(t.winnaar).toEqual({ spelerId: 'a', manier: 'munten' });
  });
});

describe('Mike Drop', () => {
  it('geeft een munt én een joker, alleen bij een goede plek', () => {
    const t = t0({}, trek(1990), { type: 'onthul', plek: 1 }, { type: 'antwoord', uitkomst: 'mikedrop' });
    expect(t.spelers[0]).toMatchObject({ munten: 1, jokers: 1 });
    const fout = t0({}, trek(1990), { type: 'onthul', plek: 0 });
    expect(pasToe(fout, { type: 'antwoord', uitkomst: 'mikedrop' })).toBe(fout);
  });

  it('kan uit staan', () => {
    const t = t0({ mikeDrop: false }, trek(1990), { type: 'onthul', plek: 1 });
    expect(pasToe(t, { type: 'antwoord', uitkomst: 'mikedrop' })).toBe(t);
  });
});

describe('open ronde', () => {
  const basis = [trek(1990), { type: 'onthul', plek: 1 } as Actie, { type: 'antwoord', uitkomst: 'fout' } as Actie];

  it('goed = munt erbij, daarna is de ronde voorbij', () => {
    const t = t0({}, ...basis, { type: 'openRonde', spelerId: 'b', goed: true });
    expect(t.spelers[1].munten).toBe(1);
    expect(pasToe(t, { type: 'openRonde', spelerId: 'b', goed: true })).toBe(t);
  });

  it('fout = munt kwijt, maar nooit onder nul', () => {
    const t = t0({}, ...basis, { type: 'openRonde', spelerId: 'b', goed: false });
    expect(t.spelers[1].munten).toBe(0);
    expect(t.openRonde).toEqual([{ spelerId: 'b', goed: false }]);
  });

  it('alleen na een fout antwoord, niet voor de speler aan de beurt, en kan uit', () => {
    const goed = t0({}, trek(1990), { type: 'onthul', plek: 1 }, { type: 'antwoord', uitkomst: 'goed' });
    expect(pasToe(goed, { type: 'openRonde', spelerId: 'b', goed: true })).toBe(goed);
    const t = t0({}, ...basis);
    expect(pasToe(t, { type: 'openRonde', spelerId: 'a', goed: true })).toBe(t);
    const uit = t0({ openRonde: false }, ...basis);
    expect(pasToe(uit, { type: 'openRonde', spelerId: 'b', goed: true })).toBe(uit);
  });
});

describe('jokers', () => {
  it('kosten een joker en tonen een hint, alleen vóór het onthullen', () => {
    const t = t0({ startJokers: 2 }, trek(1990), { type: 'joker', hintId: 'puntjesTitel' });
    expect(t.spelers[0].jokers).toBe(1);
    expect(t.hints).toEqual(['puntjesTitel']);
    expect(pasToe(t, { type: 'joker', hintId: 'puntjesTitel' })).toBe(t); // dezelfde hint niet twee keer
    const na = pasToe(t, { type: 'onthul', plek: 1 })!;
    expect(pasToe(na, { type: 'joker', hintId: 'eersteLetterTitel' })).toBe(na);
  });

  it('zonder jokers of met "één joker per beurt"', () => {
    const geen = t0({}, trek(1990));
    expect(pasToe(geen, { type: 'joker', hintId: 'x' })).toBe(geen);
    const een = t0({ startJokers: 3, meerdereJokers: false }, trek(1990), { type: 'joker', hintId: 'x' });
    expect(pasToe(een, { type: 'joker', hintId: 'y' })).toBe(een);
  });

  it('hints verdwijnen bij de volgende beurt', () => {
    const t = t0({ startJokers: 1 }, trek(1990), { type: 'joker', hintId: 'x' }, { type: 'onthul', plek: 1 }, { type: 'volgende' });
    expect(t.hints).toEqual([]);
  });
});

describe('Mikester! (stelen)', () => {
  // Bram verdient eerst een munt in de open ronde; daarna is Anna weer aan de beurt (tijdlijn 1980).
  const metMunt = () => [
    trek(1950),
    { type: 'onthul', plek: 0 } as Actie,
    { type: 'antwoord', uitkomst: 'fout' } as Actie,
    { type: 'openRonde', spelerId: 'b', goed: true } as Actie,
    { type: 'volgende' } as Actie,
    trek(2010),
    { type: 'onthul', plek: 1 } as Actie,
    { type: 'volgende' } as Actie,
    trek(1990),
  ];
  // Anna: [1950, 1980]; kaart 1990 hoort ná 1980 (plek 2).

  it('speler fout, steler goed: de kaart gaat naar de steler', () => {
    const t = t0({}, ...metMunt(), { type: 'steel', spelerId: 'b', plek: 2 }, { type: 'onthul', plek: 0 });
    expect(t.uitslag).toMatchObject({ goed: false, kaartNaar: 'b' });
    expect(t.spelers[0].tijdlijn.map((k) => k.jaar)).toEqual([1950, 1980]);
    // Bram had [2000, 2010]; 1990 komt vooraan.
    expect(t.spelers[1].tijdlijn.map((k) => k.jaar)).toEqual([1990, 2000, 2010]);
    expect(t.spelers[1].munten).toBe(1);
  });

  it('steler fout: munt kwijt, speler houdt zijn kaart', () => {
    const t = t0({}, ...metMunt(), { type: 'steel', spelerId: 'b', plek: 0 }, { type: 'onthul', plek: 2 });
    expect(t.uitslag).toMatchObject({ goed: true, kaartNaar: 'a' });
    expect(t.spelers[1].munten).toBe(0);
  });

  it('niemand goed: de kaart is weg', () => {
    const t = t0({}, ...metMunt(), { type: 'steel', spelerId: 'b', plek: 1 }, { type: 'onthul', plek: 0 });
    expect(t.uitslag?.kaartNaar).toBeNull();
    expect(t.spelers[1].tijdlijn).toHaveLength(2);
  });

  it('vereist een munt, een andere plek en kan uit', () => {
    const zonderMunt = t0({}, trek(1990));
    expect(pasToe(zonderMunt, { type: 'steel', spelerId: 'b', plek: 0 })).toBe(zonderMunt);
    const t = t0({}, ...metMunt(), { type: 'steel', spelerId: 'b', plek: 2 });
    // De speler kan niet op de plek van de steler leggen.
    expect(pasToe(t, { type: 'onthul', plek: 2 })).toBe(t);
    // Niet stelen bij jezelf.
    expect(pasToe(t, { type: 'steel', spelerId: 'a', plek: 0 })).toBe(t);
    const uit = t0({ stelen: false }, ...metMunt());
    expect(pasToe(uit, { type: 'steel', spelerId: 'b', plek: 2 })).toBe(uit);
  });

  it('wie met een gestolen kaart het doel haalt, wint na de beurt', () => {
    const s = t0({ doelKaarten: 3 }, ...metMunt(), { type: 'steel', spelerId: 'b', plek: 2 }, { type: 'onthul', plek: 0 });
    expect(s.winnaar).toBeNull();
    expect(pasToe(s, { type: 'volgende' })?.winnaar).toEqual({ spelerId: 'b', manier: 'kaarten' });
  });

  it('de speler aan de beurt gaat voor als hij in dezelfde beurt ook een doel haalt', () => {
    const s = t0(
      { doelKaarten: 3, doelMunten: 2 },
      trek(1950),
      { type: 'onthul', plek: 0 },
      { type: 'antwoord', uitkomst: 'goed' }, // Anna 1 munt
      { type: 'volgende' },
      trek(2010),
      { type: 'onthul', plek: 1 },
      { type: 'antwoord', uitkomst: 'goed' }, // Bram 1 munt
      { type: 'volgende' },
      trek(1990),
      { type: 'steel', spelerId: 'b', plek: 2 },
      { type: 'onthul', plek: 0 }, // Bram steelt: 3 kaarten
      { type: 'antwoord', uitkomst: 'goed' }, // Anna 2 munten
    );
    expect(s.winnaar).toEqual({ spelerId: 'a', manier: 'munten' });
  });
});

describe('ongedaan maken', () => {
  it('haalt de laatste actie weg, maar nooit de start', () => {
    const acties: Actie[] = [start(), { type: 'trek', kaart: kaart(1990), startMs: 0 }, { type: 'onthul', plek: 0 }];
    const terug = ongedaan(acties);
    expect(speelAf(terug)!.fase).toBe('luisteren');
    expect(laatsteActieTekst(acties)).toBe('onthullen');
    expect(ongedaan([start()])).toHaveLength(1);
    expect(laatsteActieTekst([start()])).toBeNull();
  });

  it('"Volgende" met de nieuwe (en vervangen) kaart is één stap', () => {
    const acties: Actie[] = [
      start(),
      { type: 'trek', kaart: kaart(1990), startMs: 0 },
      { type: 'onthul', plek: 1 },
      { type: 'volgende' },
      { type: 'trek', kaart: kaart(2010), startMs: 0 },
      { type: 'trek', kaart: kaart(2011), startMs: 0 },
    ];
    expect(laatsteActieTekst(acties)).toBe('volgende beurt');
    const terug = speelAf(ongedaan(acties))!;
    expect(terug.fase).toBe('onthuld');
    expect(terug.beurt).toBe(0);
    // De eerste kaart van het spel ongedaan maken gaat terug naar "trekken".
    expect(speelAf(ongedaan(acties.slice(0, 2)))!.fase).toBe('trekken');
  });

  it('kan een gewonnen spel terugdraaien', () => {
    const acties: Actie[] = [start(2), { type: 'trek', kaart: kaart(1990), startMs: 0 }, { type: 'onthul', plek: 1 }];
    expect(speelAf(ongedaan(acties))!.winnaar).toBeNull();
  });
});

describe('teams', () => {
  const teamStart = (extra: Partial<Extract<Actie, { type: 'start' }>> = {}): Actie => ({
    type: 'start',
    modus: 'teams',
    setIds: ['s'],
    instellingen: { ...STANDAARD_SPELINSTELLINGEN, doelKaarten: 3, startJokers: 1 },
    spelers: [
      {
        id: 'k',
        naam: 'Keet',
        kleur: 'roze',
        startkaart: kaart(1980),
        leden: [
          { id: 'l', naam: 'Lisa' },
          { id: 'm', naam: 'Mo' },
        ],
      },
      { id: 'p', naam: 'Pret', kleur: 'cyaan', startkaart: kaart(2000), leden: [{ id: 'n', naam: 'Noor' }] },
    ],
    ...extra,
  });
  const beurt = (jaar: number, plek: number): Actie[] => [
    { type: 'trek', kaart: kaart(jaar), startMs: 0 },
    { type: 'onthul', plek },
    { type: 'volgende' },
  ];

  it('elk team heeft één gedeelde tijdlijn, munten en jokers', () => {
    const t = speelAf([teamStart()])!;
    expect(t.modus).toBe('teams');
    expect(t.spelers.map((s) => [s.naam, s.tijdlijn.length, s.munten, s.jokers])).toEqual([
      ['Keet', 1, 0, 1],
      ['Pret', 1, 0, 1],
    ]);
    expect(aanvoerderVan(t.spelers[0])?.naam).toBe('Lisa');
    expect(aanvoerderVan(speelAf([start()])!.spelers[0])).toBeNull();
  });

  it('de aanvoerder rouleert binnen het team', () => {
    const t = speelAf([teamStart(), ...beurt(1990, 1), ...beurt(1970, 0), ...beurt(1960, 2)])!;
    // Keet was twee keer aan de beurt (Lisa, dan Mo), Pret één keer (Noor). De laatste plek is fout, dus nog geen winnaar.
    expect(t.beurt).toBe(1);
    expect(aanvoerderVan(t.spelers[0])?.naam).toBe('Lisa');
    expect(aanvoerderVan(t.spelers[1])?.naam).toBe('Noor');
    const na1 = speelAf([teamStart(), ...beurt(1990, 1)])!;
    expect(aanvoerderVan(na1.spelers[0])?.naam).toBe('Mo');
  });

  it('munten, open ronde en stelen gaan per team; winnen ook', () => {
    let t = speelAf([
      teamStart(),
      { type: 'trek', kaart: kaart(1990), startMs: 0 },
      { type: 'onthul', plek: 1 },
      { type: 'antwoord', uitkomst: 'fout' },
      { type: 'openRonde', spelerId: 'p', goed: true },
    ])!;
    expect(t.spelers[1].munten).toBe(1);
    t = speelAf([
      teamStart(),
      { type: 'trek', kaart: kaart(1990), startMs: 0 },
      { type: 'onthul', plek: 1 },
      { type: 'antwoord', uitkomst: 'goed' },
      { type: 'volgende' },
      { type: 'trek', kaart: kaart(1950), startMs: 0 },
      { type: 'steel', spelerId: 'k', plek: 0 },
      { type: 'onthul', plek: 1 },
    ])!;
    expect(t.uitslag?.kaartNaar).toBe('k');
    expect(t.spelers[0].tijdlijn.map((k) => k.jaar)).toEqual([1950, 1980, 1990]);
    t = pasToe(t, { type: 'volgende' })!;
    expect(t.winnaar).toEqual({ spelerId: 'k', manier: 'kaarten' });
  });

  it('weigert een ongeldige teamindeling', () => {
    const [keet, pret] = (teamStart() as Extract<Actie, { type: 'start' }>).spelers;
    expect(speelAf([teamStart({ spelers: [keet] })])).toBeNull();
    expect(speelAf([teamStart({ spelers: [keet, { ...pret, leden: [] }] })])).toBeNull();
    expect(speelAf([teamStart({ spelers: [keet, { ...pret, leden: [{ id: 'l', naam: 'Dubbel' }] }] })])).toBeNull();
    const vijf = Array.from({ length: 5 }, (_, i) => ({ ...pret, id: `t${i}`, leden: [{ id: `x${i}`, naam: 'X' }] }));
    expect(speelAf([teamStart({ spelers: vijf })])).toBeNull();
  });

  it('leden toevoegen en verwijderen; teams zelf blijven', () => {
    let t = speelAf([teamStart()])!;
    t = pasToe(t, { type: 'voegLidToe', teamId: 'p', lid: { id: 'o', naam: 'Omar' } })!;
    expect(t.spelers[1].leden?.map((l) => l.naam)).toEqual(['Noor', 'Omar']);
    expect(pasToe(t, { type: 'voegLidToe', teamId: 'p', lid: { id: 'l', naam: 'Lisa 2' } })).toBe(t);
    // Laatste lid blijft, teams toevoegen/verwijderen kan niet.
    t = pasToe(t, { type: 'verwijderLid', teamId: 'p', lidId: 'n' })!;
    expect(pasToe(t, { type: 'verwijderLid', teamId: 'p', lidId: 'o' })).toBe(t);
    expect(pasToe(t, { type: 'verwijderSpeler', spelerId: 'p' })).toBe(t);
    expect(pasToe(t, { type: 'voegSpelerToe', speler: { id: 'z', naam: 'Z', startkaart: kaart(1999) } })).toBe(t);
  });

  it('wie na de verwijderde aanvoerder komt, neemt het over', () => {
    let t = speelAf([teamStart(), ...beurt(1990, 1)])!; // Keet: Mo is nu aanvoerder
    t = pasToe(t, { type: 'verwijderLid', teamId: 'k', lidId: 'l' })!;
    expect(aanvoerderVan(t.spelers[0])?.naam).toBe('Mo');
    t = pasToe(t, { type: 'verwijderLid', teamId: 'k', lidId: 'm' })!; // laatste lid: mag niet
    expect(t.spelers[0].leden).toHaveLength(1);
    const acties: Actie[] = [teamStart(), { type: 'verwijderLid', teamId: 'k', lidId: 'm' }];
    expect(laatsteActieTekst(acties)).toBe('Mo verwijderen');
  });
});

describe('eerst leggen, dan Mikester! (nieuwe spellen)', () => {
  // Zelfde opbouw als hierboven, maar met de nieuwe regel: Bram heeft een munt,
  // Anna is aan de beurt met [1950, 1980] en de kaart is 1990 (hoort op plek 2).
  const nieuw = (...acties: Actie[]) => {
    const s = start() as Extract<Actie, { type: 'start' }>;
    return speelAf([
      { ...s, eerstLeggen: true },
      trek(1950),
      { type: 'onthul', plek: 0 },
      { type: 'antwoord', uitkomst: 'fout' },
      { type: 'openRonde', spelerId: 'b', goed: true },
      { type: 'volgende' },
      trek(2010),
      { type: 'onthul', plek: 1 },
      { type: 'volgende' },
      trek(1990),
      ...acties,
    ])!;
  };

  it('stelen kan pas als de kaart ligt', () => {
    const t = nieuw();
    expect(t.gelegd).toBeNull();
    expect(pasToe(t, { type: 'steel', spelerId: 'b', plek: 2 })).toBe(t);
    const gelegd = nieuw({ type: 'leg', plek: 0 });
    expect(gelegd.gelegd).toBe(0);
    const gestolen = pasToe(gelegd, { type: 'steel', spelerId: 'b', plek: 2 })!;
    expect(gestolen.stelers).toEqual([{ spelerId: 'b', plek: 2 }]);
  });

  it('niet op de plek waar de kaart al ligt', () => {
    const t = nieuw({ type: 'leg', plek: 2 });
    expect(pasToe(t, { type: 'steel', spelerId: 'b', plek: 2 })).toBe(t);
  });

  it('gelegd is gelegd: niet nog eens leggen, en onthullen op die plek', () => {
    const t = nieuw({ type: 'leg', plek: 0 }, { type: 'steel', spelerId: 'b', plek: 2 });
    expect(pasToe(t, { type: 'leg', plek: 1 })).toBe(t);
    expect(pasToe(t, { type: 'onthul', plek: 1 })).toBe(t);
    const uit = pasToe(t, { type: 'onthul', plek: 0 })!;
    expect(uit.uitslag).toMatchObject({ goed: false, kaartNaar: 'b' });
  });

  it('zonder stelers mag je ook meteen onthullen', () => {
    const t = nieuw({ type: 'onthul', plek: 2 });
    expect(t.uitslag).toMatchObject({ goed: true, kaartNaar: 'a' });
  });

  it('volgende beurt: weer opnieuw leggen', () => {
    const t = nieuw({ type: 'leg', plek: 2 }, { type: 'onthul', plek: 2 }, { type: 'volgende' });
    expect(t.gelegd).toBeNull();
  });

  it('ongedaan maken van leggen', () => {
    const s = start() as Extract<Actie, { type: 'start' }>;
    const acties: Actie[] = [{ ...s, eerstLeggen: true }, trek(1990), { type: 'leg', plek: 1 }];
    expect(laatsteActieTekst(acties)).toBe('kaart neerleggen');
    expect(speelAf(ongedaan(acties))!.gelegd).toBeNull();
  });

  it('oude spellen (zonder de regel) houden de oude regel', () => {
    const t = t0({}, trek(1990));
    expect(pasToe(t, { type: 'leg', plek: 1 })).toBe(t);
  });
});
