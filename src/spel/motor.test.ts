import { describe, expect, it } from 'vitest';
import {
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
    expect(fout.uitslag).toEqual({ goed: false, plek: 0, juistePlek: 1 });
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
