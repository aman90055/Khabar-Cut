'use client';

import * as React from 'react';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { Portal } from '@/components/ui/portal';

interface AdminConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function AdminConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: AdminConfirmDialogProps) {
  if (!open) return null;

  return (
    <Portal lockScroll onEscape={() => { if (!busy) onCancel(); }}>
      <div
        className="fixed inset-0 z-[9600] bg-black/65 backdrop-blur-xs flex items-center justify-center p-4"
        onClick={() => { if (!busy) onCancel(); }}
      >
        <div
          className="w-full max-w-md rounded-2xl bg-white dark:bg-[#0D1526] border border-slate-200 dark:border-[#1F2D45] shadow-2xl overflow-hidden"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="admin-confirm-title"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-5 pt-5 pb-3 flex items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  tone === 'danger'
                    ? 'bg-red-50 text-[#D71920] dark:bg-red-950/40 dark:text-rose-400'
                    : 'bg-[#101A2C]/10 text-[#101A2C] dark:bg-white/10 dark:text-[#DEC285]'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2
                  id="admin-confirm-title"
                  className="text-base font-black text-[#101A2C] dark:text-white leading-tight"
                >
                  {title}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {description}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              aria-label="Close"
              className="p-1 rounded-lg text-slate-400 hover:text-[#101A2C] dark:hover:text-white cursor-pointer disabled:opacity-50"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="px-5 py-3.5 bg-slate-50 dark:bg-[#090D16] border-t border-slate-100 dark:border-[#1F2D45] flex items-center justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onCancel}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-[#24344F] bg-white dark:bg-[#0D1526] text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/5 cursor-pointer disabled:opacity-50"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onConfirm}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold text-white cursor-pointer disabled:opacity-60 transition-colors ${
                tone === 'danger'
                  ? 'bg-[#D71920] hover:bg-[#AE1218]'
                  : 'bg-[#101A2C] hover:bg-[#1a2942]'
              }`}
            >
              {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </Portal>
  );
}
