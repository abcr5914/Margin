<script lang="ts">
  import Icon from './Icon.svelte';
  import FileTree from './FileTree.svelte';
  import { app, activeDoc, openPath } from '../lib/store.svelte';

  type Node = { name: string; path: string; children: Map<string, Node>; file?: { path: string } };
  let { node, depth }: { node: Node; depth: number } = $props();

  let closed = $state<Record<string, boolean>>({});
  const kids = $derived(
    [...node.children.values()].sort((a, b) => {
      const ad = a.children.size > 0 && !a.file;
      const bd = b.children.size > 0 && !b.file;
      return ad === bd ? a.name.localeCompare(b.name) : ad ? -1 : 1;
    }),
  );
  const current = $derived(activeDoc()?.path);
  const label = (n: Node) => n.name.replace(/\.(md|markdown|mdown|mdx|txt)$/i, '');
</script>

<ul class="tree" role={depth === 0 ? 'tree' : 'group'}>
  {#each kids as n (n.path)}
    <li role="none">
      {#if n.file}
        <button
          class="row"
          class:cur={n.file.path === current}
          style:padding-left="{10 + depth * 14}px"
          role="treeitem"
          aria-selected={n.file.path === current}
          onclick={() => openPath(n.file!.path)}
          title={n.file.path}
        >
          <span class="ico"><Icon name="file" size={14} /></span>{label(n)}
        </button>
      {:else}
        <button class="row dir" style:padding-left="{10 + depth * 14}px" role="treeitem" aria-selected="false" aria-expanded={!closed[n.path]} onclick={() => (closed[n.path] = !closed[n.path])}>
          <span class="ico chev" class:open={!closed[n.path]}><Icon name="chevron" size={12} /></span>{n.name}
        </button>
        {#if !closed[n.path]}<FileTree node={n} depth={depth + 1} />{/if}
      {/if}
    </li>
  {/each}
</ul>

<style>
  .tree {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 7px;
    width: 100%;
    height: 28px;
    padding-right: 10px;
    text-align: left;
    color: var(--ink-2);
    border-radius: var(--r-sm);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .row:hover {
    background: var(--accent-wash);
    color: var(--ink);
  }
  .row.cur {
    background: var(--accent-wash);
    color: var(--ink);
    font-weight: 600;
  }
  .dir {
    color: var(--ink-3);
    font-weight: 500;
  }
  .ico {
    display: inline-flex;
    color: var(--ink-3);
    flex: none;
  }
  .chev {
    transition: transform 0.12s var(--ease);
  }
  .chev.open {
    transform: rotate(90deg);
  }
</style>
