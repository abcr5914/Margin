<script lang="ts">
  import { view } from '../lib/store.svelte';

  let open = $state(false);
  let timer: any;
  const enter = () => {
    clearTimeout(timer);
    open = true;
  };
  const leave = () => {
    timer = setTimeout(() => (open = false), 160);
  };

  const shown = $derived(view.headings.length > 40 ? view.headings.filter((h) => h.level <= 3) : view.headings);
  const minLevel = $derived(shown.length ? Math.min(...shown.map((h) => h.level)) : 1);
  const width = (level: number) => Math.max(6, 20 - (level - minLevel) * 5);
</script>

{#if shown.length > 1}
  <div class="rail" role="navigation" aria-label="Outline" onmouseenter={enter} onmouseleave={leave} onfocusin={enter} onfocusout={leave}>
    <div class="ticks" aria-hidden="true">
      {#each shown as h (h.id)}
        <span class="tick" class:cur={view.current === h.id} style:width="{width(h.level)}px"></span>
      {/each}
    </div>
    {#if open}
      <ul class="list">
        {#each shown as h (h.id)}
          <li style:padding-left="{(h.level - minLevel) * 12}px">
            <button class:cur={view.current === h.id} onclick={() => view.scrollToId?.(h.id)}>{h.text}</button>
          </li>
        {/each}
      </ul>
    {:else}
      <button class="hit" onclick={enter} aria-label="Show outline"></button>
    {/if}
  </div>
{/if}

<style>
  .rail {
    position: absolute;
    left: 0;
    top: 50%;
    transform: translateY(-50%);
    z-index: 10;
    padding: 18px 0 18px 14px;
    max-height: 80%;
  }
  .ticks {
    display: flex;
    flex-direction: column;
    gap: 9px;
    max-height: 60vh;
    overflow: hidden;
  }
  .tick {
    height: 1.5px;
    background: var(--rule-2);
    border-radius: 1px;
    transition: background 0.12s;
  }
  .tick.cur {
    background: var(--ink);
  }
  .hit {
    position: absolute;
    inset: 0;
    width: 46px;
    opacity: 0;
  }
  .list {
    list-style: none;
    margin: 0;
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    width: 260px;
    max-height: 70vh;
    overflow: auto;
    padding: 8px;
    background: var(--bg-raised);
    border: 1px solid var(--rule-2);
    border-radius: 8px;
    box-shadow: var(--pop-shadow);
    animation: in 0.12s var(--ease);
  }
  .list button {
    display: block;
    width: 100%;
    text-align: left;
    padding: 5px 8px;
    color: var(--ink-2);
    border-radius: var(--r-sm);
    line-height: 1.35;
  }
  .list button:hover {
    background: var(--accent-wash);
    color: var(--ink);
  }
  .list button.cur {
    color: var(--ink);
    font-weight: 600;
  }
  @keyframes in {
    from {
      opacity: 0;
      transform: translateY(-50%) translateX(-4px);
    }
  }
  @media (max-width: 900px) {
    .rail {
      display: none;
    }
  }
</style>
