import { describe, expect, it } from 'vitest';
import { speelAf, STANDAARD_SPELINSTELLINGEN, type Actie, type KaartInfo } from '../spel/motor';
import {
  gastSpelerId,
  koppelGasten,
  leesCode,
  leesGasten,
  leesStaat,
  leesVerzoeken,
  maakSpelcode,
  nieuweGasten,
  openVerzoeken,
  publiekeStaat,
  toonCode,
  type Extra,
  type Verzoek,
} from './protocol';
import { verwerkBericht, zetOp } from './db';

const kaart = (jaar: number, nr: string): KaartInfo => ({
  sleutel: `set1:${nr}`,
  jaar,
  titel: `Titel${nr}`,
  artiest: `Artiest${nr}`,
});

// Het geheime nummer van deze beurt: unieke teksten, zodat we kunnen zoeken.
const GEHEIM: KaartInfo = { sleutel: 'set1:777', jaar: 1977, titel: 'Geheimetitel', artiest: 'Geheimeartiest' };

const start: Actie = {
  type: 'start',
  setIds: ['set1'],
  instellingen: { ...STANDAARD_SPELINSTELLINGEN, startJokers: 1 },
  spelers: [
    { id: 'a', naam: 'Anna', startkaart: kaart(1985, '001') },
    { id: 'b', naam: 'Bram', startkaart: kaart(2005, '002') },
  ],
};

const extra: Extra = { hints: [], hintKeuze: [], koppelingen: {}, afgehandeld: {} };

describe('publieke spelstand', () => {
  it('verstuurt vóór het onthullen niets over het nummer', () => {
    const t = speelAf([start, { type: 'trek', kaart: GEHEIM, startMs: 41000 }, { type: 'steel', spelerId: 'b', plek: 0 }])!;
    // Bram heeft nog geen munt, dus stelen wordt geweigerd; maakt voor deze test niet uit.
    const json = JSON.stringify(publiekeStaat(t, extra));
    expect(t.fase).toBe('luisteren');
    expect(json).not.toContain('Geheimetitel');
    expect(json).not.toContain('Geheimeartiest');
    expect(json).not.toContain('1977');
    expect(json).not.toContain('777');
    expect(json).not.toContain('41000');
    expect(json).not.toContain('sleutel');
    expect(json).not.toContain('set1');
  });

  it('verstuurt een gekozen hint, maar niet de kaart zelf', () => {
    const t = speelAf([start, { type: 'trek', kaart: GEHEIM, startMs: 0 }, { type: 'joker', hintId: 'eersteLetterTitel' }])!;
    const p = publiekeStaat(t, { ...extra, hints: [{ naam: 'Eerste letter titel', woorden: ['G'], voorlezen: 'De titel begint met G' }] });
    expect(p.hints).toHaveLength(1);
    expect(JSON.stringify(p)).not.toContain('Geheimetitel');
  });

  it('toont na het onthullen jaar, titel en artiest', () => {
    const t = speelAf([start, { type: 'trek', kaart: GEHEIM, startMs: 0 }, { type: 'onthul', plek: 0 }])!;
    const p = publiekeStaat(t, extra);
    expect(p.onthuld?.kaart).toEqual({ jaar: 1977, titel: 'Geheimetitel', artiest: 'Geheimeartiest' });
    expect(p.onthuld?.uitslag.goed).toBe(true);
    expect(JSON.stringify(p)).not.toContain('sleutel');
  });

  it('verstuurt bij een nieuwe beurt het vorige nummer niet meer los', () => {
    const t = speelAf([start, { type: 'trek', kaart: GEHEIM, startMs: 0 }, { type: 'onthul', plek: 1 }, { type: 'volgende' }])!;
    const p = publiekeStaat(t, extra);
    expect(p.fase).toBe('trekken');
    expect(p.onthuld).toBeNull();
    // Anna legde fout: de kaart is weg en staat nergens meer.
    expect(JSON.stringify(p)).not.toContain('Geheimetitel');
  });

  it('komt heel terug uit de database (lege lijsten vallen weg)', () => {
    const t = speelAf([start])!;
    const p = publiekeStaat(t, extra);
    const zoalsFirebase = JSON.parse(JSON.stringify(p), (_, v) => (Array.isArray(v) && v.length === 0 ? undefined : v));
    const terug = leesStaat(zoalsFirebase)!;
    expect(terug.stelers).toEqual([]);
    expect(terug.hints).toEqual([]);
    expect(terug.spelers[0].tijdlijn).toHaveLength(1);
    expect(leesStaat({ schema: 99 })).toBeNull();
  });
});

