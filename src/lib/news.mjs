import { satteri } from '@astrojs/markdown-satteri';
import sanitizeHtml from 'sanitize-html';
import { parse } from 'yaml';
import { contentUrl, imagePath } from './content.ts';
import { localPath } from './i18n.ts';

// Load both bodies as data. Only the final allowlisted HTML reaches set:html.
export function parseNews(source, filename) {
  const match = source.match(/^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/);
  if (!match) throw new Error('Invalid News frontmatter in ' + filename);
  return { ...parse(match[1]), body: match[2] };
}

export function newsLink(value, lang) {
  if (typeof value !== 'string' || /[\x00-\x1f\x7f]/.test(value)) return;
  if (/^#[^\s\\<>"]+$/u.test(value)) return value;
  if (/^mailto:[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(value) || /^tel:\+?[\d()-]+$/i.test(value)) return value;
  const url = contentUrl(value);
  return url && localPath(url, lang);
}

export function sanitizeNews(html, lang, onReject = () => {}) {
  return sanitizeHtml(html, {
    allowedTags: [
      'p', 'br', 'hr', 'blockquote', 'pre', 'code', 'strong', 'em', 'b', 'i', 'del', 's',
      'sub', 'sup', 'u', 'mark', 'kbd', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ul', 'ol', 'li',
      'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'a', 'img',
    ],
    allowedAttributes: {
      a: ['href', 'title'], img: ['src', 'alt', 'title'], ol: ['start'],
    },
    allowedSchemes: ['https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    nonTextTags: ['script', 'style', 'textarea', 'option', 'iframe', 'object', 'svg', 'math', 'template'],
    onOpenTag(name, attrs) {
      if (['script', 'iframe', 'object', 'embed', 'svg', 'math', 'form', 'base', 'meta', 'style'].includes(name) ||
          Object.keys(attrs).some(attr => /^on|^(?:srcdoc|srcset|formaction)$/i.test(attr))) onReject('active HTML');
    },
    transformTags: {
      a(tagName, attribs) {
        const href = newsLink(attribs.href, lang);
        if (href) attribs.href = href;
        else {
          if (attribs.href) onReject('link');
          delete attribs.href;
        }
        return { tagName, attribs };
      },
      img(tagName, attribs) {
        const src = imagePath(attribs.src);
        if (src) attribs.src = src;
        else {
          onReject('image');
          delete attribs.src;
        }
        return { tagName, attribs };
      },
    },
    exclusiveFilter: frame => frame.tag === 'img' && !frame.attribs.src,
  });
}

const renderer = satteri().createRenderer({});
export async function renderNews(entry, lang, onReject) {
  const english = lang === 'en' && typeof entry.body_en === 'string' && entry.body_en.trim();
  const { code } = await (await renderer).render(english ? entry.body_en : entry.body);
  return { html: sanitizeNews(code, lang, onReject), bodyLanguage: english ? 'en' : 'ja' };
}
