'use client';

import { useState, useRef, useCallback } from 'react';
import {
  Upload,
  Image as ImageIcon,
  Loader2,
  CheckCircle2,
  FolderOpen,
  Link2,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import { MediaPicker } from '@/components/admin/media-picker';
import { uploadFileDirect } from '@/lib/signed-upload';

interface ImageUploaderProps {
  value?: string;
  onChange: (url: string, mediaId?: string | null) => void;
  label?: string;
  hint?: string;
  accept?: string;
  maxSizeMB?: number;
  className?: string;
}

export function ImageUploader({
  value,
  onChange,
  label = 'Featured Image',
  hint = 'JPG, PNG, WebP, AVIF — Max 10MB (16:9 recommended)',
  accept = 'image/jpeg,image/png,image/webp,image/gif,image/avif',
  maxSizeMB = 10,
  className = '',
}: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const uploadFile = useCallback(
    async (file: File) => {
      if (file.size > maxSizeMB * 1024 * 1024) {
        toast.error(`File too large. Max ${maxSizeMB}MB.`);
        return;
      }

      setUploading(true);
      try {
        // Files > 3.5MB bypass Vercel 4.5MB body cap via direct signed storage upload
        if (file.size > 3.5 * 1024 * 1024) {
          const direct = await uploadFileDirect(file, 'image');
          onChange(direct.url, direct.mediaId);
          toast.success('Image uploaded successfully');
          return;
        }

        const formData = new FormData();
        formData.append('file', file);
        formData.append('alt_text', file.name.replace(/\.[^.]+$/, ''));

        const res = await fetch('/api/admin/upload', {
          method: 'POST',
          body: formData,
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok || data.error) {
          if (res.status === 413) {
            const direct = await uploadFileDirect(file, 'image');
            onChange(direct.url, direct.mediaId);
            toast.success('Image uploaded successfully');
            return;
          }
          throw new Error(data.error || 'Upload failed');
        }

        onChange(data.url, data.media_id);
        toast.success('Image uploaded successfully');
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : 'Upload failed';
        toast.error(msg);
      } finally {
        setUploading(false);
      }
    },
    [maxSizeMB, onChange]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) uploadFile(file);
    },
    [uploadFile]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = '';
  };

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
            const named =
              blob.name && blob.name !== 'image.png'
                ? blob
                : new File([blob], `pasted-${Date.now()}.${ext}`, { type: blob.type || 'image/png' });
            toast.info('क्लिपबोर्ड से फोटो अपलोड हो रही है...');
            void uploadFile(named);
            return;
          }
        }
      }
    },
    [uploadFile]
  );

  return (
    <div className={`space-y-3 ${className}`} onPaste={handlePaste}>
      {label && (
        <div className="flex items-center justify-between gap-2">
          <label className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500 dark:text-slate-400">
            {label}
          </label>
          {value && (
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-3 h-3" /> Ready
            </span>
          )}
        </div>
      )}

      {value ? (
        <div className="group relative aspect-video w-full rounded-xl overflow-hidden border border-slate-200 dark:border-[#1F2D45] bg-slate-100 dark:bg-[#0B1220]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={value}
            alt="Featured"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#09111F]/85 via-[#09111F]/20 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-end justify-between gap-2 p-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-white text-[#101A2C] rounded-lg hover:bg-slate-100 transition-colors cursor-pointer shadow"
            >
              <RefreshCw className="w-3 h-3" /> Change
            </button>
            <button
              type="button"
              onClick={() => onChange('', null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-[#D71920] text-white rounded-lg hover:bg-[#AE1218] transition-colors cursor-pointer shadow"
            >
              <Trash2 className="w-3 h-3" /> Remove
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => !uploading && inputRef.current?.click()}
          onDrop={handleDrop}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          className={`relative aspect-video flex flex-col items-center justify-center gap-2.5 px-4 rounded-xl border-2 border-dashed cursor-pointer transition-all duration-200 ${
            dragOver
              ? 'border-[#D71920] bg-rose-50/60 dark:bg-rose-950/20'
              : 'border-slate-200 dark:border-[#24344F] bg-slate-50/80 dark:bg-[#0B1220]/70 hover:border-[#D71920]/60 hover:bg-white dark:hover:bg-white'
          } ${uploading ? 'pointer-events-none opacity-75' : ''}`}
        >
          {uploading ? (
            <Loader2 className="w-7 h-7 text-[#D71920] animate-spin" />
          ) : (
            <div className="w-11 h-11 rounded-xl bg-white dark:bg-[#152136] border border-slate-200/80 dark:border-[#24344F] shadow-sm flex items-center justify-center">
              {dragOver ? (
                <Upload className="w-5 h-5 text-[#D71920]" />
              ) : (
                <ImageIcon className="w-5 h-5 text-slate-400" />
              )}
            </div>
          )}
          <div className="text-center space-y-0.5">
            <p className="text-xs font-extrabold text-[#101A2C] dark:text-slate-100">
              {uploading ? 'Uploading image…' : 'Drop image here or click to upload'}
            </p>
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug">
              {hint} · या स्क्रीनशॉट/कॉपी फोटो <kbd className="font-mono font-bold text-[#D71920]">Ctrl+V</kbd> से पेस्ट करें
            </p>
          </div>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        onChange={handleChange}
        className="hidden"
      />

      {/* Clean stacked URL field + full-width Media Library picker */}
      <div className="space-y-2">
        <div className="relative">
          <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="url"
            value={value || ''}
            onChange={(e) => onChange(e.target.value, null)}
            placeholder="Paste image URL (https://...)"
            className="w-full pl-8 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-[#24344F] bg-slate-50/70 dark:bg-[#0B1220] text-slate-800 dark:text-slate-200 placeholder:text-slate-400 focus:bg-white dark:focus:bg-white focus:border-[#D71920] focus:ring-2 focus:ring-[#D71920]/15 outline-none transition-all"
          />
        </div>
        <button
          type="button"
          onClick={() => setPickerOpen(true)}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#101A2C] hover:border-[#101A2C]/30 dark:hover:border-white/25 hover:bg-slate-50 dark:hover:bg-white text-xs font-bold text-[#101A2C] dark:text-slate-200 transition-all cursor-pointer"
        >
          <FolderOpen className="w-3.5 h-3.5 text-[#D71920]" />
          Choose from Media Library
        </button>
      </div>

      {pickerOpen && (
        <MediaPicker
          accept="IMAGE"
          onSelect={(media) => {
            onChange(media.url, media.id);
            setPickerOpen(false);
            toast.success('Image selected from library');
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
