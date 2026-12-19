'use client';

import * as React from 'react';
import Link from 'next/link';
import { MapPin, Search, Compass, ArrowUpRight } from 'lucide-react';
import type { State } from '@/types/supabase';

type ZoneKey = 'all' | 'states' | 'uts' | 'north' | 'east' | 'central' | 'west' | 'south' | 'northeast';

interface GeoMeta {
  zone: Exclude<ZoneKey, 'all' | 'states' | 'uts'> | 'ut';
  isUt?: boolean;
  english: string;
  // Grid placement inside stylized 9x9 accessible India cartogram
  row: number;
  col: number;
}

const GEO_META: Record<string, GeoMeta> = {
  // North & Northern UTs
  ladakh: { zone: 'ut', isUt: true, english: 'Ladakh', row: 1, col: 4 },
  'jammu-and-kashmir': { zone: 'ut', isUt: true, english: 'Jammu & Kashmir', row: 1, col: 3 },
  'himachal-pradesh': { zone: 'north', english: 'Himachal Pradesh', row: 2, col: 4 },
  punjab: { zone: 'north', english: 'Punjab', row: 2, col: 3 },
  chandigarh: { zone: 'ut', isUt: true, english: 'Chandigarh', row: 2, col: 2 },
  uttarakhand: { zone: 'north', english: 'Uttarakhand', row: 2, col: 5 },
  haryana: { zone: 'north', english: 'Haryana', row: 3, col: 3 },
  delhi: { zone: 'ut', isUt: true, english: 'Delhi', row: 3, col: 4 },
  'uttar-pradesh': { zone: 'north', english: 'Uttar Pradesh', row: 3, col: 5 },
  rajasthan: { zone: 'north', english: 'Rajasthan', row: 3, col: 2 },

  // East & North-East
  bihar: { zone: 'east', english: 'Bihar', row: 3, col: 6 },
  sikkim: { zone: 'northeast', english: 'Sikkim', row: 2, col: 7 },
  'arunachal-pradesh': { zone: 'northeast', english: 'Arunachal Pradesh', row: 2, col: 9 },
  assam: { zone: 'northeast', english: 'Assam', row: 3, col: 8 },
  nagaland: { zone: 'northeast', english: 'Nagaland', row: 3, col: 9 },
  meghalaya: { zone: 'northeast', english: 'Meghalaya', row: 4, col: 8 },
  manipur: { zone: 'northeast', english: 'Manipur', row: 4, col: 9 },
  tripura: { zone: 'northeast', english: 'Tripura', row: 5, col: 8 },
  mizoram: { zone: 'northeast', english: 'Mizoram', row: 5, col: 9 },

  // Central & East
  gujarat: { zone: 'west', english: 'Gujarat', row: 4, col: 2 },
  'madhya-pradesh': { zone: 'central', english: 'Madhya Pradesh', row: 4, col: 4 },
  chhattisgarh: { zone: 'central', english: 'Chhattisgarh', row: 4, col: 5 },
  jharkhand: { zone: 'east', english: 'Jharkhand', row: 4, col: 6 },
  'west-bengal': { zone: 'east', english: 'West Bengal', row: 4, col: 7 },
  odisha: { zone: 'east', english: 'Odisha', row: 5, col: 6 },

  // West
  'dadra-nagar-haveli-daman-diu': {
    zone: 'ut',
    isUt: true,
    english: 'Dadra & Nagar Haveli and Daman & Diu',
    row: 5,
    col: 2,
  },
  maharashtra: { zone: 'west', english: 'Maharashtra', row: 5, col: 3 },
  telangana: { zone: 'south', english: 'Telangana', row: 5, col: 4 },
  'andhra-pradesh': { zone: 'south', english: 'Andhra Pradesh', row: 6, col: 5 },
  goa: { zone: 'west', english: 'Goa', row: 6, col: 2 },

  // South & Island UTs
  karnataka: { zone: 'south', english: 'Karnataka', row: 6, col: 3 },
  kerala: { zone: 'south', english: 'Kerala', row: 7, col: 3 },
  'tamil-nadu': { zone: 'south', english: 'Tamil Nadu', row: 7, col: 4 },
  puducherry: { zone: 'ut', isUt: true, english: 'Puducherry', row: 7, col: 5 },
  lakshadweep: { zone: 'ut', isUt: true, english: 'Lakshadweep', row: 8, col: 2 },
  'andaman-and-nicobar': { zone: 'ut', isUt: true, english: 'Andaman & Nicobar Islands', row: 8, col: 7 },
};

