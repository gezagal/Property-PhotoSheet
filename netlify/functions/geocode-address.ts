const MAX_ADDRESS_LENGTH = 240;

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Cache-Control': 'private, max-age=86400',
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({ error: 'Csak GET kérés engedélyezett.' }, 405);
  }

  const address = new URL(request.url).searchParams.get('q')?.trim();
  if (!address || address.length > MAX_ADDRESS_LENGTH) {
    return jsonResponse({ error: 'Adj meg egy legfeljebb 240 karakteres címet.' }, 400);
  }

  const query = new URLSearchParams({
    q: address,
    format: 'jsonv2',
    limit: '1',
    countrycodes: 'hu',
  });

  let upstream: Response;
  try {
    upstream = await fetch(`https://nominatim.openstreetmap.org/search?${query}`, {
      headers: {
        'Accept-Language': 'hu',
        'User-Agent': 'Property-PhotoSheet/2.4 (https://github.com/gezagal/Property-PhotoSheet)',
      },
      signal: AbortSignal.timeout(15_000),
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
  if (!Array.isArray(result) || !result.length) {
    return jsonResponse({ error: 'A megadott címhez nem található térképi hely.' }, 404);
  }

  const match: unknown = result[0];
  if (!match || typeof match !== 'object' || !('lat' in match) || !('lon' in match)) {
    return jsonResponse({ error: 'Az OpenStreetMap nem adott érvényes koordinátát.' }, 502);
  }
  const latitude = Number(match.lat);
  const longitude = Number(match.lon);
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    return jsonResponse({ error: 'Az OpenStreetMap nem adott érvényes koordinátát.' }, 502);
  }

  return jsonResponse({ latitude, longitude });
}
