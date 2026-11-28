<script lang="ts">
  import Icon from './Icon.svelte';
  import { ui, activeDoc, toast, MOD } from '../lib/store.svelte';
  import { platform } from '../lib/platform';
  import { copyText } from '../lib/util';
  import { buildExport, estimateTokens, activeAnnotations, resolveLines, PRESETS, type ExportOptions } from '../lib/export';

  const KEY = 'margin:export';
  function load(): { preset: string; opts: ExportOptions } {
    const base: ExportOptions = { instruction: PRESETS.revise, scope: 'sections', lineNumbers: true, context: 1, includeResolved: false };
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (s) return { preset: s.preset ?? 'revise', opts: { ...base, ...s.opts } };
    } catch {
      /* defaults */
    }
    return { preset: 'revise', opts: base };
  }

  const initial = load();
  let preset = $state(initial.preset);
  let opts = $state<ExportOptions>(initial.opts);

  const doc = $derived(activeDoc());
  const anns = $derived(doc ? resolveLines(doc.text, $state.snapshot(doc.annotations) as any) : []);
  const text = $derived(doc ? buildExport(doc, anns, opts) : '');
  const noteCount = $derived(activeAnnotations(anns, opts.includeResolved).length);
  const tokens = $derived(estimateTokens(text));

  $effect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ preset, opts: $state.snapshot(opts) }));
    } catch {
      /* ignore */
    }
  });

  function pick(v: string) {
    preset = v;
    if (v !== 'custom') opts.instruction = PRESETS[v];
  }

  async function copy() {
    if (await copyText(text)) {
      toast('Copied for your assistant');
      ui.copyAI = false;
    } else toast('Could not copy. Use Save as file instead.');
  }
  async function saveFile() {
    if (!doc) return;
    if (await platform.saveAs(doc.name.replace(/\.\w+$/, '') + '.for-ai.md', text)) toast('Saved');
  }
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape') ui.copyAI = false;
    else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) copy();
  }
</script>

<div class="scrim" role="presentation" onclick={() => (ui.copyAI = false)} onkeydown={key}>
  <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="cfa-title" tabindex="-1" onclick={(e) => e.stopPropagation()}>
    <header>
      <h2 id="cfa-title">Copy for AI</h2>
      <button class="x" onclick={() => (ui.copyAI = false)} aria-label="Close"><Icon name="close" size={14} /></button>
    </header>

    <div class="body">
      <section>
        <div class="line">
          <label for="cfa-instr">Instruction</label>
          <select value={preset} onchange={(e) => pick(e.currentTarget.value)} aria-label="Instruction preset">
            <option value="revise">Revise per comments</option>
            <option value="answer">Answer my questions</option>
            <option value="review">Review critically</option>
            <option value="custom">Custom</option>
          </select>
        </div>
        <textarea id="cfa-instr" rows="3" bind:value={opts.instruction} oninput={() => (preset = 'custom')}></textarea>
      </section>

      <section class="options">
        <div class="seg" role="group" aria-label="What to include">
          <button class:on={opts.scope === 'sections'} aria-pressed={opts.scope === 'sections'} onclick={() => (opts.scope = 'sections')}>Passages around notes</button>
          <button class:on={opts.scope === 'all'} aria-pressed={opts.scope === 'all'} onclick={() => (opts.scope = 'all')}>Whole document</button>
        </div>
        {#if opts.scope === 'sections'}
          <label class="inline">
            Context
            <select bind:value={opts.context}>
              <option value={0}>None</option>
              <option value={1}>1 paragraph each side</option>
              <option value={2}>2 paragraphs each side</option>
            </select>
          </label>
        {/if}
        <label class="check"><input type="checkbox" bind:checked={opts.lineNumbers} /> Line numbers</label>
        <label class="check"><input type="checkbox" bind:checked={opts.includeResolved} /> Resolved notes</label>
      </section>

      <section class="preview">
        <pre tabindex="0" aria-label="Preview of what will be copied">{text}</pre>
      </section>
    </div>

    <footer>
      <span class="stat">
        {#if noteCount}About {tokens.toLocaleString()} tokens, {noteCount} {noteCount === 1 ? 'note' : 'notes'}.
        {:else}No notes yet, so only the instruction and document are included.{/if}
      </span>
      <button class="btn outline" onclick={saveFile}>Save as file</button>
      <button class="btn primary" onclick={copy} title="{MOD}+Enter">Copy</button>
    </footer>
  </div>
</div>

<style>
  .scrim {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: grid;
    place-items: center;
    background: color-mix(in srgb, var(--bg) 55%, transparent);
  }
  .dialog {
    width: min(760px, calc(100vw - 32px));
    max-height: calc(100vh - 48px);
    display: flex;
    flex-direction: column;
    background: var(--bg-raised);
    border: 1px solid var(--rule-2);
    border-radius: 10px;
    box-shadow: var(--pop-shadow);
    animation: in 0.15s var(--ease);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 12px 8px 20px;
  }
  h2 {
    margin: 0;
    font-size: 16px;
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
  .body {
    padding: 4px 20px 8px;
    display: grid;
    gap: 14px;
    overflow: auto;
    min-height: 0;
  }
  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
  }
  label {
    color: var(--ink-2);
    font-weight: 500;
  }
  textarea,
  select {
    background: var(--bg);
    border: 1px solid var(--rule-2);
    border-radius: var(--r-md);
  }
  textarea {
    width: 100%;
    padding: 8px 10px;
    line-height: 1.45;
    resize: vertical;
  }
  select {
    height: 28px;
    padding: 0 8px;
  }
  textarea:focus,
  select:focus {
    outline: none;
    border-color: var(--accent);
  }
  .options {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 10px 18px;
  }
  .seg {
    display: flex;
    border: 1px solid var(--rule-2);
    border-radius: var(--r-md);
    overflow: hidden;
  }
  .seg button {
    height: 28px;
    padding: 0 12px;
    color: var(--ink-2);
    border-right: 1px solid var(--rule-2);
  }
  .seg button:last-child {
    border: 0;
  }
  .seg button:hover {
    background: var(--accent-wash);
  }
  .seg button.on {
    background: var(--accent);
    color: var(--accent-contrast);
  }
  .inline {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
  }
  .check input {
    accent-color: var(--accent);
  }
  .preview pre {
    margin: 0;
    height: min(300px, 34vh);
    overflow: auto;
    padding: 12px 14px;
    background: var(--code-bg);
    border-radius: var(--r-md);
    font-family: var(--font-code);
    font-size: 12px;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    color: var(--ink-2);
  }
  footer {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 12px 20px 16px;
  }
  .stat {
    margin-right: auto;
    color: var(--ink-3);
  }
  @keyframes in {
    from {
      opacity: 0;
      transform: translateY(6px);
    }
  }
</style>
