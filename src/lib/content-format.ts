export interface EditorJsBlock {
  id?: string;
  type?: string;
  data?: {
    text?: string;
    level?: number;
    style?: string;
    items?: string[];
    caption?: string;
    code?: string;
    file?: { url?: string };
    url?: string;
  };
}

/**
 * Normalizes legacy Editor.js objects, Slate arrays, or plain text into HTML
 * suitable for Tiptap RichTextEditor without crashing or losing formatting.
 */
export function normalizeContentToHtml(content: unknown): string {
  if (!content) return '';

  if (typeof content === 'string') {
    const trimmed = content.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        return normalizeContentToHtml(parsed);
      } catch {
        // Plain text or HTML string
      }
    }
    if (/<[a-z][\s\S]*>/i.test(trimmed)) {
      return trimmed;
    }
    return trimmed
      .split(/\n{2,}/)
      .filter(Boolean)
      .map((p) => `<p>${p.trim().replace(/\n/g, '<br />')}</p>`)
      .join('');
  }

  if (Array.isArray(content)) {
    return content
      .map((item: { type?: string; text?: string; children?: Array<{ text?: string }> }) => {
        const txt = Array.isArray(item?.children)
          ? item.children.map((c) => c.text || '').join('')
          : item?.text || '';
        if (item?.type === 'heading-2') return `<h2>${txt}</h2>`;
        return `<p>${txt}</p>`;
      })
      .join('');
  }

  if (typeof content === 'object') {
    const obj = content as { blocks?: EditorJsBlock[] };
    if (Array.isArray(obj.blocks)) {
      return obj.blocks
        .map((block) => {
          const data = block.data || {};
          switch (block.type) {
            case 'header': {
              const lvl = data.level === 1 ? 1 : data.level === 3 ? 3 : 2;
              return `<h${lvl}>${data.text || ''}</h${lvl}>`;
            }
            case 'paragraph':
              return `<p>${data.text || ''}</p>`;
            case 'list': {
              const tag = data.style === 'ordered' ? 'ol' : 'ul';
              const items = (data.items || []).map((li) => `<li>${li}</li>`).join('');
              return `<${tag}>${items}</${tag}>`;
            }
            case 'quote':
              return `<blockquote><p>${data.text || ''}</p></blockquote>`;
            case 'code':
              return `<pre><code>${data.code || ''}</code></pre>`;
            case 'image': {
              const src = data.file?.url || data.url || '';
              return src ? `<img src="${src}" alt="${data.caption || ''}" />` : '';
            }
            case 'delimiter':
              return '<hr />';
            default:
              return '';
          }
        })
        .join('');
    }
  }

  return '';
}

export function stripHtmlToText(content: unknown): string {
  const html = normalizeContentToHtml(content);
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}
