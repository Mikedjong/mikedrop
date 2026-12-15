// Afspelen via de Spotify Web API op een apparaat (bijv. de Spotify-app op de telefoon).
// De Web Playback SDK werkt niet in mobiele browsers, daarom deze aanpak.
import { spotify } from './api';

export type Apparaat = {
  id: string | null;
  name: string;
  type: string; // 'Smartphone', 'Computer', 'Speaker', ...
  is_active: boolean;
  is_restricted: boolean;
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

export async function speelNummer(trackId: string, deviceId: string, startMs = 0) {
  await spotify(`/me/player/play?${q(deviceId)}`, {
    method: 'PUT',
    body: JSON.stringify({ uris: [`spotify:track:${trackId}`], position_ms: Math.round(startMs) }),
  });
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

export type Afspeelstatus = { is_playing: boolean; progress_ms: number | null };

export async function afspeelstatus(): Promise<Afspeelstatus | null> {
  return spotify<Afspeelstatus>('/me/player');
}
