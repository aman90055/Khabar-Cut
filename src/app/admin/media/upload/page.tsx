'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Upload, X, FileText, Loader2, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import { uploadFileDirect, type DirectUploadKind } from '@/lib/signed-upload';

function detectKind(file: File): DirectUploadKind {
  if (file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|ogv)$/i.test(file.name)) {
    return 'video';
  }
  if (file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|avif)$/i.test(file.name)) {
    return 'image';
  }
  return 'document';
}

export default function MediaUploadPage() {
  const router = useRouter();
  const [dragActive, setDragActive] = React.useState(false);
  const [selectedFiles, setSelectedFiles] = React.useState<File[]>([]);
  const [isUploading, setIsUploading] = React.useState(false);
  const [progressText, setProgressText] = React.useState<string | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const files = Array.from(e.dataTransfer.files);
      setSelectedFiles((prev) => [...prev, ...files]);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      const files = Array.from(e.target.files);
      setSelectedFiles((prev) => [...prev, ...files]);
    }
  };

  const removeFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async () => {
    if (selectedFiles.length === 0) return;
    setIsUploading(true);
    let successCount = 0;

    try {
      for (let i = 0; i < selectedFiles.length; i++) {
        const file = selectedFiles[i];
        const kind = detectKind(file);
        const maxBytes = kind === 'video' ? 50 * 1024 * 1024 : kind === 'document' ? 20 * 1024 * 1024 : 10 * 1024 * 1024;
        if (file.size > maxBytes) {
          toast.error(`${file.name} निर्धारित सीमा (${Math.round(maxBytes / (1024 * 1024))}MB) से बड़ा है`);
          continue;
        }

        setProgressText(`अपलोड हो रहा है (${i + 1}/${selectedFiles.length}): ${file.name}`);
        await uploadFileDirect(file, kind);
        successCount += 1;
      }

      if (successCount > 0) {
        toast.success(`${successCount} फ़ाइल सफलतापूर्वक अपलोड हुई`);
        router.push('/admin/media');
        router.refresh();
      }
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'फ़ाइल अपलोड करने में त्रुटि आई');
    } finally {
      setIsUploading(false);
      setProgressText(null);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Upload Media</h1>
        <p className="text-sm text-zinc-500 mt-1">
          इमेज (10MB), वीडियो (50MB तक डायरेक्ट अपलोड), या PDF मीडिया लाइब्रेरी में अपलोड करें।
        </p>
      </div>

      <Card>
        <CardContent className="p-6 space-y-6">
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              dragActive
                ? 'border-red-500 bg-red-50/10'
                : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
            }`}
          >
            <input
              type="file"
              multiple
              onChange={handleChange}
              className="hidden"
              id="file-upload"
              accept="image/*,video/mp4,video/webm,video/quicktime,video/x-m4v,application/pdf"
            />
            <label htmlFor="file-upload" className="cursor-pointer space-y-3 block">
              <Upload className="h-10 w-10 text-zinc-400 mx-auto" />
              <div className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                Drag & drop files here, or <span className="text-red-500 hover:underline">browse</span>
              </div>
              <div className="text-xs text-zinc-500">
                Images (JPG/PNG/WebP max 10MB) · Videos (MP4/WebM/MOV max 50MB) · PDF (max 20MB)
              </div>
            </label>
          </div>

          {progressText && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              <span className="truncate">{progressText}</span>
            </div>
          )}

          {selectedFiles.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
                Selected Files ({selectedFiles.length})
              </h3>
              <div className="divide-y divide-zinc-100 dark:divide-zinc-800 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden bg-zinc-50/50 dark:bg-zinc-900/10">
                {selectedFiles.map((file, idx) => (
                  <div key={idx} className="flex items-center justify-between p-3.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="h-4 w-4 text-zinc-400 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 truncate max-w-sm">
                          {file.name}
                        </p>
                        <p className="text-[10px] text-zinc-500">
                          {(file.size / 1024 / 1024).toFixed(2)} MB · {detectKind(file).toUpperCase()}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      disabled={isUploading}
                      className="p-1 rounded-lg hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300 transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isUploading}
              onClick={() => router.push('/admin/media')}
              className="font-semibold"
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={selectedFiles.length === 0 || isUploading}
              onClick={handleUpload}
              className="bg-[#D90429] hover:bg-red-700 text-white font-bold gap-2"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Uploading...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Upload Now
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
