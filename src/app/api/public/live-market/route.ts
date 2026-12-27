import { NextResponse } from 'next/server';

export const revalidate = 180;

interface QuoteItem {
  id: string;
  label: string;
  subLabel?: string;
  value: string;
  changeText: string;
  changePct: string;
  isPositive: boolean;
  group: 'commodity' | 'index' | 'fx_crypto';
}

interface CityConfig {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

const CITIES: Record<string, CityConfig> = {
  delhi: { id: 'delhi', name: 'दिल्ली', lat: 28.6139, lon: 77.209 },
  ranchi: { id: 'ranchi', name: 'रांची', lat: 23.3441, lon: 85.3096 },
  patna: { id: 'patna', name: 'पटना', lat: 25.5941, lon: 85.1376 },
  lucknow: { id: 'lucknow', name: 'लखनऊ', lat: 26.8467, lon: 80.9462 },
  mumbai: { id: 'mumbai', name: 'मुंबई', lat: 19.076, lon: 72.8777 },
};

const TROY_OUNCE_GRAMS = 31.1034768;
// Standard India landed import/customs + GST bullion parity factor (~9.2%)
const INDIA_BULLION_PARITY = 1.092;

interface YahooQuoteMeta {
  price: number;
  prev: number;
}

async function fetchYahooQuote(symbol: string): Promise<YahooQuoteMeta | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(
      symbol
    )}?interval=1d&range=2d`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (KhabarCutNews/1.0)' },
      signal: controller.signal,
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const meta = json?.chart?.result?.[0]?.meta;
    const price = Number(meta?.regularMarketPrice);
    const prev = Number(meta?.chartPreviousClose ?? meta?.previousClose ?? price);
    if (!Number.isFinite(price) || price <= 0) return null;
    return { price, prev: Number.isFinite(prev) && prev > 0 ? prev : price };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function weatherLabel(code: number): string {
  if (code === 0) return 'साफ़ मौसम';
  if (code >= 1 && code <= 3) return 'आंशिक बादल';
  if (code === 45 || code === 48) return 'कोहरा';
  if (code >= 51 && code <= 67) return 'हल्की बारिश';
  if (code >= 80 && code <= 99) return 'तेज़ बारिश';
  return 'सामान्य';
}

async function fetchCityWeather(city: CityConfig) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,weather_code&timezone=Asia%2FKolkata`;
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const temp = Number(json?.current?.temperature_2m);
    const code = Number(json?.current?.weather_code ?? 0);
    if (!Number.isFinite(temp)) return null;
    return {
      cityId: city.id,
      cityName: city.name,
      tempC: Math.round(temp * 10) / 10,
      condition: weatherLabel(code),
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function formatChange(current: number, previous: number, decimals = 2, prefix = '') {
  const diff = current - previous;
  const pct = previous > 0 ? (diff / previous) * 100 : 0;
  const sign = diff >= 0 ? '+' : '';
  return {
    changeText: `${sign}${prefix}${diff.toFixed(decimals)}`,
    changePct: `${sign}${pct.toFixed(2)}%`,
    isPositive: diff >= 0,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const cityKey = (searchParams.get('city') || 'delhi').toLowerCase();
  const city = CITIES[cityKey] || CITIES.delhi;

  const [nifty, sensex, usdInr, goldUsd, silverUsd, brentUsd, btcUsd, weather] =
    await Promise.all([
      fetchYahooQuote('^NSEI'),
      fetchYahooQuote('^BSESN'),
      fetchYahooQuote('INR=X'),
      fetchYahooQuote('GC=F'),
      fetchYahooQuote('SI=F'),
      fetchYahooQuote('BZ=F'),
      fetchYahooQuote('BTC-USD'),
      fetchCityWeather(city),
    ]);

  const fxRate = usdInr?.price ?? 92.3;
  const fxPrev = usdInr?.prev ?? fxRate;

  const quotes: QuoteItem[] = [];

  if (goldUsd) {
    const goldInr10g =
      (goldUsd.price / TROY_OUNCE_GRAMS) * 10 * fxRate * INDIA_BULLION_PARITY;
    const prevGoldInr10g =
      (goldUsd.prev / TROY_OUNCE_GRAMS) * 10 * fxPrev * INDIA_BULLION_PARITY;
    const chg = formatChange(goldInr10g, prevGoldInr10g, 0, '₹');
    quotes.push({
      id: 'gold-24k',
      label: 'GOLD 24K (10g)',
      subLabel: `Global $${goldUsd.price.toLocaleString('en-US', { maximumFractionDigits: 1 })}/oz`,
      value: `₹${Math.round(goldInr10g).toLocaleString('en-IN')}`,
      ...chg,
      group: 'commodity',
    });
  }

  if (silverUsd) {
    const silverInrKg =
      (silverUsd.price / TROY_OUNCE_GRAMS) * 1000 * fxRate * INDIA_BULLION_PARITY;
    const prevSilverInrKg =
      (silverUsd.prev / TROY_OUNCE_GRAMS) * 1000 * fxPrev * INDIA_BULLION_PARITY;
    const chg = formatChange(silverInrKg, prevSilverInrKg, 0, '₹');
    quotes.push({
      id: 'silver-kg',
      label: 'SILVER (1kg)',
      subLabel: `Global $${silverUsd.price.toFixed(2)}/oz`,
      value: `₹${Math.round(silverInrKg).toLocaleString('en-IN')}`,
      ...chg,
      group: 'commodity',
    });
  }

  if (nifty) {
    const chg = formatChange(nifty.price, nifty.prev, 2);
    quotes.push({
      id: 'nifty50',
      label: 'NIFTY 50',
      value: nifty.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      ...chg,
      group: 'index',
    });
  }

  if (sensex) {
    const chg = formatChange(sensex.price, sensex.prev, 2);
    quotes.push({
      id: 'sensex',
      label: 'BSE SENSEX',
      value: sensex.price.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      ...chg,
      group: 'index',
    });
  }

  if (usdInr) {
    const chg = formatChange(usdInr.price, usdInr.prev, 2, '₹');
    quotes.push({
      id: 'usdinr',
      label: 'USD / INR',
      value: `₹${usdInr.price.toFixed(2)}`,
      ...chg,
      group: 'fx_crypto',
    });
  }

  if (brentUsd) {
    const chg = formatChange(brentUsd.price, brentUsd.prev, 2, '$');
    quotes.push({
      id: 'brent',
      label: 'CRUDE OIL',
      subLabel: 'Brent / bbl',
      value: `$${brentUsd.price.toFixed(2)}`,
      ...chg,
      group: 'commodity',
    });
  }

  if (btcUsd) {
    const chg = formatChange(btcUsd.price, btcUsd.prev, 0, '$');
    quotes.push({
      id: 'btc',
      label: 'BTC / USD',
      value: `$${Math.round(btcUsd.price).toLocaleString('en-US')}`,
      ...chg,
      group: 'fx_crypto',
    });
  }

  const nowMs = Date.now();
  const updatedIst = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
    .format(new Date(nowMs))
    .toUpperCase();

  return NextResponse.json(
    {
      live: quotes.length > 0,
      serverNow: nowMs,
      updatedIst: `${updatedIst} IST`,
      weather: weather || {
        cityId: city.id,
        cityName: city.name,
        tempC: null,
        condition: 'अपडेट हो रहा है',
      },
      cities: Object.values(CITIES).map((c) => ({ id: c.id, name: c.name })),
      quotes,
    },
    {
      headers: {
        'Cache-Control': 'public, s-maxage=180, stale-while-revalidate=300',
      },
    }
  );
}
