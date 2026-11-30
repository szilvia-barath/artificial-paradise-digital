// Runs the main steps of docs/accessibility/screen-reader-test.md with a real NVDA (Guidepup's
// portable build) and records what NVDA says at each step. Playwright drives the page (focus,
// clicks, keys sent to the page); NVDA's own keys (H, B, K, arrows in browse mode) go through NVDA.
// Needs Guidepup outside this repo (no new dependency here): in a folder of its own,
// `npm i @guidepup/guidepup@0.40.0 @guidepup/setup@0.29.3 playwright@1.63.0`, then
// `node node_modules/@guidepup/setup/lib/index.js install nvda` (a portable NVDA in %LOCALAPPDATA%\guidepup).
// Copy this file there and run it; NVDA takes the keyboard and speaks for about 10 minutes.
// Usage: node nvda-run.mjs <chromium|firefox> <base url> <out.json>
import { nvda } from '@guidepup/guidepup';
import { chromium, firefox } from 'playwright';
import { writeFileSync } from 'node:fs';

const [, , which = 'chromium', BASE = 'https://artificial-paradise.netlify.app/', OUT = 'nvda.json'] = process.argv;
const results = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function step(id, what, fn, settle = 2500) {
  await nvda.clearSpokenPhraseLog();
  let error = null;
  try { await fn(); } catch (e) { error = String(e).split('\n')[0]; }
  await wait(settle);
  const heard = (await nvda.spokenPhraseLog()).filter((s) => s && s.trim());
  results.push({ id, what, heard, error });
  console.log(`${id} ${what}\n   ${heard.join(' | ').slice(0, 400)}${error ? '\n   ERROR ' + error : ''}`);
  writeFileSync(OUT, JSON.stringify({ browser: which, base: BASE, results }, null, 1));
}
const press = async (key, n = 1, gap = 900) => { for (let i = 0; i < n; i++) { await nvda.press(key); await wait(gap); } };
const browseMode = () => nvda.perform(nvda.keyboardCommands.toggleBetweenBrowseAndFocusMode);

const browser = await (which === 'firefox' ? firefox : chromium).launch({ headless: false, args: which === 'firefox' ? [] : ['--start-maximized', '--force-renderer-accessibility'] });
const ctx = await browser.newContext({ viewport: null });
const page = await ctx.newPage();
await nvda.start();
try {
  await step('1.1', 'Load the page (title screen), wait for loading', async () => {
    await page.goto(`${BASE}?lang=en`); await page.bringToFront(); await page.mouse.click(5, 300);
    await page.waitForFunction(() => document.getElementById('enter') && !document.getElementById('enter').disabled, null, { timeout: 120000 });
  }, 5000);
  await step('1.2', 'Ctrl+Home, Tab once (skip link)', async () => { await nvda.press('Control+Home'); await nvda.press('Tab'); });
  await step('1.3', 'Browse mode: H through the headings', async () => { await press('Control+Home'); await press('h', 3); });
  await step('1.5', 'Browse mode: B through the buttons', async () => { await press('Control+Home'); await press('b', 14, 700); });
  await step('1.7', 'Browse mode: K through the links', async () => { await press('Control+Home'); await press('k', 6); });
  await step('1.12', 'Browse mode: the line under Enter', async () => { await nvda.press('Control+Home'); await press('b', 1); await press('ArrowDown', 2); });

  await step('3.0', 'Press Enter on Enter: the sound question', async () => { await nvda.perform(nvda.keyboardCommands.toggleBetweenBrowseAndFocusMode); await wait(800); await page.focus('#enter'); await wait(800); await nvda.press('Enter'); }, 4000);
  await step('3.2', 'Tab twice inside the question', async () => { await nvda.press('Tab'); await wait(1200); await nvda.press('Tab'); });
  await step('3.3', 'Enter on "Without sound": the 3D view', async () => {
    await nvda.press('Enter');
  }, 6000);

  await step('4.4', 'Page Down (next work)', async () => { await nvda.press('PageDown'); }, 5000);
  await step('4.5', 'Page Down again', async () => { await nvda.press('PageDown'); }, 5000);
  await step('4.1', 'Enter: open the work in front', async () => { await nvda.press('Enter'); }, 3500);
  await step('4.2', 'Tab through the viewer (8 times)', async () => { for (let i = 0; i < 8; i++) { await nvda.press('Tab'); await wait(1100); } });
  await step('4.3', 'Esc: the viewer closes', async () => { await nvda.press('Escape'); }, 3500);
  await step('4.7', 'Page Up (previous work)', async () => { await nvda.press('PageUp'); }, 5000);

  await step('5.1-5.5', 'Tab through the toolbar and keys (14 times)', async () => { for (let i = 0; i < 14; i++) { await nvda.press('Tab'); await wait(1100); } });
  await step('6.1', 'Back to the 3D view, T: the tour starts (wait 14 s)', async () => {
    await page.click('canvas', { position: { x: 600, y: 300 } }); await wait(1500); await nvda.press('t');
  }, 14000);
  await step('6.3', 'Esc: the tour stops', async () => { await nvda.press('Escape'); }, 3000);

  await step('7.1', 'About panel opens', async () => { await page.click('[data-panel="about"], button:has-text("About")'); }, 3500);
  await step('7.2', 'Browse mode: read down the About panel (12 lines)', async () => { await browseMode(); await wait(800); await press('ArrowDown', 12, 800); });
  await step('7.3', 'Focus mode, Esc: About closes', async () => { await browseMode(); await wait(800); await nvda.press('Escape'); }, 3000);
  await step('7.5', 'Works list: open, Tab, Enter on a work, Esc, Esc', async () => {
    await page.click('[data-panel="works"], button:has-text("Works")'); await wait(2500);
    await nvda.press('Tab'); await wait(1200); await nvda.press('Enter'); await wait(3000);
    await nvda.press('Escape'); await wait(2500); await nvda.press('Escape');
  }, 3000);

  await step('8.1', 'HU switch (click)', async () => { await page.click('#lang-hu, button[lang=hu], button:has-text("HU")'); }, 3000);
  await step('8.2', 'On the 3D view, Page Down in Hungarian', async () => { await page.click('canvas', { position: { x: 600, y: 300 } }); await wait(1200); await nvda.press('PageDown'); }, 5000);
  await step('8.3', 'Back to EN', async () => { await page.click('#lang-en, button[lang=en], button:has-text("EN")', { timeout: 5000 }).catch(() => {}); }, 2500);

  await step('2.1', 'Accessible version: load /text/?lang=en', async () => { await page.goto(`${BASE}text/?lang=en`); await page.bringToFront(); await page.mouse.click(5, 300); }, 5000);
  await step('2.2', 'Browse mode: H through the headings (12)', async () => { await press('Control+Home'); await press('h', 12, 800); });
  await step('2.4', 'Next heading level 3, read 6 lines down', async () => { await press('3'); await press('ArrowDown', 6, 800); });
  await step('2.x', 'K: the links after it (3)', async () => { await press('k', 3); });
} finally {
  await nvda.stop();
  await browser.close();
  writeFileSync(OUT, JSON.stringify({ browser: which, base: BASE, results }, null, 1));
}