describe('spelcode', () => {
  it('is 12 tekens zonder tekens die op elkaar lijken', () => {
    for (let i = 0; i < 50; i++) {
      const c = maakSpelcode();
      expect(c).toMatch(/^[A-HJKMNP-Z2-9]{12}$/);
    }
    expect(new Set(Array.from({ length: 50 }, maakSpelcode)).size).toBe(50);
  });
  it('leest getypte, geplakte en gescande codes', () => {
    expect(toonCode('ABCDEFGHJKMN')).toBe('ABCD-EFGH-JKMN');
    expect(leesCode('abcd-efgh-jkmn')).toBe('ABCDEFGHJKMN');
    expect(leesCode(' ABCD EFGH JKMN ')).toBe('ABCDEFGHJKMN');
    expect(leesCode('https://x.github.io/mikedrop/#/mee/ABCDEFGHJKMN')).toBe('ABCDEFGHJKMN');
    expect(leesCode('https://x.github.io/mikedrop/#/tafel/ABCDEFGHJKMN')).toBe('ABCDEFGHJKMN');
    expect(leesCode('ABCD-EFGH-JKM0')).toBeNull();
    expect(leesCode('ABC')).toBeNull();
  });
});

describe('gasten en verzoeken', () => {
  const t = speelAf([start, { type: 'voegSpelerToe', speler: { id: gastSpelerId('uidSanne'), naam: 'Sanne', startkaart: kaart(1990, '003') } }])!;

  it('controleert wat gasten schrijven', () => {
    const gasten = leesGasten({
      u1: { naam: ' Anna ', claim: 'a', sinds: 5 },
      u2: { naam: '', sinds: 1 },
      u3: { naam: 'x'.repeat(31), sinds: 1 },
      u4: 'onzin',
    });
    expect(gasten).toEqual([{ uid: 'u1', naam: 'Anna', claim: 'a', team: undefined, sinds: 5 }]);
    const v = leesVerzoeken({ u1: { id: 'v1', soort: 'buzz', beurt: 0, tijd: 3 }, u2: { id: 'v2', soort: 'hack', beurt: 0 } });
    expect(v.map((x) => x.uid)).toEqual(['u1']);
  });

  it('koppelt gasten aan spelers; bij dubbel telt de laatste', () => {
    const gasten = leesGasten({
      u1: { naam: 'Anna', claim: 'a', sinds: 1 },
      u2: { naam: 'Anna 2', claim: 'a', sinds: 2 },
      uidSanne: { naam: 'Sanne', sinds: 3 },
      u4: { naam: 'Piet', sinds: 4 },
      u5: { naam: 'Nep', claim: 'bestaatniet', sinds: 5 },
    });
    const k = koppelGasten(t, gasten);
    expect(k).toEqual({ u2: { spelerId: 'a' }, uidSanne: { spelerId: gastSpelerId('uidSanne') } });
    expect(nieuweGasten(gasten, k).map((g) => g.naam)).toEqual(['Piet']);
  });

  it('koppelt bij teams aan het teamlid', () => {
    const teams = speelAf([
      {
        type: 'start',
        setIds: ['set1'],
        modus: 'teams',
        instellingen: {},
        spelers: [
          { id: 't1', naam: 'Keet', kleur: 'roze', startkaart: kaart(1980, '1'), leden: [{ id: 'l1', naam: 'Lisa' }] },
          { id: 't2', naam: 'Herrie', kleur: 'cyaan', startkaart: kaart(1990, '2'), leden: [{ id: 'l2', naam: 'Tom' }] },
        ],
      },
    ])!;
    expect(koppelGasten(teams, leesGasten({ u: { naam: 'Tom', claim: 'l2', sinds: 1 } }))).toEqual({
      u: { spelerId: 't2', lidId: 'l2' },
    });
  });

  it('geeft alleen geldige verzoeken van deze beurt, buzzers op volgorde van drukken', () => {
    const k = { ua: { spelerId: 'a' }, ub: { spelerId: 'b' }, us: { spelerId: gastSpelerId('uidSanne') } };
    const lu = speelAf([
      ...[start, { type: 'voegSpelerToe', speler: { id: gastSpelerId('uidSanne'), naam: 'Sanne', startkaart: kaart(1990, '003') } } as Actie],
      { type: 'trek', kaart: GEHEIM, startMs: 0 },
    ])!;
    const p = publiekeStaat(lu, { ...extra, koppelingen: k });
    const v = (uid: string, id: string, tijd: number, beurt = 0): Verzoek => ({
      uid,
      id,
      soort: 'buzz',
      beurt,
      tijd,
      artiest: 'Iemand',
      titel: 'Iets',
    });
    const open = openVerzoeken(p, [v('us', 's1', 20), v('ub', 'b1', 10), v('ua', 'a1', 5), v('ux', 'x1', 1), v('ub', 'oud', 1, 7)], k, {});
    // Anna is aan de beurt (mag niet buzzen), ux is geen speler, "oud" hoort bij een andere beurt.
    expect(open.map((o) => o.id)).toEqual(['b1', 's1']);
    expect(openVerzoeken(p, [v('ub', 'b1', 10)], k, { ub: 'b1' })).toEqual([]);
    // Zonder getypt antwoord telt de buzzer niet; wie al drukte, kan niet nog eens.
    expect(openVerzoeken(p, [{ ...v('ub', 'b2', 10), titel: undefined }], k, {})).toEqual([]);
    const metBuzz = publiekeStaat(lu, { ...extra, koppelingen: k, buzzers: ['b'] });
    expect(openVerzoeken(metBuzz, [v('ub', 'b3', 10)], k, {})).toEqual([]);
    // Na het onthullen staat het antwoord op het scherm: dan geen buzzer meer.
    const onthuld = speelAf([...[start], { type: 'trek', kaart: GEHEIM, startMs: 0 }, { type: 'onthul', plek: 0 }])!;
    expect(openVerzoeken(publiekeStaat(onthuld, { ...extra, koppelingen: k }), [v('ub', 'b4', 10)], k, {})).toEqual([]);
  });

  it('laat de speler aan de beurt (en alleen die) zijn beurt spelen', () => {
    const k = { ua: { spelerId: 'a' }, ub: { spelerId: 'b' } };
    const v = (uid: string, soort: Verzoek['soort'], extra2: Partial<Verzoek> = {}): Verzoek => ({
      uid,
      id: `${uid}-${soort}`,
      soort,
      beurt: 0,
      tijd: 1,
      ...extra2,
    });
    const ids = (t: ReturnType<typeof speelAf>, vs: Verzoek[], live: Partial<Extra> = {}) =>
      openVerzoeken(publiekeStaat(t!, { ...extra, koppelingen: k, ...live }), vs, k, {}).map((o) => o.id);

    const trekken = speelAf([start]);
    expect(ids(trekken, [v('ua', 'trek'), v('ub', 'trek')])).toEqual(['ua-trek']);

    const luisteren = speelAf([start, { type: 'trek', kaart: GEHEIM, startMs: 0 }]);
    expect(ids(luisteren, [v('ua', 'plek', { plek: 1 }), v('ub', 'plek', { plek: 0 })])).toEqual(['ua-plek']);
    expect(ids(luisteren, [v('ua', 'onthul', { plek: 5 })])).toEqual([]); // plek bestaat niet
    expect(ids(luisteren, [v('ua', 'muziek', { waarde: 'plus10' })])).toEqual(['ua-muziek']);
    expect(ids(luisteren, [v('ua', 'muziek', { waarde: 'goed' })])).toEqual([]);
    expect(ids(luisteren, [v('ua', 'antwoord', { waarde: 'goed' })])).toEqual([]); // nog niet onthuld
    // Mikester! op de plek die de speler al koos: niet toegestaan.
    const metMunt = speelAf([
      start,
      { type: 'trek', kaart: kaart(1970, '010'), startMs: 0 },
      { type: 'onthul', plek: 0 },
      { type: 'antwoord', uitkomst: 'goed' },
      { type: 'volgende' },
      { type: 'trek', kaart: GEHEIM, startMs: 0 },
    ]);
    // Nu is Bram aan de beurt, Anna heeft een munt.
    const kb = (vs: Verzoek[], plek: number | null) =>
      openVerzoeken(publiekeStaat(metMunt!, { ...extra, koppelingen: k, plek }), vs.map((x) => ({ ...x, beurt: 1 })), k, {}).map(
        (o) => o.id,
      );
    expect(kb([v('ua', 'steel', { plek: 0 })], 0)).toEqual([]);
    expect(kb([v('ua', 'steel', { plek: 1 })], 0)).toEqual(['ua-steel']);

    // Anna legt 1977 ná 1985: fout.
    const onthuld = speelAf([start, { type: 'trek', kaart: GEHEIM, startMs: 0 }, { type: 'onthul', plek: 1 }]);
    expect(ids(onthuld, [v('ua', 'volgende')])).toEqual([]); // eerst het antwoord
    expect(ids(onthuld, [v('ua', 'antwoord', { waarde: 'mikedrop' })])).toEqual([]); // lag fout
    expect(ids(onthuld, [v('ua', 'antwoord', { waarde: 'fout' }), v('ub', 'antwoord', { waarde: 'goed' })])).toEqual([
      'ua-antwoord',
    ]);
    const beantwoord = speelAf([
      start,
      { type: 'trek', kaart: GEHEIM, startMs: 0 },
      { type: 'onthul', plek: 0 },
      { type: 'antwoord', uitkomst: 'fout' },
    ]);
    expect(ids(beantwoord, [v('ua', 'volgende'), v('ub', 'volgende')])).toEqual(['ua-volgende']);
  });

  it('stuurt de plek, de muziek en de buzzers mee, maar nooit getypte antwoorden', () => {
    const lu = speelAf([start, { type: 'trek', kaart: GEHEIM, startMs: 0 }])!;
    const p = publiekeStaat(lu, { ...extra, plek: 1, speelt: true, buzzers: ['b'] });
    expect(p.plek).toBe(1);
    expect(p.speelt).toBe(true);
    expect(p.buzzers).toEqual(['b']);
    const terug = leesStaat(JSON.parse(JSON.stringify(p)))!;
    expect(terug.plek).toBe(1);
    expect(terug.buzzers).toEqual(['b']);
    // Na "Volgende" hoort de plek er niet meer bij.
    const trekken = speelAf([start])!;
    expect(publiekeStaat(trekken, { ...extra, plek: 1 }).plek).toBeNull();
  });

  it('leest getypte antwoorden en weigert onbekende waarden', () => {
    const v = leesVerzoeken({
      u1: { id: 'v1', soort: 'buzz', beurt: 0, artiest: 'Queen', titel: 'Bohemian Rhapsody', tijd: 3 },
      u2: { id: 'v2', soort: 'antwoord', beurt: 0, waarde: 'hack', tijd: 3 },
    });
    expect(v[0]).toMatchObject({ artiest: 'Queen', titel: 'Bohemian Rhapsody' });
    expect(v[1].waarde).toBeUndefined();
  });

  it('weigert een joker voor een hint die er niet is', () => {
    const lu = speelAf([start, { type: 'trek', kaart: GEHEIM, startMs: 0 }])!;
    const p = publiekeStaat(lu, { ...extra, hintKeuze: [{ id: 'eersteLetterTitel', naam: 'x', beschrijving: 'y' }] });
    const k = { ua: { spelerId: 'a' } };
    const j = (hint: string): Verzoek => ({ uid: 'ua', id: hint, soort: 'joker', beurt: 0, tijd: 1, hint });
    expect(openVerzoeken(p, [j('eersteLetterTitel')], k, {})).toHaveLength(1);
    expect(openVerzoeken(p, [j('bestaatniet')], k, {})).toHaveLength(0);
  });
});

