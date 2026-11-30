import proj4 from 'proj4';

const EOV = 'EPSG:23700';
proj4.defs(
  EOV,
  '+proj=somerc +lat_0=47.1443937222222 +lon_0=19.0485717777778 +k_0=0.99993 ' +
  '+x_0=650000 +y_0=200000 +ellps=GRS67 +towgs84=52.17,-71.82,-14.9,0,0,0,0 ' +
  '+units=m +no_defs +type=crs',
);

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Cache-Control': 'no-store',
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

  let eov: number[];
  try {
    eov = proj4('EPSG:4326', EOV, [longitude, latitude]);
  } catch {
    return jsonResponse({ error: 'A GPS-koordináta EOV átalakítása nem sikerült.' }, 400);
  }
  if (eov.length < 2 || !Number.isFinite(eov[0]) || !Number.isFinite(eov[1])) {
    return jsonResponse({ error: 'A GPS-koordináta nem alakítható át magyarországi térképi pontra.' }, 400);
  }

  const geojson = {
    type: 'Point',
    coordinates: [eov[0], eov[1]].map((coordinate) => Math.round(coordinate * 10) / 10),
  };
  const apiUrl = new URL('https://api.lechnerkozpont.hu/hrsz-terminator/api/hrsz');
  apiUrl.searchParams.set('geojson', JSON.stringify(geojson));

  let upstream: Response;
  try {
    upstream = await fetch(apiUrl, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    return jsonResponse({ error: 'A Lechner helyrajziszám-keresője nem érhető el.' }, 502);
  }
  if (!upstream.ok) {
    return jsonResponse(
      { error: `A Lechner helyrajziszám-keresése sikertelen (HTTP ${upstream.status}).` },
      502,
    );
  }

  let result: unknown;
  try {
    result = await upstream.json();
  } catch {
    return jsonResponse({ error: 'A Lechner helyrajziszám-keresője érvénytelen választ adott.' }, 502);
  }
  if (
    !result ||
    typeof result !== 'object' ||
    !('success' in result) ||
    result.success !== true ||
    !('data' in result) ||
    !Array.isArray(result.data)
  ) {
    return jsonResponse({ error: 'A Lechner helyrajziszám-keresője nem adott találatot.' }, 404);
  }

  const parcels = result.data.filter((parcel): parcel is {
    telepules: string;
    fekves: string;
    hrsz: string;
  } =>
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
  if (!parcels.length) {
    return jsonResponse({ error: 'Ehhez a GPS-helyhez nem található helyrajzi szám.' }, 404);
  }

  return jsonResponse({ parcels });
}
