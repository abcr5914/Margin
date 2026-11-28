import { platform, isTauri, basename, resolveRelative } from './platform';
import type { Annotation, FileEntry, Heading, OpenedFile } from './types';
import { SAMPLE_ROOT } from './sample';

export const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

export interface Doc {
  path: string;
  name: string;
  text: string;
  /** Text as last read from or written to disk. */
  saved: string;
  mode: 'read' | 'edit';
  annotations: Annotation[];
  /** The file changed on disk while there were unsaved edits. */
  external: boolean;
  /** Source line at the top of the viewport, used to keep your place when switching modes. */
  topLine: number;
  cursorLine: number;
  scroll: number;
}

/* ---------- preferences ---------- */

type Theme = 'system' | 'light' | 'dark' | 'sepia';
const PREFS = 'margin:prefs';
function readPrefs(): Record<string, any> {
  try {
    return JSON.parse(localStorage.getItem(PREFS) || '{}');
  } catch {
    return {};
  }
}
const p = readPrefs();

export const ui = $state({
  theme: (p.theme ?? 'system') as Theme,
  size: (p.size ?? 18) as number,
  measure: (p.measure ?? 66) as number,
  face: (p.face ?? 'serif') as 'serif' | 'sans',
  sidebar: (p.sidebar ?? false) as boolean,
  sidebarTab: 'files' as 'files' | 'outline',
  marginNotes: (p.marginNotes ?? true) as boolean,
  notesPanel: false,
  focus: false,
  find: false,
  palette: false,
  copyAI: false,
  appearance: false,
  toast: '',
});

const mq = matchMedia('(prefers-color-scheme: dark)');
const sys = $state({ dark: mq.matches });
mq.addEventListener('change', (e) => (sys.dark = e.matches));

export const resolvedTheme = (): 'light' | 'dark' | 'sepia' =>
  ui.theme === 'system' ? (sys.dark ? 'dark' : 'light') : ui.theme;

$effect.root(() => {
  $effect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolvedTheme();
    root.style.setProperty('--text-size', ui.size + 'px');
    root.style.setProperty('--measure', ui.measure + 'ch');
    try {
      localStorage.setItem(
        PREFS,
        JSON.stringify({
          theme: ui.theme, size: ui.size, measure: ui.measure, face: ui.face,
          sidebar: ui.sidebar, marginNotes: ui.marginNotes,
        }),
      );
    } catch {
      /* private mode */
    }
  });
});

let toastTimer: any;
export function toast(msg: string) {
  ui.toast = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (ui.toast = ''), 2200);
}

/* ---------- documents ---------- */

export const app = $state({
  docs: [] as Doc[],
  active: -1,
  folder: null as { path: string; name: string; files: FileEntry[] } | null,
  recents: [] as OpenedFile[],
  nav: { stack: [] as string[], i: -1 },
  pendingAnchor: '' as string,
  pendingLine: 0,
  ready: false,
});

try {
  app.recents = JSON.parse(localStorage.getItem('margin:recents') || '[]');
} catch {
  /* ignore */
}

export const activeDoc = (): Doc | null => app.docs[app.active] ?? null;
export const isDirty = (d: Doc) => d.text !== d.saved;

const watchers = new Map<string, () => void>();
const sidecarTimers = new Map<string, any>();

function rememberRecent(f: OpenedFile) {
  if (f.path.startsWith(SAMPLE_ROOT + '/')) return;
  app.recents = [f, ...app.recents.filter((r) => r.path !== f.path)].slice(0, 8);
  try {
    localStorage.setItem('margin:recents', JSON.stringify(app.recents));
  } catch {
    /* ignore */
  }
}

function saveSession() {
  if (!isTauri) return;
  try {
    localStorage.setItem(
      'margin:session',
      JSON.stringify({
        docs: app.docs.map((d) => d.path),
        active: app.active,
        folder: app.folder?.path ?? null,
      }),
    );
  } catch {
    /* ignore */
  }
}

export async function openPath(path: string, opts: { push?: boolean } = {}): Promise<Doc | null> {
  const existing = app.docs.findIndex((d) => d.path === path);
  if (existing >= 0) {
    setActive(existing, opts.push ?? true);
    return app.docs[existing];
  }
  let text: string;
  try {
    text = await platform.readText(path);
  } catch (e: any) {
    toast(`Could not open ${basename(path)}: ${e?.message ?? e}`);
    return null;
  }
  const side = await platform.loadSidecar(path).catch(() => null);
  const doc: Doc = {
    path, name: basename(path), text, saved: text, mode: 'read',
    annotations: side?.annotations ?? [], external: false, topLine: 1, cursorLine: 1, scroll: 0,
  };
  app.docs.push(doc);
  setActive(app.docs.length - 1, opts.push ?? true);
  rememberRecent({ path, name: doc.name });
  let t: any;
  platform
    .watch(path, () => {
      clearTimeout(t);
      t = setTimeout(() => reloadFromDisk(path), 150);
    })
    .then((un) => watchers.set(path, un))
    .catch(() => {});
  return app.docs[app.docs.length - 1];
}

export function setActive(i: number, pushHistory = false) {
  if (i < 0 || i >= app.docs.length) return;
  app.active = i;
  ui.find = false;
  if (pushHistory) {
    const path = app.docs[i].path;
    if (app.nav.stack[app.nav.i] !== path) {
      app.nav.stack = [...app.nav.stack.slice(0, app.nav.i + 1), path];
      app.nav.i = app.nav.stack.length - 1;
    }
  }
  saveSession();
}

