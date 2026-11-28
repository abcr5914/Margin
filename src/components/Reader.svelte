<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { renderMarkdown } from '../lib/markdown';
  import { enhanceMath, enhanceMermaid } from '../lib/enhance';
  import { applyMarks, annotationFromRange, newId, describeMark } from '../lib/anchors';
  import { platform } from '../lib/platform';
  import { copyText, prefersReducedMotion } from '../lib/util';
  import {
    app, ui, view, resolvedTheme, addAnnotation, updateAnnotation, removeAnnotation, followLink, toast,
    type Doc,
  } from '../lib/store.svelte';
  import type { Intent } from '../lib/types';
  import OutlineRail from './OutlineRail.svelte';
  import Marginalia from './Marginalia.svelte';
  import NotesPanel from './NotesPanel.svelte';
  import SelectionToolbar from './SelectionToolbar.svelte';
  import Composer from './Composer.svelte';

  let { doc }: { doc: Doc } = $props();

  let scroller: HTMLElement;
  let stage: HTMLElement;
  let article: HTMLElement;

  const rendered = $derived(renderMarkdown(doc.text, (src) => platform.assetUrl(doc.path, src)));

  let lost = $state(new Set<string>());
  let tops = $state<Record<string, number>>({});
  let articleW = $state(0);
  let stageW = $state(0);
  let activeId = $state<string | null>(null);
  let hotId = $state<string | null>(null);

  let sel = $state<{ range: Range; x: number; y: number; bottom: number } | null>(null);
  let markMenu = $state<{ id: string; x: number; y: number } | null>(null);
  let composer = $state<{
    draft: NonNullable<ReturnType<typeof annotationFromRange>>;
    x: number; top: number; bottom: number; convertId?: string;
  } | null>(null);

  const fitsMargin = $derived(articleW > 0 && (stageW - articleW) / 2 >= 318);
  const showMargin = $derived(fitsMargin && ui.marginNotes);
  const showPanel = $derived(!fitsMargin && ui.notesPanel);
  $effect(() => {
    view.margin = fitsMargin;
  });

  $effect(() => {
    view.headings = rendered.headings;
    view.words = rendered.words;
  });

  /* ---------- measuring ---------- */

  function measure() {
    if (!article || !stage) return;
    const sr = stage.getBoundingClientRect();
    const next: Record<string, number> = {};
    article.querySelectorAll<HTMLElement>('mark.ann').forEach((m) => {
      const id = m.dataset.id!;
      if (!(id in next)) next[id] = m.getBoundingClientRect().top - sr.top;
    });
    tops = next;
    articleW = article.getBoundingClientRect().width;
    stageW = sr.width;
  }

  function syncHot() {
    if (!article) return;
    article.querySelectorAll('mark.ann.hot').forEach((m) => m.classList.remove('hot'));
    const id = hotId ?? activeId;
    if (id) article.querySelectorAll(`mark.ann[data-id="${id}"]`).forEach((m) => m.classList.add('hot'));
  }
  $effect(() => {
    hotId;
    activeId;
    syncHot();
  });

  /* ---------- render, annotate, enhance ---------- */

  $effect(() => {
    rendered.html;
    const anns = $state.snapshot(doc.annotations);
    const theme = resolvedTheme();
    let cancelled = false;
    tick().then(async () => {
      if (cancelled || !article) return;
      lost = applyMarks(article, anns);
      syncHot();
      measure();
      await enhanceMath(article);
      if (cancelled) return;
      await enhanceMermaid(article, theme);
      if (cancelled) return;
      lost = applyMarks(article, anns);
      syncHot();
      measure();
      // Keep the saved line numbers honest after edits.
      for (const a of anns) {
        if (lost.has(a.id)) continue;
        const d = describeMark(article, a.id, rendered.headings);
        if (d && (d.lines[0] !== a.lines[0] || d.lines[1] !== a.lines[1] || d.section.join('>') !== a.section.join('>'))) {
          updateAnnotation(doc, a.id, { lines: d.lines, section: d.section });
        }
      }
    });
    return () => {
      cancelled = true;
    };
  });

  /* ---------- scrolling helpers ---------- */

  const smooth = () => (prefersReducedMotion() ? 'auto' : 'smooth');

  function scrollToEl(el: Element, behavior: ScrollBehavior = smooth()) {
    const top = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 28;
    scroller.scrollTo({ top, behavior });
  }

  function captureTop(): number {
    const sr = scroller.getBoundingClientRect();
    for (const el of article.querySelectorAll<HTMLElement>('[data-l]')) {
      if (el.getBoundingClientRect().bottom > sr.top + 8) return Number(el.dataset.l!.split('-')[0]);
    }
    return 1;
  }

  function scrollToLine(line: number) {
    let best: HTMLElement | null = null;
    let bestStart = -1;
    for (const el of article.querySelectorAll<HTMLElement>('[data-l]')) {
      const [a, b] = el.dataset.l!.split('-').map(Number);
      if (a <= line && line <= b + 1 && a >= bestStart) {
        best = el;
        bestStart = a;
      }
    }
    if (best) scrollToEl(best, 'auto');
  }

  function scrollToId(id: string) {
    const el = article.querySelector('#' + CSS.escape(id));
    if (el) scrollToEl(el);
  }

  let raf = 0;
  function onscroll() {
    doc.scroll = scroller.scrollTop;
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const top = scroller.getBoundingClientRect().top + 90;
      let cur = '';
      for (const h of article.querySelectorAll<HTMLElement>('h1,h2,h3,h4,h5,h6')) {
        if (h.getBoundingClientRect().top <= top) cur = h.id;
        else break;
      }
      view.current = cur;
      if (sel) updateSel();
    });
  }

  onMount(() => {
    scroller.scrollTop = doc.scroll;
    view.captureTop = captureTop;
    view.scrollToLine = scrollToLine;
    view.scrollToId = scrollToId;
    view.article = article;
    const ro = new ResizeObserver(measure);
    ro.observe(article);
    ro.observe(stage);
    return () => {
      ro.disconnect();
      view.captureTop = view.scrollToLine = view.scrollToId = null;
      view.article = null;
      view.headings = [];
      clearDraft();
    };
  });

  $effect(() => {
    const id = app.pendingAnchor;
    if (!id) return;
    tick().then(() => {
      if (article?.querySelector('#' + CSS.escape(id))) scrollToId(id);
      app.pendingAnchor = '';
    });
  });

  $effect(() => {
    const line = app.pendingLine;
    if (!line) return;
    tick().then(() => {
      scrollToLine(line);
      app.pendingLine = 0;
    });
  });

  /* ---------- selection ---------- */

  function updateSel() {
    const s = getSelection();
    if (!s || s.isCollapsed || !s.rangeCount) {
      sel = null;
      return;
    }
    const r = s.getRangeAt(0);
    if (!article.contains(r.commonAncestorContainer)) {
      sel = null;
      return;
    }
    const rect = r.getBoundingClientRect();
    if (!rect.width && !rect.height) {
      sel = null;
      return;
    }
    sel = { range: r.cloneRange(), x: rect.left + rect.width / 2, y: rect.top, bottom: rect.bottom };
  }

  function afterSelect() {
    markMenu = null;
    setTimeout(updateSel, 0);
  }

  $effect(() => {
    const h = () => {
      const s = getSelection();
      if (!s || s.isCollapsed) sel = null;
    };
    document.addEventListener('selectionchange', h);
    return () => document.removeEventListener('selectionchange', h);
  });

  function setDraft(range: Range) {
    try {
      (CSS as any).highlights?.set('draft', new (window as any).Highlight(range));
    } catch {
      /* optional */
    }
  }
  function clearDraft() {
    try {
      (CSS as any).highlights?.delete('draft');
    } catch {
      /* optional */
    }
  }

  function startComment() {
    if (!sel) return;
    const draft = annotationFromRange(article, sel.range, rendered.headings, 'comment');
    if (!draft) return;
    setDraft(sel.range);
    composer = { draft, x: sel.x, top: sel.y, bottom: sel.bottom };
    sel = null;
    getSelection()?.removeAllRanges();
  }

  function highlight() {
    if (!sel) return;
    const draft = annotationFromRange(article, sel.range, rendered.headings, 'highlight');
    if (draft) addAnnotation(doc, { ...draft, note: '' }, newId());
    sel = null;
    getSelection()?.removeAllRanges();
  }

  async function copyQuote() {
    if (!sel) return;
    const d = annotationFromRange(article, sel.range, rendered.headings, 'highlight');
    if (!d) return;
    const [a, b] = d.lines;
    const text = `> ${d.quote.replace(/\s*\n+\s*/g, '\n> ')}\n\n${doc.name}, ${a === b ? 'line ' + a : `lines ${a}–${b}`}`;
    toast((await copyText(text)) ? 'Quote copied' : 'Could not copy');
    sel = null;
    getSelection()?.removeAllRanges();
  }

  function saveComposer(note: string, intent?: Intent) {
    if (!composer) return;
    const c = composer;
    clearDraft();
    composer = null;
    if (c.convertId) {
      updateAnnotation(doc, c.convertId, { kind: 'comment', note, intent });
      activeId = c.convertId;
    } else {
      const id = newId();
      addAnnotation(doc, { ...c.draft, kind: 'comment', note, intent }, id);
      activeId = id;
    }
    if (!fitsMargin) ui.notesPanel = true;
  }
  function cancelComposer() {
    clearDraft();
    composer = null;
  }

  /* ---------- clicks ---------- */

  function selectNote(id: string) {
    activeId = id;
    if (!fitsMargin) ui.notesPanel = true;
    const m = article.querySelector<HTMLElement>(`mark.ann[data-id="${id}"]`);
    if (m) {
      const r = m.getBoundingClientRect();
      const sr = scroller.getBoundingClientRect();
      if (r.top < sr.top + 40 || r.bottom > sr.bottom - 40) scrollToEl(m);
    }
  }

  async function onclick(e: MouseEvent) {
    const t = e.target as HTMLElement;
    const copy = t.closest<HTMLElement>('[data-copy]');
    if (copy) {
      const code = copy.closest('figure')?.querySelector('pre code')?.textContent ?? '';
      if (await copyText(code)) {
        copy.textContent = 'Copied';
        setTimeout(() => (copy.textContent = 'Copy'), 1300);
      }
      return;
    }
    const a = t.closest('a');
    if (a) {
      e.preventDefault();
      const href = a.getAttribute('href') || '';
      if (href.startsWith('#')) scrollToId(decodeURIComponent(href.slice(1)));
      else followLink(href, doc);
      return;
    }
    const m = t.closest<HTMLElement>('mark.ann');
    if (m && getSelection()?.isCollapsed) {
      const id = m.dataset.id!;
      const ann = doc.annotations.find((x) => x.id === id);
      if (ann?.kind === 'comment') {
        selectNote(id);
      } else if (ann) {
        const r = m.getBoundingClientRect();
        markMenu = { id, x: r.left + r.width / 2, y: r.top };
      }
    }
  }

  function onstageclick(e: MouseEvent) {
    const t = e.target as HTMLElement;
    if (!t.closest('.note, mark.ann, [role=toolbar]')) {
      activeId = null;
      markMenu = null;
    }
  }

  function markOver(e: MouseEvent) {
    const id = (e.target as HTMLElement).closest<HTMLElement>('mark.ann')?.dataset.id;
    hotId = id ?? null;
  }

  function convertToNote() {
    if (!markMenu) return;
    const m = article.querySelector<HTMLElement>(`mark.ann[data-id="${markMenu.id}"]`);
    if (!m) return;
    const r = document.createRange();
    r.selectNodeContents(m);
    const draft = annotationFromRange(article, r, rendered.headings, 'comment');
    if (draft) {
      const rect = r.getBoundingClientRect();
      setDraft(r);
      composer = { draft, x: rect.left + rect.width / 2, top: rect.top, bottom: rect.bottom, convertId: markMenu.id };
    }
    markMenu = null;
  }

  const readMinutes = $derived(Math.max(1, Math.round(rendered.words / 230)));
