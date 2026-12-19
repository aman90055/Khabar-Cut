import { NextResponse } from 'next/server';
import { getClientIp, RateLimiter } from '@/lib/rate-limiter';

export const dynamic = 'force-dynamic';

const weatherLimiter = new RateLimiter({
  maxTokens: 30,
  refillRate: 10,
  refillIntervalMs: 30000,
});

interface CityPreset {
  id: string;
  nameHi: string;
  nameEn: string;
  region: string;
  lat: number;
  lon: number;
}

const CITY_PRESETS: Record<string, CityPreset> = {
  delhi: { id: 'delhi', nameHi: 'दिल्ली', nameEn: 'New Delhi', region: 'Delhi', lat: 28.6139, lon: 77.209 },
  ranchi: { id: 'ranchi', nameHi: 'रांची', nameEn: 'Ranchi', region: 'Jharkhand', lat: 23.3441, lon: 85.3096 },
  patna: { id: 'patna', nameHi: 'पटना', nameEn: 'Patna', region: 'Bihar', lat: 25.5941, lon: 85.1376 },
  lucknow: { id: 'lucknow', nameHi: 'लखनऊ', nameEn: 'Lucknow', region: 'Uttar Pradesh', lat: 26.8467, lon: 80.9462 },
  mumbai: { id: 'mumbai', nameHi: 'मुंबई', nameEn: 'Mumbai', region: 'Maharashtra', lat: 19.076, lon: 72.8777 },
  kolkata: { id: 'kolkata', nameHi: 'कोलकाता', nameEn: 'Kolkata', region: 'West Bengal', lat: 22.5726, lon: 88.3639 },
  jaipur: { id: 'jaipur', nameHi: 'जयपुर', nameEn: 'Jaipur', region: 'Rajasthan', lat: 26.9124, lon: 75.7873 },
  bhopal: { id: 'bhopal', nameHi: 'भोपाल', nameEn: 'Bhopal', region: 'Madhya Pradesh', lat: 23.2599, lon: 77.4126 },
  raipur: { id: 'raipur', nameHi: 'रायपुर', nameEn: 'Raipur', region: 'Chhattisgarh', lat: 21.2514, lon: 81.6296 },
  bhubaneswar: { id: 'bhubaneswar', nameHi: 'भुवनेश्वर', nameEn: 'Bhubaneswar', region: 'Odisha', lat: 20.2961, lon: 85.8245 },
  bengaluru: { id: 'bengaluru', nameHi: 'बेंगलुरु', nameEn: 'Bengaluru', region: 'Karnataka', lat: 12.9716, lon: 77.5946 },
  hyderabad: { id: 'hyderabad', nameHi: 'हैदराबाद', nameEn: 'Hyderabad', region: 'Telangana', lat: 17.385, lon: 78.4867 },
  chennai: { id: 'chennai', nameHi: 'चेन्नई', nameEn: 'Chennai', region: 'Tamil Nadu', lat: 13.0827, lon: 80.2707 },
  ahmedabad: { id: 'ahmedabad', nameHi: 'अहमदाबाद', nameEn: 'Ahmedabad', region: 'Gujarat', lat: 23.0225, lon: 72.5714 },
  chandigarh: { id: 'chandigarh', nameHi: 'चंडीगढ़', nameEn: 'Chandigarh', region: 'Chandigarh', lat: 30.7333, lon: 76.7794 },
  guwahati: { id: 'guwahati', nameHi: 'गुवाहाटी', nameEn: 'Guwahati', region: 'Assam', lat: 26.1445, lon: 91.7362 },
};

function decodeHeaderValue(val: string | null): string | null {
  if (!val) return null;
  try {
    return decodeURIComponent(val).trim();
  } catch {
    return val.trim();
  }
}

function getConditionLabels(code: number): { hi: string; en: string } {
  if (code === 0) return { hi: 'साफ़ मौसम', en: 'Clear Sky' };
  if (code === 1) return { hi: 'मुख्यतः साफ़', en: 'Mainly Clear' };
  if (code === 2) return { hi: 'आंशिक बादल', en: 'Partly Cloudy' };
  if (code === 3) return { hi: 'घने बादल', en: 'Overcast' };
  if (code === 45 || code === 48) return { hi: 'कोहरा / धुंध', en: 'Fog / Mist' };
  if (code >= 51 && code <= 57) return { hi: 'हल्की बूंदाबांदी', en: 'Drizzle' };
  if (code >= 61 && code <= 67) return { hi: 'बारिश', en: 'Rain' };
  if (code >= 71 && code <= 77) return { hi: 'बर्फबारी', en: 'Snow' };
  if (code >= 80 && code <= 82) return { hi: 'तेज़ बौछारें', en: 'Rain Showers' };
  if (code >= 95 && code <= 99) return { hi: 'आंधी व बिजली', en: 'Thunderstorm' };
  return { hi: 'सामान्य मौसम', en: 'Fair' };
}

