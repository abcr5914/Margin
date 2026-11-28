import type { FileEntry, OpenedFile, Sidecar } from '../types';

export interface Platform {
  kind: 'web' | 'tauri';
  /** Ask the user for a Markdown file. */
  openFile(): Promise<OpenedFile | null>;
  /** Ask the user for a folder; returns its Markdown files. */
  openFolder(): Promise<{ path: string; name: string; files: FileEntry[] } | null>;
  listFolder(path: string): Promise<FileEntry[]>;
  isDir(path: string): Promise<boolean>;
  readText(path: string): Promise<string>;
  writeText(path: string, text: string): Promise<void>;
  loadSidecar(docPath: string): Promise<Sidecar | null>;
  saveSidecar(docPath: string, data: Sidecar): Promise<void>;
  /** Calls back when the file changes on disk. Returns a function that stops watching. */
  watch(path: string, onChange: () => void): Promise<() => void>;
  /** Paths passed on the command line. */
  launchPaths(): Promise<string[]>;
  /** Paths sent by a second launch or dropped onto the window. */
  onOpenPaths(cb: (paths: string[]) => void): Promise<() => void>;
  /** Turns an image path from a document into something the page can load. */
  assetUrl(docPath: string, src: string): string;
  saveAs(defaultName: string, content: string): Promise<boolean>;
  openExternal(url: string): Promise<void>;
}

export const sidecarPath = (docPath: string) => `${docPath}.comments.json`;

export function dirname(p: string) {
  const i = Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\'));
  return i < 0 ? '' : p.slice(0, i);
}
export function basename(p: string) {
  return p.slice(Math.max(p.lastIndexOf('/'), p.lastIndexOf('\\')) + 1);
}

/** Resolves a relative link against the folder of the current document. */
export function resolveRelative(docPath: string, rel: string) {
  const sep = docPath.includes('\\') && !docPath.includes('/') ? '\\' : '/';
  const parts = dirname(docPath).split(/[\\/]/);
  for (const seg of rel.split('/')) {
    if (seg === '.' || seg === '') continue;
    if (seg === '..') parts.pop();
    else parts.push(seg);
  }
  return parts.join(sep);
}
