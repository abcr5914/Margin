<script lang="ts">
  import Icon from './Icon.svelte';
  import NoteCard from './NoteCard.svelte';
  import { ui, type Doc } from '../lib/store.svelte';

  let {
    doc, lost, activeId, onhover, onselect,
  }: {
    doc: Doc; lost: Set<string>; activeId: string | null;
    onhover: (id: string | null) => void; onselect: (id: string) => void;
  } = $props();

  const notes = $derived(
    doc.annotations.filter((a) => a.kind === 'comment').sort((a, b) => a.lines[0] - b.lines[0]),
  );
</script>

<aside class="panel" aria-label="Notes">
  <header>
    <h2>Notes</h2>
    <button class="x" onclick={() => (ui.notesPanel = false)} aria-label="Close notes"><Icon name="close" size={14} /></button>
  </header>
  <div class="list">
    {#each notes as a (a.id)}
      <NoteCard {doc} ann={a} active={activeId === a.id} lost={lost.has(a.id)} {onhover} {onselect} />
    {:else}
      <p class="empty">No notes yet. Select a passage in the text and choose Comment.</p>
    {/each}
  </div>
</aside>

<style>
  .panel {
    position: absolute;
    top: 0;
    right: 0;
    bottom: 0;
    width: min(340px, 92%);
    background: var(--bg-raised);
    border-left: 1px solid var(--rule-2);
    box-shadow: var(--pop-shadow);
    z-index: 20;
    display: flex;
    flex-direction: column;
    animation: slide 0.18s var(--ease);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 40px;
    padding: 0 8px 0 16px;
    border-bottom: 1px solid var(--rule);
  }
  h2 {
    margin: 0;
    font-size: 14px;
    font-weight: 650;
  }
  .x {
    width: 28px;
    height: 28px;
    display: grid;
    place-items: center;
    color: var(--ink-3);
    border-radius: var(--r-md);
  }
  .x:hover {
    background: var(--accent-wash);
    color: var(--ink);
  }
  .list {
    overflow: auto;
    padding: 16px;
    display: grid;
    gap: 18px;
    align-content: start;
  }
  .empty {
    color: var(--ink-3);
    line-height: 1.5;
    margin: 0;
  }
  @keyframes slide {
    from {
      transform: translateX(12px);
      opacity: 0;
    }
  }
</style>
