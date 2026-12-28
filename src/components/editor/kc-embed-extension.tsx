'use client';

import * as React from 'react';
import { Node, mergeAttributes } from '@tiptap/core';
import {
  ReactNodeViewRenderer,
  NodeViewWrapper,
  type NodeViewProps,
} from '@tiptap/react';
import {
  MessageCircle,
  ListChecks,
  HelpCircle,
  Clock,
  ShieldCheck,
  Newspaper,
  PlayCircle,
  GripVertical,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  EMBED_META,
  decodeEmbedPayload,
  getEmbedSummaryText,
  type ArticleEmbedBlock,
  type ArticleEmbedType,
} from '@/lib/article-embeds';

const ICON_BY_TYPE: Record<ArticleEmbedType, React.ComponentType<{ className?: string }>> = {
  poll: MessageCircle,
  highlights: ListChecks,
  faq: HelpCircle,
  timeline: Clock,
  callout: ShieldCheck,
  related: Newspaper,
  video: PlayCircle,
};

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    kcEmbed: {
      insertKcEmbed: (attrs: { embedType: ArticleEmbedType; payload: string }) => ReturnType;
    };
  }
}

function KcEmbedNodeView({ node, deleteNode, getPos, editor }: NodeViewProps) {
  const rawType = String(node.attrs.embedType || 'poll') as ArticleEmbedType;
  const rawPayload = String(node.attrs.payload || '');
  const block = React.useMemo(() => decodeEmbedPayload(rawPayload), [rawPayload]);
  const meta = EMBED_META[block?.type || rawType] || EMBED_META.poll;
  const Icon = ICON_BY_TYPE[block?.type || rawType] || MessageCircle;
  const summary = block
    ? getEmbedSummaryText(block)
    : { title: 'अमान्य ब्लॉक', subtitle: 'हटाकर दोबारा जोड़ें' };

  const handleEdit = () => {
    if (!block) return;
    const pos = typeof getPos === 'function' ? getPos() : undefined;
    window.dispatchEvent(
      new CustomEvent<{ block: ArticleEmbedBlock; pos?: number }>('kc-embed-edit', {
        detail: { block, pos },
      })
    );
    editor?.commands.focus();
  };

  return (
    <NodeViewWrapper
      as="div"
      contentEditable={false}
      className="my-4 select-none rounded-2xl border border-red-200/90 border-l-4 border-l-[#D71920] bg-gradient-to-r from-red-50/60 via-white to-white px-3.5 py-3 shadow-xs flex items-center gap-3"
    >
      <span
        data-drag-handle
        title="ऊपर-नीचे ले जाने के लिए खींचें"
        className="text-slate-400 hover:text-[#D71920] cursor-grab active:cursor-grabbing shrink-0"
      >
        <GripVertical className="w-4 h-4" />
      </span>

      <span className="w-9 h-9 rounded-xl bg-white border border-red-200 text-[#D71920] flex items-center justify-center shrink-0">
        <Icon className="w-4.5 h-4.5" />
      </span>

      <div className="min-w-0 flex-1">
        <span className="inline-block text-[10px] font-black uppercase tracking-[0.12em] text-[#D71920]">
          {meta.label}
        </span>
        <p className="text-[13px] font-extrabold text-[#171A21] truncate leading-snug">
          {summary.title}
        </p>
        <p className="text-[11px] font-semibold text-slate-500 truncate">
          {summary.subtitle}
        </p>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {block && (
          <button
            type="button"
            onClick={handleEdit}
            title="ब्लॉक संपादित करें"
            aria-label="ब्लॉक संपादित करें"
            className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
        )}
        <button
          type="button"
          onClick={deleteNode}
          title="ब्लॉक हटाएं"
          aria-label="ब्लॉक हटाएं"
          className="w-8 h-8 rounded-lg border border-slate-200 bg-white hover:border-[#D71920] hover:text-[#D71920] text-slate-600 flex items-center justify-center cursor-pointer transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </NodeViewWrapper>
  );
}

export const KcEmbedExtension = Node.create({
  name: 'kcEmbed',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      embedType: {
        default: 'poll',
        parseHTML: (el) => el.getAttribute('data-kc-embed') || 'poll',
        renderHTML: (attrs) => ({ 'data-kc-embed': String(attrs.embedType || 'poll') }),
      },
      payload: {
        default: '',
        parseHTML: (el) => el.getAttribute('data-kc-payload') || '',
        renderHTML: (attrs) => ({ 'data-kc-payload': String(attrs.payload || '') }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'div[data-kc-embed][data-kc-payload]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes)];
  },

  addCommands() {
    return {
      insertKcEmbed:
        (attrs) =>
        ({ commands }) => {
          return commands.insertContent({
            type: this.name,
            attrs,
          });
        },
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(KcEmbedNodeView);
  },
});
