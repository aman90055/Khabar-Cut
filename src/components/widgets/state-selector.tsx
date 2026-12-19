'use client';

import * as React from 'react';
import Link from 'next/link';
import { MapPin, ChevronRight } from 'lucide-react';

const STATES = [
  {
    name: 'उत्तर प्रदेश',
    slug: 'uttar-pradesh',
    districts: [
      { name: 'लखनऊ', slug: 'lucknow' },
      { name: 'कानपुर', slug: 'kanpur' },
      { name: 'वाराणसी', slug: 'varanasi' },
      { name: 'नोएडा', slug: 'noida' },
      { name: 'प्रयागराज', slug: 'prayagraj' },
    ],
  },
  {
    name: 'बिहार',
    slug: 'bihar',
    districts: [
      { name: 'पटना', slug: 'patna' },
      { name: 'गया', slug: 'gaya' },
      { name: 'मुजफ्फरपुर', slug: 'muzaffarpur' },
      { name: 'भागलपुर', slug: 'bhagalpur' },
      { name: 'दरभंगा', slug: 'darbhanga' },
    ],
  },
  {
    name: 'झारखंड',
    slug: 'jharkhand',
    districts: [
      { name: 'रांची', slug: 'ranchi' },
      { name: 'धनबाद', slug: 'dhanbad' },
      { name: 'जमशेदपुर', slug: 'jamshedpur' },
      { name: 'बोकारो', slug: 'bokaro' },
      { name: 'हजारीबाग', slug: 'hazaribagh' },
    ],
  },
  {
    name: 'मध्य प्रदेश',
    slug: 'madhya-pradesh',
    districts: [
      { name: 'भोपाल', slug: 'bhopal' },
      { name: 'इंदौर', slug: 'indore' },
      { name: 'ग्वालियर', slug: 'gwalior' },
      { name: 'जबलपुर', slug: 'jabalpur' },
      { name: 'उज्जैन', slug: 'ujjain' },
    ],
  },
  {
    name: 'राजस्थान',
    slug: 'rajasthan',
    districts: [
      { name: 'जयपुर', slug: 'jaipur' },
      { name: 'जोधपुर', slug: 'jodhpur' },
      { name: 'उदयपुर', slug: 'udaipur' },
      { name: 'कोटा', slug: 'kota' },
      { name: 'अजमेर', slug: 'ajmer' },
    ],
  },
];

export function StateSelector() {
  const [activeStateIndex, setActiveStateIndex] = React.useState(0);
  const activeState = STATES[activeStateIndex];

  return (
    <div className="w-full bg-white dark:bg-[#101A2C] border border-[#E2E6ED] dark:border-[#1F2D45] rounded-xl p-5 shadow-sm">
      <div className="flex items-center gap-1.5 border-b-2 border-[#101A2C] dark:border-[#C8A45D] pb-2.5 mb-3.5">
        <MapPin className="w-4 h-4 text-[#D71920]" />
        <span className="text-[11px] font-extrabold uppercase tracking-[0.1em] text-[#101A2C] dark:text-white">
          अपना राज्य व ज़िला चुनें
        </span>
      </div>

      {/* States Tabs */}
      <div className="flex gap-1.5 overflow-x-auto pb-2 scrollbar-thin mb-4">
        {STATES.map((state, idx) => (
          <button
            type="button"
            key={state.slug}
            onClick={() => setActiveStateIndex(idx)}
            className={`px-3 py-1.5 text-xs font-bold rounded-lg whitespace-nowrap transition-colors cursor-pointer ${
              activeStateIndex === idx
                ? 'bg-[#101A2C] text-white dark:bg-[#D71920]'
                : 'bg-[#F7F8FA] dark:bg-white/5 text-[#171A21] dark:text-slate-300 hover:bg-[#ECEFF4] dark:hover:bg-white/10'
            }`}
          >
            {state.name}
          </button>
        ))}
      </div>

      {/* Districts List */}
      <div>
        <p className="text-[10.5px] font-bold text-[#727B89] dark:text-slate-400 uppercase tracking-wider mb-2">
          प्रमुख ज़िले
        </p>
        <div className="grid grid-cols-2 gap-2">
          {activeState.districts.map((district) => (
            <Link
              key={district.slug}
              href={`/states/${activeState.slug}/${district.slug}`}
              className="flex items-center justify-between p-2 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] bg-[#F7F8FA] dark:bg-white/[0.03] hover:border-[#D71920]/40 hover:text-[#D71920] text-xs font-semibold text-[#171A21] dark:text-slate-200 transition-colors group"
            >
              <span className="truncate">{district.name}</span>
              <ChevronRight className="w-3.5 h-3.5 text-[#727B89] group-hover:text-[#D71920] transition-colors" />
            </Link>
          ))}
        </div>
      </div>

      <div className="border-t border-[#E2E6ED] dark:border-[#1F2D45] mt-4 pt-3 flex items-center justify-between">
        <span className="text-[11px] font-medium text-[#727B89] dark:text-slate-400">
          सभी राज्यों की खबरें देखें
        </span>
        <Link
          href="/states"
          className="text-xs font-bold text-[#D71920] hover:underline flex items-center gap-0.5"
        >
          सभी राज्य <ChevronRight className="w-3 h-3" />
        </Link>
      </div>
    </div>
  );
}
