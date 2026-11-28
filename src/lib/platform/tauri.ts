import { invoke, convertFileSrc } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { open, save } from '@tauri-apps/plugin-dialog';
import { openUrl } from '@tauri-apps/plugin-opener';
import type { Platform } from './types';
import { basename, resolveRelative, sidecarPath } from './types';

const MD = ['md', 'markdown', 'mdown', 'mdx', 'txt'];

export const tauri: Platform = {
  kind: 'tauri',

  async openFile() {
    const p = await open({ multiple: false, filters: [{ name: 'Markdown', extensions: MD }] });
    if (!p || Array.isArray(p)) return null;
    await invoke('allow_dir', { path: p });
    return { path: p, name: basename(p) };
  },

  async openFolder() {
    const p = await open({ directory: true });
    if (!p || Array.isArray(p)) return null;
    await invoke('allow_dir', { path: p });
    return { path: p, name: basename(p), files: await tauri.listFolder(p) };
  },

  listFolder: (path) => invoke('list_markdown', { dir: path }),
  isDir: (path) => invoke('is_dir', { path }),
  readText: (path) => invoke('read_text', { path }),
  writeText: (path, text) => invoke('write_text', { path, text }),

  async loadSidecar(docPath) {
    const raw = await invoke<string | null>('read_text_opt', { path: sidecarPath(docPath) });
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  async saveSidecar(docPath, data) {
    const path = sidecarPath(docPath);
    if (!data.annotations.length) {
      await invoke('delete_file', { path });
      return;
    }
    await invoke('write_text', { path, text: JSON.stringify(data, null, 2) + '\n' });
  },

  async watch(path, onChange) {
    await invoke('watch_file', { path });
    const un = await listen<string>('file-changed', (e) => {
      if (e.payload === path) onChange();
    });
    return () => {
      un();
      invoke('unwatch_file', { path }).catch(() => {});
    };
  },

  launchPaths: () => invoke('launch_paths'),

  async onOpenPaths(cb) {
    const un = await listen<string[]>('open-paths', (e) => cb(e.payload));
    let unDrop: (() => void) | undefined;
    try {
      const { getCurrentWebview } = await import('@tauri-apps/api/webview');
      unDrop = await getCurrentWebview().onDragDropEvent(async (e) => {
        if (e.payload.type === 'drop') {
          // Folders and Markdown files only; a stray image or PDF should not open as text.
          const keep: string[] = [];
          for (const p of e.payload.paths) {
            const ext = p.slice(p.lastIndexOf('.') + 1).toLowerCase();
            if (MD.includes(ext) || (await invoke<boolean>('is_dir', { path: p }))) keep.push(p);
          }
          if (keep.length) cb(keep);
        }
      });
    } catch {
      /* drag and drop is a convenience */
    }
    return () => {
      un();
      unDrop?.();
    };
  },

  assetUrl(docPath, src) {
    if (/^(https?:|data:|blob:|asset:|mailto:)/i.test(src)) return src;
    const abs = src.startsWith('/') ? src : resolveRelative(docPath, decodeURI(src.split('#')[0]));
    return convertFileSrc(abs);
  },

  async saveAs(defaultName, content) {
    const p = await save({ defaultPath: defaultName });
    if (!p) return false;
    await invoke('write_text', { path: p, text: content });
    return true;
  },

  openExternal: (url) => openUrl(url),
};