const ZONE_TABS: Array<{ key: ZoneKey; label: string }> = [
  { key: 'all', label: 'सभी (36)' },
  { key: 'states', label: '28 राज्य' },
  { key: 'uts', label: '8 UT' },
  { key: 'north', label: 'उत्तर' },
  { key: 'east', label: 'पूर्व' },
  { key: 'central', label: 'मध्य' },
  { key: 'west', label: 'पश्चिम' },
  { key: 'south', label: 'दक्षिण' },
  { key: 'northeast', label: 'पूर्वोत्तर' },
];

const ZONE_COLORS: Record<string, string> = {
  north: 'bg-[#101A2C] text-white hover:bg-[#D71920] border-[#101A2C]',
  east: 'bg-[#D71920] text-white hover:bg-[#101A2C] border-[#D71920]',
  central: 'bg-[#B45309] text-white hover:bg-[#101A2C] border-[#B45309]',
  west: 'bg-[#1D4ED8] text-white hover:bg-[#101A2C] border-[#1D4ED8]',
  south: 'bg-[#047857] text-white hover:bg-[#101A2C] border-[#047857]',
  northeast: 'bg-[#6D28D9] text-white hover:bg-[#101A2C] border-[#6D28D9]',
  ut: 'bg-[#C8A45D] text-[#101A2C] hover:bg-[#101A2C] hover:text-white border-[#C8A45D]',
};

const ZONE_LEGEND: Array<{ key: string; label: string; swatch: string }> = [
  { key: 'north', label: 'उत्तर भारत', swatch: 'bg-[#101A2C]' },
  { key: 'east', label: 'पूर्व भारत', swatch: 'bg-[#D71920]' },
  { key: 'central', label: 'मध्य भारत', swatch: 'bg-[#B45309]' },
  { key: 'west', label: 'पश्चिम भारत', swatch: 'bg-[#1D4ED8]' },
  { key: 'south', label: 'दक्षिण भारत', swatch: 'bg-[#047857]' },
  { key: 'northeast', label: 'पूर्वोत्तर', swatch: 'bg-[#6D28D9]' },
  { key: 'ut', label: 'केंद्र शासित (UT)', swatch: 'bg-[#C8A45D]' },
];

export interface MapDistrictItem {
  id: string;
  name: string;
  slug: string;
  stateId: string;
  stateName: string;
  stateSlug: string;
}

