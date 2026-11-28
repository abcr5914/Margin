import MarkdownIt from 'markdown-it';
import footnote from 'markdown-it-footnote';
import DOMPurify from 'dompurify';
import hljs from 'highlight.js/lib/core';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import python from 'highlight.js/lib/languages/python';
import bash from 'highlight.js/lib/languages/bash';
import json from 'highlight.js/lib/languages/json';
import yaml from 'highlight.js/lib/languages/yaml';
import rust from 'highlight.js/lib/languages/rust';
import go from 'highlight.js/lib/languages/go';
import java from 'highlight.js/lib/languages/java';
import c from 'highlight.js/lib/languages/c';
import cpp from 'highlight.js/lib/languages/cpp';
import csharp from 'highlight.js/lib/languages/csharp';
import css from 'highlight.js/lib/languages/css';
import xml from 'highlight.js/lib/languages/xml';
import sql from 'highlight.js/lib/languages/sql';
import markdownLang from 'highlight.js/lib/languages/markdown';
import diff from 'highlight.js/lib/languages/diff';
import ini from 'highlight.js/lib/languages/ini';
import dockerfile from 'highlight.js/lib/languages/dockerfile';
import kotlin from 'highlight.js/lib/languages/kotlin';
import latex from 'highlight.js/lib/languages/latex';
import type { Heading, RenderResult } from './types';

const langs: Record<string, any> = {
  javascript, typescript, python, bash, json, yaml, rust, go, java, c, cpp, csharp,
  css, xml, sql, markdown: markdownLang, diff, ini, dockerfile, kotlin, latex,
};
for (const [name, def] of Object.entries(langs)) hljs.registerLanguage(name, def);
hljs.registerAliases(['jsx'], { languageName: 'javascript' });
hljs.registerAliases(['tsx'], { languageName: 'typescript' });
hljs.registerAliases(['console', 'shell-session'], { languageName: 'bash' });

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const slug = (s: string) =>
  s.toLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu, '-').replace(/^-+|-+$/g, '') || 'section';

/* ---------- front matter ---------- */

