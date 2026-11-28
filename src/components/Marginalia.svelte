<script lang="ts">
  import { onMount, tick } from 'svelte';
  import NoteCard from './NoteCard.svelte';
  import type { Doc } from '../lib/store.svelte';

  let {
    doc, tops, lost, activeId, onhover, onselect,
  }: {
    doc: Doc; tops: Record<string, number>; lost: Set<string>; activeId: string | null;
    onhover: (id: string | null) => void; onselect: (id: string) => void;
  } = $props();

  let box: HTMLElement;
  let ro: ResizeObserver;

  const notes = $derived(
    doc.annotations
      .filter((a) => a.kind === 'comment')
      .map((a) => ({ a, top: lost.has(a.id) ? -1 : (tops[a.id] ?? 0) }))
      .sort((x, y) => x.top - y.top),
  );

  /** Notes sit beside their passages; when two would overlap, the later one moves down. */
  function layout() {
    if (!box) return;
    let y = 0;
    for (const el of box.querySelectorAll<HTMLElement>('.slot')) {
      const want = Math.max(0, Number(el.dataset.top) - 2);
      const top = Math.max(want, y);
      el.style.top = top + 'px';
      y = top + el.offsetHeight + 12;
    }
    box.style.height = y + 'px';
  }

  $effect(() => {
    notes.map((n) => n.top + n.a.id + n.a.note + n.a.resolved);
    activeId;
    tick().then(() => {
      layout();
      ro?.disconnect();
      box?.querySelectorAll('.slot').forEach((el) => ro?.observe(el));
    });
  });

  onMount(() => {
    ro = new ResizeObserver(layout);
    return () => ro.disconnect();
  });
</script>

<div class="margin" bind:this={box} aria-label="Notes">
  {#each notes as n (n.a.id)}
    <div class="slot" data-top={Math.max(0, n.top)}>
      <NoteCard {doc} ann={n.a} active={activeId === n.a.id} lost={lost.has(n.a.id)} {onhover} {onselect} />
    </div>
  {/each}
</div>

<style>
  .margin {
    position: absolute;
    top: 0;
    left: calc(50% + var(--article-w, 0px) / 2 + 40px);
    width: 16.5rem;
    pointer-events: none;
  }
  .slot {
    position: absolute;
    left: 0;
    right: 0;
    pointer-events: auto;
    animation: in 0.18s var(--ease);
  }
  @keyframes in {
    from {
      opacity: 0;
    }
  }
</style>