</script>

<div class="reader">
  {#if !ui.sidebar}<OutlineRail />{/if}

  <div class="scroller" bind:this={scroller} {onscroll} onclick={onstageclick} role="presentation">
    <div class="stage" bind:this={stage} style:--article-w="{articleW}px">
      <div class="column" style:font-family={ui.face === 'sans' ? 'var(--font-ui)' : 'var(--font-text)'}>
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <article
        class="prose"
        bind:this={article}
        data-face={ui.face}
        lang="en"
        {onclick}
        onmouseup={afterSelect}
        onkeyup={(e) => e.shiftKey && afterSelect()}
        onmouseover={markOver}
        onmouseleave={() => (hotId = null)}
      >
        {@html rendered.html}
      </article>
      <p class="meta">{rendered.words.toLocaleString()} words, {readMinutes} min read</p>
      </div>

      {#if showMargin}
        <Marginalia {doc} {tops} {lost} {activeId} onhover={(id) => (hotId = id)} onselect={selectNote} />
      {/if}
    </div>
  </div>

  {#if showPanel}
    <NotesPanel {doc} {lost} {activeId} onhover={(id) => (hotId = id)} onselect={selectNote} />
  {/if}
</div>

{#if sel && !composer}
  <SelectionToolbar
    x={sel.x}
    y={sel.y}
    below={sel.y < 70}
    actions={[
      { label: 'Comment', icon: 'notes', run: startComment },
      { label: 'Highlight', icon: 'marker', run: highlight },
      { label: 'Copy quote', icon: 'quote', run: copyQuote },
    ]}
  />
{/if}

{#if markMenu}
  <SelectionToolbar
    x={markMenu.x}
    y={markMenu.y}
    below={markMenu.y < 70}
    actions={[
      { label: 'Add note', icon: 'notes', run: convertToNote },
      { label: 'Remove', icon: 'close', run: () => { removeAnnotation(doc, markMenu!.id); markMenu = null; } },
    ]}
  />
{/if}

{#if composer}
  <Composer x={composer.x} top={composer.top} bottom={composer.bottom} quote={composer.draft.quote} onsave={saveComposer} oncancel={cancelComposer} />
{/if}

<style>
  .reader {
    position: relative;
    flex: 1;
    min-height: 0;
    min-width: 0;
    display: flex;
  }
  .scroller {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
    min-width: 0;
  }
  .stage {
    position: relative;
    padding: 64px 36px 140px;
  }
  .column {
    width: min(var(--measure), 100%);
    margin: 0 auto;
    font-size: var(--text-size);
  }
  .meta {
    margin: 3.5em 0 0;
    padding-top: 1.1em;
    border-top: 1px solid var(--rule);
    color: var(--ink-3);
    font-family: var(--font-ui);
    font-size: 12.5px;
  }
</style>
