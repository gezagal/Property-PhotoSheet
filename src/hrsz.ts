import type { Coordinates } from './geolocation';

export interface HrszCandidate {
  telepules: string;
  fekves: string;
  hrsz: string;
}

export async function lookupHrsz(coordinates: Coordinates): Promise<HrszCandidate[]> {
  const query = new URLSearchParams({
    lat: coordinates.latitude.toFixed(7),
    lon: coordinates.longitude.toFixed(7),
  });
  const response = await fetch(`/api/lookup-hrsz?${query}`, {
    headers: { Accept: 'application/json' },
  });
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error('A helyrajziszám-kereső érvénytelen választ adott.');
  }

  if (!response.ok) {
    const message = result && typeof result === 'object' && 'error' in result &&
      typeof result.error === 'string'
      ? result.error
      : `A helyrajziszám-keresés sikertelen (HTTP ${response.status}).`;
    throw new Error(message);
  }
  if (!result || typeof result !== 'object' || !('parcels' in result) || !Array.isArray(result.parcels)) {
    throw new Error('A helyrajziszám-kereső érvénytelen választ adott.');
  }

  const candidates = result.parcels.filter((parcel): parcel is HrszCandidate =>
    Boolean(
      parcel &&
      typeof parcel === 'object' &&
      'telepules' in parcel &&
      typeof parcel.telepules === 'string' &&
      'fekves' in parcel &&
      typeof parcel.fekves === 'string' &&
      'hrsz' in parcel &&
      typeof parcel.hrsz === 'string' &&
    parcel.hrsz.trim(),
    ),
  );
  if (!candidates.length) throw new Error('Ehhez a GPS-helyhez nem található helyrajzi szám.');
  return candidates;
}
