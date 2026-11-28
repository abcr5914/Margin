<script lang="ts">
  import { onMount } from 'svelte';
  import {
    app, ui, activeDoc, boot, pickFile, pickFolder, toggleEdit, saveDoc, closeDoc, goHistory,
    setActive, reloadFromDisk,
  } from './lib/store.svelte';
  import TopBar from './components/TopBar.svelte';
  import Tabs from './components/Tabs.svelte';
  import Sidebar from './components/Sidebar.svelte';
  import Reader from './components/Reader.svelte';
  import Editor from './components/Editor.svelte';
  import EmptyState from './components/EmptyState.svelte';
  import FindBar from './components/FindBar.svelte';
  import Palette from './components/Palette.svelte';
  import CopyForAI from './components/CopyForAI.svelte';

  const doc = $derived(activeDoc());

  onMount(() => {
    boot();
  });

  function onkeydown(e: KeyboardEvent) {
    if (e.defaultPrevented) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key.toLowerCase();

    if (e.key === 'Escape') {
      if (ui.palette) ui.palette = false;
      else if (ui.copyAI) ui.copyAI = false;
      else if (ui.appearance) ui.appearance = false;
      else if (ui.find) ui.find = false;
      else if (ui.focus) ui.focus = false;
      else if (ui.notesPanel) ui.notesPanel = false;
      return;
    }
    if (e.altKey && !mod && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      goHistory(e.key === 'ArrowLeft' ? -1 : 1);
      return;
    }
    if (!mod) return;

    const go = (fn: () => void) => {
      e.preventDefault();
      fn();
    };
    if (k === 'o') go(e.shiftKey ? pickFolder : pickFile);
    else if (k === 'k') go(() => (ui.palette = !ui.palette));
    else if (k === 'f' && doc && doc.mode === 'read') go(() => (ui.find = true));
    else if (k === 'b') go(() => (ui.sidebar = !ui.sidebar));
    else if (k === 'e' && doc) go(toggleEdit);
    else if (k === 's' && doc) go(() => saveDoc(doc));
    else if (k === 'w' && doc) go(() => closeDoc(app.active));
    else if (k === '.') go(() => (ui.focus = !ui.focus));
    else if (k === 'a' && e.shiftKey && doc) go(() => (ui.copyAI = true));
    else if (k === 'm' && e.shiftKey) go(() => (ui.marginNotes = !ui.marginNotes));
    else if (k === '=' || k === '+') go(() => (ui.size = Math.min(24, ui.size + 1)));
    else if (k === '-') go(() => (ui.size = Math.max(15, ui.size - 1)));
    else if (k === '0') go(() => (ui.size = 18));
    else if (e.key === 'Tab' && app.docs.length > 1) {
      go(() => setActive((app.active + (e.shiftKey ? -1 : 1) + app.docs.length) % app.docs.length, true));
    }
  }
</script>

<svelte:window {onkeydown} onclick={() => (ui.appearance = false)} />

<div class="app" class:focus={ui.focus}>
  {#if !ui.focus}
    <TopBar />
    {#if app.docs.length > 1}<Tabs />{/if}
  {/if}

  <div class="body">
    {#if ui.sidebar && !ui.focus}<Sidebar />{/if}
    <main>
      {#if doc?.external}
        <div class="banner" role="status">
          <span>This file changed on disk, and you have unsaved edits.</span>
          <button onclick={() => reloadFromDisk(doc.path, true)}>Load the disk version</button>
          <button onclick={() => (doc.external = false)}>Keep my edits</button>
        </div>
      {/if}
      {#if doc}
        {#key doc.path + doc.mode}
          {#if doc.mode === 'edit'}<Editor {doc} />{:else}<Reader {doc} />{/if}
        {/key}
      {:else if app.ready}
        <EmptyState />
      {/if}
      <FindBar />
    </main>
  </div>

  {#if ui.palette}<Palette />{/if}
  {#if ui.copyAI && doc}<CopyForAI />{/if}
  {#if ui.toast}<div class="toast" role="status">{ui.toast}</div>{/if}
</div>

<style>
  .app {
    height: 100%;
    display: flex;
    flex-direction: column;
    background: var(--bg);
  }
  .body {
    flex: 1;
    min-height: 0;
    display: flex;
  }
  main {
    position: relative;
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }
  .banner {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 8px 16px;
    background: var(--accent-wash);
    border-bottom: 1px solid var(--rule);
    color: var(--ink);
  }
  .banner span {
    margin-right: auto;
  }
  .banner button {
    color: var(--accent);
    font-weight: 600;
  }
  .banner button:hover {
    text-decoration: underline;
  }
  .toast {
    position: fixed;
    left: 50%;
    bottom: 28px;
    transform: translateX(-50%);
    z-index: 70;
    padding: 9px 16px;
    background: var(--ink);
    color: var(--bg);
    border-radius: 8px;
    box-shadow: var(--pop-shadow);
    animation: in 0.16s var(--ease);
    max-width: min(520px, calc(100vw - 32px));
  }
  @keyframes in {
    from {
      opacity: 0;
      transform: translate(-50%, 6px);
    }
  }
</style>
