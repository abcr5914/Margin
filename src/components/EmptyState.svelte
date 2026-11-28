<script lang="ts">
  import { app, openPath, pickFile, pickFolder, MOD } from '../lib/store.svelte';
  import { dirname } from '../lib/platform';
</script>

<div class="empty">
  <div class="inner">
    <h1>Open a Markdown file</h1>
    <p>Choose a file or a whole folder, or drop one onto this window.</p>
    <div class="actions">
      <button class="btn primary" onclick={pickFile}>Open file</button>
      <button class="btn outline" onclick={pickFolder}>Open folder</button>
    </div>
    <p class="keys"><kbd>{MOD}+O</kbd> opens a file, <kbd>{MOD}+Shift+O</kbd> a folder, <kbd>{MOD}+K</kbd> finds anything.</p>

    {#if app.recents.length}
      <h2>Recent</h2>
      <ul>
        {#each app.recents as r (r.path)}
          <li>
            <button onclick={() => openPath(r.path)} title={r.path}>
              <span class="n">{r.name}</span>
              <span class="d">{dirname(r.path).split(/[\\/]/).slice(-2).join('/')}</span>
            </button>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>

<style>
  .empty {
    flex: 1;
    display: grid;
    place-items: center;
    padding: 32px;
    overflow: auto;
  }
  .inner {
    width: min(460px, 100%);
  }
  h1 {
    margin: 0 0 8px;
    font-size: 26px;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  p {
    margin: 0 0 18px;
    color: var(--ink-2);
    line-height: 1.5;
    font-size: 15px;
  }
  .actions {
    display: flex;
    gap: 8px;
    margin-bottom: 18px;
  }
  .actions .btn {
    height: 34px;
    padding: 0 16px;
  }
  .keys {
    font-size: 13px;
    color: var(--ink-3);
    margin-bottom: 36px;
  }
  h2 {
    margin: 0 0 6px;
    font-size: 13px;
    font-weight: 650;
    color: var(--ink-2);
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li button {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    width: 100%;
    height: 32px;
    align-items: center;
    padding: 0 8px;
    margin: 0 -8px;
    width: calc(100% + 16px);
    border-radius: var(--r-md);
  }
  li button:hover {
    background: var(--accent-wash);
  }
  .n {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .d {
    color: var(--ink-3);
    font-size: 12.5px;
    white-space: nowrap;
  }
</style>
