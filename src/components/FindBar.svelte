<script lang="ts">
  import { tick } from 'svelte';
  import Icon from './Icon.svelte';
  import { ui, view } from '../lib/store.svelte';
  import { buildIndex, rangeFromOffsets } from '../lib/anchors';

  let q = $state('');
  let count = $state(0);
  let cur = $state(0);
  let input: HTMLInputElement | undefined = $state();
  let matches: Range[] = [];

  const hl = () => (CSS as any).highlights;

  function clear() {
    hl()?.delete('find-all');
    hl()?.delete('find-current');
    matches = [];
    count = 0;
  }

  function paint(scroll = true) {
    if (!matches.length) return;
    const H = (window as any).Highlight;
    if (hl() && H) {
      hl().set('find-all', new H(...matches));
      hl().set('find-current', new H(matches[cur]));
    }
    if (scroll) matches[cur].startContainer.parentElement?.scrollIntoView({ block: 'center' });
  }

  function run(keep = false) {
    clear();
    if (!q || !view.article) return;
    const idx = buildIndex(view.article);
    const hay = idx.text.toLowerCase();
    const needle = q.toLowerCase();
    const out: Range[] = [];
    for (let i = hay.indexOf(needle); i !== -1 && out.length < 3000; i = hay.indexOf(needle, i + needle.length)) {
      const r = rangeFromOffsets(idx, i, i + needle.length);
      if (r) out.push(r);
    }
    matches = out;
    count = out.length;
    cur = keep ? Math.min(cur, Math.max(0, count - 1)) : 0;
    paint();
  }

  function step(d: number) {
    if (!count) return run(true);
    cur = (cur + d + count) % count;
    paint();
  }

  function key(e: KeyboardEvent) {
    if (e.key === 'Enter') {
      e.preventDefault();
      step(e.shiftKey ? -1 : 1);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      ui.find = false;
    }
  }

  $effect(() => {
    if (ui.find) {
      tick().then(() => {
        input?.focus();
        input?.select();
        if (q) run(true);
      });
    } else clear();
    return clear;
  });
</script>

{#if ui.find}
  <div class="find" role="search">
    <input bind:this={input} bind:value={q} oninput={() => run()} onkeydown={key} placeholder="Find in this document" spellcheck="false" aria-label="Find in document" />
    <span class="count" aria-live="polite">{q ? (count ? `${cur + 1} of ${count}` : 'No matches') : ''}</span>
    <button class="ic" onclick={() => step(-1)} aria-label="Previous match" disabled={!count}><Icon name="up" size={14} /></button>
    <button class="ic" onclick={() => step(1)} aria-label="Next match" disabled={!count}><Icon name="down" size={14} /></button>
    <button class="ic" onclick={() => (ui.find = false)} aria-label="Close find"><Icon name="close" size={14} /></button>
  </div>
{/if}

<style>
  .find {
    position: absolute;
    top: 10px;
    right: 22px;
    z-index: 25;
    display: flex;
    align-items: center;
    gap: 2px;
    padding: 4px 4px 4px 10px;
    background: var(--bg-raised);
    border: 1px solid var(--rule-2);
    border-radius: 8px;
    box-shadow: var(--pop-shadow);
    animation: in 0.12s var(--ease);
  }
  input {
    width: 190px;
    height: 26px;
    background: none;
    border: 0;
    outline: none;
  }
  .count {
    min-width: 62px;
    text-align: right;
    color: var(--ink-3);
    font-size: 12.5px;
    padding-right: 4px;
    font-variant-numeric: tabular-nums;
  }
  .ic {
    width: 26px;
    height: 26px;
    display: grid;
    place-items: center;
    border-radius: var(--r-sm);
    color: var(--ink-2);
  }
  .ic:hover:not(:disabled) {
    background: var(--accent-wash);
    color: var(--ink);
  }
  .ic:disabled {
    opacity: 0.35;
    cursor: default;
  }
  @keyframes in {
    from {
      opacity: 0;
      transform: translateY(-4px);
    }
  }
</style>
