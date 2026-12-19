import { describe, expect, it } from 'vitest';
import { tvMaat } from './tvMaat';

describe('tvMaat', () => {
  it('geeft op 720p en 1080p hetzelfde ontwerpvlak', () => {
    expect(tvMaat(1280, 720)).toEqual({ schaal: 1, breedte: 1280, hoogte: 720 });
    expect(tvMaat(1920, 1080)).toEqual({ schaal: 1.5, breedte: 1280, hoogte: 720 });
    expect(tvMaat(960, 540)).toEqual({ schaal: 0.75, breedte: 1280, hoogte: 720 });
  });

  it('vult het venster als de verhouding anders is', () => {
    const m = tvMaat(1920, 960)!;
    expect(m.hoogte).toBeCloseTo(720);
    expect(m.breedte).toBeCloseTo(1440);
  });

  it('doet niets op een telefoon of een staand scherm', () => {
    expect(tvMaat(390, 844)).toBeNull();
    expect(tvMaat(844, 390)).toBeNull();
    expect(tvMaat(1024, 1366)).toBeNull();
  });
});
