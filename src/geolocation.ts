import exifr from 'exifr';

let lastNominatimRequestAt = 0;
const GPS_ACQUISITION_TIMEOUT_MS = 8_000;
const GPS_SETTLE_TIME_MS = 1_500;

export interface Coordinates {
  latitude: number;
  longitude: number;
  accuracy?: number;
}

function isCoordinates(value: unknown): value is Coordinates {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as { latitude?: unknown; longitude?: unknown };
  return typeof candidate.latitude === 'number' &&
    typeof candidate.longitude === 'number' &&
    Number.isFinite(candidate.latitude) &&
    Number.isFinite(candidate.longitude) &&
    candidate.latitude >= -90 &&
    candidate.latitude <= 90 &&
    candidate.longitude >= -180 &&
    candidate.longitude <= 180;
}

export async function readPhotoCoordinates(file: File): Promise<Coordinates | null> {
  const metadata: unknown = await exifr.parse(file, { gps: true });
  if (!metadata || typeof metadata !== 'object') return null;
  const { latitude, longitude } = metadata as { latitude?: unknown; longitude?: unknown };
  const coordinates = { latitude, longitude };
  return isCoordinates(coordinates) ? coordinates : null;
}

export function getCurrentCoordinates(): Promise<Coordinates> {
  if (!window.isSecureContext) {
    return Promise.reject(new Error('A GPS-hely használatához biztonságos (HTTPS) kapcsolat szükséges.'));
  }
  if (!navigator.geolocation) {
    return Promise.reject(new Error('Ez a böngésző nem támogatja a helymeghatározást.'));
  }

  return new Promise((resolve, reject) => {
    let watchId: number | undefined;
    let bestPosition: Pick<GeolocationPosition, 'coords'> | undefined;
    let settleTimerId: number | undefined;
    let settled = false;
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timeoutId);
      if (settleTimerId !== undefined) window.clearTimeout(settleTimerId);
      if (watchId !== undefined) navigator.geolocation.clearWatch(watchId);
      callback();
    };
    const resolveBestPosition = () => {
      if (!bestPosition) {
        finish(() => reject(new Error('A készülék GPS-helyzete nem állapítható meg. Próbáld újra nyílt térben.')));
        return;
      }

      const position = bestPosition;
      finish(() => resolve({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
      }));
    };
    const timeoutId = window.setTimeout(resolveBestPosition, GPS_ACQUISITION_TIMEOUT_MS);

    watchId = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (!Number.isFinite(coords.accuracy) || coords.accuracy <= 0) return;
        if (!bestPosition || coords.accuracy < bestPosition.coords.accuracy) {
          bestPosition = { coords };
        }
        if (bestPosition.coords.accuracy <= 10) {
          resolveBestPosition();
        } else if (settleTimerId === undefined) {
          settleTimerId = window.setTimeout(resolveBestPosition, GPS_SETTLE_TIME_MS);
        }
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          finish(() => reject(new Error('A böngésző nem kapott helymeghatározási engedélyt.')));
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: GPS_ACQUISITION_TIMEOUT_MS,
      },
    );
  });
}

export async function reverseGeocode(coordinates: Coordinates): Promise<string> {
  const query = new URLSearchParams({
    lat: coordinates.latitude.toFixed(7),
    lon: coordinates.longitude.toFixed(7),
  });
  await waitForNominatim();
  const response = await fetch(`/api/reverse-geocode?${query}`, {
    headers: { Accept: 'application/json' },
  });
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error('A címfeloldó érvénytelen választ adott.');
  }

  if (!response.ok) {
    const message = result && typeof result === 'object' && 'error' in result &&
      typeof result.error === 'string'
      ? result.error
      : `A címfeloldás sikertelen (HTTP ${response.status}).`;
    throw new Error(message);
  }
  if (
    !result ||
    typeof result !== 'object' ||
    !('address' in result) ||
    typeof result.address !== 'string' ||
    !result.address.trim()
  ) {
    throw new Error('Ehhez a GPS-helyhez nem található cím.');
  }
  return result.address.slice(0, 240);
}

export async function geocodeAddress(address: string): Promise<Coordinates> {
  const query = new URLSearchParams({ q: address });
  await waitForNominatim();
  const response = await fetch(`/api/geocode-address?${query}`, {
    headers: { Accept: 'application/json' },
  });
  let result: unknown;
  try {
    result = await response.json();
  } catch {
    throw new Error('A címfeloldó érvénytelen választ adott.');
  }
  if (!response.ok) {
    const message = result && typeof result === 'object' && 'error' in result &&
      typeof result.error === 'string'
      ? result.error
      : `A cím koordinátára váltása sikertelen (HTTP ${response.status}).`;
    throw new Error(message);
  }
  if (
    !result ||
    typeof result !== 'object' ||
    !('latitude' in result) ||
    typeof result.latitude !== 'number' ||
    !('longitude' in result) ||
    typeof result.longitude !== 'number' ||
    !isCoordinates(result)
  ) {
    throw new Error('A címfeloldó nem adott érvényes koordinátát.');
  }
  return { latitude: result.latitude, longitude: result.longitude };
}

async function waitForNominatim(): Promise<void> {
  const delay = Math.max(0, 1000 - (Date.now() - lastNominatimRequestAt));
  if (delay) await new Promise<void>((resolve) => window.setTimeout(resolve, delay));
  lastNominatimRequestAt = Date.now();
}
