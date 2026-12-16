// Maakt de app-iconen (PNG's) en de favicon van Mike Drop: de "Stempel MD".
// Een schuine gouden stempel met de letters MD op donker, met een roze gloed.
// De letters worden vormen (paden) uit Unbounded 800, zodat het icoon nergens
// afhangt van een geïnstalleerd lettertype.
//
// Draaien: npm run icons
import sharp from 'sharp';
import fontkit from '@pdf-lib/fontkit';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const outDir = resolve(root, 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const DONKER = '#0D0B1A';
const GOUD = '#FFC94F';
const ROZE = '#FF4FB0';

const font = fontkit.create(
  readFileSync(resolve(root, 'node_modules/@fontsource/unbounded/files/unbounded-latin-800-normal.woff')),
);

/** "MD" als SVG-paden, gecentreerd rond (cx, cy), met de gegeven lettergrootte in px. */
function letters(tekst, grootte, cx, cy, kleur) {
  const k = grootte / font.unitsPerEm;
  const run = font.layout(tekst);
  const breedte = run.positions.reduce((som, p) => som + p.xAdvance, 0) * k;
  const basis = cy + (font.capHeight * k) / 2;
  let x = cx - breedte / 2;
  const paden = run.glyphs.map((glyph, i) => {
    const pad = `<path transform="translate(${x.toFixed(2)} ${basis.toFixed(2)}) scale(${k.toFixed(5)} ${(-k).toFixed(5)})" d="${glyph.path.toSVG()}"/>`;
    x += run.positions[i].xAdvance * k;
    return pad;
  });
  return `<g fill="${kleur}">${paden.join('')}</g>`;
}

// Het icoon in een vlak van 512x512. schaal < 1 laat meer ruimte (maskable).
function icoonSvg(size, { rond, schaal }) {
  const r = rond ? 112 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
  <defs><filter id="gloed" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter></defs>
  <rect width="512" height="512" rx="${r}" fill="${DONKER}"/>
  <g transform="translate(256 256) scale(${schaal}) rotate(-8) translate(-256 -256)">
    <rect x="106" y="141" width="300" height="230" rx="56" fill="none" stroke="${ROZE}" stroke-width="28" opacity="0.8" filter="url(#gloed)"/>
    <rect x="106" y="141" width="300" height="230" rx="56" fill="${DONKER}" stroke="${GOUD}" stroke-width="16"/>
    ${letters('MD', 116, 256, 256, GOUD)}
  </g>
</svg>`;
}

async function png(size, opts, name) {
  await sharp(Buffer.from(icoonSvg(size, opts))).png().toFile(resolve(outDir, name));
  console.log('  public/icons/' + name);
}

await png(192, { rond: true, schaal: 1 }, 'icon-192.png');
await png(512, { rond: true, schaal: 1 }, 'icon-512.png');
// Maskable: Android knipt er zelf een vorm uit; alles binnen de veilige cirkel houden.
await png(512, { rond: false, schaal: 0.8 }, 'icon-maskable-512.png');
// Apple: geen transparantie en geen eigen afronding (iOS rondt zelf af).
await png(180, { rond: false, schaal: 0.95 }, 'apple-touch-icon.png');

// Favicon: zo klein dat het kader wegvalt; alleen de gouden letters.
writeFileSync(
  resolve(root, 'public', 'favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${DONKER}"/>
  ${letters('MD', 29, 32, 32, GOUD)}
</svg>
`,
);
console.log('  public/favicon.svg');
