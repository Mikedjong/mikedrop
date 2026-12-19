// Geluidseffecten, door de app zelf gemaakt met de Web Audio API: geen
// bestanden, geen bibliotheek, werkt offline en stuurt niets naar buiten.
// De geluiden zijn kort, zodat ze over de muziek van Spotify heen klinken
// zonder die te onderbreken. Nooit iets dat het nummer verraadt.
import { leesInstellingen } from '../spel/spelOpslag';

export type Geluid =
  | 'tik'
  | 'trek'
  | 'omdraai'
  | 'landen'
  | 'afleggen'
  | 'goed'
  | 'fout'
  | 'munt'
  | 'muntWeg'
  | 'joker'
  | 'stelen'
  | 'mikedrop'
  | 'doel'
  | 'tromgeroffel'
  | 'fanfare'
  | 'buzzer'
  | 'dobbel'
  | 'stap'
  | 'kassa'
  | 'toeter'
  | 'klap';

type AudioSessie = { type: string };

let ctx: AudioContext | null = null;
let hoofd: GainNode | null = null;
let ruisBuffer: AudioBuffer | null = null;

function maakContext(): AudioContext | null {
  if (ctx) return ctx;
  if (typeof AudioContext === 'undefined') return null;
  // iPhone: geluid mengen met andere apps (Spotify blijft spelen) en de stille modus volgen.
  const sessie = (navigator as Navigator & { audioSession?: AudioSessie }).audioSession;
  if (sessie) sessie.type = 'ambient';
  try {
    ctx = new AudioContext({ latencyHint: 'interactive' });
  } catch {
    return null;
  }
  hoofd = ctx.createGain();
  // Begrenzer: alles flink harder, maar luide geluiden (Mike Drop) mogen niet kraken.
  const begrenzer = ctx.createDynamicsCompressor();
  begrenzer.threshold.value = -3;
  begrenzer.knee.value = 2;
  begrenzer.ratio.value = 20;
  begrenzer.attack.value = 0.002;
  begrenzer.release.value = 0.12;
  hoofd.connect(begrenzer).connect(ctx.destination);
  return ctx;
}

/**
 * Browsers laten geluid pas toe na een tik. Bij elke tik de context
 * (opnieuw) starten, ook als iOS hem na een onderbreking heeft stilgezet.
 */
function ontgrendel() {
  if (!leesInstellingen().geluidAan) return;
  const c = maakContext();
  if (c && c.state !== 'running') c.resume().catch(() => {});
}

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', ontgrendel, { capture: true, passive: true });
  document.addEventListener('keydown', ontgrendel, { capture: true, passive: true });
}

function ruis(c: AudioContext): AudioBuffer {
  if (ruisBuffer) return ruisBuffer;
  const b = c.createBuffer(1, c.sampleRate, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  ruisBuffer = b;
  return b;
}

type Toon = {
  freq: number;
  /** Eindfrequentie (glijden). */
  naar?: number;
  start?: number;
  duur: number;
  vorm?: OscillatorType;
  luid?: number;
  /** Laagdoorlaatfilter, voor een zachtere klank. */
  filter?: number;
};

function toon(c: AudioContext, uit: AudioNode, t0: number, { freq, naar, start = 0, duur, vorm = 'sine', luid = 0.3, filter }: Toon) {
  const t = t0 + start;
  const osc = c.createOscillator();
  osc.type = vorm;
  osc.frequency.setValueAtTime(freq, t);
  if (naar) osc.frequency.exponentialRampToValueAtTime(naar, t + duur);
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(luid, t + 0.008);
  env.gain.exponentialRampToValueAtTime(0.0001, t + duur);
  let kop: AudioNode = osc;
  if (filter) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filter;
    osc.connect(f);
    kop = f;
  }
  kop.connect(env).connect(uit);
  osc.start(t);
  osc.stop(t + duur + 0.05);
}

type Ruis = { start?: number; duur: number; van: number; naar?: number; luid?: number; q?: number; soort?: BiquadFilterType };

