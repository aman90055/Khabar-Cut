export interface EdgeGeoInfo {
  country?: string;
  region?: string;
  city?: string;
  latitude?: number;
  longitude?: number;
}

function decodeHeaderValue(value: string | null): string | undefined {
  if (!value) return undefined;
  try {
    return decodeURIComponent(value).trim() || undefined;
  } catch {
    return value.trim() || undefined;
  }
}

function parseNetlifyGeo(raw: string | null): EdgeGeoInfo | null {
  if (!raw) return null;
  try {
    const jsonText =
      typeof Buffer !== 'undefined'
        ? Buffer.from(raw, 'base64').toString('utf8')
        : atob(raw);
    const parsed = JSON.parse(jsonText) as {
      city?: string;
      country?: { code?: string };
      subdivision?: { code?: string; name?: string };
      latitude?: number;
      longitude?: number;
    };
    const lat = Number(parsed.latitude);
    const lon = Number(parsed.longitude);
    const validCoords =
      Number.isFinite(lat) &&
      Number.isFinite(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180;

    return {
      country: parsed.country?.code?.trim() || undefined,
      region:
        parsed.subdivision?.code?.trim() ||
        parsed.subdivision?.name?.trim() ||
        undefined,
      city: parsed.city?.trim() || undefined,
      ...(validCoords ? { latitude: lat, longitude: lon } : {}),
    };
  } catch {
    return null;
  }
}

export function getEdgeClientIp(headers: Headers): string {
  const raw =
    headers.get('x-nf-client-connection-ip') ||
    headers.get('cf-connecting-ip') ||
    headers.get('x-vercel-forwarded-for') ||
    headers.get('x-forwarded-for') ||
    headers.get('x-real-ip') ||
    '127.0.0.1';
  return raw.split(',')[0]?.trim().slice(0, 64) || '127.0.0.1';
}

export function getEdgeGeo(headers: Headers): EdgeGeoInfo {
  const nf = parseNetlifyGeo(headers.get('x-nf-geo'));
  if (nf && (nf.country || nf.city || nf.latitude !== undefined)) {
    return nf;
  }

  const edgeLat = Number(headers.get('x-vercel-ip-latitude'));
  const edgeLon = Number(headers.get('x-vercel-ip-longitude'));
  const validCoords =
    headers.get('x-vercel-ip-latitude') !== null &&
    headers.get('x-vercel-ip-longitude') !== null &&
    Number.isFinite(edgeLat) &&
    Number.isFinite(edgeLon) &&
    edgeLat >= -90 &&
    edgeLat <= 90 &&
    edgeLon >= -180 &&
    edgeLon <= 180;

  return {
    country:
      headers.get('x-vercel-ip-country') ||
      headers.get('cf-ipcountry') ||
      undefined,
    region: decodeHeaderValue(headers.get('x-vercel-ip-country-region')),
    city: decodeHeaderValue(headers.get('x-vercel-ip-city')),
    ...(validCoords ? { latitude: edgeLat, longitude: edgeLon } : {}),
  };
}
