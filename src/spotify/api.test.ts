import { describe, expect, it } from 'vitest';
import { spotifyId } from './api';

const ID = '4u7EnebtmKWzUH433cf5Qv';

describe('spotifyId', () => {
  it('haalt het ID uit een gedeelde link', () => {
    expect(spotifyId(`https://open.spotify.com/track/${ID}?si=abc123`, 'track')).toBe(ID);
    expect(spotifyId(`https://open.spotify.com/intl-nl/track/${ID}`, 'track')).toBe(ID);
    expect(spotifyId(`https://open.spotify.com/playlist/${ID}?si=x`, 'playlist')).toBe(ID);
  });

  it('haalt het ID uit een Spotify-URI of los ID', () => {
    expect(spotifyId(`spotify:track:${ID}`, 'track')).toBe(ID);
    expect(spotifyId(`  ${ID} `, 'track')).toBe(ID);
  });

  it('weigert het verkeerde soort link of onzin', () => {
    expect(spotifyId(`https://open.spotify.com/playlist/${ID}`, 'track')).toBeNull();
    expect(spotifyId('hallo', 'playlist')).toBeNull();
  });
});
