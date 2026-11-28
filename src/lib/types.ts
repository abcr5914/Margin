export type Intent = 'change' | 'explain' | 'question';

export interface Annotation {
  id: string;
  kind: 'comment' | 'highlight';
  /** The selected passage, as it appears in the rendered text. */
  quote: string;
  /** Up to 32 characters of rendered text before and after the quote, used to find it again. */
  prefix: string;
  suffix: string;
  /** Source line range (1-based, inclusive) in the Markdown file. */
  lines: [number, number];
  /** Heading path leading to the passage. */
  section: string[];
  note: string;
  intent?: Intent;
  resolved?: boolean;
  created: string;
}

export interface Sidecar {
  version: 1;
  file: string;
  annotations: Annotation[];
}

export interface FileEntry {
  path: string;
  name: string;
  /** Path relative to the opened folder, always with forward slashes. */
  rel: string;
}

export interface Heading {
  level: number;
  text: string;
  id: string;
  line: number;
}

export interface RenderResult {
  html: string;
  headings: Heading[];
  frontmatter: Record<string, string> | null;
  words: number;
}

export interface OpenedFile {
  path: string;
  name: string;
}
