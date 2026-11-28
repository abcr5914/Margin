<script lang="ts">
  import FileTree from './FileTree.svelte';
  import { app, ui, view, activeDoc, pickFolder } from '../lib/store.svelte';

  const doc = $derived(activeDoc());
  const minLevel = $derived(view.headings.length ? Math.min(...view.headings.map((h) => h.level)) : 1);

  type Node = { name: string; path: string; children: Map<string, Node>; file?: { path: string } };
  const tree = $derived.by(() => {
    const root: Node = { name: '', path: '', children: new Map() };
    for (const f of app.folder?.files ?? []) {
      const parts = f.rel.split('/');
      let n = root;
      parts.forEach((part, i) => {
        const key = parts.slice(0, i + 1).join('/');
        if (!n.children.has(part)) n.children.set(part, { name: part, path: key, children: new Map() });
        n = n.children.get(part)!;
        if (i === parts.length - 1) n.file = { path: f.path };
      });
    }
    return root;
  });
</script>

<aside class="side" aria-label="Sidebar">
  <div class="tabs" role="tablist">
    <button role="tab" aria-selected={ui.sidebarTab === 'files'} class:on={ui.sidebarTab === 'files'} onclick={() => (ui.sidebarTab = 'files')}>Files</button>
    <button role="tab" aria-selected={ui.sidebarTab === 'outline'} class:on={ui.sidebarTab === 'outline'} onclick={() => (ui.sidebarTab = 'outline')}>Outline</button>
  </div>

  <div class="scroll">
    {#if ui.sidebarTab === 'files'}
      {#if app.folder}
        <div class="folder">{app.folder.name}</div>
        <FileTree node={tree} depth={0} />
      {:else}
        <p class="hint">No folder open. Open one to browse its Markdown files here.</p>
        <button class="btn outline" onclick={pickFolder}>Open folder</button>
      {/if}
    {:else if view.headings.length}
      <ul class="outline">
        {#each view.headings as h (h.id)}
          <li style:padding-left="{(h.level - minLevel) * 12}px">
            <button class:cur={view.current === h.id} onclick={() => view.scrollToId?.(h.id)}>{h.text}</button>
          </li>
        {/each}
      </ul>
    {:else}
      <p class="hint">{doc ? 'This document has no headings.' : 'Open a document to see its outline.'}</p>
    {/if}
  </div>
</aside>

<style>
  .side {
    width: 264px;
    flex: none;
    display: flex;
    flex-direction: column;
    background: var(--bg-sunk);
    border-right: 1px solid var(--rule);
    min-height: 0;
  }
  .tabs {
    display: flex;
    gap: 2px;
    padding: 8px 10px 0;
  }
  .tabs button {
    height: 28px;
    padding: 0 8px;
    color: var(--ink-3);
    font-weight: 500;
    border-radius: var(--r-md);
  }
  .tabs button:hover {
    color: var(--ink);
  }
  .tabs button.on {
    color: var(--ink);
    background: var(--accent-wash);
  }
  .scroll {
    flex: 1;
    overflow: auto;
    padding: 8px 6px 20px;
  }
  .folder {
    padding: 6px 10px 6px;
    font-weight: 650;
    color: var(--ink);
  }
  .hint {
    color: var(--ink-3);
    padding: 6px 10px;
    margin: 0 0 8px;
    line-height: 1.5;
  }
  .scroll > .btn {
    margin-left: 10px;
  }
  .outline {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .outline button {
    display: block;
    width: 100%;
    text-align: left;
    padding: 5px 10px;
    color: var(--ink-2);
    border-radius: var(--r-sm);
    line-height: 1.35;
  }
  .outline button:hover {
    background: var(--accent-wash);
    color: var(--ink);
  }
  .outline button.cur {
    color: var(--ink);
    font-weight: 600;
  }
</style>
