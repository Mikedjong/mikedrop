import { describe, expect, it } from 'vitest';
import { leesKaartcode, maakKaartcode } from './kaartcode';

describe('kaartcode', () => {
  it('maakt en leest de code', () => {
    expect(maakKaartcode('nlvolk', '042')).toBe('MK:nlvolk:042');
    expect(leesKaartcode('MK:nlvolk:042')).toEqual({ setId: 'nlvolk', kaartId: '042' });
    expect(leesKaartcode('  mk:nlvolk:042\n')).toEqual({ setId: 'nlvolk', kaartId: '042' });
  });

  it('weigert andere QR-codes', () => {
    for (const tekst of ['https://open.spotify.com/track/abc', 'MK:nlvolk', 'MK::042', 'MK:a:b:c', 'MH:nlvolk:042', '']) {
      expect(leesKaartcode(tekst)).toBeNull();
    }
  });
});
