function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  cacheControl = 'no-store',
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Cache-Control': cacheControl,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Csak GET kérés engedélyezett.' }, 405);
  }

  const query = new URL(request.url).searchParams;
  const latitudeValue = query.get('lat');
  const longitudeValue = query.get('lon');
  const latitude = Number(latitudeValue);
  const longitude = Number(longitudeValue);
  if (
    !latitudeValue?.trim() ||
    !longitudeValue?.trim() ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return jsonResponse({ error: 'Érvénytelen GPS-koordináta.' }, 400);
  }

  const upstreamQuery = new URLSearchParams({
    format: 'jsonv2',
    lat: latitude.toFixed(7),
    lon: longitude.toFixed(7),
    zoom: '18',
    addressdetails: '1',
  });

  let upstream: Response;
  try {
    upstream = await fetch(`https://nominatim.openstreetmap.org/reverse?${upstreamQuery}`, {
      headers: {
        'Accept-Language': 'hu',
        'User-Agent': 'Property-PhotoSheet/2.4 (https://github.com/gezagal/Property-PhotoSheet)',
      },
    });
  } catch {
    return jsonResponse({ error: 'Az OpenStreetMap címfeloldója nem érhető el.' }, 502);
  }
  if (!upstream.ok) {
    return jsonResponse(
      { error: `Az OpenStreetMap címfeloldása sikertelen (HTTP ${upstream.status}).` },
      502,
    );
  }

  let result: unknown;
  try {
    result = await upstream.json();
  } catch {
    return jsonResponse({ error: 'Az OpenStreetMap érvénytelen választ adott.' }, 502);
  }
  if (
    !result ||
    typeof result !== 'object' ||
    !('display_name' in result) ||
    typeof result.display_name !== 'string' ||
    !result.display_name.trim()
  ) {
    return jsonResponse({ error: 'Ehhez a GPS-helyhez nem található cím.' }, 404);
  }

  return jsonResponse({ address: result.display_name }, 200, 'private, max-age=86400');
}