export function IndiaRegionalMap({
  states,
  districts = [],
}: {
  states: State[];
  districts?: MapDistrictItem[];
}) {
  const [zone, setZone] = React.useState<ZoneKey>('all');
  const [query, setQuery] = React.useState('');
  const [hovered, setHovered] = React.useState<State | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const districtCountByState = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const d of districts) {
      counts.set(d.stateId, (counts.get(d.stateId) || 0) + 1);
    }
    return counts;
  }, [districts]);

  const matchingDistricts = React.useMemo(() => {
    if (!normalizedQuery) return [];
    return districts
      .filter(
        (d) =>
          d.name.toLowerCase().includes(normalizedQuery) ||
          d.slug.toLowerCase().includes(normalizedQuery) ||
          d.stateName.toLowerCase().includes(normalizedQuery)
      )
      .slice(0, 18);
  }, [districts, normalizedQuery]);

  const matchesFilter = React.useCallback(
    (st: State) => {
      const meta = GEO_META[st.slug];
      if (zone === 'states' && meta?.isUt) return false;
      if (zone === 'uts' && !meta?.isUt) return false;
      if (
        zone !== 'all' &&
        zone !== 'states' &&
        zone !== 'uts' &&
        meta?.zone !== zone
      ) {
        return false;
      }

      if (!normalizedQuery) return true;
      return (
        st.name.toLowerCase().includes(normalizedQuery) ||
        st.slug.toLowerCase().includes(normalizedQuery) ||
        (st.code || '').toLowerCase().includes(normalizedQuery) ||
        (meta?.english || '').toLowerCase().includes(normalizedQuery)
      );
    },
    [zone, normalizedQuery]
  );

  const filteredStates = React.useMemo(
    () => states.filter(matchesFilter),
    [states, matchesFilter]
  );

  const regularStates = filteredStates.filter((s) => !GEO_META[s.slug]?.isUt);
  const unionTerritories = filteredStates.filter((s) => Boolean(GEO_META[s.slug]?.isUt));

  return (
    <div className="space-y-8">
      {/* Interactive Cartogram Map Card */}
      <section
        aria-label="भारत का इंटरैक्टिव राज्य मानचित्र"
        className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1526] p-4 sm:p-6 shadow-sm"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#101A2C] dark:text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#D71920]" />
              इंटरैक्टिव भारत क्षेत्रीय मानचित्र (28 राज्य • 8 UT)
            </h2>
            <p className="text-xs text-[#727B89] dark:text-slate-400 mt-0.5">
              किसी भी राज्य या केंद्र शासित प्रदेश पर क्लिक करें या Tab कुंजी से चुनें।
            </p>
          </div>
          {hovered && (
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#C8A45D]/40 bg-[#F7F8FA] dark:bg-[#101A2C] px-3 py-1.5 text-xs font-bold text-[#101A2C] dark:text-white shrink-0">
              <MapPin className="w-3.5 h-3.5 text-[#D71920]" />
              {hovered.name} ({GEO_META[hovered.slug]?.english || hovered.code})
            </div>
          )}
        </div>

        {/* Desktop Stylized India Tile Map */}
        <div className="overflow-x-auto pb-2">
          <div
            className="grid gap-1.5 min-w-[540px] mx-auto max-w-[740px]"
            style={{
              gridTemplateColumns: 'repeat(9, minmax(0, 1fr))',
              gridTemplateRows: 'repeat(8, minmax(46px, auto))',
            }}
          >
            {states.map((st) => {
              const meta = GEO_META[st.slug];
              if (!meta) return null;
              const isMatched = matchesFilter(st);
              const colorClass = ZONE_COLORS[meta.zone] || ZONE_COLORS.north;

              return (
                <Link
                  key={st.id}
                  href={`/states/${st.slug}`}
                  title={`${st.name} (${meta.english})`}
                  aria-label={`${st.name} — ${meta.english} समाचार`}
                  onMouseEnter={() => setHovered(st)}
                  onFocus={() => setHovered(st)}
                  onMouseLeave={() => setHovered(null)}
                  style={{ gridRow: meta.row, gridColumn: meta.col }}
                  className={`flex flex-col items-center justify-center rounded-lg border px-1 py-1.5 text-center transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D71920] ${colorClass} ${
                    isMatched
                      ? 'opacity-100 shadow-xs hover:scale-105 hover:z-10'
                      : 'opacity-20 grayscale'
                  }`}
                >
                  <span className="text-xs font-black tracking-tight leading-none">
                    {st.code || st.slug.slice(0, 2).toUpperCase()}
                  </span>
                  <span className="text-[9px] font-semibold leading-tight mt-0.5 line-clamp-1 opacity-90">
                    {st.name.split(' ')[0]}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>

        {/* Legend */}
        <div className="mt-4 pt-4 border-t border-slate-100 dark:border-white/10 flex flex-wrap gap-x-4 gap-y-2 text-[11px] font-semibold text-[#727B89] dark:text-slate-300">
          {ZONE_LEGEND.map((item) => (
            <span key={item.key} className="inline-flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-xs ${item.swatch}`} />
              {item.label}
            </span>
          ))}
        </div>
      </section>

      {/* Search & Zone Filter Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="क्षेत्र फ़िल्टर">
          {ZONE_TABS.map((tab) => {
            const active = zone === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setZone(tab.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors border cursor-pointer ${
                  active
                    ? 'bg-[#101A2C] text-white border-[#101A2C] dark:bg-[#D71920] dark:border-[#D71920]'
                    : 'bg-white dark:bg-[#0D1526] text-[#171A21] dark:text-slate-200 border-slate-200 dark:border-white/10 hover:border-[#D71920]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#727B89] absolute left-3 top-2.5" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="राज्य, कोड या जिला खोजें (रांची, JH)..."
            aria-label="राज्य या जिला खोजें"
            className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1526] text-[#171A21] dark:text-white focus:outline-none focus:border-[#D71920]"
          />
        </div>
      </div>

      {/* Instant District Matches */}
      {normalizedQuery && matchingDistricts.length > 0 && (
        <section
          aria-label="मिलते-जुलते जिले"
          className="rounded-xl border border-[#C8A45D]/40 bg-[#FDFBF6] dark:bg-[#101A2C] p-4 space-y-2.5"
        >
          <p className="text-xs font-extrabold text-[#101A2C] dark:text-[#DEC285] flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#D71920]" />
            मिलते-जुलते जिले ({matchingDistricts.length})
          </p>
          <div className="flex flex-wrap gap-2">
            {matchingDistricts.map((dist) => (
              <Link
                key={dist.id}
                href={`/states/${encodeURIComponent(dist.stateSlug)}/${encodeURIComponent(dist.slug)}`}
                prefetch={false}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-[#0D1526] text-xs font-bold text-[#101A2C] dark:text-slate-100 hover:border-[#D71920] hover:text-[#D71920] transition-colors"
              >
                <span>{dist.name}</span>
                <span className="text-[10px] font-medium text-[#727B89] dark:text-slate-400">
                  ({dist.stateName})
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 28 States Directory */}
      {regularStates.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-black text-[#101A2C] dark:text-white border-l-4 border-[#D71920] pl-3">
            राज्य ({regularStates.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {regularStates.map((state) => {
              const meta = GEO_META[state.slug];
              const dCount = districtCountByState.get(state.id) || 0;
              return (
                <Link
                  key={state.id}
                  href={`/states/${state.slug}`}
                  prefetch={false}
                  className="group flex items-center justify-between gap-3 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D1526] hover:border-[#D71920] hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-lg bg-[#101A2C] dark:bg-[#D71920]/20 text-white dark:text-rose-300 font-black text-xs flex items-center justify-center shrink-0">
                      {state.code}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#171A21] dark:text-white group-hover:text-[#D71920] transition-colors truncate">
                        {state.name}
                      </h3>
                      <p className="text-[11px] text-[#727B89] dark:text-slate-400 truncate">
                        {meta?.english || state.slug}
                        {dCount > 0 ? ` · ${dCount} जिले` : ''}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#727B89] group-hover:text-[#D71920] shrink-0" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* 8 Union Territories Directory */}
      {unionTerritories.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-black text-[#101A2C] dark:text-white border-l-4 border-[#C8A45D] pl-3">
            केंद्र शासित प्रदेश ({unionTerritories.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {unionTerritories.map((state) => {
              const meta = GEO_META[state.slug];
              const dCount = districtCountByState.get(state.id) || 0;
              return (
                <Link
                  key={state.id}
                  href={`/states/${state.slug}`}
                  prefetch={false}
                  className="group flex items-center justify-between gap-3 p-4 rounded-xl border border-[#C8A45D]/40 bg-[#FDFBF6] dark:bg-[#101A2C] hover:border-[#D71920] hover:shadow-sm transition-all"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-lg bg-[#C8A45D] text-[#101A2C] font-black text-xs flex items-center justify-center shrink-0">
                      {state.code}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#171A21] dark:text-white group-hover:text-[#D71920] transition-colors truncate">
                        {state.name}
                      </h3>
                      <p className="text-[11px] text-[#727B89] dark:text-slate-400 truncate">
                        {meta?.english || state.slug}
                        {dCount > 0 ? ` · ${dCount} जिले` : ''}
                      </p>
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-[#727B89] group-hover:text-[#D71920] shrink-0" />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {filteredStates.length === 0 && matchingDistricts.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-white/15 py-12 text-center text-sm text-[#727B89]">
          &ldquo;{query}&rdquo; से मेल खाने वाला कोई राज्य, UT या जिला नहीं मिला।
        </div>
      )}
    </div>
  );
}
