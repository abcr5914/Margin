// Generates src/katex.css: KaTeX's stylesheet reduced to woff2-only font sources.
import { readFileSync, writeFileSync } from 'node:fs';
let css = readFileSync('node_modules/katex/dist/katex.min.css', 'utf8');
css = css.replace(/src:url\((fonts\/[^)]+\.woff2)\) format\("woff2"\),url\([^)]+\) format\("woff"\),url\([^)]+\) format\("truetype"\)/g,
  (_, f) => `src:url(../node_modules/katex/dist/${f}) format("woff2")`);
writeFileSync('src/katex.css', css);
console.log('katex.css', css.length, 'bytes; remaining woff/ttf refs:', (css.match(/\.(woff|ttf)\b/g) || []).length);
