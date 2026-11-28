<script lang="ts">
  import { ui } from '../lib/store.svelte';

  const themes = [
    ['system', 'System'],
    ['light', 'Light'],
    ['dark', 'Dark'],
    ['sepia', 'Sepia'],
  ] as const;
</script>

<div class="menu" tabindex="-1" role="dialog" aria-label="Appearance" onclick={(e) => e.stopPropagation()}>
  <div class="row">
    <span class="label">Theme</span>
    <div class="seg" role="group" aria-label="Theme">
      {#each themes as [v, label]}
        <button class:on={ui.theme === v} aria-pressed={ui.theme === v} onclick={() => (ui.theme = v)}>{label}</button>
      {/each}
    </div>
  </div>
  <div class="row">
    <span class="label">Typeface</span>
    <div class="seg" role="group" aria-label="Typeface">
      <button class:on={ui.face === 'serif'} aria-pressed={ui.face === 'serif'} onclick={() => (ui.face = 'serif')}>Serif</button>
      <button class:on={ui.face === 'sans'} aria-pressed={ui.face === 'sans'} onclick={() => (ui.face = 'sans')}>Sans</button>
    </div>
  </div>
  <label class="row">
    <span class="label">Text size</span>
    <input type="range" min="15" max="24" step="1" bind:value={ui.size} />
    <span class="val">{ui.size}</span>
  </label>
  <label class="row">
    <span class="label">Line width</span>
    <input type="range" min="50" max="90" step="2" bind:value={ui.measure} />
    <span class="val">{ui.measure}</span>
  </label>
</div>

<style>
  .menu {
    position: absolute;
    right: 0;
    top: calc(100% + 8px);
    width: 320px;
    padding: 12px 14px;
    background: var(--bg-raised);
    border: 1px solid var(--rule-2);
    border-radius: 8px;
    box-shadow: var(--pop-shadow);
    z-index: 40;
    display: grid;
    gap: 12px;
  }
  .row {
    display: grid;
    grid-template-columns: 76px 1fr 24px;
    align-items: center;
    gap: 10px;
  }
  .label {
    color: var(--ink-2);
  }
  .seg {
    grid-column: 2 / 4;
    display: flex;
    border: 1px solid var(--rule-2);
    border-radius: var(--r-md);
    overflow: hidden;
  }
  .seg button {
    flex: 1;
    height: 26px;
    color: var(--ink-2);
    border-right: 1px solid var(--rule-2);
  }
  .seg button:last-child {
    border-right: 0;
  }
  .seg button:hover {
    background: var(--accent-wash);
  }
  .seg button.on {
    background: var(--accent);
    color: var(--accent-contrast);
  }
  .val {
    color: var(--ink-3);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  input[type='range'] {
    accent-color: var(--accent);
    width: 100%;
  }
</style>
