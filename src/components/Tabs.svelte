<script lang="ts">
  import Icon from './Icon.svelte';
  import { app, setActive, closeDoc, isDirty } from '../lib/store.svelte';
</script>

<nav class="tabs" aria-label="Open documents">
  {#each app.docs as d, i (d.path)}
    <div class="tab" class:active={i === app.active} role="presentation" onauxclick={(e) => e.button === 1 && closeDoc(i)}>
      <button class="label" onclick={() => setActive(i, true)} title={d.path} aria-current={i === app.active ? 'page' : undefined}>
        {d.name}
        {#if isDirty(d)}<span class="dirty" aria-label="Unsaved"></span>{/if}
      </button>
      <button class="x" onclick={() => closeDoc(i)} aria-label="Close {d.name}"><Icon name="close" size={12} /></button>
    </div>
  {/each}
</nav>

<style>
  .tabs {
    display: flex;
    flex: none;
    height: 32px;
    padding: 0 8px;
    border-bottom: 1px solid var(--rule);
    overflow-x: auto;
    scrollbar-width: none;
  }
  .tab {
    position: relative;
    display: flex;
    align-items: center;
    padding: 0 4px 0 10px;
    color: var(--ink-3);
    white-space: nowrap;
  }
  .tab.active {
    color: var(--ink);
  }
  .tab.active::after {
    content: '';
    position: absolute;
    left: 8px;
    right: 6px;
    bottom: -1px;
    height: 1.5px;
    background: var(--accent);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 100%;
    color: inherit;
  }
  .tab:not(.active) .label:hover {
    color: var(--ink);
  }
  .dirty {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--accent);
  }
  .x {
    width: 20px;
    height: 20px;
    display: grid;
    place-items: center;
    border-radius: var(--r-sm);
    color: var(--ink-3);
    opacity: 0;
    margin-left: 2px;
  }
  .tab:hover .x,
  .tab.active .x,
  .x:focus-visible {
    opacity: 1;
  }
  .x:hover {
    background: var(--accent-wash);
    color: var(--ink);
  }
</style>
