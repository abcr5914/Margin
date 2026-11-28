/*
  Text anchoring.

  A comment is anchored to a *quote* of the rendered text plus a little context on either
  side (the same idea as the W3C TextQuoteSelector), not to a character offset. The anchor
  is looked up again every time the document is rendered, so comments survive edits and live
  reloads and are only reported as lost when the passage really is gone.
*/
import type { Annotation, Heading } from './types';

export interface Span {
  node: Text;
  start: number;
  end: number;
}
export interface TextIndex {
  text: string;
  spans: Span[];
}

const BLOCK = new Set([
  'P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE', 'TD', 'TH', 'DIV',
  'FIGURE', 'TR', 'DETAILS', 'SUMMARY', 'SECTION', 'DT', 'DD', 'UL', 'OL', 'TABLE', 'ARTICLE',
]);
const SKIP =
  '.katex, .math, .math-block, .mermaid-block, svg, figcaption, button, script, style, .footnote-backref, .frontmatter';

function blockOf(n: Node, root: HTMLElement): Element {
  let e = n.parentElement;
  while (e && e !== root) {
    if (BLOCK.has(e.tagName)) return e;
    e = e.parentElement;
  }
  return root;
}

/** Flattens the rendered text into one string, with a newline wherever the block changes. */
export function buildIndex(root: HTMLElement): TextIndex {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const spans: Span[] = [];
  let text = '';
  let prev: Element | null = null;
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const data = n.data;
    if (!data) continue;
    if (!data.trim() && data.includes('\n')) continue;
    const parent = n.parentElement;
    if (!parent || parent.closest(SKIP)) continue;
    const block = blockOf(n, root);
    if (prev && block !== prev) text += '\n';
    prev = block;
    const start = text.length;
    text += data;
    spans.push({ node: n, start, end: text.length });
  }
  return { text, spans };
}

/** Converts a DOM boundary point to an offset in the flattened text. */
function offsetOf(idx: TextIndex, container: Node, offset: number, isEnd: boolean): number {
  if (container.nodeType === Node.TEXT_NODE) {
    const s = idx.spans.find((sp) => sp.node === container);
    if (s) return s.start + offset;
  }
  const b = document.createRange();
  b.setStart(container, offset);
  b.collapse(true);
  if (!isEnd) {
    for (const sp of idx.spans) if (b.comparePoint(sp.node, 0) === 1) return sp.start;
    return idx.text.length;
  }
  for (let i = idx.spans.length - 1; i >= 0; i--) {
    const sp = idx.spans[i];
    if (b.comparePoint(sp.node, sp.node.length) === -1) return sp.end;
  }
  return 0;
}

export function rangeOffsets(idx: TextIndex, range: Range): [number, number] {
  return [
    offsetOf(idx, range.startContainer, range.startOffset, false),
    offsetOf(idx, range.endContainer, range.endOffset, true),
  ];
}

export function rangeFromOffsets(idx: TextIndex, s: number, e: number): Range | null {
  const a = idx.spans.find((sp) => s < sp.end);
  const b = idx.spans.find((sp) => e <= sp.end && e > sp.start);
  if (!a || !b) return null;
  const r = document.createRange();
  r.setStart(a.node, Math.max(0, s - a.start));
  r.setEnd(b.node, Math.min(b.node.length, e - b.start));
  return r;
}

const commonSuffix = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && i < b.length && a[a.length - 1 - i] === b[b.length - 1 - i]) i++;
  return i;
};
const commonPrefix = (a: string, b: string) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};