function ruisStoot(c: AudioContext, uit: AudioNode, t0: number, { start = 0, duur, van, naar, luid = 0.3, q = 1, soort = 'bandpass' }: Ruis) {
  const t = t0 + start;
  const bron = c.createBufferSource();
  bron.buffer = ruis(c);
  bron.loop = true;
  const f = c.createBiquadFilter();
  f.type = soort;
  f.Q.value = q;
  f.frequency.setValueAtTime(van, t);
  if (naar) f.frequency.exponentialRampToValueAtTime(naar, t + duur);
  const env = c.createGain();
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(luid, t + Math.min(0.02, duur / 3));
  env.gain.exponentialRampToValueAtTime(0.0001, t + duur);
  bron.connect(f).connect(env).connect(uit);
  bron.start(t, Math.random() * 0.5);
  bron.stop(t + duur + 0.05);
}

/** Galm voor de Mike Drop: een vertraging die zichzelf zachter herhaalt. */
function echo(c: AudioContext, uit: AudioNode): AudioNode {
  const ingang = c.createGain();
  const vertraging = c.createDelay(1);
  vertraging.delayTime.value = 0.22;
  const terug = c.createGain();
  terug.gain.value = 0.38;
  ingang.connect(uit);
  ingang.connect(vertraging);
  vertraging.connect(terug).connect(vertraging);
  vertraging.connect(uit);
  // Na het uitsterven loskoppelen, anders blijft de terugkoppeling bestaan.
  setTimeout(() => {
    ingang.disconnect();
    vertraging.disconnect();
    terug.disconnect();
  }, 4000);
  return ingang;
}

const NOOT = (n: number) => 440 * 2 ** ((n - 69) / 12);

/** Telefoonspeakers zijn zacht naast muziek: alles een stuk harder dan de ruwe niveaus. */
const VERSTERKING = 2.4;

