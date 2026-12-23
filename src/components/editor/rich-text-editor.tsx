'use client';

import { useEffect, useRef } from 'react';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Placeholder from '@tiptap/extension-placeholder';
import Underline from '@tiptap/extension-underline';
import CharacterCount from '@tiptap/extension-character-count';
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Undo,
  Redo,
} from 'lucide-react';
import './tiptap.css';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  limit?: number;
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
          ? 'bg-[#101A2C] text-white dark:bg-[#D71920] dark:text-white shadow-sm'
          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 dark:hover:bg-white/10 hover:text-[#101A2C] dark:hover:text-white'
      }`}
    >
      {children}
    </button>
  );
}

const MenuBar = ({ editor }: { editor: Editor | null }) => {
  if (!editor) return null;

  return (
    <div className="flex flex-wrap items-center gap-1 px-2.5 py-2 border-b border-slate-200/80 dark:border-[#1F2D45] bg-slate-50/90 dark:bg-[#0B1220] backdrop-blur-sm">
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
      </div>

      <div className="inline-flex items-center gap-0.5 rounded-xl bg-white dark:bg-[#101A2C] p-0.5 border border-slate-200/80 dark:border-[#1F2D45] ml-auto">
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
  );
};

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write your story here…',
  limit,
}: RichTextEditorProps) {
  const lastEmittedRef = useRef(value);
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Underline,
      Placeholder.configure({
        placeholder,
        emptyEditorClass: 'is-editor-empty',
      }),
      CharacterCount.configure({
        limit,
      }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class:
          'prose prose-sm sm:prose-base dark:prose-invert prose-p:leading-[1.85] prose-headings:font-extrabold prose-headings:text-[#101A2C] dark:prose-headings:text-white prose-blockquote:border-[#D71920] focus:outline-none min-h-[340px] max-w-none px-5 sm:px-6 py-5 text-[#171A21] dark:text-slate-100',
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

  const chars = editor ? editor.storage.characterCount.characters() : 0;
  const pct = limit ? Math.min(100, (chars / limit) * 100) : 0;

  return (
    <div className="w-full flex flex-col border border-slate-200/90 dark:border-[#1F2D45] rounded-xl overflow-hidden bg-white dark:bg-[#0D1526] focus-within:border-[#101A2C]/40 dark:focus-within:border-[#C8A45D]/50 focus-within:ring-2 focus-within:ring-[#101A2C]/5 transition-all">
      <MenuBar editor={editor} />
      <div className="flex-1 overflow-y-auto max-h-[620px]">
        <EditorContent editor={editor} />
      </div>
      {limit && editor && (
        <div className="px-4 py-2 bg-slate-50/80 dark:bg-[#0B1220] border-t border-slate-200/80 dark:border-[#1F2D45] flex items-center justify-between gap-3">
          <div className="flex-1 h-1.5 rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden max-w-[160px]">
            <div
              className={`h-full rounded-full transition-all ${
                pct > 90 ? 'bg-[#D71920]' : pct > 60 ? 'bg-[#C8A45D]' : 'bg-emerald-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
            {chars.toLocaleString('en-IN')} / {limit.toLocaleString('en-IN')} chars
          </span>
        </div>
      )}
    </div>
  );
}
