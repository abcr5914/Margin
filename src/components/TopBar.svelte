<script lang="ts">
  import Icon from './Icon.svelte';
  import AppearanceMenu from './AppearanceMenu.svelte';
  import { app, ui, view, activeDoc, isDirty, toggleEdit, MOD } from '../lib/store.svelte';
  import { dirname } from '../lib/platform';

  const doc = $derived(activeDoc());
  const hasNotes = $derived(!!doc && doc.annotations.some((a) => a.kind === 'comment'));
  const noteCount = $derived(doc ? doc.annotations.filter((a) => a.kind === 'comment' && !a.resolved).length : 0);
  const crumb = $derived.by(() => {
    if (!doc) return '';
    const parts = dirname(doc.path).split('/').filter(Boolean);
    return parts.slice(-1)[0] ?? '';
  });

  function toggleNotes() {
    if (view.margin) ui.marginNotes = !ui.marginNotes;
    else ui.notesPanel = !ui.notesPanel;
  }
  const notesShown = $derived(view.margin ? ui.marginNotes : ui.notesPanel);
</script>

<header class="bar">
  <div class="left">
    <button class="icon" onclick={() => (ui.sidebar = !ui.sidebar)} aria-label="Toggle sidebar ({MOD}+B)" title="Sidebar ({MOD}+B)" aria-pressed={ui.sidebar}>
      <Icon name="sidebar" />
    </button>
    {#if doc}
      <div class="title" title={doc.path}>
        {#if crumb}<span class="crumb">{crumb}</span><span class="sep">/</span>{/if}
        <span class="name">{doc.name}</span>
        {#if isDirty(doc)}<span class="dirty" title="Unsaved changes" aria-label="Unsaved changes"></span>{/if}
      </div>
    {/if}
  </div>

  <div class="right">
    {#if doc}
      {#if hasNotes}
      <button class="btn" class:on={notesShown} onclick={toggleNotes} aria-pressed={notesShown} title={view.margin ? 'Show or hide margin notes' : 'Open the notes panel'}>
        {noteCount === 1 ? '1 note' : noteCount > 1 ? `${noteCount} notes` : 'Notes'}
      </button>
      {/if}
      <button class="btn" onclick={toggleEdit} title="Switch between reading and editing ({MOD}+E)">
        {doc.mode === 'edit' ? 'Read' : 'Edit'}
      </button>
    {/if}
    <div class="aa">
      <button class="btn type" onclick={(e) => { e.stopPropagation(); ui.appearance = !ui.appearance; }} aria-label="Appearance" aria-expanded={ui.appearance} title="Appearance">
        <span class="a-small">A</span><span class="a-big">a</span>
      </button>
      {#if ui.appearance}<AppearanceMenu />{/if}
    </div>
    {#if doc}
      <button class="btn outline" onclick={() => (ui.copyAI = true)} title="Copy the document and your notes for an AI assistant ({MOD}+Shift+A)">
        Copy for AI
      </button>
    {/if}
  </div>
</header>

<style>
  .bar {
    height: var(--topbar-h);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 10px;
    border-bottom: 1px solid var(--rule);
    background: var(--bg);
    flex: none;
  }
  .left,
  .right {
    display: flex;
    align-items: center;
    gap: 4px;
    min-width: 0;
  }
  .icon {
    width: 30px;
    height: 30px;
    display: grid;
    place-items: center;
    border-radius: var(--r-md);
    color: var(--ink-3);
    transition: background 0.12s, color 0.12s;
  }
  .icon:hover,
  .icon[aria-pressed='true'] {
    background: var(--accent-wash);
    color: var(--ink);
  }
  .title {
    display: flex;
    align-items: baseline;
    gap: 6px;
    margin-left: 6px;
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
  }
  .crumb {
    color: var(--ink-3);
  }
  .sep {
    color: var(--rule-2);
  }
  .name {
    font-weight: 600;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .dirty {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: var(--accent);
    align-self: center;
  }
  .btn.on {
    color: var(--ink);
    background: var(--accent-wash);
  }
  .aa {
    position: relative;
  }
  .btn.type {
    display: inline-flex;
    align-items: baseline;
    gap: 1px;
    width: 34px;
    justify-content: center;
    padding: 0;
    align-items: center;
  }
  .a-small {
    font-size: 12px;
  }
  .a-big {
    font-size: 17px;
    font-family: var(--font-text);
    font-style: italic;
    margin-top: -2px;
  }
  .right {
    gap: 2px;
  }
  .right :global(.outline) {
    margin-left: 6px;
  }
</style>
