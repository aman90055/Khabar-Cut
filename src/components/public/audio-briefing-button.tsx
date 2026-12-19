'use client';

import * as React from 'react';
import { Volume2, Pause, Square, ChevronRight } from 'lucide-react';

interface AudioBriefingButtonProps {
  /** Lines to read aloud (e.g. Top 5 headlines or full article text chunks) */
  items: string[];
  label?: string;
  subtitle?: string;
  variant?: 'strip' | 'pill';
  lang?: 'hi-IN' | 'en-IN';
}

const SPEEDS = [1, 1.25, 1.5] as const;

export function AudioBriefingButton({
  items,
  label = 'आज की 5 बड़ी खबरें सुनें',
  subtitle = 'मुफ़्त ऑडियो बुलेटिन (Hindi TTS)',
  variant = 'strip',
  lang = 'hi-IN',
}: AudioBriefingButtonProps) {
  const [supported, setSupported] = React.useState(false);
  const [status, setStatus] = React.useState<'idle' | 'playing' | 'paused'>('idle');
  const [currentIdx, setCurrentIdx] = React.useState(0);
  const [speedIdx, setSpeedIdx] = React.useState(0);
  const cancelledRef = React.useRef(false);

  React.useEffect(() => {
    const t = setTimeout(() => {
      setSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);
    }, 0);
    return () => {
      clearTimeout(t);
      cancelledRef.current = true;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const validItems = React.useMemo(
    () => items.map((s) => s.trim()).filter(Boolean),
    [items]
  );

  const speakFrom = (index: number, rate: number) => {
    if (!supported || typeof window === 'undefined' || index >= validItems.length) {
      setStatus('idle');
      setCurrentIdx(0);
      return;
    }

    const synth = window.speechSynthesis;
    synth.cancel();
    cancelledRef.current = false;

    const utter = new SpeechSynthesisUtterance(validItems[index]);
    const hasDevanagari = /[\u0900-\u097F]/.test(validItems[index]);
    utter.lang = hasDevanagari ? 'hi-IN' : lang;
    utter.rate = rate;

    const voices = synth.getVoices();
    const matched = voices.find((v) =>
      v.lang.toLowerCase().startsWith(hasDevanagari ? 'hi' : 'en')
    );
    if (matched) utter.voice = matched;

    setCurrentIdx(index);
    setStatus('playing');

    utter.onend = () => {
      if (cancelledRef.current) return;
      if (index + 1 < validItems.length) {
        speakFrom(index + 1, rate);
      } else {
        setStatus('idle');
        setCurrentIdx(0);
      }
    };
    utter.onerror = () => {
      if (!cancelledRef.current) {
        setStatus('idle');
        setCurrentIdx(0);
      }
    };

    synth.speak(utter);
  };

  const handleTogglePlay = () => {
    if (!supported || validItems.length === 0) return;
    const synth = window.speechSynthesis;
    if (status === 'playing') {
      synth.pause();
      setStatus('paused');
    } else if (status === 'paused') {
      synth.resume();
      setStatus('playing');
    } else {
      speakFrom(0, SPEEDS[speedIdx]);
    }
  };

  const handleStop = (e: React.MouseEvent) => {
    e.stopPropagation();
    cancelledRef.current = true;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setStatus('idle');
    setCurrentIdx(0);
  };

  const handleCycleSpeed = (e: React.MouseEvent) => {
    e.stopPropagation();
    const nextIdx = (speedIdx + 1) % SPEEDS.length;
    setSpeedIdx(nextIdx);
    if (status === 'playing') {
      speakFrom(currentIdx, SPEEDS[nextIdx]);
    }
  };

  if (!supported || validItems.length === 0) return null;

  if (variant === 'pill') {
    return (
      <div className="inline-flex items-center gap-1.5 flex-wrap">
        <button
          type="button"
          onClick={handleTogglePlay}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
            status === 'playing'
              ? 'bg-[#D71920] text-white'
              : 'bg-[#101A2C] text-[#DEC285] hover:bg-[#1B2A44] dark:bg-white/10 dark:hover:bg-white/15'
          }`}
        >
          {status === 'playing' ? (
            <Pause className="w-3.5 h-3.5" />
          ) : (
            <Volume2 className="w-3.5 h-3.5" />
          )}
          <span>
            {status === 'playing'
              ? `रोकें (${currentIdx + 1}/${validItems.length})`
              : status === 'paused'
                ? 'फिर से सुनें'
                : label}
          </span>
        </button>

        {status !== 'idle' && (
          <>
            <button
              type="button"
              onClick={handleCycleSpeed}
              className="px-2 py-1.5 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] text-[10.5px] font-black tabular-nums text-[#101A2C] dark:text-slate-200 cursor-pointer"
              title="Audio speed"
            >
              {SPEEDS[speedIdx]}x
            </button>
            <button
              type="button"
              onClick={handleStop}
              aria-label="ऑडियो बंद करें"
              className="p-1.5 rounded-lg border border-[#E2E6ED] dark:border-[#1F2D45] text-slate-500 hover:text-[#D71920] cursor-pointer"
            >
              <Square className="w-3 h-3 fill-current" />
            </button>
          </>
        )}
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={handleTogglePlay}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleTogglePlay();
        }
      }}
      className={`flex items-center justify-between gap-2 px-4 py-3 rounded-xl border transition-colors cursor-pointer group ${
        status === 'playing'
          ? 'bg-[#D71920] text-white border-[#D71920]'
          : 'bg-white dark:bg-[#101A2C] border-[#E2E6ED] dark:border-[#1F2D45] hover:border-[#D71920]'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {status === 'playing' ? (
          <Pause className="w-4.5 h-4.5 shrink-0" />
        ) : (
          <Volume2 className={`w-4.5 h-4.5 shrink-0 ${status === 'paused' ? 'text-[#D71920]' : 'text-[#C8A45D]'}`} />
        )}
        <div className="leading-tight min-w-0">
          <span
            className={`block text-xs font-extrabold truncate ${
              status === 'playing' ? 'text-white' : 'text-[#101A2C] dark:text-white'
            }`}
          >
            {status === 'playing'
              ? `चल रहा है (${currentIdx + 1}/${validItems.length})`
              : status === 'paused'
                ? `रोका गया (${currentIdx + 1}/${validItems.length})`
                : label}
          </span>
          <span
            className={`block text-[10.5px] truncate ${
              status === 'playing' ? 'text-white/80' : 'text-[#727B89] dark:text-slate-400'
            }`}
          >
            {subtitle}
          </span>
        </div>
      </div>

      {status !== 'idle' ? (
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleCycleSpeed}
            className={`px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums cursor-pointer ${
              status === 'playing'
                ? 'bg-white/20 text-white hover:bg-white/30'
                : 'bg-slate-100 dark:bg-white/10 text-[#101A2C] dark:text-slate-200'
            }`}
          >
            {SPEEDS[speedIdx]}x
          </button>
          <button
            type="button"
            onClick={handleStop}
            aria-label="बंद करें"
            className={`p-1 rounded cursor-pointer ${
              status === 'playing' ? 'hover:bg-white/20' : 'hover:bg-slate-100 dark:hover:bg-white/10'
            }`}
          >
            <Square className="w-3 h-3 fill-current" />
          </button>
        </div>
      ) : (
        <ChevronRight className="w-4 h-4 text-[#727B89] group-hover:text-[#D71920] shrink-0" />
      )}
    </div>
  );
}
