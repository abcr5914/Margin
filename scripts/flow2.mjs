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
await page.waitForSelector('.prose'); await sleep(1500);
const key = async (k, mods = []) => { for (const m of mods) await page.keyboard.down(m); await page.keyboard.press(k); for (const m of mods.reverse()) await page.keyboard.up(m); };
const title = () => page.evaluate(() => document.querySelector('.bar .name')?.textContent);

// sidebar
await key('b', ['Control']); await sleep(400);
await page.screenshot({ path: 'shots/g1-sidebar-files.png' });
await page.evaluate(() => [...document.querySelectorAll('.side .tabs button')].find((b) => b.textContent === 'Outline').click());
await sleep(300);
await page.screenshot({ path: 'shots/g2-sidebar-outline.png' });
await key('b', ['Control']);

// link navigation + history
await page.evaluate(() => [...document.querySelectorAll('.prose a')].find((a) => a.textContent.includes('retrieval service')).click());
await sleep(1500);
console.log('after link:', await title());
await key('ArrowLeft', ['Alt']); await sleep(500);
console.log('after back:', await title());
await key('ArrowRight', ['Alt']); await sleep(500);
console.log('after forward:', await title());

// edit -> re-anchor: add lines at the top, then come back
await key('e', ['Control']); await sleep(1200);
await page.keyboard.down('Control'); await page.keyboard.press('Home'); await page.keyboard.up('Control');
await page.keyboard.type('Added at the top.\n\nAnother new paragraph before everything.\n\n');
await key('e', ['Control']); await sleep(1500);
console.log('marks after edit:', await page.evaluate(() => document.querySelectorAll('mark.ann').length), 'dirty dot:', await page.evaluate(() => !!document.querySelector('.bar .dirty')));
const stored = await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => x.includes('retrieval-service')); return k ? JSON.parse(localStorage.getItem(k)).annotations.map((a) => a.lines.join('-') + ' ' + a.quote.slice(0, 24)) : null; });
console.log('stored lines after edit:', JSON.stringify(stored));
await key('s', ['Control']); await sleep(400);
console.log('dirty after save:', await page.evaluate(() => !!document.querySelector('.bar .dirty')));

// delete a sentence so one note loses its passage
await key('e', ['Control']); await sleep(1200);
await page.evaluate(() => { const c = document.querySelector('.cm-content'); c.focus(); });
await page.keyboard.down('Control'); await page.keyboard.press('Home'); await page.keyboard.up('Control');
await page.keyboard.down('Control'); await page.keyboard.press('a'); await page.keyboard.up('Control');
// replace the document with a shorter one lacking most passages
await page.keyboard.type('# Short\n\nThe reranker is over budget. Nothing else survives.\n');
await key('e', ['Control']); await sleep(1500);
await page.screenshot({ path: 'shots/g3-lost.png' });
console.log('lost notes flagged:', await page.evaluate(() => document.querySelectorAll('.note.lost').length));

// find
await key('f', ['Control']); await page.keyboard.type('over'); await sleep(500);
await page.screenshot({ path: 'shots/g4-find.png' });
await key('Escape');

// focus mode
await key('.', ['Control']); await sleep(400);
await page.screenshot({ path: 'shots/g5-focus.png' });
await key('Escape');

// narrow panel
await page.setViewport({ width: 900, height: 800 }); await sleep(600);
await page.evaluate(() => [...document.querySelectorAll('.bar .btn')].find((b) => /note/i.test(b.textContent))?.click());
await sleep(500);
await page.screenshot({ path: 'shots/g6-panel.png' });
console.log('console:', logs.join('\n') || 'clean');
await browser.close();
