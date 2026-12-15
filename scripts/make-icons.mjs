// Maakt de app-iconen (PNG's) en de favicon.
// Gebruikt Mikester-logo.svg uit de projectmap als dat er is.
// Zo niet, dan een TIJDELIJK icoon (een simpele muzieknoot), tot het echte logo klaar is.
//
// Draaien: npm run icons
import sharp from 'sharp';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const logoPath = resolve(root, 'Mikester-logo.svg');
const outDir = resolve(root, 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const ROZE = '#FF4FB0';
const DONKER = '#0D0B1A';

// Tijdelijke muzieknoot in een 100x100-vlak.
const TIJDELIJK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
  <g fill="${DONKER}">
    <rect x="58" y="14" width="9" height="52" rx="2"/>
    <path d="M58 14 L84 24 L84 36 L58 26 Z"/>
    <ellipse cx="47" cy="68" rx="17" ry="13" transform="rotate(-22 47 68)"/>
  </g>
</svg>`;

const heeftLogo = existsSync(logoPath);
console.log(
  heeftLogo
    ? 'Mikester-logo.svg gevonden.'
    : 'Geen Mikester-logo.svg gevonden: tijdelijk icoon (muzieknoot).',
);
const logoB64 = Buffer.from(heeftLogo ? readFileSync(logoPath, 'utf8') : TIJDELIJK).toString(
  'base64',
);

// Plaatst het logo (in donker) op een roze achtergrond.
// padding = deel van de breedte dat aan elke kant vrij blijft.
function icoonSvg(size, { rond, padding }) {
  const inner = size * (1 - 2 * padding);
  const off = size * padding;
  const r = rond ? size * 0.22 : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${r}" fill="${ROZE}"/>
  <image href="data:image/svg+xml;base64,${logoB64}" x="${off}" y="${off}" width="${inner}" height="${inner}"/>
</svg>`;
}

async function png(size, opts, name) {
  await sharp(Buffer.from(icoonSvg(size, opts))).png().toFile(resolve(outDir, name));
  console.log('  public/icons/' + name);
}

await png(192, { rond: true, padding: 0.14 }, 'icon-192.png');
await png(512, { rond: true, padding: 0.14 }, 'icon-512.png');
// Maskable: volledig gevuld en met meer ruimte, want Android knipt er zelf een vorm uit.
await png(512, { rond: false, padding: 0.22 }, 'icon-maskable-512.png');
// Apple: geen transparantie en geen eigen afronding (iOS rondt zelf af).
await png(180, { rond: false, padding: 0.14 }, 'apple-touch-icon.png');

writeFileSync(resolve(root, 'public', 'favicon.svg'), icoonSvg(64, { rond: true, padding: 0.12 }));
console.log('  public/favicon.svg');
