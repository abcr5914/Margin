<script lang="ts">
  import { onMount } from 'svelte';
  import type { Intent } from '../lib/types';
  import { MOD } from '../lib/store.svelte';

  let {
    x, top, bottom, quote, onsave, oncancel,
  }: {
    x: number; top: number; bottom: number; quote: string;
    onsave: (note: string, intent?: Intent) => void; oncancel: () => void;
  } = $props();

  let note = $state('');
  let intent = $state<Intent | undefined>();
  let area: HTMLTextAreaElement;
  let box: HTMLElement;
  let pos = $state({ left: 0, top: 0 });

  const intents: [Intent, string][] = [['change', 'Change'], ['explain', 'Explain'], ['question', 'Question']];

  onMount(() => {
    const w = 336;
    const h = box.offsetHeight;
    const left = Math.min(Math.max(x - w / 2, 12), window.innerWidth - w - 12);
    const below = bottom + 10 + h < window.innerHeight - 12;
    pos = { left, top: below ? bottom + 10 : Math.max(12, top - h - 10) };
    area.focus();
  });

  function save() {
    if (note.trim()) onsave(note.trim(), intent);
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      e.preventDefault();
      oncancel();
    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      save();
    }
  }
  const short = (s: string) => (s.length > 90 ? s.slice(0, 88).trimEnd() + '…' : s);
</script>

<svelte:window onmousedown={(e) => { if (!box.contains(e.target as Node) && !note.trim()) oncancel(); }} />

<div class="composer" bind:this={box} tabindex="-1" role="dialog" aria-label="Add a note" style:left="{pos.left}px" style:top="{pos.top}px" onkeydown={key}>
  <p class="quote">{short(quote.replace(/\s+/g, ' '))}</p>
  <textarea bind:this={area} bind:value={note} rows="3" placeholder="Add a note"></textarea>
  <div class="chips" role="group" aria-label="What do you want?">
    {#each intents as [v, label]}
      <button class="chip" class:on={intent === v} aria-pressed={intent === v} onclick={() => (intent = intent === v ? undefined : v)}>{label}</button>
    {/each}
  </div>
  <div class="foot">
    <span class="hint">{MOD}+Enter to save</span>
    <button class="btn" onclick={oncancel}>Cancel</button>
    <button class="btn primary" onclick={save} disabled={!note.trim()}>Save note</button>
  </div>
</div>

<style>
  .composer {
    position: fixed;
    z-index: 35;
    width: 336px;
    padding: 12px;
    background: var(--bg-raised);
    border: 1px solid var(--rule-2);
    border-radius: 8px;
    box-shadow: var(--pop-shadow);
    display: grid;
    gap: 10px;
    animation: rise 0.14s var(--ease);
  }
  .quote {
    margin: 0;
    padding-left: 9px;
    border-left: 2px solid var(--accent);
    color: var(--ink-2);
    font-family: var(--font-text);
    font-size: 13px;
    line-height: 1.45;
  }
  textarea {
    resize: vertical;
    min-height: 68px;
    max-height: 220px;
    padding: 8px 10px;
    background: var(--bg);
    border: 1px solid var(--rule-2);
    border-radius: var(--r-md);
    line-height: 1.45;
  }
  textarea:focus {
    outline: none;
    border-color: var(--accent);
    box-shadow: 0 0 0 1px var(--accent);
  }
  .chips {
    display: flex;
    gap: 6px;
  }
  .chip {
    height: 24px;
    padding: 0 10px;
    border-radius: 12px;
    color: var(--ink-2);
    box-shadow: inset 0 0 0 1px var(--rule-2);
  }
  .chip:hover {
    box-shadow: inset 0 0 0 1px var(--accent);
  }
  .chip.on {
    background: var(--accent-wash);
    color: var(--accent-strong);
    box-shadow: inset 0 0 0 1px var(--accent);
    font-weight: 600;
  }
  .foot {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .hint {
    margin-right: auto;
    color: var(--ink-3);
    font-size: 12px;
  }
  .btn:disabled {
    opacity: 0.45;
    cursor: default;
  }
  @keyframes rise {
    from {
      opacity: 0;
      transform: translateY(4px);
    }
  }
</style>
