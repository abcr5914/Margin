import puppeteer from 'puppeteer-core';
const [,, name = 'a', theme = 'light', file = 'Welcome.md', w = '1440', h = '900', extra = ''] = process.argv;
const browser = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--disable-gpu'] });
const page = await browser.newPage();
await page.setViewport({ width: +w, height: +h, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text()); });
page.on('pageerror', (e) => logs.push('PAGEERROR: ' + e.message));
await page.evaluateOnNewDocument((t) => localStorage.setItem('margin:prefs', JSON.stringify({ theme: t })), theme);
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle0' });
await page.waitForSelector('.prose', { timeout: 10000 });
if (file !== 'Welcome.md') {
  await page.keyboard.down('Control'); await page.keyboard.press('k'); await page.keyboard.up('Control');
  await page.keyboard.type(file); await page.keyboard.press('Enter');
  await new Promise((r) => setTimeout(r, 600));
}
await new Promise((r) => setTimeout(r, 2500));
if (extra) { await page.evaluate(extra); await new Promise((r) => setTimeout(r, 800)); }
await page.screenshot({ path: `shots/${name}.png` });
console.log(logs.join('\n') || 'no console errors');
await browser.close();
