'use client';

import * as React from 'react';
import { CloudSun, Wind } from 'lucide-react';

interface StateWeatherBadgeProps {
  stateSlug: string;
}

const STATE_WEATHER_CITY: Record<string, string> = {
  jharkhand: 'ranchi',
  bihar: 'patna',
  'uttar-pradesh': 'lucknow',
  delhi: 'delhi',
  maharashtra: 'mumbai',
  'west-bengal': 'kolkata',
  rajasthan: 'jaipur',
  'madhya-pradesh': 'bhopal',
  chhattisgarh: 'raipur',
  odisha: 'bhubaneswar',
  karnataka: 'bengaluru',
  telangana: 'hyderabad',
  'tamil-nadu': 'chennai',
  gujarat: 'ahmedabad',
  chandigarh: 'chandigarh',
  punjab: 'chandigarh',
  haryana: 'chandigarh',
  assam: 'guwahati',
};

interface WeatherPayload {
  live?: boolean;
  cityName?: string;
  tempC?: number | null;
  conditionHi?: string;
  aqi?: number | null;
  aqiLabelHi?: string;
  aqiTone?: 'good' | 'moderate' | 'poor' | 'severe' | 'unknown';
}

const TONE_CLASS: Record<string, string> = {
  good: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60',
  moderate: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60',
  poor: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800/60',
  severe: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-300 dark:border-red-800/60',
  unknown: 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-white/5 dark:text-slate-300 dark:border-white/10',
};

export function StateWeatherBadge({ stateSlug }: StateWeatherBadgeProps) {
  const cityId = STATE_WEATHER_CITY[stateSlug];
  const [data, setData] = React.useState<WeatherPayload | null>(null);

  React.useEffect(() => {
    if (!cityId) return;
    let alive = true;
    fetch(`/api/public/live-weather?city=${encodeURIComponent(cityId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json: WeatherPayload | null) => {
        if (!alive || !json || !json.live || typeof json.tempC !== 'number') return;
        setData(json);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [cityId]);

  if (!cityId || !data || typeof data.tempC !== 'number') return null;

  const tone = data.aqiTone || 'unknown';

  return (
    <div className="inline-flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E6ED] dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] px-3 py-2 text-xs shadow-xs">
      <span className="inline-flex items-center gap-1.5 font-extrabold text-[#101A2C] dark:text-white">
        <CloudSun className="w-4 h-4 text-[#C8A45D]" />
        <span>{data.cityName}</span>
        <span className="tabular-nums text-[#D71920]">{data.tempC}°C</span>
      </span>
      {data.conditionHi && (
        <span className="text-[11px] font-medium text-[#727B89] dark:text-slate-400">
          {data.conditionHi}
        </span>
      )}
      {typeof data.aqi === 'number' && (
        <span
          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-bold tabular-nums ${
            TONE_CLASS[tone] || TONE_CLASS.unknown
          }`}
        >
          <Wind className="w-3 h-3" />
          AQI {data.aqi} · {data.aqiLabelHi}
        </span>
      )}
    </div>
  );
}
