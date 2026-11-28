/* Lazy extras: KaTeX and Mermaid are only loaded when a document actually uses them. */

let mermaidId = 0;

function cssVar(name: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export async function enhanceMath(root: HTMLElement) {
  const els = root.querySelectorAll<HTMLElement>('.math:not([data-done]), .math-block:not([data-done])');
  if (!els.length) return;
  const katex = (await import('katex')).default;
  await import('../katex.css');
  els.forEach((el) => {
    try {
      katex.render(el.dataset.tex || '', el, {
        displayMode: el.classList.contains('math-block'),
        throwOnError: false,
        output: 'htmlAndMathml',
      });
      el.dataset.done = '1';
    } catch {
      /* leave the raw TeX visible */
    }
  });
}

export async function enhanceMermaid(root: HTMLElement, themeKey: string, force = false) {
  const blocks = Array.from(root.querySelectorAll<HTMLElement>('.mermaid-block'));
  const todo = blocks.filter((b) => force || b.dataset.themeKey !== themeKey);
  if (!todo.length) return;
  const mermaid = (await import('mermaid')).default;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'base',
    fontFamily: cssVar('--font-ui'),
    themeVariables: {
      background: 'transparent',
      primaryColor: cssVar('--bg-raised'),
      primaryBorderColor: cssVar('--rule-2'),
      primaryTextColor: cssVar('--ink'),
      secondaryColor: cssVar('--bg-sunk'),
      tertiaryColor: cssVar('--bg'),
      lineColor: cssVar('--ink-3'),
      textColor: cssVar('--ink'),
      noteBkgColor: cssVar('--mark'),
      noteTextColor: cssVar('--ink'),
      fontSize: '14px',
    },
  });
  for (const block of todo) {
    const src = block.dataset.src ?? block.querySelector('.mermaid-src')?.textContent ?? '';
    block.dataset.src = src;
    const id = `mmd-${++mermaidId}`;
    try {
      const { svg } = await mermaid.render(id, src);
      block.innerHTML = svg;
      block.dataset.themeKey = themeKey;
    } catch (e: any) {
      document.getElementById(id)?.remove();
      document.getElementById('d' + id)?.remove();
      const msg = String(e?.message || e).split('\n')[0];
      block.innerHTML = `<div class="mermaid-error">This diagram could not be drawn: ${msg.replace(/</g, '&lt;')}</div><pre class="mermaid-src"></pre>`;
      block.querySelector('pre')!.textContent = src;
      block.dataset.themeKey = themeKey;
    }
  }
}
