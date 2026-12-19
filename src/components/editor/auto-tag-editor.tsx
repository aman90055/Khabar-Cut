'use client';

import * as React from 'react';
import { Hash, Plus, Sparkles, Loader2, X, CheckCheck } from 'lucide-react';
import { toast } from 'sonner';

interface AutoTagEditorProps {
  tags: string[];
  onChange: (tags: string[]) => void;
  title: string;
  excerpt?: string;
  content?: string;
  category?: string;
  maxTags?: number;
}

interface ExistingTagOption {
  id: string;
  name: string;
}

export function AutoTagEditor({
  tags,
  onChange,
  title,
  excerpt = '',
  content = '',
  category = '',
  maxTags = 15,
}: AutoTagEditorProps) {
  const [input, setInput] = React.useState('');
  const [suggestions, setSuggestions] = React.useState<string[]>([]);
  const [suggestSource, setSuggestSource] = React.useState<'ai' | 'keyword' | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [existingTags, setExistingTags] = React.useState<ExistingTagOption[]>([]);
  const [showDropdown, setShowDropdown] = React.useState(false);
  const lastAutoTitleRef = React.useRef('');
  const wrapRef = React.useRef<HTMLDivElement>(null);

  // Load real existing CMS tags once for instant typing autocomplete
  React.useEffect(() => {
    let alive = true;
    fetch('/api/admin/tags')
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { data?: ExistingTagOption[] } | null) => {
        if (!alive || !json?.data || !Array.isArray(json.data)) return;
        setExistingTags(json.data.filter((t) => t && typeof t.name === 'string'));
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  React.useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const addTags = React.useCallback(
    (rawItems: string[]) => {
      const next = [...tags];
      const seen = new Set(next.map((t) => t.toLowerCase()));
      let added = 0;
      for (const raw of rawItems) {
        const clean = raw.replace(/^#+/, '').trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        if (seen.has(key) || next.length >= maxTags) continue;
        seen.add(key);
        next.push(clean);
        added++;
      }
      if (added > 0) {
        onChange(next);
        setSuggestions((prev) => prev.filter((s) => !seen.has(s.toLowerCase())));
      }
      return added;
    },
    [tags, onChange, maxTags]
  );

  const commitInput = (raw: string) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length > 0) addTags(parts);
    setInput('');
    setShowDropdown(false);
  };

  const removeTag = (tagToRemove: string) => {
    onChange(tags.filter((t) => t !== tagToRemove));
  };

  const fetchSuggestions = React.useCallback(
    async (silent = false) => {
      const cleanTitle = title.trim();
      if (cleanTitle.length < 4) {
        if (!silent) toast.error('पहले खबर का शीर्षक (Title) लिखें');
        return;
      }

      setLoading(true);
      try {
        const res = await fetch('/api/admin/ai/tags', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: cleanTitle,
            excerpt: excerpt.trim().slice(0, 600),
            content: content.trim().slice(0, 2500),
            category: category.trim(),
            existingTags: tags,
          }),
        });
        const json = (await res.json()) as { tags?: string[]; source?: 'ai' | 'keyword'; error?: string };
        if (!res.ok) {
          throw new Error(json?.error || 'Could not suggest tags');
        }
        const existingLower = new Set(tags.map((t) => t.toLowerCase()));
        const fresh = (Array.isArray(json.tags) ? json.tags : []).filter(
          (t) => t && !existingLower.has(t.toLowerCase())
        );
        setSuggestions(fresh);
        setSuggestSource(json.source === 'ai' ? 'ai' : 'keyword');
        if (!silent) {
          if (fresh.length > 0) {
            toast.success(`${fresh.length} टैग सुझाव तैयार!`);
          } else {
            toast.info('कोई नया टैग सुझाव नहीं मिला');
          }
        }
      } catch (err) {
        if (!silent) {
          toast.error(err instanceof Error ? err.message : 'टैग सुझाव लाने में समस्या आई');
        }
      } finally {
        setLoading(false);
      }
    },
    [title, excerpt, content, category, tags]
  );

  // Subtle auto-suggest once per distinct headline when editor has 0 tags yet
  React.useEffect(() => {
    const cleanTitle = title.trim();
    if (tags.length > 0 || cleanTitle.length < 15) return;
    if (lastAutoTitleRef.current === cleanTitle) return;

    const timer = setTimeout(() => {
      lastAutoTitleRef.current = cleanTitle;
      void fetchSuggestions(true);
    }, 1800);

    return () => clearTimeout(timer);
  }, [title, tags.length, fetchSuggestions]);

  const filteredAutocomplete = React.useMemo(() => {
    const q = input.trim().toLowerCase();
    if (!q) return [];
    const selected = new Set(tags.map((t) => t.toLowerCase()));
    return existingTags
      .filter((opt) => !selected.has(opt.name.toLowerCase()) && opt.name.toLowerCase().includes(q))
      .slice(0, 6);
  }, [input, existingTags, tags]);

  const remainingSlots = Math.max(0, maxTags - tags.length);

  return (
    <div
      ref={wrapRef}
      className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] p-5 shadow-sm space-y-3"
    >
      {/* Header + Auto Suggest CTA */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10.5px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <Hash className="w-3.5 h-3.5 text-[#D71920]" /> Tags
          <span className="font-semibold text-slate-400 tabular-nums normal-case">
            {tags.length}/{maxTags}
          </span>
        </span>
        <button
          type="button"
          disabled={loading || remainingSlots === 0}
          onClick={() => void fetchSuggestions(false)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#101A2C] dark:bg-[#C8A45D]/15 text-[#DEC285] hover:bg-[#D71920] hover:text-white disabled:opacity-50 text-[10.5px] font-bold transition-colors cursor-pointer shrink-0"
        >
          {loading ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Sparkles className="w-3 h-3" />
          )}
          <span>Auto Suggest</span>
        </button>
      </div>

      {/* Selected Tag Chips */}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 rounded-lg bg-[#101A2C] text-white dark:bg-white/10 text-[11px] font-bold"
            >
              #{tag}
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Remove ${tag}`}
                className="p-0.5 rounded hover:bg-white/20 transition-colors cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Manual Input + DB Autocomplete Dropdown */}
      <div className="relative">
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={input}
            onFocus={() => setShowDropdown(true)}
            onChange={(e) => {
              setInput(e.target.value);
              setShowDropdown(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                commitInput(input);
              } else if (e.key === 'Escape') {
                setShowDropdown(false);
              }
            }}
            disabled={remainingSlots === 0}
            placeholder="जैसे: झारखंड, राजनीति, शिक्षा"
            className="flex-1 min-w-0 px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-100 placeholder:text-slate-400 focus:bg-white dark:focus:bg-[#101A2C] focus:border-[#D71920] outline-none transition-all disabled:opacity-50"
          />
          <button
            type="button"
            disabled={remainingSlots === 0 || !input.trim()}
            onClick={() => commitInput(input)}
            className="h-8 px-2.5 rounded-lg bg-slate-100 dark:bg-white/[0.08] hover:bg-[#101A2C] hover:text-white disabled:opacity-45 text-slate-700 dark:text-slate-200 text-xs font-bold inline-flex items-center transition-colors cursor-pointer shrink-0"
            aria-label="Add tag"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        {showDropdown && filteredAutocomplete.length > 0 && (
          <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-30 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0D1526] shadow-lg overflow-hidden py-1">
            {filteredAutocomplete.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  addTags([opt.name]);
                  setInput('');
                  setShowDropdown(false);
                }}
                className="w-full px-3 py-1.5 text-left text-xs font-semibold text-[#101A2C] dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-between cursor-pointer"
              >
                <span>#{opt.name}</span>
                <span className="text-[10px] text-slate-400">Saved</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Auto-Suggested Tag Pills */}
      {suggestions.length > 0 && (
        <div className="rounded-xl border border-[#C8A45D]/35 bg-[#FDFBF6] dark:bg-[#101A2C] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#8F6F2C] dark:text-[#DEC285]">
              {suggestSource === 'ai' ? 'AI सुझाव' : 'स्मार्ट सुझाव'} ({suggestions.length})
            </span>
            <div className="flex items-center gap-2">
              {remainingSlots > 0 && (
                <button
                  type="button"
                  onClick={() => addTags(suggestions.slice(0, remainingSlots))}
                  className="inline-flex items-center gap-1 text-[10.5px] font-extrabold text-[#D71920] hover:underline cursor-pointer"
                >
                  <CheckCheck className="w-3 h-3" /> Add All
                </button>
              )}
              <button
                type="button"
                onClick={() => setSuggestions([])}
                aria-label="Clear suggestions"
                className="text-slate-400 hover:text-[#D71920] cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((tag) => (
              <button
                key={tag}
                type="button"
                disabled={remainingSlots === 0}
                onClick={() => addTags([tag])}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-dashed border-[#C8A45D]/70 bg-white dark:bg-[#0B1220] text-[#101A2C] dark:text-slate-200 hover:border-[#D71920] hover:text-[#D71920] disabled:opacity-40 text-[11px] font-bold transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3 text-[#C8A45D]" />
                {tag}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-[10.5px] text-slate-400">
        Enter या comma दबाएं, या ऊपर <strong className="text-slate-500 dark:text-slate-300">Auto Suggest</strong> क्लिक करें
      </p>
    </div>
  );
}
