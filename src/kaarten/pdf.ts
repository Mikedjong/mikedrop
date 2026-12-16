// De PDF met kaarten om te printen, en de testpagina voor de printcorrectie.
// Dit bestand (met pdf-lib, fontkit en de QR-maker) wordt pas geladen als je op
// "PDF maken" tikt: het is groot en voor het spelen niet nodig.
import fontkit from '@pdf-lib/fontkit';
import { degrees, PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';
import interBasis400 from '@fontsource/inter/files/inter-latin-400-normal.woff?url';
import interExtra400 from '@fontsource/inter/files/inter-latin-ext-400-normal.woff?url';
import interBasis700 from '@fontsource/inter/files/inter-latin-700-normal.woff?url';
import interExtra700 from '@fontsource/inter/files/inter-latin-ext-700-normal.woff?url';
import unboundedBasis from '@fontsource/unbounded/files/unbounded-latin-800-normal.woff?url';
import unboundedExtra from '@fontsource/unbounded/files/unbounded-latin-ext-800-normal.woff?url';
import type { Kaart, KaartSet } from '../data/model';
import { maakKaartcode } from './kaartcode';
import {
  A4,
  achtergrond,
  KAART,
  KOLOMMEN,
  MARGE_X,
  MARGE_Y,
  pasTekst,
  plekAchterkant,
  plekVoorkant,
  RIJEN,
  vellen,
  type Kleur,
  type Printcorrectie,
} from './pdfOpmaak';

const PT = 72 / 25.4; // punten per millimeter
const DONKER: Kleur = [0x0d / 255, 0x0b / 255, 0x1a / 255];
const GRIJS: Kleur = [0.45, 0.45, 0.45];
const SNIJLIJN: Kleur = [0.78, 0.78, 0.78];
const ROZE: Kleur = [1, 0x4f / 255, 0xb0 / 255];
const kleur = (k: Kleur) => rgb(k[0], k[1], k[2]);
const getal = (n: number) => String(n).replace('.', ',');
const MAX_LINIAAL = 10; // mm, zoals de grootste toegestane correctie

/**
 * Een lettertype in twee delen (basis-Latijn en uitgebreid Latijn, zoals de bestanden
 * van Fontsource). Per teken wordt het deel gekozen dat het teken heeft, zodat ook
 * "Dvořák" of "Łódź" goed op de kaart komt.
 */
class Letter {
  private tekens: Set<number>[];
  constructor(private delen: PDFFont[]) {
    this.tekens = delen.map((d) => new Set(d.getCharacterSet()));
  }

  /** Splitst een tekst in stukken per lettertypedeel. Onbekende tekens: zonder accent, anders "?". */
  stukken(tekst: string): { font: PDFFont; tekst: string }[] {
    const uit: { font: PDFFont; tekst: string }[] = [];
    for (const teken of tekst) {
      let t = teken;
      let deel = this.deelVoor(t);
      if (deel === -1) {
        t = t.normalize('NFD').replace(/\p{M}/gu, '');
        deel = this.deelVoor(t);
      }
      if (deel === -1) {
        t = '?';
        deel = 0;
      }
      const laatste = uit[uit.length - 1];
      if (laatste?.font === this.delen[deel]) laatste.tekst += t;
      else uit.push({ font: this.delen[deel], tekst: t });
    }
    return uit;
  }

  private deelVoor(t: string): number {
    if (!t) return -1;
    return this.tekens.findIndex((set) => [...t].every((c) => set.has(c.codePointAt(0)!)));
  }

  /** Breedte in mm. */
  breedte = (tekst: string, grootte: number): number =>
    this.stukken(tekst).reduce((som, s) => som + s.font.widthOfTextAtSize(s.tekst, grootte), 0) / PT;

  /** Tekent een tekst 90° gedraaid (van onder naar boven), beginnend bij (x, y). */
  tekenGedraaid(pagina: PDFPage, tekst: string, x: number, y: number, grootte: number, k: Kleur) {
    let onder = y;
    for (const s of this.stukken(tekst)) {
      pagina.drawText(s.tekst, { x: x * PT, y: (A4.hoog - onder) * PT, size: grootte, font: s.font, color: kleur(k), rotate: degrees(90) });
      onder -= s.font.widthOfTextAtSize(s.tekst, grootte) / PT;
    }
  }

  /** Tekent een tekst; x is het midden (of de linkerkant), y de basislijn, in mm vanaf boven. */
  teken(pagina: PDFPage, tekst: string, x: number, y: number, grootte: number, k: Kleur, uitlijnen: 'midden' | 'links' | 'rechts' = 'midden') {
    const breed = this.breedte(tekst, grootte);
    let links = uitlijnen === 'midden' ? x - breed / 2 : uitlijnen === 'rechts' ? x - breed : x;
    for (const s of this.stukken(tekst)) {
      pagina.drawText(s.tekst, { x: links * PT, y: (A4.hoog - y) * PT, size: grootte, font: s.font, color: kleur(k) });
      links += s.font.widthOfTextAtSize(s.tekst, grootte) / PT;
    }
  }
}

type Letters = { kop: Letter; vet: Letter; gewoon: Letter };

async function laadLetters(doc: PDFDocument): Promise<Letters> {
  doc.registerFontkit(fontkit);
  const laad = async (url: string) => {
    const antwoord = await fetch(url);
    if (!antwoord.ok) throw new Error('Het lettertype voor de kaarten kon niet worden geladen.');
    return doc.embedFont(await antwoord.arrayBuffer(), { subset: true });
  };
  const [kb, ke, vb, ve, gb, ge] = await Promise.all(
    [unboundedBasis, unboundedExtra, interBasis700, interExtra700, interBasis400, interExtra400].map(laad),
  );
  return { kop: new Letter([kb, ke]), vet: new Letter([vb, ve]), gewoon: new Letter([gb, ge]) };
}

function rechthoek(pagina: PDFPage, x: number, y: number, b: number, h: number, k: Kleur) {
  pagina.drawRectangle({ x: x * PT, y: (A4.hoog - y - h) * PT, width: b * PT, height: h * PT, color: kleur(k) });
}

function lijn(pagina: PDFPage, x1: number, y1: number, x2: number, y2: number, dikte: number, k: Kleur) {
  pagina.drawLine({
    start: { x: x1 * PT, y: (A4.hoog - y1) * PT },
    end: { x: x2 * PT, y: (A4.hoog - y2) * PT },
    thickness: dikte,
    color: kleur(k),
  });
}

/** QR-code als vectorvlakjes: haarscherp op elke printer. */
function tekenQr(pagina: PDFPage, tekst: string, x: number, y: number, maat: number) {
  const { modules } = QRCode.create(tekst, { errorCorrectionLevel: 'M' });
  const n = modules.size;
  const blok = maat / n;
  for (let rij = 0; rij < n; rij++) {
    let begin = -1;
    for (let kol = 0; kol <= n; kol++) {
      const donker = kol < n && modules.get(rij, kol);
      if (donker && begin === -1) begin = kol;
      if (!donker && begin !== -1) {
        // Iets overlap voorkomt witte haarlijntjes tussen de vlakjes.
        rechthoek(pagina, x + begin * blok, y + rij * blok, (kol - begin) * blok + 0.02, blok + 0.02, [0, 0, 0]);
        begin = -1;
      }
    }
  }
}

function snijlijnen(pagina: PDFPage) {
  const rechts = MARGE_X + KOLOMMEN * KAART;
  const onder = MARGE_Y + RIJEN * KAART;
  for (let k = 0; k <= KOLOMMEN; k++) {
    const x = MARGE_X + k * KAART;
    lijn(pagina, x, MARGE_Y, x, onder, 0.3, SNIJLIJN);
    lijn(pagina, x, MARGE_Y - 8, x, MARGE_Y - 2, 0.5, GRIJS);
    lijn(pagina, x, onder + 2, x, onder + 8, 0.5, GRIJS);
  }
  for (let r = 0; r <= RIJEN; r++) {
    const y = MARGE_Y + r * KAART;
    lijn(pagina, MARGE_X, y, rechts, y, 0.3, SNIJLIJN);
    lijn(pagina, 0.5, y, MARGE_X - 1, y, 0.5, GRIJS);
    lijn(pagina, rechts + 1, y, A4.breed - 0.5, y, 0.5, GRIJS);
  }
}

function voorkant(pagina: PDFPage, l: Letters, set: KaartSet, kaart: Kaart, i: number) {
  const { x, y } = plekVoorkant(i);
  const qr = 30;
  tekenQr(pagina, maakKaartcode(set.id, kaart.id), x + (KAART - qr) / 2, y + 5, qr);
  const naam = pasTekst(set.naam, l.vet.breedte, KAART - 8, 7, 7, 1).regels[0] ?? '';
  l.vet.teken(pagina, naam, x + KAART / 2, y + 40.5, 7, GRIJS);
  l.kop.teken(pagina, 'MIKE DROP', x + KAART / 2, y + 46, 6, ROZE);
}

function achterkant(pagina: PDFPage, l: Letters, set: KaartSet, kaart: Kaart, i: number, c: Printcorrectie) {
  const { x, y } = plekAchterkant(i, c);
  rechthoek(pagina, x, y, KAART, KAART, achtergrond(set.kleur, i));
  const midden = x + KAART / 2;
  const breed = KAART - 6;
  l.kop.teken(pagina, String(kaart.jaar), midden, y + 19, 30, DONKER);
  const titel = pasTekst(kaart.schoneTitel || kaart.titel, l.vet.breedte, breed, 10, 6.5, 3);
  const artiest = pasTekst(kaart.schoneArtiest || kaart.artiest, l.gewoon.breedte, breed, 8.5, 6.5, 2);
  let regel = y + 27;
  for (const r of titel.regels) {
    l.vet.teken(pagina, r, midden, regel, titel.grootte, DONKER);
    regel += (titel.grootte * 1.2) / PT;
  }
  regel += 1;
  for (const r of artiest.regels) {
    l.gewoon.teken(pagina, r, midden, regel, artiest.grootte, DONKER);
    regel += (artiest.grootte * 1.2) / PT;
  }
  l.gewoon.teken(pagina, `#${kaart.id}`, x + KAART - 2.5, y + KAART - 2.5, 5, DONKER, 'rechts');
}

/** De kaarten-PDF: per vel eerst de voorkant (QR), dan de gespiegelde achterkant. */
export async function maakKaartenPdf(set: KaartSet, kaarten: Kaart[], c: Printcorrectie): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(`Mike Drop – ${set.naam}`);
  doc.setCreator('Mike Drop');
  const l = await laadLetters(doc);
  const alle = vellen(kaarten);
  alle.forEach((vel, v) => {
    const voor = doc.addPage([A4.breed * PT, A4.hoog * PT]);
    snijlijnen(voor);
    l.gewoon.teken(voor, `${set.naam} · vel ${v + 1} van ${alle.length} · voorkant`, MARGE_X, 10, 8, GRIJS, 'links');
    l.gewoon.teken(voor, 'Print op werkelijke grootte (100%), dubbelzijdig, lange zijde.', MARGE_X, 15, 8, GRIJS, 'links');
    vel.forEach((k, i) => voorkant(voor, l, set, k, i));

    const achter = doc.addPage([A4.breed * PT, A4.hoog * PT]);
    vel.forEach((k, i) => achterkant(achter, l, set, k, i, c));
    l.gewoon.teken(achter, `${set.naam} · vel ${v + 1} van ${alle.length} · achterkant`, A4.breed - MARGE_X, 10, 8, GRIJS, 'rechts');
  });
  return doc.save();
}

