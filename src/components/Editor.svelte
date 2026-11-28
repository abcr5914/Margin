<script lang="ts">
  import { onMount } from 'svelte';
  import type { Doc } from '../lib/store.svelte';

  let { doc }: { doc: Doc } = $props();

  let host: HTMLElement;
  let view: any;

  onMount(() => {
    let destroyed = false;
    (async () => {
      const [cmView, cmState, cmCommands, cmLang, cmMd, cmSearch, lezer] = await Promise.all([
        import('@codemirror/view'),
        import('@codemirror/state'),
        import('@codemirror/commands'),
        import('@codemirror/language'),
        import('@codemirror/lang-markdown'),
        import('@codemirror/search'),
        import('@lezer/highlight'),
      ]);
      if (destroyed) return;
      const { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection } = cmView;
      const t = lezer.tags;

      const theme = EditorView.theme({
        '&': { height: '100%', color: 'var(--ink)', backgroundColor: 'var(--bg)', fontSize: '14px' },
        '&.cm-focused': { outline: 'none' },
        '.cm-scroller': { fontFamily: 'var(--font-code)', lineHeight: '1.75', justifyContent: 'center', padding: '28px 0 120px' },
        '.cm-content': { caretColor: 'var(--accent)', flex: '0 1 88ch', padding: '0 24px 0 8px' },
        '.cm-gutters': { backgroundColor: 'transparent', color: 'var(--ink-3)', border: 'none', paddingLeft: '8px' },
        '.cm-lineNumbers .cm-gutterElement': { padding: '0 14px 0 6px', minWidth: '3ch', fontSize: '14px', opacity: '0.8' },
        '.cm-activeLine': { backgroundColor: 'var(--accent-wash)' },
        '.cm-activeLineGutter': { backgroundColor: 'transparent', color: 'var(--ink)' },
        '.cm-cursor': { borderLeftColor: 'var(--accent)' },
        '.cm-selectionBackground': { backgroundColor: 'var(--selection) !important' },
        '.cm-panels': { backgroundColor: 'var(--bg-raised)', color: 'var(--ink)', borderColor: 'var(--rule-2)', fontFamily: 'var(--font-ui)' },
        '.cm-panels input, .cm-panels button': { fontFamily: 'var(--font-ui)', fontSize: '13px' },
        '.cm-panels input': { background: 'var(--bg)', border: '1px solid var(--rule-2)', borderRadius: '3px', padding: '2px 6px' },
        '.cm-searchMatch': { backgroundColor: 'var(--mark)' },
        '.cm-searchMatch-selected': { backgroundColor: 'var(--mark-strong)' },
      });

      const style = cmLang.HighlightStyle.define([
        { tag: [t.heading1, t.heading2, t.heading3, t.heading4, t.heading5, t.heading6], fontWeight: '700', color: 'var(--ink)' },
        { tag: t.strong, fontWeight: '700' },
        { tag: t.emphasis, fontStyle: 'italic' },
        { tag: t.link, color: 'var(--accent)' },
        { tag: t.url, color: 'var(--accent)' },
        { tag: t.monospace, color: 'var(--h-string)' },
        { tag: t.quote, color: 'var(--ink-2)' },
        { tag: [t.processingInstruction, t.contentSeparator, t.meta], color: 'var(--ink-3)' },
        { tag: t.strikethrough, textDecoration: 'line-through' },
      ]);

      view = new EditorView({
        parent: host,
        state: cmState.EditorState.create({
          doc: doc.text,
          extensions: [
            lineNumbers(),
            highlightActiveLine(),
            highlightActiveLineGutter(),
            drawSelection(),
            cmCommands.history(),
            cmMd.markdown(),
            cmLang.syntaxHighlighting(style),
            cmSearch.search({ top: true }),
            EditorView.lineWrapping,
            keymap.of([...cmSearch.searchKeymap, ...cmCommands.historyKeymap, ...cmCommands.defaultKeymap, cmCommands.indentWithTab]),
            theme,
            EditorView.updateListener.of((u: any) => {
              if (u.docChanged) doc.text = u.state.doc.toString();
              if (u.docChanged || u.selectionSet) doc.cursorLine = u.state.doc.lineAt(u.state.selection.main.head).number;
            }),
          ],
        }),
      });

      const line = view.state.doc.line(Math.min(Math.max(doc.topLine, 1), view.state.doc.lines));
      view.dispatch({
        selection: { anchor: line.from },
        effects: EditorView.scrollIntoView(line.from, { y: 'start', yMargin: 24 }),
      });
      view.focus();
    })();
    return () => {
      destroyed = true;
      view?.destroy();
    };
  });

  // The file was reloaded from disk while the editor is open.
  $effect(() => {
    const text = doc.text;
    if (view && view.state.doc.toString() !== text) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: text } });
    }
  });
</script>

<div class="editor" bind:this={host}></div>

<style>
  .editor {
    flex: 1;
    min-height: 0;
    min-width: 0;
    overflow: hidden;
  }
</style>
