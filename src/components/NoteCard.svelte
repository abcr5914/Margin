<script lang="ts">
  import { tick } from 'svelte';
  import type { Annotation } from '../lib/types';
  import { updateAnnotation, removeAnnotation, MOD, type Doc } from '../lib/store.svelte';

  let {
    doc, ann, active = false, lost = false, onhover, onselect,
  }: {
    doc: Doc; ann: Annotation; active?: boolean; lost?: boolean;
    onhover: (id: string | null) => void; onselect: (id: string) => void;
  } = $props();

  let editing = $state(false);
  let draft = $state('');
  let area: HTMLTextAreaElement | undefined = $state();

  const labels = { change: 'Change', explain: 'Explain', question: 'Question' } as const;

  async function edit() {
    draft = ann.note;
    editing = true;
    await tick();
    area?.focus();
  }
  function save() {
    if (draft.trim()) updateAnnotation(doc, ann.id, { note: draft.trim() });
    editing = false;
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') editing = false;
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
  }
</script>

<article
  class="note"
  class:active
  class:resolved={ann.resolved}
  class:lost
  onmouseenter={() => onhover(ann.id)}
  onmouseleave={() => onhover(null)}
  onclick={() => onselect(ann.id)}
  onkeydown={(e) => e.key === 'Enter' && e.target === e.currentTarget && onselect(ann.id)}
  tabindex="0"
>
  {#if lost}
    <p class="lostmsg">This passage is no longer in the text.</p>
  {/if}
  {#if ann.intent || ann.resolved}
    <div class="meta">
      {#if ann.resolved}<span class="done">Resolved</span>{:else if ann.intent}<span class="intent">{labels[ann.intent]}</span>{/if}
    </div>
  {/if}

  {#if editing}
    <textarea bind:this={area} bind:value={draft} rows="3" onkeydown={key} onclick={(e) => e.stopPropagation()}></textarea>
    <div class="actions show">
      <button onclick={(e) => { e.stopPropagation(); save(); }}>Save</button>
      <button onclick={(e) => { e.stopPropagation(); editing = false; }}>Cancel</button>
      <span class="hint">{MOD}+Enter</span>
    </div>
  {:else}
    <p class="text">{ann.note}</p>
    <div class="actions">
      <button onclick={(e) => { e.stopPropagation(); edit(); }}>Edit</button>
      <button onclick={(e) => { e.stopPropagation(); updateAnnotation(doc, ann.id, { resolved: !ann.resolved }); }}>{ann.resolved ? 'Reopen' : 'Resolve'}</button>
      <button onclick={(e) => { e.stopPropagation(); removeAnnotation(doc, ann.id); }}>Delete</button>
    </div>
  {/if}
</article>

<style>
  .note {
    position: relative;
    padding: 2px 0 2px 12px;
    border-left: 1.5px solid var(--rule-2);
    cursor: default;
    transition: border-color 0.12s, opacity 0.12s;
  }
  .note:hover,
  .note.active {
    border-left-color: var(--accent);
  }
  .note:focus-visible {
    outline-offset: 4px;
  }
  .meta {
    font-size: 12px;
    font-weight: 650;
    line-height: 1.3;
    margin-bottom: 1px;
  }
  .intent {
    color: var(--accent);
  }
  .done {
    color: var(--ink-3);
  }
  .text {
    margin: 0;
    font-size: 13.5px;
    line-height: 1.45;
    color: var(--ink);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .resolved:not(.active):not(:hover) {
    opacity: 0.62;
  }
  .resolved:not(.active):not(:hover) .text {
    display: -webkit-box;
    -webkit-line-clamp: 1;
    line-clamp: 1;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }
  .lost {
    border-left-color: var(--warn);
  }
  .lostmsg {
    margin: 0 0 3px;
    font-size: 12px;
    color: var(--warn);
    line-height: 1.35;
  }
  .actions {
    display: flex;
    gap: 10px;
    height: 18px;
    margin-top: 3px;
    opacity: 0;
    transition: opacity 0.12s;
  }
  .note:hover .actions,
  .note:focus-within .actions,
  .actions.show {
    opacity: 1;
  }
  .actions button {
    font-size: 12px;
    color: var(--ink-3);
  }
  .actions button:hover {
    color: var(--accent);
  }
  .hint {
    font-size: 12px;
    color: var(--ink-3);
    margin-left: auto;
  }
  textarea {
    width: 100%;
    resize: vertical;
    padding: 6px 8px;
    background: var(--bg);
    border: 1px solid var(--rule-2);
    border-radius: var(--r-md);
    font-size: 13.5px;
    line-height: 1.45;
  }
  textarea:focus {
    outline: none;
    border-color: var(--accent);
  }
</style>
