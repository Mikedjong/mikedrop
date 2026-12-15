// QR-codes lezen uit het camerabeeld. Alles gebeurt op het toestel: er gaat geen
// beeld naar buiten.
//
// Chrome op Android heeft een ingebouwde QR-lezer (BarcodeDetector). Waar die
// ontbreekt (o.a. Safari op iPhone), wordt pas dan de kleine bibliotheek jsQR geladen.

type Detector = { detect(bron: CanvasImageSource): Promise<{ rawValue: string }[]> };
type DetectorKlasse = {
  new (opties: { formats: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
};

export type Lezer = (bron: HTMLVideoElement | HTMLCanvasElement) => Promise<string | null>;

async function ingebouwd(): Promise<Lezer | null> {
  const Klasse = (globalThis as { BarcodeDetector?: DetectorKlasse }).BarcodeDetector;
  if (!Klasse) return null;
  try {
    if (!(await Klasse.getSupportedFormats()).includes('qr_code')) return null;
    const detector = new Klasse({ formats: ['qr_code'] });
    return async (bron) => {
      const gevonden = await detector.detect(bron);
      return gevonden[0]?.rawValue ?? null;
    };
  } catch {
    return null;
  }
}

async function metJsQR(): Promise<Lezer> {
  const { default: jsQR } = await import('jsqr');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Deze browser kan geen camerabeeld lezen.');
  return async (bron) => {
    const breed = bron instanceof HTMLVideoElement ? bron.videoWidth : bron.width;
    const hoog = bron instanceof HTMLVideoElement ? bron.videoHeight : bron.height;
    if (!breed || !hoog) return null;
    // Verkleinen houdt het snel; een kaart vult toch een groot deel van het beeld.
    const schaal = Math.min(1, 640 / Math.max(breed, hoog));
    canvas.width = Math.round(breed * schaal);
    canvas.height = Math.round(hoog * schaal);
    ctx.drawImage(bron, 0, 0, canvas.width, canvas.height);
    const beeld = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return jsQR(beeld.data, beeld.width, beeld.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
  };
}

export async function maakLezer(): Promise<Lezer> {
  return (await ingebouwd()) ?? (await metJsQR());
}
