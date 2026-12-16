// De verrassingskaarten van Tournee. Elke kaart is een los object, zodat er
// later makkelijk kaarten bij kunnen. Welke kaart je trekt, wordt buiten de
// spelmotor geloot en staat in de actie (zie motor.ts).

export type VerrassingId = 'radiohit' | 'fooi' | 'gitaar' | 'royalty' | 'feest' | 'joker' | 'ruil';

export type Verrassing = { id: VerrassingId; titel: string; tekst: string };

export const VERRASSINGEN: Verrassing[] = [
  { id: 'radiohit', titel: 'Radiohit!', tekst: 'Jullie nummer staat op de radio. Iedereen krijgt 2 munten.' },
  { id: 'fooi', titel: 'Fooi van een fan', tekst: 'Een fan stopt je 5 munten toe.' },
  { id: 'gitaar', titel: 'Gitaar kapot', tekst: 'Een nieuwe snaar kost 4 munten.' },
  { id: 'royalty', titel: 'Royalty’s', tekst: 'Je krijgt 1 munt voor elke kaart in je tijdlijn.' },
  { id: 'feest', titel: 'Feestje!', tekst: 'Iedereen betaalt jou 1 munt (als ze er een hebben).' },
  { id: 'joker', titel: 'Backstagepas', tekst: 'Je krijgt een joker.' },
  { id: 'ruil', titel: 'Verkeerde tourbus', tekst: 'Ruil van plek met de leider (meeste gouden platen, dan munten).' },
];

export const zoekVerrassing = (id: string) => VERRASSINGEN.find((v) => v.id === id);
