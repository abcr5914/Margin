<script lang="ts">
  import { tick } from 'svelte';
  import {
    app, ui, activeDoc, openPath, pickFile, pickFolder, toggleEdit, saveDoc, MOD,
  } from '../lib/store.svelte';
  import { dirname } from '../lib/platform';

  interface Item {
    id: string;
    label: string;
    hint?: string;
    kind: 'file' | 'command';
    run: () => void;
  }

  let q = $state('');
  let sel = $state(0);
  let input: HTMLInputElement | undefined = $state();
  let list: HTMLElement | undefined = $state();

  const cmd = (label: string, run: () => void, hint?: string): Item => ({ id: 'c:' + label, label, hint, kind: 'command', run });

  const items = $derived.by(() => {
    const doc = activeDoc();
    const files: Item[] = [];
    const seen = new Set<string>();
    for (const f of app.folder?.files ?? []) {
      seen.add(f.path);
      files.push({ id: f.path, label: f.rel.replace(/\.(md|markdown|mdown|mdx|txt)$/i, ''), kind: 'file', run: () => openPath(f.path) });
    }
    for (const d of app.docs) {
      if (!seen.has(d.path)) files.push({ id: d.path, label: d.name, hint: dirname(d.path), kind: 'file', run: () => openPath(d.path) });
    }
    const commands: Item[] = [
      cmd('Open file…', pickFile, `${MOD}+O`),
      cmd('Open folder…', pickFolder, `${MOD}+Shift+O`),
      cmd('Toggle sidebar', () => (ui.sidebar = !ui.sidebar), `${MOD}+B`),
      cmd('Focus mode', () => (ui.focus = !ui.focus), `${MOD}+.`),
      cmd('Theme: Light', () => (ui.theme = 'light')),
      cmd('Theme: Dark', () => (ui.theme = 'dark')),
      cmd('Theme: Sepia', () => (ui.theme = 'sepia')),
      cmd('Theme: Follow system', () => (ui.theme = 'system')),
      cmd('Larger text', () => (ui.size = Math.min(24, ui.size + 1)), `${MOD}+=`),
      cmd('Smaller text', () => (ui.size = Math.max(15, ui.size - 1)), `${MOD}+-`),
    ];
    if (doc) {
      commands.unshift(
        cmd('Copy for AI', () => (ui.copyAI = true), `${MOD}+Shift+A`),
        cmd(doc.mode === 'edit' ? 'Switch to reading' : 'Edit this file', toggleEdit, `${MOD}+E`),
        cmd('Save', () => saveDoc(doc), `${MOD}+S`),
        cmd('Show or hide margin notes', () => (ui.marginNotes = !ui.marginNotes), `${MOD}+Shift+M`),
      );
    }
    return [...files, ...commands];
  });

  function score(needle: string, text: string): number {
    const n = needle.toLowerCase();
    const t = text.toLowerCase();
    let qi = 0, s = 0, prev = -2;
    for (let i = 0; i < t.length && qi < n.length; i++) {
      if (t[i] === n[qi]) {
        s += 1 + (i === prev + 1 ? 3 : 0) + (i === 0 || /[\s\-_./]/.test(t[i - 1]) ? 4 : 0);
        prev = i;
        qi++;
      }
    }
    return qi === n.length ? s - t.length * 0.01 : -1;
  }

  const results = $derived.by(() => {
    const needle = q.trim();
    if (!needle) return items.slice(0, 40);
    return items
      .map((it) => ({ it, s: score(needle, it.label) }))
      .filter((x) => x.s >= 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map((x) => x.it);
  });

  $effect(() => {
    results;
    sel = 0;
  });
  $effect(() => {
    tick().then(() => input?.focus());
  });

  function run(it: Item | undefined) {
    if (!it) return;
    ui.palette = false;
    it.run();
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      sel = Math.min(results.length - 1, sel + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      sel = Math.max(0, sel - 1);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(results[sel]);
    } else if (e.key === 'Escape') {
      ui.palette = false;
    }
    tick().then(() => list?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
  }
</script>

<div class="scrim" role="presentation" onclick={() => (ui.palette = false)}>
  <div class="palette" tabindex="-1" role="dialog" aria-label="Go to file or run a command" onclick={(e) => e.stopPropagation()}>
    <input bind:this={input} bind:value={q} onkeydown={key} placeholder="Go to a file or run a command" spellcheck="false" autocomplete="off" aria-label="Search" />
    <ul bind:this={list} role="listbox">
      {#each results as it, i (it.id)}
        <li role="option" aria-selected={i === sel}>
          <button class:sel={i === sel} onclick={() => run(it)} onmousemove={() => (sel = i)}>
            <span class="label" class:cmd={it.kind === 'command'}>{it.label}</span>
            {#if it.hint}<span class="hint">{it.hint}</span>{/if}
          </button>
        </li>
      {:else}
        <li class="none">Nothing matches “{q}”.</li>
      {/each}
    </ul>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding-top: 14vh;
    background: color-mix(in srgb, var(--bg) 55%, transparent);
  }
  .palette {
    width: min(580px, calc(100vw - 32px));
    background: var(--bg-raised);
    border: 1px solid var(--rule-2);
    border-radius: 10px;
    box-shadow: var(--pop-shadow);
    overflow: hidden;
    animation: in 0.14s var(--ease);
  }
  input {
    width: 100%;
    height: 48px;
    padding: 0 16px;
    background: none;
    border: 0;
    border-bottom: 1px solid var(--rule);
    outline: none;
    font-size: 15px;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 6px;
    max-height: min(380px, 52vh);
    overflow: auto;
  }
  button {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 16px;
    width: 100%;
    height: 34px;
    padding: 0 10px;
    border-radius: 6px;
    text-align: left;
  }
  button.sel {
    background: var(--accent-wash);
  }
  .label {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .label.cmd {
    color: var(--ink-2);
  }
  .hint {
    color: var(--ink-3);
    font-size: 12px;
    white-space: nowrap;
  }
  .none {
    padding: 14px 10px;
    color: var(--ink-3);
  }
  @keyframes in {
    from {
      opacity: 0;
      transform: translateY(-6px);
    }
  }
</style>
