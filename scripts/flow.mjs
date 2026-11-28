import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900 });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.evaluateOnNewDocument(() => { localStorage.clear(); localStorage.setItem('margin:prefs', JSON.stringify({ theme: 'light' })); });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle0' });
await page.waitForSelector('.prose');
await sleep(2500);

const selectText = (txt) => page.evaluate((t) => {
  const art = document.querySelector('.prose');
  const w = document.createTreeWalker(art, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    const i = n.data.indexOf(t);
    if (i >= 0) {
      n.parentElement.scrollIntoView({ block: 'center' });
      const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + t.length);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      art.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
      return true;
    }
  }
  return false;
}, txt);
const clickText = (sel, text) => page.evaluate((s, t) => {
  const el = [...document.querySelectorAll(s)].find((e) => e.textContent.trim().startsWith(t));
  if (!el) return false; el.click(); return true;
}, sel, text);

console.log('select:', await selectText('Select any passage.'));
await sleep(300);
await page.screenshot({ path: 'shots/f1-toolbar.png' });
console.log('click comment:', await clickText('[role=toolbar] button', 'Comment'));
await sleep(300);
await page.type('.composer textarea', 'Say what happens if nothing is selected.');
await clickText('.composer .chip', 'Question');
await page.screenshot({ path: 'shots/f2-composer.png' });
await page.keyboard.down('Control'); await page.keyboard.press('Enter'); await page.keyboard.up('Control');
await sleep(700);
console.log('marks after comment:', await page.evaluate(() => document.querySelectorAll('mark.ann').length));
await page.screenshot({ path: 'shots/f3-after-comment.png' });

console.log('select2:', await selectText('Everything GitHub renders'));
await sleep(200);
await clickText('[role=toolbar] button', 'Highlight');
await sleep(400);

await clickText('button', 'Copy for AI');
await sleep(500);
await page.screenshot({ path: 'shots/f4-copy.png' });
const preview = await page.evaluate(() => document.querySelector('.dialog pre')?.textContent || '');
console.log('--- export preview (first 1800 chars) ---\n' + preview.slice(0, 1800));
await page.keyboard.press('Escape');
await sleep(200);

await page.keyboard.down('Control'); await page.keyboard.press('k'); await page.keyboard.up('Control');
await page.keyboard.type('retr');
await sleep(300);
await page.screenshot({ path: 'shots/f5-palette.png' });
await page.keyboard.press('Escape');

await page.click('.btn.type');
await sleep(300);
await page.screenshot({ path: 'shots/f6-appearance.png' });
await page.keyboard.press('Escape');
await page.mouse.click(700, 500);

await clickText('.bar .btn', 'Edit');
await sleep(1200);
await page.screenshot({ path: 'shots/f7-edit.png' });
await clickText('.bar .btn', 'Read');
await sleep(600);

await page.setViewport({ width: 1000, height: 800 });
await sleep(800);
await page.screenshot({ path: 'shots/f8-narrow.png' });
console.log('\nconsole:', logs.join('\n') || 'clean');
await browser.close();
