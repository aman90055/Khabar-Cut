'use client';

import * as React from 'react';
import {
  TrendingUp,
  TrendingDown,
  CloudSun,
  CloudRain,
  CloudFog,
  Sun,
  Moon,
  RefreshCw,
  Coins,
  BarChart2,
  Globe2,
  LocateFixed,
  MapPin,
  Droplets,
  Wind,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLanguage } from '@/components/providers/language-provider';

interface LiveQuote {
  id: string;
  label: string;
  subLabel?: string;
  value: string;
  changeText: string;
  changePct: string;
  isPositive: boolean;
  group: 'commodity' | 'index' | 'fx_crypto';
}

interface LiveMarketPayload {
  live: boolean;
  serverNow: number;
  updatedIst: string;
  quotes: LiveQuote[];
}

interface LiveWeatherPayload {
  live: boolean;
  source: 'gps' | 'ip' | 'city' | 'default';
  activeCityId: string;
  cityName: string;
  cityNameEn: string;
  region: string;
  tempC: number | null;
  feelsLikeC: number | null;
  highC: number | null;
  lowC: number | null;
  humidity: number | null;
  windKmh: number | null;
  isDay: boolean;
  weatherCode: number;
  conditionHi: string;
  conditionEn: string;
  aqi: number | null;
  aqiLabelHi: string;
  aqiLabelEn: string;
  aqiTone: 'good' | 'moderate' | 'poor' | 'severe' | 'unknown';
  updatedIst: string;
  cities: Array<{ id: string; nameHi: string; nameEn: string }>;
}

const WEATHER_PREF_KEY = 'kc_weather_pref_v1';

const DEFAULT_CITIES = [
  { id: 'delhi', nameHi: 'दिल्ली', nameEn: 'New Delhi' },
  { id: 'ranchi', nameHi: 'रांची', nameEn: 'Ranchi' },
  { id: 'patna', nameHi: 'पटना', nameEn: 'Patna' },
  { id: 'lucknow', nameHi: 'लखनऊ', nameEn: 'Lucknow' },
  { id: 'mumbai', nameHi: 'मुंबई', nameEn: 'Mumbai' },
];

const AQI_TONE_CLASSES: Record<LiveWeatherPayload['aqiTone'], string> = {
  good: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300',
  moderate: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  poor: 'bg-orange-100 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300',
  severe: 'bg-red-100 text-red-800 dark:bg-red-950/50 dark:text-red-300',
  unknown: 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
};

function WeatherIcon({ code, isDay }: { code: number; isDay: boolean }) {
  if (code >= 51 && code <= 99) return <CloudRain className="w-6 h-6 text-sky-500 shrink-0" />;
  if (code === 45 || code === 48) return <CloudFog className="w-6 h-6 text-slate-400 shrink-0" />;
  if (code === 0) {
    return isDay ? (
      <Sun className="w-6 h-6 text-amber-500 shrink-0" />
    ) : (
      <Moon className="w-6 h-6 text-indigo-300 shrink-0" />
    );
  }
  return <CloudSun className="w-6 h-6 text-amber-500 shrink-0" />;
}