function getAqiCategory(aqi: number | null): {
  labelHi: string;
  labelEn: string;
  tone: 'good' | 'moderate' | 'poor' | 'severe' | 'unknown';
} {
  if (aqi === null || !Number.isFinite(aqi)) {
    return { labelHi: 'उपलब्ध नहीं', labelEn: 'N/A', tone: 'unknown' };
  }
  if (aqi <= 50) return { labelHi: 'अच्छा', labelEn: 'Good', tone: 'good' };
  if (aqi <= 100) return { labelHi: 'मध्यम', labelEn: 'Moderate', tone: 'moderate' };
  if (aqi <= 150) return { labelHi: 'खराब', labelEn: 'Poor', tone: 'poor' };
  if (aqi <= 200) return { labelHi: 'काफी खराब', labelEn: 'Unhealthy', tone: 'poor' };
  return { labelHi: 'गंभीर', labelEn: 'Severe', tone: 'severe' };
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number, headers?: Record<string, string>) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function reverseGeocode(lat: number, lon: number): Promise<{ city: string; region: string } | null> {
  // Primary: BigDataCloud free client/server reverse geocode (fast, no key)
  const bdc = (await fetchJsonWithTimeout(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`,
    3000
  )) as { city?: string; locality?: string; principalSubdivision?: string } | null;

  if (bdc && (bdc.city || bdc.locality)) {
    return {
      city: bdc.city || bdc.locality || '',
      region: bdc.principalSubdivision || '',
    };
  }

  // Fallback: OpenStreetMap Nominatim
  const nom = (await fetchJsonWithTimeout(
    `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=jsonv2&zoom=10`,
    3000,
    { 'User-Agent': 'KhabarCutNews/1.0 (https://khabarcut.in)' }
  )) as { address?: Record<string, string> } | null;

  if (nom?.address) {
    const city =
      nom.address.city ||
      nom.address.town ||
      nom.address.county ||
      nom.address.state_district ||
      '';
    if (city) {
      return { city, region: nom.address.state || '' };
    }
  }
  return null;
}

export async function GET(request: Request) {
  const ip = getClientIp(request);
  const rate = weatherLimiter.consume(`weather:${ip}`);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: 'Too many requests' },
      { status: 429, headers: { 'Retry-After': String(rate.retryAfter || 15) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const rawLat = searchParams.get('lat');
  const rawLon = searchParams.get('lon');
  const cityKey = searchParams.get('city')?.trim().toLowerCase();

  let lat = CITY_PRESETS.delhi.lat;
  let lon = CITY_PRESETS.delhi.lon;
  let cityName = CITY_PRESETS.delhi.nameHi;
  let cityNameEn = CITY_PRESETS.delhi.nameEn;
  let region = CITY_PRESETS.delhi.region;
  let source: 'gps' | 'ip' | 'city' | 'default' = 'default';
  let activeCityId = 'delhi';

  const parsedLat = rawLat !== null ? Number(rawLat) : NaN;
  const parsedLon = rawLon !== null ? Number(rawLon) : NaN;

  if (
    Number.isFinite(parsedLat) &&
    Number.isFinite(parsedLon) &&
    parsedLat >= -90 &&
    parsedLat <= 90 &&
    parsedLon >= -180 &&
    parsedLon <= 180
  ) {
    lat = Math.round(parsedLat * 10000) / 10000;
    lon = Math.round(parsedLon * 10000) / 10000;
    source = 'gps';
    activeCityId = 'current';
    cityName = 'आपकी लोकेशन';
    cityNameEn = 'Your Location';
    region = '';
  } else if (cityKey && CITY_PRESETS[cityKey]) {
    const preset = CITY_PRESETS[cityKey];
    lat = preset.lat;
    lon = preset.lon;
    cityName = preset.nameHi;
    cityNameEn = preset.nameEn;
    region = preset.region;
    activeCityId = preset.id;
    source = 'city';
  } else {
    // Automatic Edge IP detection (Vercel / Cloudflare) — zero permission popup
    const edgeLat = Number(request.headers.get('x-vercel-ip-latitude'));
    const edgeLon = Number(request.headers.get('x-vercel-ip-longitude'));
    const edgeCity = decodeHeaderValue(request.headers.get('x-vercel-ip-city'));
    const edgeRegion = decodeHeaderValue(request.headers.get('x-vercel-ip-country-region'));

    if (
      Number.isFinite(edgeLat) &&
      Number.isFinite(edgeLon) &&
      edgeLat >= -90 &&
      edgeLat <= 90 &&
      edgeLon >= -180 &&
      edgeLon <= 180
    ) {
      lat = edgeLat;
      lon = edgeLon;
      source = 'ip';
      activeCityId = 'current';
      if (edgeCity) {
        cityName = edgeCity;
        cityNameEn = edgeCity;
      } else {
        cityName = 'आपका क्षेत्र';
        cityNameEn = 'Your Area';
      }
      region = edgeRegion || '';
    }
  }

  const forecastUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&daily=temperature_2m_max,temperature_2m_min&timezone=Asia%2FKolkata&forecast_days=1`;
  const aqiUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5&timezone=Asia%2FKolkata`;

  const [forecastRaw, aqiRaw, geo] = await Promise.all([
    fetchJsonWithTimeout(forecastUrl, 4500),
    fetchJsonWithTimeout(aqiUrl, 4000),
    source === 'gps' ? reverseGeocode(lat, lon) : Promise.resolve(null),
  ]);

  if (geo?.city) {
    cityName = geo.city;
    cityNameEn = geo.city;
    if (geo.region) region = geo.region;
  }

  const forecast = forecastRaw as {
    current?: {
      temperature_2m?: number;
      relative_humidity_2m?: number;
      apparent_temperature?: number;
      weather_code?: number;
      wind_speed_10m?: number;
      is_day?: number;
    };
    daily?: {
      temperature_2m_max?: number[];
      temperature_2m_min?: number[];
    };
  } | null;

  const aqiJson = aqiRaw as {
    current?: { us_aqi?: number; pm2_5?: number };
  } | null;

  const tempRaw = forecast?.current?.temperature_2m;
  const weatherCode = Number(forecast?.current?.weather_code ?? -1);
  const cond = getConditionLabels(weatherCode);

  const aqiVal =
    typeof aqiJson?.current?.us_aqi === 'number' && Number.isFinite(aqiJson.current.us_aqi)
      ? Math.round(aqiJson.current.us_aqi)
      : null;
  const aqiCat = getAqiCategory(aqiVal);

  const updatedIst = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
    .format(new Date())
    .toUpperCase();

  return NextResponse.json(
    {
      live: typeof tempRaw === 'number' && Number.isFinite(tempRaw),
      source,
      activeCityId,
      cityName,
      cityNameEn,
      region,
      lat,
      lon,
      tempC: typeof tempRaw === 'number' && Number.isFinite(tempRaw) ? Math.round(tempRaw) : null,
      feelsLikeC:
        typeof forecast?.current?.apparent_temperature === 'number'
          ? Math.round(forecast.current.apparent_temperature)
          : null,
      highC:
        typeof forecast?.daily?.temperature_2m_max?.[0] === 'number'
          ? Math.round(forecast.daily.temperature_2m_max[0])
          : null,
      lowC:
        typeof forecast?.daily?.temperature_2m_min?.[0] === 'number'
          ? Math.round(forecast.daily.temperature_2m_min[0])
          : null,
      humidity:
        typeof forecast?.current?.relative_humidity_2m === 'number'
          ? Math.round(forecast.current.relative_humidity_2m)
          : null,
      windKmh:
        typeof forecast?.current?.wind_speed_10m === 'number'
          ? Math.round(forecast.current.wind_speed_10m)
          : null,
      isDay: forecast?.current?.is_day === 1,
      weatherCode,
      conditionHi: typeof tempRaw === 'number' ? cond.hi : 'उपलब्ध नहीं',
      conditionEn: typeof tempRaw === 'number' ? cond.en : 'Unavailable',
      aqi: aqiVal,
      pm25:
        typeof aqiJson?.current?.pm2_5 === 'number'
          ? Math.round(aqiJson.current.pm2_5 * 10) / 10
          : null,
      aqiLabelHi: aqiCat.labelHi,
      aqiLabelEn: aqiCat.labelEn,
      aqiTone: aqiCat.tone,
      updatedIst: `${updatedIst} IST`,
      cities: Object.values(CITY_PRESETS).map((c) => ({
        id: c.id,
        nameHi: c.nameHi,
        nameEn: c.nameEn,
      })),
    },
    {
      headers: {
        // Never CDN-cache IP/GPS-personalized weather across different visitors
        'Cache-Control':
          source === 'city'
            ? 'public, s-maxage=300, stale-while-revalidate=600'
            : 'private, no-store, max-age=0',
      },
    }
  );
}
