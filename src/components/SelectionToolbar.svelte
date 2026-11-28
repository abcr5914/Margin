<script lang="ts">
  import Icon from './Icon.svelte';

  type Action = { label: string; icon: string; run: () => void };
  let { x, y, below = false, actions }: { x: number; y: number; below?: boolean; actions: Action[] } = $props();

  let el: HTMLElement;
  let left = $state(0);
  $effect(() => {
    const w = el?.offsetWidth ?? 0;
    left = Math.min(Math.max(x - w / 2, 8), window.innerWidth - w - 8);
  });
</script>

<!-- mousedown is cancelled so that pressing a button never clears the text selection -->
<div
  class="tb"
  bind:this={el}
  role="toolbar"
  aria-label="Selection actions"
  tabindex="-1"
  style:left="{left}px"
  style:top="{below ? y + 10 : y - 42}px"
  onmousedown={(e) => e.preventDefault()}
>
  {#each actions as a}
    <button onclick={a.run}><Icon name={a.icon} size={14} />{a.label}</button>
  {/each}
</div>

<style>
  .tb {
    position: fixed;
    z-index: 30;
    display: flex;
    height: 34px;
    padding: 3px;
    gap: 1px;
    background: var(--ink);
    color: var(--bg);
    border-radius: 7px;
    box-shadow: var(--pop-shadow);
    animation: pop 0.12s var(--ease);
  }
  button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 10px;
    border-radius: 5px;
    color: inherit;
    font-weight: 500;
    white-space: nowrap;
  }
  button:hover {
    background: color-mix(in srgb, var(--bg) 18%, transparent);
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(3px);
    }
  }
</style>
