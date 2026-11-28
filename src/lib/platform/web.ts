/*
  Browser implementation. Used for the design preview and `npm run dev`.
  Files live in memory (and in localStorage for comments), so nothing touches a disk.
*/
import type { FileEntry, Sidecar } from '../types';
import type { Platform } from './types';
import { basename, sidecarPath } from './types';
import { SAMPLE_FILES, SAMPLE_SIDECARS } from '../sample';

const files = new Map<string, string>(Object.entries(SAMPLE_FILES));
const isMd = (n: string) => /\.(md|markdown|mdown|mdx|txt)$/i.test(n);

function pickFiles(directory: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    if (directory) (input as any).webkitdirectory = true;
    else input.accept = '.md,.markdown,.mdown,.mdx,.txt,text/markdown,text/plain';
    input.onchange = () => resolve(Array.from(input.files || []));
    input.oncancel = () => resolve([]);
    input.click();
  });
}

const ls = {
  get(k: string) {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string) {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* ignore */
    }
  },
  del(k: string) {
    try {
      localStorage.removeItem(k);
    } catch {
      /* ignore */
    }
  },
};

export const web: Platform = {
  kind: 'web',

  async openFile() {
    const [f] = await pickFiles(false);
    if (!f) return null;
    const path = `opened/${f.name}`;
    files.set(path, await f.text());
    return { path, name: f.name };
  },

  async openFolder() {
    const picked = (await pickFiles(true)).filter((f) => isMd(f.name));
    if (!picked.length) return null;
    const root = (picked[0] as any).webkitRelativePath?.split('/')[0] || 'folder';
    const entries: FileEntry[] = [];
    for (const f of picked) {
      const rel = ((f as any).webkitRelativePath as string).split('/').slice(1).join('/');
      const path = `${root}/${rel}`;
      files.set(path, await f.text());
      entries.push({ path, name: f.name, rel });
    }
    entries.sort((a, b) => a.rel.localeCompare(b.rel));
    return { path: root, name: root, files: entries };
  },

  async listFolder(path) {
    return [...files.keys()]
      .filter((k) => k.startsWith(path + '/'))
      .map((k) => ({ path: k, name: basename(k), rel: k.slice(path.length + 1) }));
  },

  isDir: async () => false,

  async readText(path) {
    const t = files.get(path);
    if (t == null) throw new Error(`Not found: ${path}`);
    return t;
  },

  async writeText(path, text) {
    files.set(path, text);
  },

  async loadSidecar(docPath) {
    const raw = ls.get('margin:sidecar:' + docPath);
    if (raw) {
      try {
        return JSON.parse(raw) as Sidecar;
      } catch {
        /* fall through */
      }
    }
    return SAMPLE_SIDECARS[docPath] ?? null;
  },

  async saveSidecar(docPath, data) {
    ls.set('margin:sidecar:' + docPath, JSON.stringify(data));
  },

  async watch() {
    return () => {};
  },

  launchPaths: async () => [],

  async onOpenPaths(cb) {
    const over = (e: DragEvent) => e.preventDefault();
    const drop = async (e: DragEvent) => {
      e.preventDefault();
      const dropped = Array.from(e.dataTransfer?.files || []).filter((f) => isMd(f.name));
      const paths: string[] = [];
      for (const f of dropped) {
        const p = `opened/${f.name}`;
        files.set(p, await f.text());
        paths.push(p);
      }
      if (paths.length) cb(paths);
    };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  },

  assetUrl: (_doc, src) => src,

  async saveAs(defaultName, content) {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = defaultName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  },

  async openExternal(url) {
    window.open(url, '_blank', 'noopener');
  },
};

export { sidecarPath };