/** Finds where an annotation's quote now lives. Returns -1 when it is gone. */
export function locate(text: string, a: Pick<Annotation, 'quote' | 'prefix' | 'suffix'>): number {
  if (!a.quote) return -1;
  let best = -1;
  let bestScore = -1;
  for (let i = text.indexOf(a.quote); i !== -1; i = text.indexOf(a.quote, i + 1)) {
    const score =
      commonSuffix(text.slice(Math.max(0, i - 40), i), a.prefix) +
      commonPrefix(text.slice(i + a.quote.length, i + a.quote.length + 40), a.suffix);
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return best;
}

function wrap(node: Text, cls: string, id: string) {
  const m = document.createElement('mark');
  m.className = cls;
  m.dataset.id = id;
  node.parentNode!.insertBefore(m, node);
  m.appendChild(node);
}

export function clearMarks(root: HTMLElement) {
  const parents = new Set<Node>();
  root.querySelectorAll('mark.ann').forEach((m) => {
    const p = m.parentNode!;
    while (m.firstChild) p.insertBefore(m.firstChild, m);
    p.removeChild(m);
    parents.add(p);
  });
  parents.forEach((p) => p.normalize());
}

/** Draws every annotation into the rendered document. Returns the ids that could not be found. */
export function applyMarks(root: HTMLElement, anns: Annotation[]): Set<string> {
  clearMarks(root);
  const lost = new Set<string>();
  for (const a of anns) {
    const idx = buildIndex(root);
    const at = locate(idx.text, a);
    if (at < 0) {
      lost.add(a.id);
      continue;
    }
    const end = at + a.quote.length;
    const cls = ['ann', a.kind === 'highlight' ? 'ann-mark' : 'ann-note', a.resolved ? 'resolved' : '']
      .filter(Boolean)
      .join(' ');
    for (const sp of idx.spans) {
      if (sp.start >= end || sp.end <= at) continue;
      let node = sp.node;
      const ls = Math.max(0, at - sp.start);
      const le = Math.min(node.length, end - sp.start);
      if (ls > 0) node = node.splitText(ls);
      if (le - ls < node.length) node.splitText(le - ls);
      if (node.data.length) wrap(node, cls, a.id);
    }
  }
  return lost;
}

function lineSpanOf(node: Node): [number, number] | null {
  const el = (node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement)?.closest<HTMLElement>('[data-l]');
  if (!el?.dataset.l) return null;
  const [a, b] = el.dataset.l.split('-').map(Number);
  return [a, b];
}

/** Inside fenced code, the exact line within the block. */
function codeLine(node: Text, offset: number): number | null {
  const fig = node.parentElement?.closest<HTMLElement>('figure.code');
  const code = fig?.querySelector('pre code');
  if (!fig || !code || !fig.dataset.l) return null;
  const r = document.createRange();
  r.selectNodeContents(code);
  r.setEnd(node, offset);
  const before = r.toString().split('\n').length - 1;
  return Number(fig.dataset.l.split('-')[0]) + 1 + before;
}

export function sectionAt(headings: Heading[], line: number): string[] {
  const path: string[] = [];
  for (const h of headings) {
    if (h.line > line) break;
    path[h.level - 1] = h.text;
    path.length = h.level;
  }
  return path.filter(Boolean);
}

/** Builds an annotation from a live selection. */
export function annotationFromRange(
  root: HTMLElement,
  range: Range,
  headings: Heading[],
  kind: Annotation['kind'],
): Omit<Annotation, 'id' | 'note' | 'created'> | null {
  const idx = buildIndex(root);
  let [s, e] = rangeOffsets(idx, range);
  while (s < e && /\s/.test(idx.text[s])) s++;
  while (e > s && /\s/.test(idx.text[e - 1])) e--;
  if (e <= s) return null;
  const startSpan = idx.spans.find((sp) => s < sp.end)!;
  const endSpan = idx.spans.find((sp) => e <= sp.end && e > sp.start)!;
  const a = lineSpanOf(startSpan.node);
  const b = lineSpanOf(endSpan.node);
  const l0 = codeLine(startSpan.node, s - startSpan.start) ?? a?.[0] ?? 1;
  const l1 = codeLine(endSpan.node, e - endSpan.start) ?? b?.[1] ?? l0;
  return {
    kind,
    quote: idx.text.slice(s, e),
    prefix: idx.text.slice(Math.max(0, s - 32), s),
    suffix: idx.text.slice(e, e + 32),
    lines: [Math.min(l0, l1), Math.max(l0, l1)],
    section: sectionAt(headings, Math.min(l0, l1)),
  };
}

export const newId = () => 'n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function textNodes(el: Element): Text[] {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  for (let n = w.nextNode(); n; n = w.nextNode()) out.push(n as Text);
  return out;
}

/** Where an already-drawn annotation currently sits in the source file. */
export function describeMark(root: HTMLElement, id: string, headings: Heading[]) {
  const marks = root.querySelectorAll<HTMLElement>(`mark.ann[data-id="${id}"]`);
  if (!marks.length) return null;
  const first = textNodes(marks[0])[0];
  const lastNodes = textNodes(marks[marks.length - 1]);
  const last = lastNodes[lastNodes.length - 1];
  if (!first || !last) return null;
  const l0 = codeLine(first, 0) ?? lineSpanOf(first)?.[0];
  const l1 = codeLine(last, last.length) ?? lineSpanOf(last)?.[1];
  if (l0 == null || l1 == null) return null;
  const lines: [number, number] = [Math.min(l0, l1), Math.max(l0, l1)];
  return { lines, section: sectionAt(headings, lines[0]) };
}
