// Afspelen via de Spotify Web API op een apparaat (bijv. de Spotify-app op de telefoon).
// De Web Playback SDK werkt niet in mobiele browsers, daarom deze aanpak.
import { spotify } from './api';

export type Apparaat = {
  id: string | null;
  name: string;
  type: string; // 'Smartphone', 'Computer', 'Speaker', ...
  is_active: boolean;
  is_restricted: boolean;
  supports_volume?: boolean;
  volume_percent?: number | null;
};

const APPARAAT_SLEUTEL = 'mikester.apparaat';

export async function apparaten(): Promise<Apparaat[]> {
  const data = await spotify<{ devices: Apparaat[] }>('/me/player/devices');
  return (data?.devices ?? []).filter((a) => a.id && !a.is_restricted);
}

export function bewaarApparaatKeuze(id: string) {
  localStorage.setItem(APPARAAT_SLEUTEL, id);
}

/** Kiest het beste apparaat: eerder gekozen, anders de actieve telefoon, anders iets actiefs. */
export function standaardApparaat(lijst: Apparaat[]): Apparaat | null {
  const bewaard = localStorage.getItem(APPARAAT_SLEUTEL);
  return (
    lijst.find((a) => a.id === bewaard) ??
    lijst.find((a) => a.type === 'Smartphone' && a.is_active) ??
    lijst.find((a) => a.is_active) ??
    lijst.find((a) => a.type === 'Smartphone') ??
    lijst[0] ??
    null
  );
}

const q = (deviceId: string) => `device_id=${encodeURIComponent(deviceId)}`;

const wacht = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function zetVolume(procent: number, deviceId: string) {
  await spotify(`/me/player/volume?volume_percent=${Math.round(procent)}&${q(deviceId)}`, {
    method: 'PUT',
  });
}

export async function speelNummer(trackId: string, deviceId: string, startMs = 0) {
  const start = () =>
    spotify(`/me/player/play?${q(deviceId)}`, {
      method: 'PUT',
      body: JSON.stringify({ uris: [`spotify:track:${trackId}`], position_ms: Math.round(startMs) }),
    });

  if (startMs <= 0) {
    await start();
    return;
  }

  // De Spotify-app op de telefoon negeert position_ms vaak en begint dan bij 0.
  // Zodat niemand het begin hoort: (1) het geluid tijdelijk uit, als het apparaat
  // dat toestaat, en (2) meteen zelf doorspoelen en controleren tot het klopt.
  const apparaat = (await apparaten().catch(() => [])).find((a) => a.id === deviceId);
  const oudVolume =
    apparaat?.supports_volume && apparaat.volume_percent ? apparaat.volume_percent : null;
  let gedempt = false;
  if (oudVolume !== null) {
    gedempt = await zetVolume(0, deviceId).then(
      () => true,
      () => false,
    );
  }

  try {
    await start();
    await spoelNaar(startMs, deviceId).catch(() => {});
    for (let poging = 0; poging < 20; poging++) {
      await wacht(150);
      const status = await afspeelstatus().catch(() => null);
      if (status?.item?.id !== trackId) continue;
      if ((status.progress_ms ?? 0) >= startMs - 2_000) break;
      await spoelNaar(startMs, deviceId).catch(() => {});
    }
  } finally {
    if (gedempt && oudVolume !== null) await herstelVolume(oudVolume, deviceId);
  }
}

async function herstelVolume(procent: number, deviceId: string) {
  for (let poging = 0; poging < 3; poging++) {
    try {
      await zetVolume(procent, deviceId);
      return;
    } catch {
      await wacht(500);
    }
  }
  throw new Error('Het volume van Spotify staat nog op 0. Zet het in de Spotify-app weer hoger.');
}

export async function pauzeer(deviceId: string) {
  await spotify(`/me/player/pause?${q(deviceId)}`, { method: 'PUT' });
}

export async function hervat(deviceId: string) {
  await spotify(`/me/player/play?${q(deviceId)}`, { method: 'PUT' });
}

export async function spoelNaar(positieMs: number, deviceId: string) {
  await spotify(`/me/player/seek?position_ms=${Math.max(0, Math.round(positieMs))}&${q(deviceId)}`, {
    method: 'PUT',
  });
}

export type Afspeelstatus = {
  is_playing: boolean;
  progress_ms: number | null;
  item?: { id?: string } | null;
};

export async function afspeelstatus(): Promise<Afspeelstatus | null> {
  return spotify<Afspeelstatus>('/me/player');
}