/**
 * Testpagina. Voorkant: een vierkant van precies 5 cm en een liniaal in het midden.
 * Achterkant: een kruis op dezelfde plek (met de huidige correctie). Houd het vel na
 * het printen tegen het licht: waar het kruis op de liniaal valt, staat de correctie.
 */
export async function maakTestpagina(c: Printcorrectie): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Mike Drop – testpagina');
  const l = await laadLetters(doc);
  const mx = A4.breed / 2;
  const my = A4.hoog / 2;

  const voor = doc.addPage([A4.breed * PT, A4.hoog * PT]);
  l.kop.teken(voor, 'Mike Drop testpagina', MARGE_X + 10, 22, 16, DONKER, 'links');
  const uitleg = [
    'Print op werkelijke grootte (100%), dubbelzijdig, lange zijde.',
    '1. Meet het vierkant: het moet precies 5 × 5 cm zijn.',
    '2. Houd het vel tegen het licht. Je ziet het kruis van de achterkant.',
    '3. Lees op de linialen af waar de lijnen van het kruis vallen.',
    '4. Vul die twee getallen in bij "Printcorrectie" in Mike Drop.',
  ];
  uitleg.forEach((t, i) => l.gewoon.teken(voor, t, MARGE_X + 10, 32 + i * 6, 10, DONKER, 'links'));
  // Vierkant van 5 cm, ver van het midden.
  const vx = MARGE_X + 10;
  const vy = 230;
  for (const [x1, y1, x2, y2] of [
    [vx, vy, vx + 50, vy],
    [vx + 50, vy, vx + 50, vy + 50],
    [vx + 50, vy + 50, vx, vy + 50],
    [vx, vy + 50, vx, vy],
  ]) {
    lijn(voor, x1, y1, x2, y2, 0.6, DONKER);
  }
  l.gewoon.teken(voor, '5 × 5 cm', vx + 25, vy + 27, 9, GRIJS);

  // Linialen: een streepje per mm, een getal per 5 mm. De streepjes liggen op de
  // waarden (niet op het midden), zodat de getallen ook met een bestaande correctie
  // rond blijven. Waarde v ligt op afstand d van het midden met liniaalWaarde(d) = v.
  const hy = my - 30; // hoogte van de horizontale liniaal
  const lx = mx - 30; // plek van de verticale liniaal
  for (let v = -MAX_LINIAAL; v <= MAX_LINIAAL; v++) {
    const dh = v - c.dx; // horizontaal: waarde = d + dx
    const dv = c.dy - v; // verticaal: waarde = -d + dy
    const vijf = v % 5 === 0;
    const h = v === 0 ? 7 : vijf ? 5 : 2.5;
    const dik = v === 0 ? 0.9 : 0.4;
    lijn(voor, mx + dh, hy - h, mx + dh, hy, dik, DONKER);
    lijn(voor, lx, my + dv, lx + h, my + dv, dik, DONKER);
    if (vijf) {
      l.gewoon.teken(voor, String(v), mx + dh, hy - h - 1.5, 8, DONKER);
      l.gewoon.teken(voor, String(v), lx - 1.5, my + dv + 1, 8, DONKER, 'rechts');
    }
  }
  lijn(voor, mx - MAX_LINIAAL - c.dx, hy, mx + MAX_LINIAAL - c.dx, hy, 0.4, DONKER);
  lijn(voor, lx, my - MAX_LINIAAL + c.dy, lx, my + MAX_LINIAAL + c.dy, 0.4, DONKER);
  l.vet.teken(voor, 'Horizontaal (mm)', mx - c.dx, hy - 15, 9, DONKER);
  l.vet.teken(voor, 'Verticaal (mm)', lx - 9, my + c.dy - MAX_LINIAAL - 4, 9, DONKER, 'rechts');

  const achter = doc.addPage([A4.breed * PT, A4.hoog * PT]);
  // Het kruis van de achterkant: lang genoeg om beide linialen te kruisen.
  const ax = A4.breed - mx + c.dx;
  const ay = my + c.dy;
  lijn(achter, ax, ay - 45, ax, ay + 45, 1.2, [0, 0, 0]);
  lijn(achter, ax - 45, ay, ax + 45, ay, 1.2, [0, 0, 0]);
  l.gewoon.teken(achter, `Achterkant · huidige correctie: horizontaal ${getal(c.dx)} mm, verticaal ${getal(c.dy)} mm`, A4.breed / 2, 20, 9, GRIJS);
  return doc.save();
}
