import welcome from './samples/Welcome.md?raw';
import retrieval from './samples/retrieval-service.md?raw';
import margins from './samples/on-margins.md?raw';
import type { Annotation, Intent, Sidecar } from './types';

export const SAMPLE_ROOT = 'Samples';

export const SAMPLE_FILES: Record<string, string> = {
  [`${SAMPLE_ROOT}/Welcome.md`]: welcome,
  [`${SAMPLE_ROOT}/notes/retrieval-service.md`]: retrieval,
  [`${SAMPLE_ROOT}/reading/on-margins.md`]: margins,
};

interface Seed {
  quote: string;
  note?: string;
  intent?: Intent;
  kind?: 'comment' | 'highlight';
  resolved?: boolean;
}

function seedAnnotations(text: string, seeds: Seed[]): Annotation[] {
  const headings: { line: number; level: number; text: string }[] = [];
  text.split('\n').forEach((l, i) => {
    const m = /^(#{1,6})\s+(.*)$/.exec(l);
    if (m) headings.push({ line: i + 1, level: m[1].length, text: m[2] });
  });
  return seeds.map((s, n) => {
    const at = text.indexOf(s.quote);
    if (at < 0) throw new Error('Sample comment quote not found: ' + s.quote);
    const line = text.slice(0, at).split('\n').length;
    const path: string[] = [];
    for (const h of headings) {
      if (h.line > line) break;
      path[h.level - 1] = h.text;
      path.length = h.level;
    }
    return {
      id: `seed${n}${at}`,
      kind: s.kind ?? 'comment',
      quote: s.quote,
      prefix: text.slice(Math.max(0, at - 32), at).replace(/\n+/g, '\n'),
      suffix: text.slice(at + s.quote.length, at + s.quote.length + 32).replace(/\n+/g, '\n'),
      lines: [line, line] as [number, number],
      section: path.filter(Boolean),
      note: s.note ?? '',
      intent: s.intent,
      resolved: s.resolved,
      created: '2026-11-20T10:00:00.000Z',
    };
  });
}

const sidecar = (path: string, seeds: Seed[]): Sidecar => ({
  version: 1,
  file: path.split('/').pop()!,
  annotations: seedAnnotations(SAMPLE_FILES[path], seeds),
});

export const SAMPLE_SIDECARS: Record<string, Sidecar> = {
  [`${SAMPLE_ROOT}/notes/retrieval-service.md`]: sidecar(`${SAMPLE_ROOT}/notes/retrieval-service.md`, [
    {
      quote: 'roughly 300 ms for retrieval at the 95th percentile',
      note: 'Is this a measurement or a target? Say where the number comes from.',
      intent: 'question',
    },
    {
      quote: 'which hurt recall in every experiment we ran',
      note: 'Link the results or give the numbers. "Every experiment" is hard to check.',
      intent: 'change',
    },
    {
      quote: 'buf = buf[-overlap:]',
      note: 'Is overlap counted in tokens or in sentences? This slices a list, so it reads as items.',
      intent: 'question',
    },
    { quote: 'The reranker is over budget.', kind: 'highlight' },
    {
      quote: 'Most of the misses are questions that need two documents at once',
      note: 'Add two examples so the reader can see what these questions look like.',
      intent: 'explain',
    },
    {
      quote: 'Quantizing is less work',
      note: 'Decided in review: try quantizing first and measure the accuracy cost.',
      resolved: true,
    },
  ]),
  [`${SAMPLE_ROOT}/reading/on-margins.md`]: sidecar(`${SAMPLE_ROOT}/reading/on-margins.md`, [
    { quote: 'A book you have not marked is a book you have mostly forgotten.', kind: 'highlight' },
    {
      quote: 'They are short, because the space is small.',
      note: 'The three habits arrive slowly. Lead with the one that matters most.',
      intent: 'change',
    },
  ]),
};