export function MarketWidget() {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const [tab, setTab] = React.useState<'all' | 'commodity' | 'index'>('all');
  const [market, setMarket] = React.useState<LiveMarketPayload | null>(null);
  const [weather, setWeather] = React.useState<LiveWeatherPayload | null>(null);
  const [selectedCity, setSelectedCity] = React.useState<string>('auto');
  const [loadingMarket, setLoadingMarket] = React.useState(true);
  const [loadingWeather, setLoadingWeather] = React.useState(true);
  const [locating, setLocating] = React.useState(false);
  const [refreshing, setRefreshing] = React.useState(false);

  const fetchWeather = React.useCallback(async (params: string) => {
    setLoadingWeather(true);
    try {
      const res = await fetch(`/api/public/live-weather${params}`, { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as LiveWeatherPayload;
      if (json && json.cityName) {
        setWeather(json);
      }
    } catch {
      // keep previous reading
    } finally {
      setLoadingWeather(false);
    }
  }, []);

  const fetchMarket = React.useCallback(async () => {
    try {
      const res = await fetch('/api/public/live-market', { cache: 'no-store' });
      if (!res.ok) return;
      const json = (await res.json()) as LiveMarketPayload;
      if (json && Array.isArray(json.quotes)) {
        setMarket(json);
      }
    } catch {
      // keep previous reading
    } finally {
      setLoadingMarket(false);
    }
  }, []);

  // Initial load: read saved preference (GPS coords or city) or auto-detect via IP
  React.useEffect(() => {
    let active = true;
    let query = '';
    try {
      const savedRaw = window.localStorage.getItem(WEATHER_PREF_KEY);
      if (savedRaw) {
        const saved = JSON.parse(savedRaw) as {
          mode?: 'gps' | 'city';
          lat?: number;
          lon?: number;
          city?: string;
        };
        if (saved.mode === 'gps' && typeof saved.lat === 'number' && typeof saved.lon === 'number') {
          query = `?lat=${saved.lat}&lon=${saved.lon}`;
          void Promise.resolve().then(() => {
            if (active) setSelectedCity('gps');
          });
        } else if (saved.mode === 'city' && saved.city) {
          query = `?city=${encodeURIComponent(saved.city)}`;
          const savedCity = saved.city;
          void Promise.resolve().then(() => {
            if (active) setSelectedCity(savedCity);
          });
        }
      }
    } catch {}

    fetch(`/api/public/live-weather${query}`, { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: LiveWeatherPayload | null) => {
        if (!active) return;
        if (json && json.cityName) setWeather(json);
        setLoadingWeather(false);
      })
      .catch(() => {
        if (active) setLoadingWeather(false);
      });

    const loadMarketNow = () => {
      fetch('/api/public/live-market', { cache: 'no-store' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json: LiveMarketPayload | null) => {
          if (!active) return;
          if (json && Array.isArray(json.quotes)) setMarket(json);
          setLoadingMarket(false);
        })
        .catch(() => {
          if (active) setLoadingMarket(false);
        });
    };

    loadMarketNow();
    const interval = setInterval(loadMarketNow, 60_000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error(
        isEn
          ? 'Geolocation is not supported in this browser.'
          : 'इस ब्राउज़र में लोकेशन सुविधा उपलब्ध नहीं है।'
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Math.round(pos.coords.latitude * 10000) / 10000;
        const lon = Math.round(pos.coords.longitude * 10000) / 10000;
        try {
          window.localStorage.setItem(
            WEATHER_PREF_KEY,
            JSON.stringify({ mode: 'gps', lat, lon })
          );
        } catch {}
        setSelectedCity('gps');
        await fetchWeather(`?lat=${lat}&lon=${lon}`);
        setLocating(false);
        toast.success(
          isEn ? 'Live GPS location weather updated!' : 'आपकी लाइव लोकेशन का मौसम अपडेट हो गया!'
        );
      },
      (err) => {
        setLocating(false);
        const msg =
          err.code === err.PERMISSION_DENIED
            ? isEn
              ? 'Location permission denied — showing approximate/selected city.'
              : 'लोकेशन परमिशन बंद है — आप सूची से अपना शहर चुन सकते हैं।'
            : isEn
            ? 'Could not detect exact GPS location.'
            : 'लोकेशन नहीं मिल सकी — कृपया शहर चुनें।';
        toast.error(msg);
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  };

  const handleCitySelect = async (value: string) => {
    setSelectedCity(value);
    if (value === 'auto') {
      try {
        window.localStorage.removeItem(WEATHER_PREF_KEY);
      } catch {}
      await fetchWeather('');
      return;
    }
    if (value === 'gps') {
      handleLocateMe();
      return;
    }
    try {
      window.localStorage.setItem(WEATHER_PREF_KEY, JSON.stringify({ mode: 'city', city: value }));
    } catch {}
    await fetchWeather(`?city=${encodeURIComponent(value)}`);
  };

  const handleManualRefresh = async () => {
    setRefreshing(true);
    const weatherQuery =
      selectedCity === 'auto'
        ? ''
        : selectedCity === 'gps' && weather?.source === 'gps'
        ? (() => {
            try {
              const saved = JSON.parse(window.localStorage.getItem(WEATHER_PREF_KEY) || '{}') as {
                lat?: number;
                lon?: number;
              };
              return typeof saved.lat === 'number' && typeof saved.lon === 'number'
                ? `?lat=${saved.lat}&lon=${saved.lon}`
                : '';
            } catch {
              return '';
            }
          })()
        : `?city=${encodeURIComponent(selectedCity)}`;
    await Promise.all([fetchMarket(), fetchWeather(weatherQuery)]);
    setRefreshing(false);
  };

  const quotes = React.useMemo(() => {
    const list = market?.quotes || [];
    if (tab === 'commodity') return list.filter((q) => q.group === 'commodity');
    if (tab === 'index') return list.filter((q) => q.group !== 'commodity');
    return list;
  }, [market, tab]);

  const cities = weather?.cities || DEFAULT_CITIES;
  const displayCity = weather ? (isEn ? weather.cityNameEn : weather.cityName) : isEn ? 'Detecting...' : 'खोज रहे हैं...';
  const conditionText = weather ? (isEn ? weather.conditionEn : weather.conditionHi) : '—';
  const sourceBadge =
    weather?.source === 'gps'
      ? isEn
        ? 'GPS Live'
        : 'GPS लाइव'
      : weather?.source === 'ip'
      ? isEn
        ? 'Auto Area'
        : 'ऑटो क्षेत्र'
      : isEn
      ? 'Live'
      : 'लाइव';

  return (
    <div
      id="live-weather-widget"
      className="w-full bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-4 sm:p-5 shadow-sm space-y-3.5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b-2 border-[#101A2C] dark:border-[#C8A45D] pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-600/10 text-emerald-700 dark:text-emerald-400 text-[9px] font-extrabold uppercase">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
            LIVE
          </span>
          <span className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-[#101A2C] dark:text-white truncate">
            {isEn ? 'Live Weather & Market' : 'मौसम, गोल्ड व बाज़ार'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => void handleManualRefresh()}
          disabled={refreshing}
          aria-label={isEn ? 'Refresh live data' : 'लाइव डेटा रिफ्रेश करें'}
          className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] hover:bg-slate-100 dark:hover:bg-white/10 transition-colors cursor-pointer disabled:opacity-50"
          title={isEn ? 'Refresh live rates & weather' : 'ताज़ा रेट व मौसम देखें'}
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* Live Location Weather Card */}
      <div className="rounded-xl bg-gradient-to-br from-[#F7F8FA] to-white dark:from-[#0B1220] dark:to-[#132038] border border-slate-200/80 dark:border-white/10 p-3 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <WeatherIcon code={weather?.weatherCode ?? -1} isDay={weather?.isDay ?? true} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-0.5 text-xs font-black text-[#101A2C] dark:text-white truncate">
                  <MapPin className="w-3 h-3 text-[#D71920] shrink-0" />
                  {displayCity}
                </span>
                <span className="px-1.5 py-0.5 rounded bg-[#D71920]/8 dark:bg-[#C8A45D]/15 text-[#101A2C] dark:text-[#C8A45D] text-[8.5px] font-black uppercase">
                  {sourceBadge}
                </span>
              </div>
              <p className="text-[10.5px] text-[#727B89] dark:text-slate-400 truncate">
                {conditionText}
                {weather?.region && !displayCity.toLowerCase().includes(weather.region.toLowerCase())
                  ? ` · ${weather.region}`
                  : ''}
              </p>
            </div>
          </div>

          <div className="text-right shrink-0">
            <p className="text-2xl font-black text-[#101A2C] dark:text-white leading-none tabular-nums">
              {loadingWeather ? '—' : weather?.tempC !== null && weather?.tempC !== undefined ? `${weather.tempC}°C` : '—'}
            </p>
            {weather?.highC !== null && weather?.lowC !== null && weather?.highC !== undefined && weather?.lowC !== undefined && (
              <p className="text-[9.5px] font-bold text-[#727B89] dark:text-slate-400 mt-1 tabular-nums">
                H {weather.highC}° · L {weather.lowC}°
              </p>
            )}
          </div>
        </div>

        {/* Humidity, Wind & Live AQI Row */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 dark:border-white/10 text-[10px] font-bold text-slate-600 dark:text-slate-300">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Droplets className="w-3 h-3 text-sky-500" />
              {weather?.humidity !== null && weather?.humidity !== undefined ? `${weather.humidity}%` : '—'}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Wind className="w-3 h-3 text-slate-400" />
              {weather?.windKmh !== null && weather?.windKmh !== undefined ? `${weather.windKmh} km/h` : '—'}
            </span>
          </div>

          {weather?.aqi !== null && weather?.aqi !== undefined && (
            <span
              className={`px-2 py-0.5 rounded-full text-[9.5px] font-black tabular-nums ${
                AQI_TONE_CLASSES[weather.aqiTone]
              }`}
            >
              AQI {weather.aqi} ({isEn ? weather.aqiLabelEn : weather.aqiLabelHi})
            </span>
          )}
        </div>

        {/* GPS Locate Button + City Selector */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={locating}
            className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#D71920] hover:bg-[#AE1218] text-white text-[10px] font-bold transition-colors cursor-pointer disabled:opacity-60 shrink-0"
            title={isEn ? 'Use my exact GPS location' : 'मेरी सटीक लाइव लोकेशन चुनें'}
          >
            {locating ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <LocateFixed className="w-3 h-3" />
            )}
            <span>{isEn ? 'Locate Me' : 'मेरी लोकेशन'}</span>
          </button>

          <select
            value={selectedCity}
            onChange={(e) => void handleCitySelect(e.target.value)}
            aria-label={isEn ? 'Select city' : 'शहर चुनें'}
            className="flex-1 min-w-0 text-[11px] font-bold bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-white/15 rounded-lg px-2 py-1.5 text-slate-700 dark:text-slate-200 outline-none focus:border-[#D71920]"
          >
            <option value="auto">{isEn ? 'Auto Detect (IP)' : 'ऑटो लोकेशन'}</option>
            {selectedCity === 'gps' && (
              <option value="gps">{isEn ? `GPS: ${displayCity}` : `GPS: ${displayCity}`}</option>
            )}
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {isEn ? c.nameEn : c.nameHi}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-white/5">
        {[
          { key: 'all' as const, label: isEn ? 'All Live' : 'सभी लाइव', Icon: Globe2 },
          { key: 'commodity' as const, label: isEn ? 'Gold / Oil' : 'गोल्ड/ऑयल', Icon: Coins },
          { key: 'index' as const, label: isEn ? 'Stocks / FX' : 'शेयर/डॉलर', Icon: BarChart2 },
        ].map(({ key, label, Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[10px] font-extrabold transition-all cursor-pointer ${
              tab === key
                ? 'bg-white dark:bg-[#0D1526] text-[#D71920] shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Icon className="w-3 h-3" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Live Quotes List */}
      {loadingMarket ? (
        <div className="space-y-2 py-1 animate-pulse">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-8 rounded-lg bg-slate-100 dark:bg-white/5" />
          ))}
        </div>
      ) : quotes.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center">
          {isEn
            ? 'Live market data unavailable — please refresh.'
            : 'लाइव मार्केट डेटा अभी उपलब्ध नहीं है — कृपया रिफ्रेश करें।'}
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-white/5">
          {quotes.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <span
                  className={`block text-xs font-extrabold ${
                    item.id === 'gold-24k'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {item.label}
                </span>
                {item.subLabel && (
                  <span className="block text-[9.5px] text-slate-400 font-medium truncate">
                    {item.subLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-xs font-black text-slate-900 dark:text-white tabular-nums">
                  {item.value}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
                    item.isPositive
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                      : 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400'
                  }`}
                >
                  {item.isPositive ? (
                    <TrendingUp className="w-2.5 h-2.5" />
                  ) : (
                    <TrendingDown className="w-2.5 h-2.5" />
                  )}
                  {item.changePct}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Live Sync Timestamp */}
      <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/10 text-[10px] text-slate-400 font-semibold">
        <span>Open-Meteo + NSE/Global</span>
        <span>
          {weather?.updatedIst || market?.updatedIst
            ? `${isEn ? 'Updated' : 'अपडेट'}: ${weather?.updatedIst || market?.updatedIst}`
            : isEn
            ? 'Syncing...'
            : 'सिंक हो रहा है...'}
        </span>
      </div>
    </div>
  );
}
