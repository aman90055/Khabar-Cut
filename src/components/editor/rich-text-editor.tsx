'use client';

import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { uploadFileDirect } from '@/lib/signed-upload';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import Link from '@tiptap/extension-link';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import CharacterCount from '@tiptap/extension-character-count';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Highlighter,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Minus,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  Link2,
  Unlink,
  ImagePlus,
  RemoveFormatting,
  Undo,
  Redo,
  Check,
  X,
  PlusSquare,
} from 'lucide-react';
import {
  encodeEmbedPayload,
  type ArticleEmbedBlock,
} from '@/lib/article-embeds';
import { KcEmbedExtension } from './kc-embed-extension';
import { EmbedBlockModal } from './embed-block-modal';
import './tiptap.css';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  limit?: number;
}

function sanitizeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  const withScheme = /^(https?:|mailto:|tel:)/i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (['http:', 'https:', 'mailto:', 'tel:'].includes(parsed.protocol)) {
      return withScheme;
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeImageSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  const withScheme = /^https?:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (['http:', 'https:'].includes(parsed.protocol)) {
      return withScheme;
    }
    return null;
  } catch {
    return null;
  }
}

function ToolButton({
  active = false,
  disabled = false,
  title,
  onClick,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  title: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={onClick}
      disabled={disabled}
      className={`h-8 w-8 inline-flex items-center justify-center rounded-lg transition-all cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
        active
          ? 'bg-[#D71920] text-white dark:bg-[#D71920] dark:text-white shadow-sm'
          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/10 hover:text-[#101A2C] dark:hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

const MenuBar = ({
  editor,
  onOpenEmbedModal,
}: {
  editor: Editor | null;
  onOpenEmbedModal: () => void;
}) => {
  const [panel, setPanel] = useState<'none' | 'link' | 'image'>('none');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkText, setLinkText] = useState('');
  const [openInNewTab, setOpenInNewTab] = useState(true);
  const [linkError, setLinkError] = useState('');

  const [imageUrl, setImageUrl] = useState('');
  const [imageAlt, setImageAlt] = useState('');
  const [imageError, setImageError] = useState('');

  if (!editor) return null;

  const openLinkPanel = () => {
    if (panel === 'link') {
      setPanel('none');
      return;
    }
    const existingHref = (editor.getAttributes('link').href as string) || '';
    const existingTarget = editor.getAttributes('link').target as string | null;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, ' ');
    setLinkUrl(existingHref);
    setLinkText(selectedText);
    setOpenInNewTab(existingHref ? existingTarget === '_blank' : true);
    setLinkError('');
    setPanel('link');
  };

  const applyLink = () => {
    const safeUrl = sanitizeHref(linkUrl);
    if (!safeUrl) {
      setLinkError('कृपया सही URL डालें (जैसे https://example.com)');
      return;
    }
    const attrs = {
      href: safeUrl,
      target: openInNewTab ? '_blank' : null,
      rel: openInNewTab ? 'noopener noreferrer' : null,
    };
    const { empty } = editor.state.selection;
    if (empty && !editor.isActive('link')) {
      const label = linkText.trim() || safeUrl;
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: label,
          marks: [{ type: 'link', attrs }],
        })
        .run();
    } else {
      editor
        .chain()
        .focus()
        .extendMarkRange('link')
        .setLink(attrs)
        .run();
    }
    setPanel('none');
    setLinkError('');
  };

  const removeLink = () => {
    editor.chain().focus().extendMarkRange('link').unsetLink().run();
    setPanel('none');
    setLinkError('');
  };

  const openImagePanel = () => {
    if (panel === 'image') {
      setPanel('none');
      return;
    }
    setImageUrl('');
    setImageAlt('');
    setImageError('');
    setPanel('image');
  };

  const applyImage = () => {
    const safeSrc = sanitizeImageSrc(imageUrl);
    if (!safeSrc) {
      setImageError('कृपया सही इमेज URL डालें (https://...)');
      return;
    }
    editor
      .chain()
      .focus()
      .setImage({ src: safeSrc, alt: imageAlt.trim() || 'News image' })
      .run();
    setPanel('none');
    setImageError('');
  };

  const isLinkActive = editor.isActive('link');

  return (
    <div className="border-b border-slate-200/80 dark:border-[#1F2D45] bg-slate-50/90 dark:bg-[#0B1220] backdrop-blur-sm">
      <div className="flex flex-wrap items-center gap-1 px-2.5 py-2">
        <div className="inline-flex items-center gap-0.5 rounded-xl bg-white dark:bg-[#101A2C] p-0.5 border border-slate-200/80 dark:border-[#1F2D45]">
          <ToolButton
            title="Bold (Ctrl+B)"
            active={editor.isActive('bold')}
            disabled={!editor.can().chain().focus().toggleBold().run()}
            onClick={() => editor.chain().focus().toggleBold().run()}
          >
            <Bold className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Italic (Ctrl+I)"
            active={editor.isActive('italic')}
            disabled={!editor.can().chain().focus().toggleItalic().run()}
            onClick={() => editor.chain().focus().toggleItalic().run()}
          >
            <Italic className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Underline (Ctrl+U)"
            active={editor.isActive('underline')}
            disabled={!editor.can().chain().focus().toggleUnderline().run()}
            onClick={() => editor.chain().focus().toggleUnderline().run()}
          >
            <UnderlineIcon className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Strikethrough"
            active={editor.isActive('strike')}
            disabled={!editor.can().chain().focus().toggleStrike().run()}
            onClick={() => editor.chain().focus().toggleStrike().run()}
          >
            <Strikethrough className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Highlight"
            active={editor.isActive('highlight')}
            onClick={() => editor.chain().focus().toggleHighlight().run()}
          >
            <Highlighter className="w-3.5 h-3.5" />
          </ToolButton>
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-xl bg-white dark:bg-[#101A2C] p-0.5 border border-slate-200/80 dark:border-[#1F2D45]">
          <ToolButton
            title="Heading 2"
            active={editor.isActive('heading', { level: 2 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          >
            <Heading2 className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Heading 3"
            active={editor.isActive('heading', { level: 3 })}
            onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          >
            <Heading3 className="w-3.5 h-3.5" />
          </ToolButton>
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-xl bg-white dark:bg-[#101A2C] p-0.5 border border-slate-200/80 dark:border-[#1F2D45]">
          <ToolButton
            title="Align Left"
            active={editor.isActive({ textAlign: 'left' })}
            onClick={() => editor.chain().focus().setTextAlign('left').run()}
          >
            <AlignLeft className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Align Center"
            active={editor.isActive({ textAlign: 'center' })}
            onClick={() => editor.chain().focus().setTextAlign('center').run()}
          >
            <AlignCenter className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Align Right"
            active={editor.isActive({ textAlign: 'right' })}
            onClick={() => editor.chain().focus().setTextAlign('right').run()}
          >
            <AlignRight className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Justify"
            active={editor.isActive({ textAlign: 'justify' })}
            onClick={() => editor.chain().focus().setTextAlign('justify').run()}
          >
            <AlignJustify className="w-3.5 h-3.5" />
          </ToolButton>
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-xl bg-white dark:bg-[#101A2C] p-0.5 border border-slate-200/80 dark:border-[#1F2D45]">
          <ToolButton
            title="Bullet List"
            active={editor.isActive('bulletList')}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
          >
            <List className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Numbered List"
            active={editor.isActive('orderedList')}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Blockquote"
            active={editor.isActive('blockquote')}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
          >
            <Quote className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Divider Line"
            onClick={() => editor.chain().focus().setHorizontalRule().run()}
          >
            <Minus className="w-3.5 h-3.5" />
          </ToolButton>
        </div>

        <div className="inline-flex items-center gap-0.5 rounded-xl bg-white dark:bg-[#101A2C] p-0.5 border border-slate-200/80 dark:border-[#1F2D45]">
          <ToolButton
            title="Insert / Edit Hyperlink"
            active={isLinkActive || panel === 'link'}
            onClick={openLinkPanel}
          >
            <Link2 className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Remove Hyperlink"
            disabled={!isLinkActive}
            onClick={removeLink}
          >
            <Unlink className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Insert Image (URL)"
            active={panel === 'image'}
            onClick={openImagePanel}
          >
            <ImagePlus className="w-3.5 h-3.5" />
          </ToolButton>
        </div>

        <button
          type="button"
          onClick={onOpenEmbedModal}
          title="खबर में पोल, मुख्य बिंदु, सवाल-जवाब, टाइमलाइन, फैक्ट चेक, यह भी पढ़ें या वीडियो जोड़ें"
          className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-[#D71920] hover:bg-[#AE1218] text-white text-[11.5px] font-extrabold transition-colors cursor-pointer shadow-xs shrink-0"
        >
          <PlusSquare className="w-3.5 h-3.5" />
          <span>ब्लॉक जोड़ें</span>
        </button>

        <div className="inline-flex items-center gap-0.5 rounded-xl bg-white dark:bg-[#101A2C] p-0.5 border border-slate-200/80 dark:border-[#1F2D45] ml-auto">
          <ToolButton
            title="Clear Formatting"
            onClick={() =>
              editor.chain().focus().unsetAllMarks().clearNodes().run()
            }
          >
            <RemoveFormatting className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Undo (Ctrl+Z)"
            disabled={!editor.can().chain().focus().undo().run()}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo className="w-3.5 h-3.5" />
          </ToolButton>
          <ToolButton
            title="Redo (Ctrl+Y)"
            disabled={!editor.can().chain().focus().redo().run()}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo className="w-3.5 h-3.5" />
          </ToolButton>
        </div>
      </div>

      {panel === 'link' && (
        <div className="px-3 py-2.5 border-t border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] flex flex-wrap items-center gap-2">
          <input
            type="url"
            value={linkUrl}
            onChange={(e) => {
              setLinkUrl(e.target.value);
              if (linkError) setLinkError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyLink();
              } else if (e.key === 'Escape') {
                setPanel('none');
              }
            }}
            placeholder="https://example.com"
            aria-label="Hyperlink URL"
            className="flex-1 min-w-[200px] h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-[#1F2D45] bg-slate-50 dark:bg-[#0B1220] text-[#171A21] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#D71920]/30"
          />
          {editor.state.selection.empty && !isLinkActive && (
            <input
              type="text"
              value={linkText}
              onChange={(e) => setLinkText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  applyLink();
                }
              }}
              placeholder="लिंक टेक्स्ट (optional)"
              aria-label="Link text"
              className="w-44 h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-[#1F2D45] bg-slate-50 dark:bg-[#0B1220] text-[#171A21] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#D71920]/30"
            />
          )}
          <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={openInNewTab}
              onChange={(e) => setOpenInNewTab(e.target.checked)}
              className="accent-[#D71920]"
            />
            नए टैब में खोलें
          </label>
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={applyLink}
              className="h-8 px-3 inline-flex items-center gap-1 rounded-lg bg-[#D71920] hover:bg-red-700 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <Check className="w-3.5 h-3.5" />
              {isLinkActive ? 'Update' : 'Apply'}
            </button>
            {isLinkActive && (
              <button
                type="button"
                onClick={removeLink}
                className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-[#1F2D45] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/10 text-xs font-semibold cursor-pointer"
              >
                <Unlink className="w-3.5 h-3.5" /> हटाएँ
              </button>
            )}
            <button
              type="button"
              onClick={() => setPanel('none')}
              aria-label="Close link bar"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {linkError && (
            <p className="w-full text-[11px] font-medium text-[#D71920]">{linkError}</p>
          )}
        </div>
      )}

      {panel === 'image' && (
        <div className="px-3 py-2.5 border-t border-slate-200/80 dark:border-[#1F2D45] bg-white dark:bg-[#101A2C] flex flex-wrap items-center gap-2">
          <input
            type="url"
            value={imageUrl}
            onChange={(e) => {
              setImageUrl(e.target.value);
              if (imageError) setImageError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyImage();
              } else if (e.key === 'Escape') {
                setPanel('none');
              }
            }}
            placeholder="https://example.com/photo.jpg"
            aria-label="Image URL"
            className="flex-1 min-w-[200px] h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-[#1F2D45] bg-slate-50 dark:bg-[#0B1220] text-[#171A21] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#D71920]/30"
          />
          <input
            type="text"
            value={imageAlt}
            onChange={(e) => setImageAlt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                applyImage();
              }
            }}
            placeholder="Alt text / फोटो विवरण"
            aria-label="Image alt text"
            className="w-48 h-8 px-2.5 text-xs rounded-lg border border-slate-200 dark:border-[#1F2D45] bg-slate-50 dark:bg-[#0B1220] text-[#171A21] dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#D71920]/30"
          />
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={applyImage}
              className="h-8 px-3 inline-flex items-center gap-1 rounded-lg bg-[#D71920] dark:bg-[#D71920] hover:opacity-90 text-white text-xs font-bold cursor-pointer transition-opacity"
            >
              <Check className="w-3.5 h-3.5" /> Insert
            </button>
            <button
              type="button"
              onClick={() => setPanel('none')}
              aria-label="Close image bar"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {imageError && (
            <p className="w-full text-[11px] font-medium text-[#D71920]">{imageError}</p>
          )}
        </div>
      )}
    </div>
  );
};

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write your story here…',
  limit,
}: RichTextEditorProps) {
  const lastEmittedRef = useRef(value);
  const [embedModalOpen, setEmbedModalOpen] = useState(false);
  const [editingEmbed, setEditingEmbed] = useState<{
    block: ArticleEmbedBlock;
    pos?: number;
  } | null>(null);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        link: false,
        underline: false,
      }),
      Underline,
      Highlight,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Link.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        HTMLAttributes: {
          class: 'text-[#D71920] underline underline-offset-2',
        },
      }),
      Image.configure({
        inline: false,
        allowBase64: false,
        HTMLAttributes: {
          class: 'rounded-xl max-w-full h-auto my-4',
        },
      }),
      Placeholder.configure({
        placeholder,
        emptyEditorClass: 'is-editor-empty',
      }),
      CharacterCount.configure({
        limit,
      }),
      KcEmbedExtension,
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          'prose prose-sm sm:prose-base dark:prose-invert prose-p:leading-[1.85] prose-headings:font-extrabold prose-headings:text-[#101A2C] dark:prose-headings:text-white prose-blockquote:border-[#D71920] prose-a:text-[#D71920] focus:outline-none min-h-[340px] max-w-none px-5 sm:px-6 py-5 text-[#171A21] dark:text-slate-100',
      },
      handlePaste: (view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        const imgItem = Array.from(items).find((it) => it.type.startsWith('image/'));
        if (!imgItem) return false;
        const blob = imgItem.getAsFile();
        if (!blob) return false;

        event.preventDefault();
        const ext = (blob.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
        const file =
          blob.name && blob.name !== 'image.png'
            ? blob
            : new File([blob], `pasted-${Date.now()}.${ext}`, { type: blob.type || 'image/png' });

        const toastId = toast.loading('फोटो अपलोड हो रही है...');
        (async () => {
          try {
            let uploadedUrl = '';
            if (file.size > 3.5 * 1024 * 1024) {
              const direct = await uploadFileDirect(file, 'image');
              uploadedUrl = direct.url;
            } else {
              const formData = new FormData();
              formData.append('file', file);
              formData.append('alt_text', 'News image');
              const res = await fetch('/api/admin/upload', { method: 'POST', body: formData });
              const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
              if (!res.ok || !data.url) {
                if (res.status === 413) {
                  const direct = await uploadFileDirect(file, 'image');
                  uploadedUrl = direct.url;
                } else {
                  throw new Error(data.error || 'Upload failed');
                }
              } else {
                uploadedUrl = data.url;
              }
            }
            if (uploadedUrl && view.state.schema.nodes.image) {
              const node = view.state.schema.nodes.image.create({
                src: uploadedUrl,
                alt: 'News image',
              });
              view.dispatch(view.state.tr.replaceSelectionWith(node));
              toast.success('फोटो पेस्ट हो गई!', { id: toastId });
            } else {
              toast.error('फोटो डालने में समस्या आई', { id: toastId });
            }
          } catch (err) {
            toast.error(err instanceof Error ? err.message : 'फोटो अपलोड नहीं हो सकी', { id: toastId });
          }
        })();
        return true;
      },
    },
    onUpdate: ({ editor }) => {
      const html = editor.getHTML();
      lastEmittedRef.current = html;
      onChange(html);
    },
  });

  useEffect(() => {
    if (!editor || typeof value !== 'string') return;
    if (value === lastEmittedRef.current) return;
    if (value !== editor.getHTML()) {
      lastEmittedRef.current = value;
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  useEffect(() => {
    const onEdit = (ev: Event) => {
      const detail = (ev as CustomEvent<{ block: ArticleEmbedBlock; pos?: number }>).detail;
      if (!detail?.block) return;
      setEditingEmbed(detail);
      setEmbedModalOpen(true);
    };
    window.addEventListener('kc-embed-edit', onEdit);
    return () => window.removeEventListener('kc-embed-edit', onEdit);
  }, []);

  const handleSaveEmbed = (block: ArticleEmbedBlock) => {
    if (!editor) return;
    const payload = encodeEmbedPayload(block);
    const attrs = { embedType: block.type, payload };

    if (editingEmbed && typeof editingEmbed.pos === 'number') {
      const tr = editor.state.tr.setNodeMarkup(editingEmbed.pos, undefined, attrs);
      editor.view.dispatch(tr);
    } else {
      editor.chain().focus().insertKcEmbed(attrs).run();
    }

    setEmbedModalOpen(false);
    setEditingEmbed(null);
  };

  const chars = editor ? editor.storage.characterCount.characters() : 0;
  const words = editor ? editor.storage.characterCount.words() : 0;
  const readMin = Math.max(1, Math.ceil(words / 200));
  const pct = limit ? Math.min(100, (chars / limit) * 100) : 0;

  return (
    <div className="w-full flex flex-col border border-slate-200/90 dark:border-[#1F2D45] rounded-xl overflow-hidden bg-white dark:bg-[#0D1526] focus-within:border-[#101A2C]/40 dark:focus-within:border-[#C8A45D]/50 focus-within:ring-2 focus-within:ring-[#101A2C]/5 transition-all">
      <MenuBar
        editor={editor}
        onOpenEmbedModal={() => {
          setEditingEmbed(null);
          setEmbedModalOpen(true);
        }}
      />
      <EmbedBlockModal
        open={embedModalOpen}
        editingBlock={editingEmbed?.block ?? null}
        onClose={() => {
          setEmbedModalOpen(false);
          setEditingEmbed(null);
        }}
        onSave={handleSaveEmbed}
      />
      <div className="flex-1 overflow-y-auto max-h-[620px]">
        <EditorContent editor={editor} />
      </div>
      {editor && (
        <div className="px-4 py-2 bg-slate-50/80 dark:bg-[#0B1220] border-t border-slate-200/80 dark:border-[#1F2D45] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{words.toLocaleString('en-IN')} शब्द</span>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span>~{readMin} मिनट पठन</span>
            {!limit && (
              <>
                <span className="text-slate-300 dark:text-slate-700">•</span>
                <span>{chars.toLocaleString('en-IN')} chars</span>
              </>
            )}
          </div>
          {limit && (
            <div className="flex items-center gap-2.5">
              <div className="h-1.5 w-28 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    pct > 90 ? 'bg-[#D71920]' : pct > 60 ? 'bg-[#C8A45D]' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                {chars.toLocaleString('en-IN')} / {limit.toLocaleString('en-IN')}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
