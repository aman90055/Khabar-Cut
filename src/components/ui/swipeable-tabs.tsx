'use client';

import * as React from 'react';
import Link from 'next/link';

export interface SwipeableTabItem<K extends string = string> {
  key: K;
  label: string;
  href?: string;
  badge?: number | string | null;
  icon?: React.ComponentType<{ className?: string }>;
  liveDot?: boolean;
  ariaLabel?: string;
}

export interface SwipeableTabBarProps<K extends string = string> {
  items: SwipeableTabItem<K>[];
  activeKey: K;
  onChange?: (key: K) => void;
  variant?: 'underline' | 'pill' | 'compact';
  /** Surface tone: clean light (default) or translucent overlay for video stages */
  tone?: 'light' | 'overlay';
  ariaLabel?: string;
  className?: string;
  listClassName?: string;
  /** Disable Next.js link prefetch (helpful for slim mobile data nav strips) */
  prefetchLinks?: boolean;
  /** Optional subtle haptic tap feedback on mobile */
  haptic?: boolean;
}

/**
 * Mobile-first horizontal swipeable tab strip with:
 * - auto-centering active tab
 * - dynamic left/right edge fade masks
 * - keyboard arrow navigation
 * - drawer-swipe conflict guard (data-swipe-ignore)
 * - strict Light Mode White + Red (#D71920) Liquid UI
 */
