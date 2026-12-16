import { describe, expect, it } from 'vitest';
import { afgelegdAantal, speelAf, STANDAARD_SPELINSTELLINGEN, type Actie, type KaartInfo } from './motor';
import { anderenInVolgorde, getoond, tafelVanPubliek, tafelVanToestand } from './tafel';
import { publiekeStaat, type Extra } from '../online/protocol';

const kaart = (jaar: number, nr: string): KaartInfo => ({ sleutel: `s:${nr}`, jaar, titel: `Titel${nr}`, artiest: `Artiest${nr}` });
const GEHEIM: KaartInfo = { sleutel: 's:777', jaar: 1977, titel: 'Geheimetitel', artiest: 'Geheimeartiest' };

const start: Actie = {
  type: 'start',
  setIds: ['s'],
  instellingen: { ...STANDAARD_SPELINSTELLINGEN },
  spelers: [
    { id: 'a', naam: 'Anna', startkaart: kaart(1985, '001') },
    { id: 'b', naam: 'Bram', startkaart: kaart(2005, '002') },
  ],
};
const trek: Actie = { type: 'trek', kaart: GEHEIM, startMs: 0 };
const extra: Extra = { hints: [], hintKeuze: [], koppelingen: {}, afgehandeld: {} };

describe('tafel', () => {
  it('toont vóór het onthullen niets over de kaart in het midden', () => {
    const t = speelAf([start, trek])!;
    const stand = tafelVanToestand(t, { stapel: 40, speelt: true });
    expect(JSON.stringify(stand)).not.toMatch(/Geheim|1977/);
    expect(stand.kaart).toBeNull();
    expect(stand.fase).toBe('luisteren');
    expect(stand.stapel).toBe(40);
  });

  it('na een goede plek gaat de kaart naar de speler aan de beurt', () => {
    const t = speelAf([start, trek, { type: 'onthul', plek: 0 }])!;
    const stand = tafelVanToestand(t, { stapel: 40, speelt: false });
    expect(stand.kaart).toEqual({ jaar: 1977, titel: 'Geheimetitel', artiest: 'Geheimeartiest' });
    expect(stand.goed).toBe(true);
    expect(stand.naar).toBe('a');
    expect(stand.afgelegd).toBe(0);
  });

  it('na een foute plek gaat de kaart naar de aflegstapel', () => {
    const t = speelAf([start, trek, { type: 'onthul', plek: 1 }])!;
    const stand = tafelVanToestand(t, { stapel: 40, speelt: false });
    expect(stand.goed).toBe(false);
    expect(stand.naar).toBeNull();
    expect(stand.afgelegd).toBe(1);
    expect(afgelegdAantal(t)).toBe(1);
  });

  it('telt de kaart pas mee als hij geland is', () => {
    const goed = tafelVanToestand(speelAf([start, trek, { type: 'onthul', plek: 0 }])!, { stapel: 0, speelt: false });
    const anna = goed.spelers[0];
    expect(getoond(goed, false).kaartenVan(anna)).toBe(1);
    expect(getoond(goed, false).tijdlijnVan(anna).map((k) => k.jaar)).toEqual([1985]);
    expect(getoond(goed, true).kaartenVan(anna)).toBe(2);
    expect(getoond(goed, true).tijdlijnVan(anna).map((k) => k.jaar)).toEqual([1977, 1985]);

    const fout = tafelVanToestand(speelAf([start, trek, { type: 'onthul', plek: 1 }])!, { stapel: 0, speelt: false });
    expect(getoond(fout, false).afgelegd).toBe(0);
    expect(getoond(fout, true).afgelegd).toBe(1);
  });

  it('de aflegstapel blijft staan in de volgende beurt', () => {
    const t = speelAf([start, trek, { type: 'onthul', plek: 1 }, { type: 'volgende' }])!;
    expect(afgelegdAantal(t)).toBe(1);
    const verder = speelAf([start, trek, { type: 'onthul', plek: 1 }, { type: 'volgende' }, { type: 'trek', kaart: kaart(1999, '003'), startMs: 0 }])!;
    expect(afgelegdAantal(verder)).toBe(1);
  });

  it('host en tafelscherm zien dezelfde tafel', () => {
    for (const acties of [[start, trek], [start, trek, { type: 'onthul', plek: 1 } as Actie]]) {
      const t = speelAf(acties)!;
      const p = publiekeStaat(t, { ...extra, speelt: true, stapel: 12 });
      expect(tafelVanPubliek(p)).toEqual(tafelVanToestand(t, { stapel: 12, speelt: true }));
    }
  });

  it('wie de stapel aan de beurt is zit onderaan; de rest in beurtvolgorde', () => {
    expect(anderenInVolgorde(['a', 'b', 'c', 'd'], 0)).toEqual(['b', 'c', 'd']);
    expect(anderenInVolgorde(['a', 'b', 'c', 'd'], 2)).toEqual(['d', 'a', 'b']);
    expect(anderenInVolgorde(['a'], 0)).toEqual([]);
  });
});
