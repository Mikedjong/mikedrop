// Een QR-code als SVG, opgebouwd door React (geen HTML uit tekst: past bij de CSP
// met Trusted Types). Wordt pas geladen als hij nodig is.
import QRCode from 'qrcode';

export default function QrCode({ tekst, label }: { tekst: string; label: string }) {
  const { modules } = QRCode.create(tekst, { errorCorrectionLevel: 'M' });
  const n = modules.size;
  const rand = 4; // witte rand rondom, nodig om te kunnen scannen
  let pad = '';
  for (let rij = 0; rij < n; rij++) {
    for (let kol = 0; kol < n; kol++) {
      if (modules.get(rij, kol)) pad += `M${kol + rand} ${rij + rand}h1v1h-1z`;
    }
  }
  const maat = n + rand * 2;
  return (
    <svg className="qrcode" viewBox={`0 0 ${maat} ${maat}`} role="img" aria-label={label} shapeRendering="crispEdges">
      <rect width={maat} height={maat} fill="#fff" />
      <path d={pad} fill="#000" />
    </svg>
  );
}