describe('live volgen', () => {
  it('verwerkt put en patch zoals Firebase ze stuurt', () => {
    let boom = verwerkBericht(null, 'put', { path: '/', data: { host: 'h', staat: { beurt: 0 } } });
    boom = verwerkBericht(boom, 'put', { path: '/gasten/u1', data: { naam: 'Anna' } });
    boom = verwerkBericht(boom, 'patch', { path: '/staat', data: { beurt: 1, fase: 'luisteren' } });
    expect(boom).toEqual({ host: 'h', staat: { beurt: 1, fase: 'luisteren' }, gasten: { u1: { naam: 'Anna' } } });
    boom = verwerkBericht(boom, 'put', { path: '/gasten/u1', data: null });
    expect(boom).toEqual({ host: 'h', staat: { beurt: 1, fase: 'luisteren' } });
    expect(zetOp(boom, [], null)).toBeNull();
  });
});

describe('eerst leggen, dan Mikester! (online)', () => {
  const k = { ua: { spelerId: 'a' }, ub: { spelerId: 'b' } };
  const v = (uid: string, soort: Verzoek['soort'], extra2: Partial<Verzoek> = {}): Verzoek => ({
    uid,
    id: `${uid}-${soort}-${extra2.plek ?? ''}`,
    soort,
    beurt: 1,
    tijd: 1,
    ...extra2,
  });
  // Anna (a) verdient een munt; daarna is Bram (b, tijdlijn [2005]) aan de beurt.
  const basis: Actie[] = [
    { ...start, eerstLeggen: true } as Actie,
    { type: 'trek', kaart: kaart(1970, '010'), startMs: 0 },
    { type: 'onthul', plek: 0 },
    { type: 'antwoord', uitkomst: 'goed' },
    { type: 'volgende' },
    { type: 'trek', kaart: GEHEIM, startMs: 0 },
  ];
  const ids = (acties: Actie[], vs: Verzoek[]) => {
    const t = speelAf(acties)!;
    return openVerzoeken(publiekeStaat(t, { ...extra, koppelingen: k, plek: 0 }), vs, k, {}).map((o) => o.id);
  };

  it('stelen pas na het neerleggen, en de gelegde plek gaat mee', () => {
    const voor = publiekeStaat(speelAf(basis)!, { ...extra, plek: 0 });
    expect(voor.regels.eerstLeggen).toBe(true);
    expect(voor.plek).toBeNull(); // de live-keuze telt niet meer, alleen wat gelegd is
    expect(ids(basis, [v('ua', 'steel', { plek: 1 })])).toEqual([]);
    const gelegd = [...basis, { type: 'leg', plek: 0 } as Actie];
    expect(publiekeStaat(speelAf(gelegd)!, extra).plek).toBe(0);
    expect(ids(gelegd, [v('ua', 'steel', { plek: 1 })])).toEqual(['ua-steel-1']);
    expect(ids(gelegd, [v('ua', 'steel', { plek: 0 })])).toEqual([]);
  });

  it('één keer leggen, en onthullen op de gelegde plek', () => {
    expect(ids(basis, [v('ub', 'plek', { plek: 1 })])).toEqual(['ub-plek-1']);
    const gelegd = [...basis, { type: 'leg', plek: 1 } as Actie];
    expect(ids(gelegd, [v('ub', 'plek', { plek: 0 })])).toEqual([]);
    expect(ids(gelegd, [v('ub', 'onthul', { plek: 0 })])).toEqual([]);
    expect(ids(gelegd, [v('ub', 'onthul', { plek: 1 })])).toEqual(['ub-onthul-1']);
  });
});
