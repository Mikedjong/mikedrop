import { describe, expect, it } from 'vitest';
import { antwoordKlopt, artiestKlopt, normaliseer, titelKlopt } from './vergelijk';

describe('normaliseer', () => {
  it('haalt hoofdletters, accenten, leestekens en "The" weg', () => {
    expect(normaliseer('The Beatles')).toBe('beatles');
    expect(normaliseer('Beyoncé')).toBe('beyonce');
    expect(normaliseer("Don't Stop Me Now!")).toBe('don t stop me now');
    expect(normaliseer('Hello (Radio Edit)')).toBe('hello');
  });
});

describe('artiestKlopt', () => {
  it('accepteert kleine verschillen', () => {
    expect(artiestKlopt('beatles', 'The Beatles')).toBe(true);
    expect(artiestKlopt('Andre Hazes', 'André Hazes')).toBe(true);
    expect(artiestKlopt('doemaar', 'Doe Maar')).toBe(true);
    expect(artiestKlopt('Qeen', 'Queen')).toBe(false); // te kort voor een tikfout
    expect(artiestKlopt('Michael Jakson', 'Michael Jackson')).toBe(true);
  });

  it('één van meerdere artiesten is genoeg', () => {
    expect(artiestKlopt('David Bowie', 'Queen & David Bowie')).toBe(true);
    expect(artiestKlopt('queen', 'Queen, David Bowie')).toBe(true);
    expect(artiestKlopt('Ed Sheeran', 'Justin Bieber feat. Ed Sheeran')).toBe(true);
  });

  it('weigert een andere artiest', () => {
    expect(artiestKlopt('ABBA', 'Queen')).toBe(false);
    expect(artiestKlopt('U2', 'UB40')).toBe(false);
    expect(artiestKlopt('', 'Queen')).toBe(false);
  });
});

describe('titelKlopt', () => {
  it('accepteert kleine verschillen', () => {
    expect(titelKlopt('bohemian rapsody', 'Bohemian Rhapsody')).toBe(true);
    expect(titelKlopt('dont stop me now', "Don't Stop Me Now")).toBe(true);
    expect(titelKlopt('Hello', 'Hello - Radio Edit')).toBe(true);
  });

  it('weigert een half of ander antwoord', () => {
    expect(titelKlopt('Bohemian', 'Bohemian Rhapsody')).toBe(false);
    expect(titelKlopt('We Will Rock You', 'We Are the Champions')).toBe(false);
  });
});

describe('antwoordKlopt', () => {
  it('artiest én titel moeten kloppen', () => {
    const kaart = { artiest: 'Queen', titel: 'Bohemian Rhapsody' };
    expect(antwoordKlopt({ artiest: 'queen', titel: 'bohemian rhapsodie' }, kaart)).toBe(true);
    expect(antwoordKlopt({ artiest: 'queen', titel: 'radio gaga' }, kaart)).toBe(false);
    expect(antwoordKlopt({ artiest: 'abba', titel: 'bohemian rhapsody' }, kaart)).toBe(false);
  });
});
