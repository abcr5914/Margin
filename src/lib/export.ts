import type { Annotation } from './types';
import { renderMarkdown } from './markdown';
import { applyMarks, describeMark } from './anchors';

/** Re-reads every annotation's line range from the current text, so edits never leave it stale. */
export function resolveLines(text: string, anns: Annotation[]): Annotation[] {
  if (!anns.length) return anns;
  const r = renderMarkdown(text);
  const div = document.createElement('div');
  div.innerHTML = r.html;
  const lost = applyMarks(div, anns);
  return anns.map((a) => {
    if (lost.has(a.id)) return a;
    const d = describeMark(div, a.id, r.headings);
    return d ? { ...a, lines: d.lines, section: d.section } : a;
  });
}

export interface ExportOptions {
  instruction: string;
  scope: 'sections' | 'all';
  lineNumbers: boolean;
  /** Neighbouring paragraphs to include around each commented passage. */
  context: 0 | 1 | 2;
  includeResolved: boolean;
}

export const PRESETS: Record<string, string> = {
  revise:
    'Revise the document according to my comments. Each comment is attached to a quoted passage; line numbers refer to the source file. Return only the revised passages, each labelled with its comment id. Leave everything else untouched.',
  answer:
    'Answer my questions below. Each one is attached to a quoted passage; line numbers refer to the source file. Answer each in a few sentences, labelled with its comment id, and do not rewrite the document.',
  review:
    'Review the passages I have marked. For each comment, say whether the passage is correct and clear, and suggest a concrete improvement where it is not. Label each reply with its comment id.',
};

interface Chunk {
  start: number;
  end: number;
}

/** Paragraph-sized chunks of the source: runs of non-blank lines, with fenced code kept whole. */
function chunkLines(lines: string[]): Chunk[] {
  const chunks: Chunk[] = [];
  let i = 0;
  while (i < lines.length) {
    if (!lines[i].trim()) {
      i++;
      continue;
    }
    const start = i;
    const fence = /^\s*(```+|~~~+)/.exec(lines[i]);
    if (fence) {
      const mark = fence[1][0];
      i++;
      while (i < lines.length && !new RegExp(`^\\s*${mark}{${fence[1].length},}\\s*$`).test(lines[i])) i++;
      chunks.push({ start: start + 1, end: Math.min(i + 1, lines.length) });
      i++;
      continue;
    }
    while (i < lines.length && lines[i].trim() && !/^\s*(```|~~~)/.test(lines[i])) i++;
    chunks.push({ start: start + 1, end: i });
  }
  return chunks;
}

const oneLine = (s: string) => s.replace(/\s+/g, ' ').trim();

export function activeAnnotations(anns: Annotation[], includeResolved: boolean) {
  return anns
    .filter((a) => includeResolved || !a.resolved)
    .slice()
    .sort((a, b) => a.lines[0] - b.lines[0] || a.lines[1] - b.lines[1]);
}

export function buildExport(
  doc: { name: string; text: string },
  annotations: Annotation[],
  o: ExportOptions,
): string {
  const anns = activeAnnotations(annotations, o.includeResolved);
  const lines = doc.text.split(/\r?\n/);
  const width = String(lines.length).length;
  const fmt = (n: number) => (o.lineNumbers ? `${String(n).padStart(width)}  ` : '');

  let body: string;
  let included: string;
  if (o.scope === 'all' || !anns.length) {
    body = lines.map((l, i) => fmt(i + 1) + l).join('\n');
    included = 'whole file';
  } else {
    const chunks = chunkLines(lines);
    const picked = new Set<number>();
    for (const a of anns) {
      let first = chunks.findIndex((c) => c.end >= a.lines[0]);
      let last = chunks.findIndex((c) => c.start > a.lines[1]) - 1;
      if (first < 0) continue;
      if (last < 0) last = chunks.length - 1;
      last = Math.max(last, first);
      for (let k = Math.max(0, first - o.context); k <= Math.min(chunks.length - 1, last + o.context); k++) picked.add(k);
    }
    const order = [...picked].sort((a, b) => a - b);
    const gap = `${o.lineNumbers ? ' '.repeat(width + 2) : ''}[…]`;
    const out: string[] = [];
    let prev = -1;
    for (const k of order) {
      if (out.length && k !== prev + 1) out.push(gap, '');
      else if (!out.length && k > 0) out.push(gap, '');
      const c = chunks[k];
      for (let n = c.start; n <= c.end; n++) out.push(fmt(n) + lines[n - 1]);
      out.push('');
      prev = k;
    }
    if (order.length && order[order.length - 1] < chunks.length - 1) out.push(gap);
    while (out.length && !out[out.length - 1].trim()) out.pop();
    body = out.join('\n').replace(/^\n+/, '');
    included = 'passages around the comments';
  }

  const notes = anns
    .map((a, i) => {
      const range = a.lines[0] === a.lines[1] ? `${a.lines[0]}` : `${a.lines[0]}-${a.lines[1]}`;
      const attrs = [`id="${i + 1}"`, `lines="${range}"`];
      if (a.section.length) attrs.push(`section="${a.section.join(' > ')}"`);
      if (a.kind === 'highlight') attrs.push('type="highlight"');
      else if (a.intent) attrs.push(`type="${a.intent}"`);
      const quote = oneLine(a.quote);
      return a.kind === 'highlight'
        ? `<comment ${attrs.join(' ')}>\n<quote>${quote}</quote>\n</comment>`
        : `<comment ${attrs.join(' ')}>\n<quote>${quote}</quote>\n<note>${a.note.trim()}</note>\n</comment>`;
    })
    .join('\n');

  return [
    `<instructions>\n${o.instruction.trim()}\n</instructions>`,
    `<document name="${doc.name}" lines="${lines.length}" included="${included}">\n${body}\n</document>`,
    `<comments>\n${notes || '(no comments yet)'}\n</comments>`,
  ].join('\n\n');
}

export const estimateTokens = (s: string) => Math.round(s.length / 3.8);
