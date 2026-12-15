import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSIE, type KaartSet } from './model';
import { trackNaarKaart, voegTracksToe, type SpotifyTrack } from './playlist';

const track = (id: string, name: string, artist: string, release = '1975-10-31', album = 'A Night at the Opera', album_type = 'album'): SpotifyTrack => ({
  id: id.padEnd(22, 'x'),
  name,
  type: 'track',
  artists: [{ name: artist }],
  album: { name: album, album_type, release_date: release, images: [{ url: 'https://i.scdn.co/image/groot' }, { url: 'https://i.scdn.co/image/midden' }] },
  external_ids: { isrc: 'GBUM71029604' },
});

const legeSet = (): KaartSet => ({
  schemaVersie: SCHEMA_VERSIE,
  id: 'test',
  naam: 'Test',
  categorie: 'Feest',
  volgendKaartNr: 1,
  kaarten: [],
  aangemaakt: '2026-12-15T00:00:00.000Z',
  gewijzigd: '2026-12-15T00:00:00.000Z',
});

describe('trackNaarKaart', () => {
  it('neemt jaar, schone titel en hoes over', () => {
    const k = trackNaarKaart(track('a', 'Bohemian Rhapsody - Remastered 2011', 'Queen'), '001');
    expect(k.jaar).toBe(1975);
    expect(k.schoneTitel).toBe('Bohemian Rhapsody');
    expect(k.schoneArtiest).toBe('Queen');
    expect(k.hoesUrl).toBe('https://i.scdn.co/image/midden');
    expect(k.verdacht).toBe(true); // "Remastered" in de titel
    expect(k.jaarGecontroleerd).toBe(false);
  });

  it('markeert een ontbrekend jaar als verdacht', () => {
    const k = trackNaarKaart(track('b', 'Song', 'Iemand', ''), '002');
    expect(k.jaar).toBe(0);
    expect(k.verdacht).toBe(true);
  });
});

describe('voegTracksToe', () => {
  it('nummert de kaarten en slaat dubbelen over', () => {
    const { set, toegevoegd, dubbel } = voegTracksToe(legeSet(), [
      track('a', 'Bohemian Rhapsody', 'Queen'),
      track('a', 'Bohemian Rhapsody', 'Queen'), // zelfde track-ID
      track('c', 'Bohemian Rhapsody - Remastered 2011', 'Queen'), // zelfde nummer, ander ID
      track('d', 'Under Pressure', 'Queen'),
    ]);
    expect(toegevoegd).toBe(2);
    expect(dubbel).toBe(2);
    expect(set.kaarten.map((k) => k.id)).toEqual(['001', '002']);
    expect(set.volgendKaartNr).toBe(3);
  });

  it('hergebruikt geen kaartnummers na verwijderen', () => {
    const eerst = voegTracksToe(legeSet(), [track('a', 'A', 'X'), track('b', 'B', 'X')]).set;
    const zonderLaatste = { ...eerst, kaarten: eerst.kaarten.slice(0, 1) };
    const daarna = voegTracksToe(zonderLaatste, [track('c', 'C', 'X')]).set;
    expect(daarna.kaarten.map((k) => k.id)).toEqual(['001', '003']);
  });
});