export async function goHistory(delta: -1 | 1) {
  const i = app.nav.i + delta;
  if (i < 0 || i >= app.nav.stack.length) return;
  app.nav.i = i;
  await openPath(app.nav.stack[i], { push: false });
}

let closeArmed = '';
export function closeDoc(i: number) {
  const d = app.docs[i];
  if (!d) return;
  if (isDirty(d) && closeArmed !== d.path) {
    closeArmed = d.path;
    toast(`${d.name} has unsaved changes. Close it again to discard them.`);
    setTimeout(() => (closeArmed = ''), 3000);
    return;
  }
  closeArmed = '';
  watchers.get(d.path)?.();
  watchers.delete(d.path);
  app.docs.splice(i, 1);
  if (app.active >= app.docs.length) app.active = app.docs.length - 1;
  else if (i < app.active) app.active--;
  saveSession();
}

export async function reloadFromDisk(path: string, force = false) {
  const d = app.docs.find((x) => x.path === path);
  if (!d) return;
  let text: string;
  try {
    text = await platform.readText(path);
  } catch {
    return;
  }
  if (text === d.saved && !force) return;
  if (isDirty(d) && !force) {
    d.external = true;
    return;
  }
  d.text = text;
  d.saved = text;
  d.external = false;
}

export async function saveDoc(d: Doc | null = activeDoc()) {
  if (!d || !isDirty(d)) return;
  try {
    await platform.writeText(d.path, d.text);
    d.saved = d.text;
    d.external = false;
    toast('Saved');
  } catch (e: any) {
    toast(`Could not save: ${e?.message ?? e}`);
  }
}

/* ---------- opening things ---------- */

export async function openFolderPath(path: string, name = basename(path)) {
  const files = await platform.listFolder(path);
  app.folder = { path, name, files };
  ui.sidebar = true;
  ui.sidebarTab = 'files';
  saveSession();
}

export async function openPaths(paths: string[]) {
  for (const path of paths) {
    if (await platform.isDir(path)) await openFolderPath(path);
    else await openPath(path);
  }
}

export async function pickFile() {
  const f = await platform.openFile();
  if (f) await openPath(f.path);
}

export async function pickFolder() {
  const f = await platform.openFolder();
  if (!f) return;
  app.folder = { path: f.path, name: f.name, files: f.files };
  ui.sidebar = true;
  ui.sidebarTab = 'files';
  const first = f.files.find((x) => /readme/i.test(x.name)) ?? f.files[0];
  if (first) await openPath(first.path);
  saveSession();
}

export async function boot() {
  if (!isTauri) {
    await openFolderPath(SAMPLE_ROOT, SAMPLE_ROOT);
    ui.sidebar = false;
    await openPath(`${SAMPLE_ROOT}/Welcome.md`);
  } else {
    const args = await platform.launchPaths().catch(() => []);
    if (args.length) await openPaths(args);
    else {
      try {
        const s = JSON.parse(localStorage.getItem('margin:session') || 'null');
        if (s?.folder) await openFolderPath(s.folder).catch(() => {});
        for (const path of s?.docs ?? []) await openPath(path, { push: false });
        if (s && s.active >= 0 && s.active < app.docs.length) app.active = s.active;
      } catch {
        /* start empty */
      }
    }
  }
  await platform.onOpenPaths((paths) => openPaths(paths));
  app.ready = true;
}

/* ---------- links ---------- */

export async function followLink(href: string, from: Doc) {
  if (/^(https?:|mailto:)/i.test(href)) return platform.openExternal(href);
  const [file, hash] = href.split('#');
  if (!file) {
    app.pendingAnchor = hash || '';
    return;
  }
  const target = resolveRelative(from.path, decodeURI(file));
  if (await openPath(target)) app.pendingAnchor = hash || '';
}

/* ---------- annotations ---------- */

function persistSidecar(d: Doc) {
  clearTimeout(sidecarTimers.get(d.path));
  sidecarTimers.set(
    d.path,
    setTimeout(() => {
      platform
        .saveSidecar(d.path, { version: 1, file: d.name, annotations: $state.snapshot(d.annotations) as Annotation[] })
        .catch((e) => toast(`Could not save notes: ${e?.message ?? e}`));
    }, 250),
  );
}

export function addAnnotation(d: Doc, a: Omit<Annotation, 'id' | 'created'>, id: string) {
  d.annotations.push({ ...a, id, created: new Date().toISOString() });
  persistSidecar(d);
}

export function updateAnnotation(d: Doc, id: string, patch: Partial<Annotation>) {
  const a = d.annotations.find((x) => x.id === id);
  if (!a) return;
  Object.assign(a, patch);
  persistSidecar(d);
}

export function removeAnnotation(d: Doc, id: string) {
  d.annotations = d.annotations.filter((x) => x.id !== id);
  persistSidecar(d);
}

export const openNotes = (d: Doc | null) =>
  d ? d.annotations.filter((a) => a.kind === 'comment' && !a.resolved).length : 0;

/* ---------- what the reader currently shows (shared with the chrome) ---------- */

export const view = $state({
  headings: [] as Heading[],
  words: 0,
  current: '',
  /** True when notes are drawn in the page margin, false when they live in a drawer. */
  margin: false,
  article: null as HTMLElement | null,
  captureTop: null as null | (() => number),
  scrollToLine: null as null | ((line: number) => void),
  scrollToId: null as null | ((id: string) => void),
});

/* ---------- reading <-> editing ---------- */

export function toggleEdit() {
  const d = activeDoc();
  if (!d) return;
  if (d.mode === 'read') {
    d.topLine = view.captureTop?.() ?? d.topLine;
    d.mode = 'edit';
  } else {
    d.mode = 'read';
    app.pendingLine = d.cursorLine;
  }
}