function splitFrontmatter(text: string): { body: string; fm: Record<string, string> | null } {
  const m = /^---[ \t]*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(text);
  if (!m) return { body: text, fm: null };
  const newlines = (m[0].match(/\n/g) || []).length;
  const fm: Record<string, string> = {};
  let key = '';
  for (const raw of m[1].split(/\r?\n/)) {
    const kv = /^([\w][\w .-]*):\s*(.*)$/.exec(raw);
    if (kv) {
      key = kv[1].trim();
      fm[key] = kv[2].replace(/^["']|["']$/g, '').replace(/^\[(.*)\]$/, '$1').trim();
    } else if (key && /^\s*-\s+/.test(raw)) {
      const item = raw.replace(/^\s*-\s+/, '').trim();
      fm[key] = fm[key] ? `${fm[key]}, ${item}` : item;
    }
  }
  // Keep line numbers aligned with the file on disk.
  return { body: '\n'.repeat(newlines) + text.slice(m[0].length), fm };
}

/* ---------- markdown-it setup ---------- */

const LINE_TOKENS = new Set([
  'paragraph_open', 'heading_open', 'bullet_list_open', 'ordered_list_open', 'list_item_open',
  'blockquote_open', 'table_open', 'tr_open', 'hr', 'dl_open',
]);

function createMd() {
  const md = new MarkdownIt({ html: true, linkify: true, typographer: true, breaks: false });
  md.use(footnote);

  // Source line numbers on blocks, so selections can be traced back to the file.
  md.core.ruler.push('margin_lines', (state: any) => {
    for (const t of state.tokens) {
      if (t.map && LINE_TOKENS.has(t.type)) t.attrSet('data-l', `${t.map[0] + 1}-${t.map[1]}`);
    }
  });

  // Heading ids and the outline.
  md.core.ruler.push('margin_headings', (state: any) => {
    const headings: Heading[] = [];
    const seen = new Map<string, number>();
    const toks = state.tokens;
    for (let i = 0; i < toks.length; i++) {
      if (toks[i].type !== 'heading_open') continue;
      const inline = toks[i + 1];
      const text = (inline.children || [])
        .filter((c: any) => c.type === 'text' || c.type === 'code_inline')
        .map((c: any) => c.content)
        .join('')
        .trim();
      let id = slug(text);
      const n = seen.get(id) || 0;
      seen.set(id, n + 1);
      if (n) id = `${id}-${n}`;
      toks[i].attrSet('id', id);
      headings.push({ level: +toks[i].tag.slice(1), text, id, line: (toks[i].map?.[0] ?? 0) + 1 });
    }
    state.env.headings = headings;
  });

  // > [!NOTE] style callouts.
  md.core.ruler.push('margin_callouts', (state: any) => {
    const toks = state.tokens;
    for (let i = 0; i < toks.length - 2; i++) {
      if (toks[i].type !== 'blockquote_open' || toks[i + 1].type !== 'paragraph_open') continue;
      const inline = toks[i + 2];
      const first = inline.children?.[0];
      if (!first || first.type !== 'text') continue;
      const m = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*/i.exec(first.content);
      if (!m) continue;
      const kind = m[1].toLowerCase();
      first.content = first.content.slice(m[0].length);
      if (!first.content) {
        inline.children.shift();
        if (inline.children[0]?.type === 'softbreak') inline.children.shift();
      }
      toks[i].attrJoin('class', `callout callout-${kind}`);
      toks[i].attrSet('data-title', kind[0].toUpperCase() + kind.slice(1));
    }
  });

  // - [ ] task lists.
  md.core.ruler.push('margin_tasks', (state: any) => {
    const toks = state.tokens;
    for (let i = 0; i < toks.length - 2; i++) {
      if (toks[i].type !== 'list_item_open' || toks[i + 1].type !== 'paragraph_open') continue;
      const inline = toks[i + 2];
      const first = inline.children?.[0];
      if (!first || first.type !== 'text') continue;
      const m = /^\[([ xX])\]\s+/.exec(first.content);
      if (!m) continue;
      first.content = first.content.slice(m[0].length);
      const box = new state.Token('html_inline', '', 0);
      box.content = `<input type="checkbox" disabled${m[1] === ' ' ? '' : ' checked'}>`;
      inline.children.unshift(box);
      toks[i].attrJoin('class', 'task');
    }
  });

  // $inline$ math
  md.inline.ruler.after('escape', 'math_inline', (state: any, silent: boolean) => {
    const src = state.src;
    const pos = state.pos;
    if (src.charCodeAt(pos) !== 0x24 || src.charCodeAt(pos + 1) === 0x24) return false;
    const next = src.charCodeAt(pos + 1);
    if (!next || next === 0x20 || next === 0x0a || next === 0x09) return false;
    let end = pos + 1;
    while ((end = src.indexOf('$', end)) !== -1 && src.charCodeAt(end - 1) === 0x5c) end++;
    if (end === -1 || end === pos + 1) return false;
    const prev = src.charCodeAt(end - 1);
    const after = src.charCodeAt(end + 1);
    if (prev === 0x20 || prev === 0x09 || (after >= 0x30 && after <= 0x39)) return false;
    if (!silent) state.push('math_inline', 'span', 0).content = src.slice(pos + 1, end);
    state.pos = end + 1;
    return true;
  });
  md.renderer.rules.math_inline = (toks, i) =>
    `<span class="math" data-tex="${esc(toks[i].content)}">${esc(toks[i].content)}</span>`;

  // $$ block math
  md.block.ruler.before(
    'fence',
    'math_block',
    (state: any, start: number, end: number, silent: boolean) => {
      const bm = state.bMarks[start] + state.tShift[start];
      if (state.sCount[start] - state.blkIndent >= 4) return false;
      if (state.src.slice(bm, bm + 2) !== '$$') return false;
      let content = '';
      let next = start + 1;
      const first = state.src.slice(bm + 2, state.eMarks[start]);
      let found = false;
      if (first.trim().endsWith('$$') && first.trim().length >= 2) {
        content = first.trim().slice(0, -2);
        found = true;
      } else {
        content = first + '\n';
        for (let line = start + 1; line < end; line++) {
          const p = state.bMarks[line] + state.tShift[line];
          const l = state.src.slice(p, state.eMarks[line]);
          if (l.trim().endsWith('$$')) {
            content += l.trim().slice(0, -2);
            found = true;
            next = line + 1;
            break;
          }
          content += l + '\n';
        }
      }
      if (!found) return false;
      if (silent) return true;
      const t = state.push('math_block', 'div', 0);
      t.block = true;
      t.content = content.trim();
      t.map = [start, next];
      state.line = next;
      return true;
    },
    { alt: ['paragraph', 'reference', 'blockquote', 'list'] },
  );
  md.renderer.rules.math_block = (toks, i) =>
    `<div class="math-block" data-l="${toks[i].map[0] + 1}-${toks[i].map[1]}" data-tex="${esc(toks[i].content)}">${esc(toks[i].content)}</div>\n`;

  // Code, diagrams
  md.renderer.rules.fence = (toks, i) => {
    const t = toks[i];
    const lang = (t.info || '').trim().split(/\s+/)[0].toLowerCase();
    const l = `${t.map[0] + 1}-${t.map[1]}`;
    const code = t.content.replace(/\n$/, '');
    if (lang === 'mermaid') {
      return `<div class="mermaid-block" data-l="${l}"><pre class="mermaid-src">${esc(code)}</pre></div>\n`;
    }
    let body: string;
    try {
      body = lang && hljs.getLanguage(lang)
        ? hljs.highlight(code, { language: lang, ignoreIllegals: true }).value
        : esc(code);
    } catch {
      body = esc(code);
    }
    return `<figure class="code" data-l="${l}"><figcaption><span class="lang">${esc(lang)}</span><button type="button" class="copy" data-copy>Copy</button></figcaption><pre><code class="hljs">${body}</code></pre></figure>\n`;
  };

  md.renderer.rules.table_open = (toks, i, o, _e, self) => `<div class="table-wrap">${self.renderToken(toks, i, o)}`;
  md.renderer.rules.table_close = (toks, i, o, _e, self) => `${self.renderToken(toks, i, o)}</div>`;

  const defaultImage = md.renderer.rules.image as (...a: any[]) => string;
  md.renderer.rules.image = (toks, i, o, env: any, self) => {
    const t = toks[i];
    const src = t.attrGet('src');
    if (src && env.resolveAsset) t.attrSet('src', env.resolveAsset(src));
    t.attrSet('loading', 'lazy');
    return defaultImage(toks, i, o, env, self);
  };

  return md;
}

const md = createMd();

const SANITIZE = {
  ADD_ATTR: ['target'],
  ALLOWED_URI_REGEXP: /^(?:(?:https?|mailto|tel|asset|blob):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
};

export function renderMarkdown(text: string, resolveAsset?: (src: string) => string): RenderResult {
  const { body, fm } = splitFrontmatter(text);
  const env: any = { resolveAsset, headings: [] };
  let html = md.render(body, env);
  html = DOMPurify.sanitize(html, SANITIZE) as unknown as string;
  if (fm && Object.keys(fm).length) {
    const rows = Object.entries(fm)
      .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`)
      .join('');
    html = `<dl class="frontmatter">${rows}</dl>` + html;
  }
  const words = (body.replace(/```[\s\S]*?```/g, ' ').match(/[\p{L}\p{N}'’]+/gu) || []).length;
  return { html, headings: env.headings, frontmatter: fm, words };
}