const GELUIDEN: Record<Geluid, (c: AudioContext, uit: AudioNode, t: number) => void> = {
  tik: (c, uit, t) => toon(c, uit, t, { freq: 1400, naar: 900, duur: 0.05, vorm: 'triangle', luid: 0.22 }),

  trek: (c, uit, t) => {
    ruisStoot(c, uit, t, { duur: 0.32, van: 500, naar: 4000, luid: 0.34, q: 0.8 });
    toon(c, uit, t, { start: 0.22, freq: 520, naar: 330, duur: 0.12, vorm: 'triangle', luid: 0.3 });
  },

  omdraai: (c, uit, t) => ruisStoot(c, uit, t, { duur: 0.18, van: 3000, naar: 700, luid: 0.32, q: 1.2 }),

  // Tafel: de kaart vliegt naar een tijdlijn en landt met een tik en een klein akkoordje.
  landen: (c, uit, t) => {
    ruisStoot(c, uit, t, { duur: 0.3, van: 1200, naar: 5000, luid: 0.22, q: 0.9 });
    toon(c, uit, t, { start: 0.28, freq: 180, naar: 90, duur: 0.12, vorm: 'sine', luid: 0.45 });
    toon(c, uit, t, { start: 0.3, freq: NOOT(79), duur: 0.22, vorm: 'triangle', luid: 0.2 });
    toon(c, uit, t, { start: 0.38, freq: NOOT(84), duur: 0.3, vorm: 'triangle', luid: 0.2 });
  },

  // Tafel: de kaart zwiept weg naar de aflegstapel.
  afleggen: (c, uit, t) => {
    ruisStoot(c, uit, t, { duur: 0.38, van: 4000, naar: 400, luid: 0.3, q: 0.8 });
    toon(c, uit, t, { start: 0.32, freq: 140, naar: 70, duur: 0.14, vorm: 'sine', luid: 0.4 });
  },

  goed: (c, uit, t) => {
    [72, 76, 79, 84].forEach((n, i) =>
      toon(c, uit, t, { start: i * 0.08, freq: NOOT(n), duur: i === 3 ? 0.5 : 0.18, vorm: 'triangle', luid: 0.28 }),
    );
  },

  fout: (c, uit, t) => {
    toon(c, uit, t, { freq: 330, naar: 290, duur: 0.32, vorm: 'sawtooth', luid: 0.2, filter: 1100 });
    toon(c, uit, t, { start: 0.34, freq: 260, naar: 170, duur: 0.6, vorm: 'sawtooth', luid: 0.22, filter: 900 });
  },

  munt: (c, uit, t) => {
    toon(c, uit, t, { freq: NOOT(83), duur: 0.09, vorm: 'square', luid: 0.3, filter: 5000 });
    toon(c, uit, t, { start: 0.08, freq: NOOT(88), duur: 0.45, vorm: 'square', luid: 0.3, filter: 5000 });
    toon(c, uit, t, { start: 0.08, freq: NOOT(100), duur: 0.3, vorm: 'sine', luid: 0.1 });
  },

  muntWeg: (c, uit, t) => {
    toon(c, uit, t, { freq: 900, naar: 220, duur: 0.45, vorm: 'triangle', luid: 0.32 });
    toon(c, uit, t, { start: 0.42, freq: 280, naar: 110, duur: 0.18, vorm: 'triangle', luid: 0.32 });
  },

  joker: (c, uit, t) => {
    for (let i = 0; i < 8; i++) {
      toon(c, uit, t, { start: i * 0.045, freq: 1600 + Math.random() * 1800, duur: 0.18, vorm: 'sine', luid: 0.15 });
    }
    toon(c, uit, t, { start: 0.3, freq: NOOT(91), duur: 0.5, vorm: 'sine', luid: 0.18 });
  },

  stelen: (c, uit, t) => {
    for (let i = 0; i < 4; i++) {
      toon(c, uit, t, { start: i * 0.13, freq: i % 2 ? 660 : 880, duur: 0.12, vorm: 'square', luid: 0.22, filter: 2400 });
    }
  },

  mikedrop: (c, uit, t) => {
    const galm = echo(c, uit);
    toon(c, galm, t, { freq: 150, naar: 38, duur: 0.7, vorm: 'sine', luid: 0.7 });
    ruisStoot(c, galm, t, { duur: 0.35, van: 900, naar: 120, luid: 0.45, q: 0.6, soort: 'lowpass' });
    toon(c, galm, t, { freq: 2200, naar: 1700, duur: 0.25, vorm: 'triangle', luid: 0.12 });
    // Telefoonspeakers laten weinig bas horen: een hogere dreun erbij.
    toon(c, galm, t, { freq: 420, naar: 110, duur: 0.5, vorm: 'triangle', luid: 0.35 });
  },

  doel: (c, uit, t) => {
    [60, 64, 67, 72].forEach((n, i) =>
      toon(c, uit, t, { start: i * 0.03, freq: NOOT(n), duur: 0.9, vorm: 'sawtooth', luid: 0.14, filter: 2200 }),
    );
  },

  tromgeroffel: (c, uit, t) => {
    const slagen = 26;
    for (let i = 0; i < slagen; i++) {
      ruisStoot(c, uit, t, { start: i * 0.055, duur: 0.06, van: 2200, luid: 0.08 + (i / slagen) * 0.3, q: 0.7 });
    }
    // Bekken aan het eind.
    ruisStoot(c, uit, t, { start: slagen * 0.055, duur: 0.9, van: 7000, luid: 0.35, q: 0.4, soort: 'highpass' });
  },

  fanfare: (c, uit, t) => {
    const blaas = (n: number, start: number, duur: number) => {
      toon(c, uit, t, { start, freq: NOOT(n), duur, vorm: 'sawtooth', luid: 0.16, filter: 2600 });
      toon(c, uit, t, { start, freq: NOOT(n) * 1.004, duur, vorm: 'sawtooth', luid: 0.11, filter: 2600 });
    };
    blaas(67, 0, 0.14);
    blaas(67, 0.15, 0.14);
    blaas(67, 0.3, 0.14);
    blaas(72, 0.45, 0.5);
    blaas(69, 0.95, 0.18);
    blaas(72, 1.15, 0.18);
    [72, 76, 79].forEach((n) => blaas(n, 1.35, 1.1));
  },

  // Tournee: een dobbelsteen rammelt in je hand en valt op tafel.
  dobbel: (c, uit, t) => {
    [0, 0.07, 0.15, 0.21, 0.3, 0.36, 0.44].forEach((start, i) =>
      ruisStoot(c, uit, t, { start, duur: 0.035, van: 2600 + (i % 3) * 700, luid: 0.22, q: 3 }),
    );
    toon(c, uit, t, { start: 0.52, freq: 230, naar: 120, duur: 0.09, vorm: 'triangle', luid: 0.4 });
    ruisStoot(c, uit, t, { start: 0.52, duur: 0.05, van: 1800, luid: 0.18, q: 1.5 });
  },

  // Tournee: de pion springt één vak verder (een houten tikje, steeds net iets anders).
  stap: (c, uit, t) => {
    const f = 560 + Math.random() * 140;
    toon(c, uit, t, { freq: f, naar: f * 1.35, duur: 0.07, vorm: 'triangle', luid: 0.2 });
    ruisStoot(c, uit, t, { duur: 0.03, van: 3200, luid: 0.08, q: 2 });
  },

  // Tournee: de gouden plaat gekocht. Ka-tsjing!
  kassa: (c, uit, t) => {
    ruisStoot(c, uit, t, { duur: 0.12, van: 1500, naar: 3500, luid: 0.25, q: 1 });
    toon(c, uit, t, { start: 0.1, freq: NOOT(96), duur: 0.5, vorm: 'square', luid: 0.18, filter: 6000 });
    toon(c, uit, t, { start: 0.16, freq: NOOT(100), duur: 0.6, vorm: 'square', luid: 0.18, filter: 6000 });
    toon(c, uit, t, { start: 0.16, freq: NOOT(108), duur: 0.4, vorm: 'sine', luid: 0.1 });
  },

  // Tournee: de tourbus toetert twee keer en rijdt weg.
  toeter: (c, uit, t) => {
    for (const start of [0, 0.2]) {
      toon(c, uit, t, { start, freq: NOOT(65), duur: 0.15, vorm: 'sawtooth', luid: 0.2, filter: 1800 });
      toon(c, uit, t, { start, freq: NOOT(69), duur: 0.15, vorm: 'sawtooth', luid: 0.2, filter: 1800 });
    }
    ruisStoot(c, uit, t, { start: 0.4, duur: 0.7, van: 300, naar: 1400, luid: 0.22, q: 0.8 });
  },

  // Tournee: een valstrik klapt dicht.
  klap: (c, uit, t) => {
    toon(c, uit, t, { freq: 1800, naar: 600, duur: 0.06, vorm: 'square', luid: 0.22, filter: 4000 });
    ruisStoot(c, uit, t, { start: 0.04, duur: 0.1, van: 3500, naar: 900, luid: 0.4, q: 0.7 });
    toon(c, uit, t, { start: 0.04, freq: 240, naar: 90, duur: 0.16, vorm: 'triangle', luid: 0.45 });
  },

  buzzer: (c, uit, t) => {
    toon(c, uit, t, { freq: 140, duur: 0.5, vorm: 'sawtooth', luid: 0.3, filter: 1800 });
    toon(c, uit, t, { freq: 282, duur: 0.5, vorm: 'square', luid: 0.18, filter: 1800 });
  },
};

/**
 * Speelt een geluidseffect, als geluid aan staat en de app in beeld is.
 * `na`: seconden wachten (voor geluiden die bij een animatie horen).
 */
export function speel(geluid: Geluid, na = 0) {
  const { geluidAan, geluidVolume } = leesInstellingen();
  if (!geluidAan || geluidVolume <= 0) return;
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
  const c = maakContext();
  if (!c || !hoofd) return;
  if (c.state !== 'running') c.resume().catch(() => {});
  // Flink versterken (de begrenzer houdt het netjes); de schuif volgt het gehoor.
  hoofd.gain.value = VERSTERKING * geluidVolume ** 1.5;
  try {
    GELUIDEN[geluid](c, hoofd, c.currentTime + 0.01 + na);
  } catch {
    // Geluid is versiering: een fout mag het spel nooit hinderen.
  }
}