export function SwipeableTabBar<K extends string = string>({
  items,
  activeKey,
  onChange,
  variant = 'pill',
  tone = 'light',
  ariaLabel = 'Swipeable tabs',
  className = '',
  listClassName = '',
  prefetchLinks = false,
  haptic = true,
}: SwipeableTabBarProps<K>) {
  const scrollerRef = React.useRef<HTMLDivElement | null>(null);
  const itemRefs = React.useRef<Record<string, HTMLElement | null>>({});
  const [canScrollLeft, setCanScrollLeft] = React.useState(false);
  const [canScrollRight, setCanScrollRight] = React.useState(false);

  const updateEdgeFades = React.useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  React.useEffect(() => {
    updateEdgeFades();
    const el = scrollerRef.current;
    if (!el) return;
    const onResize = () => updateEdgeFades();
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [items.length, updateEdgeFades]);

  // Smoothly auto-center the active tab when activeKey changes
  React.useEffect(() => {
    const scroller = scrollerRef.current;
    const node = itemRefs.current[activeKey];
    if (!scroller || !node) return;
    const targetLeft =
      node.offsetLeft - scroller.clientWidth / 2 + node.offsetWidth / 2;
    scroller.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: 'smooth',
    });
    const t = setTimeout(updateEdgeFades, 220);
    return () => clearTimeout(t);
  }, [activeKey, items.length, updateEdgeFades]);

  const fireHaptic = () => {
    if (!haptic || typeof navigator === 'undefined') return;
    try {
      navigator.vibrate?.(8);
    } catch {}
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onChange || items.length === 0) return;
    const idx = items.findIndex((i) => i.key === activeKey);
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = items[(idx + 1) % items.length];
      onChange(next.key);
      itemRefs.current[next.key]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = items[(idx - 1 + items.length) % items.length];
      onChange(prev.key);
      itemRefs.current[prev.key]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      onChange(items[0].key);
      itemRefs.current[items[0].key]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      const last = items[items.length - 1];
      onChange(last.key);
      itemRefs.current[last.key]?.focus();
    }
  };

  const containerGap =
    variant === 'underline' ? 'gap-1 sm:gap-2' : variant === 'compact' ? 'gap-1' : 'gap-1.5';

  return (
    <div
      data-swipe-ignore="true"
      data-no-swipe="true"
      className={`relative w-full min-w-0 ${className}`}
    >
      {/* Left dynamic fade mask */}
      {tone === 'light' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-7 z-10 bg-gradient-to-r from-white to-transparent transition-opacity duration-200 ${
            canScrollLeft ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Right dynamic fade mask */}
      {tone === 'light' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 w-7 z-10 bg-gradient-to-l from-white to-transparent transition-opacity duration-200 ${
            canScrollRight ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      <div
        ref={scrollerRef}
        role={onChange ? 'tablist' : undefined}
        aria-label={ariaLabel}
        onScroll={updateEdgeFades}
        onKeyDown={handleKeyDown}
        className={`flex items-center ${containerGap} overflow-x-auto scrollbar-hide snap-x snap-proximity touch-pan-x overscroll-x-contain ${
          variant === 'underline'
            ? tone === 'overlay'
              ? 'border-b border-white/20'
              : 'border-b border-slate-200'
            : ''
        } ${listClassName}`}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const active = item.key === activeKey;

          const baseClasses =
            tone === 'overlay'
              ? `relative inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold whitespace-nowrap shrink-0 snap-center transition-all cursor-pointer touch-manipulation backdrop-blur-md active:scale-95 ${
                  active
                    ? 'bg-[#D71920] text-white shadow-sm'
                    : 'bg-black/40 text-white/90 hover:bg-black/60 border border-white/15'
                }`
              : variant === 'underline'
              ? `relative inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-3 text-xs sm:text-sm font-black whitespace-nowrap shrink-0 snap-center transition-colors cursor-pointer touch-manipulation ${
                  active ? 'text-[#D71920]' : 'text-slate-500 hover:text-[#171A21]'
                }`
              : variant === 'compact'
              ? `relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-extrabold whitespace-nowrap shrink-0 snap-center transition-all cursor-pointer touch-manipulation active:scale-95 ${
                  active
                    ? 'bg-[#D71920] text-white shadow-xs'
                    : 'text-[#171A21] hover:bg-red-50 hover:text-[#D71920]'
                }`
              : `relative inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 snap-center border transition-all cursor-pointer touch-manipulation active:scale-95 ${
                  active
                    ? 'bg-[#D71920] text-white border-[#D71920] shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-[#D71920]/40 hover:text-[#D71920]'
                }`;

          const content = (
            <>
              {item.liveDot && (
                <span
                  className={`w-1.5 h-1.5 rounded-full shrink-0 animate-pulse ${
                    active ? 'bg-white' : 'bg-[#D71920]'
                  }`}
                />
              )}
              {Icon && (
                <Icon
                  className={`shrink-0 ${
                    tone === 'overlay'
                      ? 'w-3 h-3'
                      : variant === 'compact'
                      ? 'w-3.5 h-3.5'
                      : 'w-4 h-4'
                  } ${
                    active
                      ? tone === 'overlay'
                        ? 'text-white'
                        : variant === 'underline'
                        ? 'text-[#D71920]'
                        : 'text-white'
                      : tone === 'overlay'
                      ? 'text-white/80'
                      : 'text-slate-400'
                  }`}
                />
              )}
              <span>{item.label}</span>
              {item.badge !== undefined && item.badge !== null && (
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black tabular-nums leading-none ${
                    tone === 'overlay'
                      ? active
                        ? 'bg-white/25 text-white'
                        : 'bg-white/15 text-white/90'
                      : active
                      ? variant === 'underline'
                        ? 'bg-red-50 text-[#D71920]'
                        : 'bg-white/25 text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {item.badge}
                </span>
              )}
              {variant === 'underline' && tone === 'light' && active && (
                <span className="absolute bottom-0 inset-x-2 h-[2.5px] rounded-t-full bg-[#D71920] transition-all duration-200" />
              )}
            </>
          );

          if (item.href && !onChange) {
            return (
              <Link
                key={item.key}
                ref={(el) => {
                  itemRefs.current[item.key] = el;
                }}
                href={item.href}
                prefetch={prefetchLinks}
                aria-label={item.ariaLabel || item.label}
                aria-current={active ? 'page' : undefined}
                onClick={fireHaptic}
                className={baseClasses}
              >
                {content}
              </Link>
            );
          }

          return (
            <button
              key={item.key}
              ref={(el) => {
                itemRefs.current[item.key] = el;
              }}
              type="button"
              role="tab"
              aria-selected={active}
              aria-label={item.ariaLabel || item.label}
              tabIndex={active ? 0 : -1}
              onClick={() => {
                fireHaptic();
                onChange?.(item.key);
              }}
              className={baseClasses}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface SwipeableTabPanelsProps<K extends string = string> {
  keys: K[];
  activeKey: K;
  onChange: (key: K) => void;
  children: React.ReactNode;
  className?: string;
  /** Temporarily pause swipe gestures (e.g. while a modal sheet, menu, or scrubber is active) */
  disabled?: boolean;
  /** Optional callback when user swipes RIGHT on the first tab (e.g. navigate to previous main route) */
  onSwipePastStart?: () => void;
  /** Optional callback when user swipes LEFT on the last tab (e.g. navigate to next main route) */
  onSwipePastEnd?: () => void;
}

/**
 * Allows horizontal swipe left/right on tab content to switch between tabs.
 * Locks cleanly to vertical scroll so normal reading is never disrupted.
 */
export function SwipeableTabPanels<K extends string = string>({
  keys,
  activeKey,
  onChange,
  children,
  className = '',
  disabled = false,
  onSwipePastStart,
  onSwipePastEnd,
}: SwipeableTabPanelsProps<K>) {
  const startRef = React.useRef<{ x: number; y: number; t: number } | null>(null);
  const axisRef = React.useRef<'x' | 'y' | null>(null);
  const [dragOffset, setDragOffset] = React.useState(0);

  React.useEffect(() => {
    if (disabled) {
      startRef.current = null;
      axisRef.current = null;
    }
  }, [disabled]);

  const effectiveDragOffset = disabled ? 0 : dragOffset;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [role="slider"]')) return;
    const ignored = target?.closest('[data-swipe-ignore="true"]');
    if (ignored && ignored !== e.currentTarget) return;
    startRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    axisRef.current = null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    const s = startRef.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;

    if (!axisRef.current) {
      if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.35) {
        axisRef.current = 'x';
      } else {
        axisRef.current = 'y';
        startRef.current = null;
        return;
      }
    }

    if (axisRef.current === 'x') {
      const idx = keys.indexOf(activeKey);
      const isEdgePull =
        (idx === 0 && dx > 0) || (idx === keys.length - 1 && dx < 0);
      setDragOffset(isEdgePull ? dx * 0.22 : Math.max(-108, Math.min(108, dx * 0.55)));
    }
  };

  const finishGesture = (clientX?: number) => {
    const s = startRef.current;
    const axis = axisRef.current;
    startRef.current = null;
    axisRef.current = null;
    setDragOffset(0);

    if (disabled || !s || axis !== 'x' || clientX === undefined) return;
    const dx = clientX - s.x;
    const dt = Math.max(1, performance.now() - s.t);
    const velocity = Math.abs(dx) / dt;

    if (Math.abs(dx) >= 56 || (Math.abs(dx) >= 28 && velocity >= 0.28)) {
      const idx = keys.indexOf(activeKey);
      if (dx < 0) {
        if (idx < keys.length - 1) {
          try {
            navigator.vibrate?.(8);
          } catch {}
          onChange(keys[idx + 1]);
        } else if (onSwipePastEnd) {
          try {
            navigator.vibrate?.(10);
          } catch {}
          onSwipePastEnd();
        }
      } else if (dx > 0) {
        if (idx > 0) {
          try {
            navigator.vibrate?.(8);
          } catch {}
          onChange(keys[idx - 1]);
        } else if (onSwipePastStart) {
          try {
            navigator.vibrate?.(10);
          } catch {}
          onSwipePastStart();
        }
      }
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled) return;
    const touch = e.touches[0];
    if (!touch) return;
    const target = e.target as HTMLElement | null;
    if (target?.closest('input, textarea, select, [role="slider"]')) return;
    const ignored = target?.closest('[data-swipe-ignore="true"]');
    if (ignored && ignored !== e.currentTarget) return;
    startRef.current = { x: touch.clientX, y: touch.clientY, t: performance.now() };
    axisRef.current = null;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (disabled) return;
    const touch = e.touches[0];
    const s = startRef.current;
    if (!touch || !s) return;
    const dx = touch.clientX - s.x;
    const dy = touch.clientY - s.y;

    if (!axisRef.current) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.3) {
        axisRef.current = 'x';
      } else {
        axisRef.current = 'y';
        startRef.current = null;
        return;
      }
    }

    if (axisRef.current === 'x') {
      const idx = keys.indexOf(activeKey);
      const isEdgePull =
        (idx === 0 && dx > 0) || (idx === keys.length - 1 && dx < 0);
      setDragOffset(isEdgePull ? dx * 0.22 : Math.max(-108, Math.min(108, dx * 0.55)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.changedTouches[0];
    finishGesture(touch?.clientX);
  };

  return (
    <div
      data-swipe-ignore="true"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(e) => finishGesture(e.clientX)}
      onPointerCancel={() => finishGesture()}
      onPointerLeave={(e) => {
        if (axisRef.current === 'x' && e.pointerType === 'mouse') finishGesture(e.clientX);
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={() => finishGesture()}
      style={
        effectiveDragOffset !== 0
          ? {
              transform: `translate3d(${effectiveDragOffset}px, 0, 0)`,
              transition: 'none',
            }
          : {
              transform: 'translate3d(0, 0, 0)',
              transition: 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
            }
      }
      className={`touch-pan-y will-change-transform ${className}`}
    >
      {children}
    </div>
  );
}
