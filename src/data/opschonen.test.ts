import { describe, expect, it } from 'vitest';
import { isVerdacht, maakSetId, normaliseer, nummerSleutel, schoneTitel } from './opschonen';

describe('schoneTitel', () => {
  it.each([
    ['Bohemian Rhapsody - Remastered 2011', 'Bohemian Rhapsody'],
    ["Don't Stop Me Now - 2011 Remaster", "Don't Stop Me Now"],
    ['Levitating (feat. DaBaby)', 'Levitating'],
    ['Blinding Lights - Radio Edit', 'Blinding Lights'],
    ['Song [Live] - Remastered', 'Song'],
    ["(I Can't Get No) Satisfaction - Mono Version", "(I Can't Get No) Satisfaction"],
    ['Danger Zone - From "Top Gun" Original Soundtrack', 'Danger Zone'],
    ['Cold Heart - PNAU Remix', 'Cold Heart'],
    ['Under Pressure (with David Bowie)', 'Under Pressure'],
  ])('%s → %s', (in_, uit) => {
    expect(schoneTitel(in_)).toBe(uit);
  });

  it.each(['Mr. Brightside', "Sweet Child O' Mine", 'Part 1 - Intro', 'Hey Jude (Naah Naah)'])(
    'laat %s ongemoeid',
    (titel) => {
      expect(schoneTitel(titel)).toBe(titel);
    },
  );
});

describe('isVerdacht', () => {
  it('herkent remasters, verzamelalbums en live', () => {
    expect(isVerdacht('Song - Remastered 2011')).toBe(true);
    expect(isVerdacht('Song', 'Greatest Hits')).toBe(true);
    expect(isVerdacht('Song', 'Live at Wembley')).toBe(true);
    expect(isVerdacht('Song', 'Album', 'compilation')).toBe(true);
  });

  it('laat gewone albums met rust', () => {
    expect(isVerdacht('Song', 'A Night at the Opera', 'album')).toBe(false);
    expect(isVerdacht('Delivery', 'Oliver')).toBe(false);
  });
});

describe('normaliseren en sleutels', () => {
  it('negeert accenten, hoofdletters en leestekens', () => {
    expect(normaliseer('Beyoncé')).toBe(normaliseer('beyonce'));
    expect(normaliseer('Simon & Garfunkel')).toBe('simonandgarfunkel');
  });

  it('ziet een remaster als hetzelfde nummer', () => {
    expect(nummerSleutel('Queen', 'Bohemian Rhapsody - Remastered 2011')).toBe(
      nummerSleutel('Queen', 'Bohemian Rhapsody'),
    );
  });
});

describe('maakSetId', () => {
  it('maakt een kort ID en voorkomt dubbelen', () => {
    expect(maakSetId('Volkszangers', [])).toBe('volkszangers');
    expect(maakSetId('Volkszangers', ['volkszangers'])).toBe('volkszanger2');
    expect(maakSetId('!!!', [])).toBe('set');
  });
});
