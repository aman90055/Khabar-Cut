'use client';

import * as React from 'react';
import Link from 'next/link';
import {
  Image as ImageIcon,
  Video,
  FileText,
  Upload,
  Search,
  LayoutGrid,
  List,
  Trash2,
  Copy,
  Check,
  Edit2,
  Eye,
  X,
  Loader2,
  HardDrive,
} from 'lucide-react';
import { toast } from 'sonner';
import { Portal } from '@/components/ui/portal';
import {
  AdminPageHeader,
  AdminKpiGrid,
  AdminEmptyState,
  AdminConfirmDialog,
} from '@/components/admin/ui';

export interface MediaAssetItem {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl: string;
  altText: string | null;
  caption: string | null;
  type: string;
  createdAt: string;
  uploadedBy: string;
}

interface MediaLibraryClientProps {
  initialItems: MediaAssetItem[];
  totalCount: number;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function MediaLibraryClient({
  initialItems,
  totalCount,
}: MediaLibraryClientProps) {
  const [items, setItems] = React.useState<MediaAssetItem[]>(initialItems);
  const [view, setView] = React.useState<'grid' | 'list'>('grid');
  const [typeFilter, setTypeFilter] = React.useState<'ALL' | 'IMAGE' | 'VIDEO' | 'DOCUMENT'>('ALL');
  const [query, setQuery] = React.useState('');
  const [selectedIds, setSelectedIds] = React.useState<string[]>([]);
  const [copiedId, setCopiedId] = React.useState<string | null>(null);

  // Lightbox & Metadata Edit Modal
  const [previewItem, setPreviewItem] = React.useState<MediaAssetItem | null>(null);
  const [editItem, setEditItem] = React.useState<MediaAssetItem | null>(null);
  const [editAlt, setEditAlt] = React.useState('');
  const [editCaption, setEditCaption] = React.useState('');
  const [savingEdit, setSavingEdit] = React.useState(false);

  // Confirm Delete Dialog
  const [deleteIds, setDeleteIds] = React.useState<string[]>([]);
  const [deleting, setDeleting] = React.useState(false);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== 'ALL' && String(item.type || '').toUpperCase() !== typeFilter) return false;
      if (!q) return true;
      return (
        item.originalName.toLowerCase().includes(q) ||
        item.filename.toLowerCase().includes(q) ||
        (item.altText || '').toLowerCase().includes(q) ||
        (item.caption || '').toLowerCase().includes(q)
      );
    });
  }, [items, typeFilter, query]);

  const totalBytes = React.useMemo(
    () => items.reduce((sum, i) => sum + (Number(i.size) || 0), 0),
    [items]
  );
  const imageCount = items.filter((i) => String(i.type).toUpperCase() === 'IMAGE').length;
  const videoCount = items.filter((i) => String(i.type).toUpperCase() === 'VIDEO').length;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filtered.length && filtered.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((i) => i.id));
    }
  };

  const copyText = async (text: string, key: string, msg: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      toast.success(msg);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      toast.error('कॉपी नहीं हो सका');
    }
  };

  const openEdit = (item: MediaAssetItem) => {
    setEditItem(item);
    setEditAlt(item.altText || '');
    setEditCaption(item.caption || '');
  };

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;
    setSavingEdit(true);
    try {
      const res = await fetch('/api/admin/media', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editItem.id,
          alt_text: editAlt.trim() || null,
          caption: editCaption.trim() || null,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok || json.error) throw new Error(json.error || 'Update failed');
      setItems((prev) =>
        prev.map((i) =>
          i.id === editItem.id
            ? { ...i, altText: editAlt.trim() || null, caption: editCaption.trim() || null }
            : i
        )
      );
      setEditItem(null);
      toast.success('Alt text और Photo credit सेव हो गए!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'अपडेट करने में समस्या आई');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (deleteIds.length === 0) return;
    setDeleting(true);
    try {
      const res = await fetch('/api/admin/media', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: deleteIds }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok || json.error) throw new Error(json.error || 'Delete failed');
      const idSet = new Set(deleteIds);
      setItems((prev) => prev.filter((i) => !idSet.has(i.id)));
      setSelectedIds((prev) => prev.filter((id) => !idSet.has(id)));
      toast.success(`${deleteIds.length} फ़ाइल हटाई गईं`);
      setDeleteIds([]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'हटाने में समस्या आई');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        kicker="Digital Asset Desk"
        title="Media Library"
        description="खबरों में उपयोग होने वाली सभी तस्वीरें, वीडियो और डॉक्यूमेंट्स — 1-क्लिक URL कॉपी, Alt-Text और Photo Credit प्रबंधन।"
        badge={`${totalCount} Assets`}
        actions={
          <Link
            href="/admin/media/upload"
            className="inline-flex items-center gap-2 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-xs font-extrabold px-4 py-2.5 shadow-md transition-colors"
          >
            <Upload className="w-4 h-4" />
            Upload Media
          </Link>
        }
      />

      <AdminKpiGrid
        items={[
          { label: 'Total Assets', value: totalCount, tone: 'navy', icon: HardDrive, hint: `${items.length} loaded` },
          { label: 'Images', value: imageCount, tone: 'emerald', icon: ImageIcon, hint: 'Ready for articles' },
          { label: 'Videos', value: videoCount, tone: 'red', icon: Video, hint: 'Uploaded clips' },
          { label: 'Loaded Storage', value: formatBytes(totalBytes), tone: 'gold', icon: FileText, hint: 'Current view total' },
        ]}
      />

      {/* Filter & Bulk Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="फ़ाइल नाम, Alt text या फोटो क्रेडिट खोजें…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45] overflow-x-auto">
          {(['ALL', 'IMAGE', 'VIDEO', 'DOCUMENT'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors shrink-0 cursor-pointer ${
                typeFilter === t
                  ? 'bg-[#101A2C] text-white dark:bg-[#D71920]'
                  : 'text-slate-500 hover:text-[#101A2C] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {t === 'ALL' ? 'All' : t === 'IMAGE' ? 'Images' : t === 'VIDEO' ? 'Videos' : 'Docs'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 ml-auto">
          {filtered.length > 0 && (
            <button
              type="button"
              onClick={toggleSelectAll}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] text-xs font-bold text-slate-600 dark:text-slate-300 hover:border-[#C8A45D] cursor-pointer"
            >
              {selectedIds.length === filtered.length ? 'Clear' : 'Select All'}
            </button>
          )}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45]">
            <button
              type="button"
              onClick={() => setView('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg cursor-pointer ${
                view === 'grid' ? 'bg-[#D71920] text-white' : 'text-slate-400'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              aria-label="List view"
              className={`p-1.5 rounded-lg cursor-pointer ${
                view === 'list' ? 'bg-[#D71920] text-white' : 'text-slate-400'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="rounded-xl bg-[#101A2C] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 shadow-md">
          <span className="text-xs font-bold">
            {selectedIds.length} फ़ाइल चयनित (Selected)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => setDeleteIds(selectedIds)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#D71920] hover:bg-[#AE1218] text-xs font-extrabold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete Selected
            </button>
          </div>
        </div>
      )}

      {/* Assets */}
      {filtered.length === 0 ? (
        <AdminEmptyState
          icon={ImageIcon}
          title="कोई मीडिया फ़ाइल नहीं मिली"
          description="फ़िल्टर बदलकर देखें या नई तस्वीर / वीडियो अपलोड करें।"
          action={
            <Link
              href="/admin/media/upload"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#D71920] text-white text-xs font-extrabold"
            >
              <Upload className="w-4 h-4" /> Upload Media
            </Link>
          }
        />
      ) : view === 'grid' ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filtered.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            const isImg = String(item.type).toUpperCase() === 'IMAGE';
            return (
              <div
                key={item.id}
                className={`group rounded-2xl border bg-white dark:bg-[#0D1526] overflow-hidden shadow-xs transition-all ${
                  isSelected
                    ? 'border-[#D71920] ring-2 ring-[#D71920]/20'
                    : 'border-slate-200/80 dark:border-[#1F2D45] hover:border-[#C8A45D]'
                }`}
              >
                <div className="relative aspect-[4/3] bg-slate-100 dark:bg-[#090D16] overflow-hidden">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(item.id)}
                    aria-label={`Select ${item.originalName}`}
                    className="absolute top-2 left-2 z-10 h-4 w-4 accent-[#D71920] cursor-pointer"
                  />
                  {isImg ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={item.thumbnailUrl || item.url}
                      alt={item.altText || item.originalName}
                      onClick={() => setPreviewItem(item)}
                      className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div
                      onClick={() => setPreviewItem(item)}
                      className="w-full h-full flex items-center justify-center text-slate-400 cursor-pointer"
                    >
                      {String(item.type).toUpperCase() === 'VIDEO' ? (
                        <Video className="w-8 h-8" />
                      ) : (
                        <FileText className="w-8 h-8" />
                      )}
                    </div>
                  )}
                </div>

                <div className="p-3 space-y-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#101A2C] dark:text-white truncate">
                      {item.originalName || item.filename}
                    </p>
                    <p className="text-[10.5px] text-slate-400 tabular-nums">
                      {formatBytes(item.size)} · {formatDate(item.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-slate-100 dark:border-[#1F2D45]">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => void copyText(item.url, item.id, 'URL कॉपी हो गया!')}
                        title="Copy URL"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#101A2C] dark:hover:text-white cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        title="Preview"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#101A2C] dark:hover:text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        title="Edit Alt Text & Photo Credit"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-[#C8A45D] cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteIds([item.id])}
                      title="Delete"
                      className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#0D1526] overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-[#1F2D45] bg-slate-50 dark:bg-[#090D16] text-left text-[10.5px] font-black uppercase tracking-wider text-slate-500">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={selectedIds.length === filtered.length && filtered.length > 0}
                    onChange={toggleSelectAll}
                    className="accent-[#D71920]"
                  />
                </th>
                <th className="py-3 px-3">Asset</th>
                <th className="py-3 px-3 hidden sm:table-cell">Type</th>
                <th className="py-3 px-3 hidden md:table-cell">Size</th>
                <th className="py-3 px-3 hidden lg:table-cell">Photo Credit</th>
                <th className="py-3 px-3 hidden lg:table-cell">Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => {
                const isSelected = selectedIds.includes(item.id);
                return (
                  <tr
                    key={item.id}
                    className="border-b border-slate-100 dark:border-[#1F2D45] last:border-0 hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                  >
                    <td className="py-2.5 px-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleSelect(item.id)}
                        className="accent-[#D71920]"
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-[#090D16] overflow-hidden shrink-0">
                          {String(item.type).toUpperCase() === 'IMAGE' ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img src={item.thumbnailUrl || item.url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                              <FileText className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#101A2C] dark:text-white truncate max-w-[240px]">
                            {item.originalName || item.filename}
                          </p>
                          <p className="text-[10.5px] text-slate-400 truncate max-w-[240px]">
                            {item.altText || 'No alt text'}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 hidden sm:table-cell font-bold uppercase text-[10px] text-slate-500">
                      {item.type}
                    </td>
                    <td className="py-2.5 px-3 hidden md:table-cell tabular-nums text-slate-500">
                      {formatBytes(item.size)}
                    </td>
                    <td className="py-2.5 px-3 hidden lg:table-cell text-slate-500 truncate max-w-[160px]">
                      {item.caption || '—'}
                    </td>
                    <td className="py-2.5 px-3 hidden lg:table-cell text-slate-500 whitespace-nowrap">
                      {formatDate(item.createdAt)}
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void copyText(item.url, item.id, 'URL कॉपी हो गया!')}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          title="Copy URL"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                          title="Edit Metadata"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteIds([item.id])}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-[#D71920] cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Lightbox Preview Modal */}
      {previewItem && (
        <Portal lockScroll onEscape={() => setPreviewItem(null)}>
          <div
            className="fixed inset-0 z-[9500] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setPreviewItem(null)}
          >
            <div
              className="max-w-3xl w-full rounded-2xl bg-[#0E1525] border border-slate-700 overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-slate-800 text-white">
                <p className="text-xs font-bold truncate">{previewItem.originalName}</p>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-[#D71920] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 flex items-center justify-center bg-black/40 max-h-[65vh] overflow-auto">
                {String(previewItem.type).toUpperCase() === 'IMAGE' ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img src={previewItem.url} alt={previewItem.altText || ''} className="max-h-[60vh] rounded-lg object-contain" />
                ) : (
                  <a
                    href={previewItem.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-xl bg-[#D71920] text-white text-xs font-bold"
                  >
                    Open File in New Tab
                  </a>
                )}
              </div>
              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 border-t border-slate-800">
                <span>
                  {formatBytes(previewItem.size)} · {previewItem.mimeType} · By {previewItem.uploadedBy}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void copyText(`![${previewItem.altText || previewItem.originalName}](${previewItem.url})`, `md-${previewItem.id}`, 'Markdown कॉपी हो गया!')}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 font-bold cursor-pointer"
                  >
                    Copy Markdown
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText(previewItem.url, previewItem.id, 'URL कॉपी हो गया!')}
                    className="px-3 py-1.5 rounded-lg bg-[#C8A45D] text-[#101A2C] font-extrabold cursor-pointer"
                  >
                    Copy URL
                  </button>
                </div>
              </div>
            </div>
          </div>
        </Portal>
      )}

      {/* Edit Metadata Modal */}
      {editItem && (
        <Portal lockScroll onEscape={() => { if (!savingEdit) setEditItem(null); }}>
          <div
            className="fixed inset-0 z-[9500] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => { if (!savingEdit) setEditItem(null); }}
          >
            <form
              onSubmit={handleSaveMeta}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45] shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-3.5 bg-[#101A2C] text-white flex items-center justify-between">
                <h2 className="text-xs font-black uppercase tracking-wider">Edit Image SEO &amp; Credit</h2>
                <button type="button" onClick={() => setEditItem(null)} className="text-slate-300 hover:text-white cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-5 space-y-3.5 text-xs">
                <label className="block space-y-1">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">Alt Text (SEO)</span>
                  <input
                    value={editAlt}
                    onChange={(e) => setEditAlt(e.target.value)}
                    placeholder="तस्वीर का संक्षिप्त विवरण…"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10.5px] font-black uppercase tracking-wider text-slate-500">Photo Credit (फोटो क्रेडिट)</span>
                  <input
                    value={editCaption}
                    onChange={(e) => setEditCaption(e.target.value)}
                    placeholder="जैसे: PTI, ANI, Khabar Cut"
                    className="w-full rounded-xl border border-slate-200 dark:border-[#24344F] bg-slate-50 dark:bg-[#0B1220] px-3 py-2 text-xs font-semibold text-[#101A2C] dark:text-white outline-none focus:border-[#D71920]"
                  />
                </label>
              </div>
              <div className="px-5 py-3 bg-slate-50 dark:bg-[#090D16] border-t border-slate-100 dark:border-[#1F2D45] flex justify-end gap-2">
                <button type="button" onClick={() => setEditItem(null)} className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] text-xs font-bold cursor-pointer">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71920] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  {savingEdit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save
                </button>
              </div>
            </form>
          </div>
        </Portal>
      )}

      <AdminConfirmDialog
        open={deleteIds.length > 0}
        title={`${deleteIds.length} मीडिया फ़ाइल हटाएं?`}
        description="चुनी गई फ़ाइलें मीडिया लाइब्रेरी से हटा दी जाएंगी। सुनिश्चित करें कि वे किसी सक्रिय खबर में उपयोग नहीं हो रही हैं।"
        confirmLabel="Delete"
        busy={deleting}
        onCancel={() => setDeleteIds([])}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
