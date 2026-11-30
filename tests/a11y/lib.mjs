// Shared by the accessibility checks: start a browser that can run the 3D view without a
// graphics card (software WebGL) and open the walk, collecting console errors.
import { chromium, firefox, webkit } from 'playwright';

export const BASE = process.env.AP_URL || 'http://localhost:4173/';

// The 3D view is drawn on the real GPU: full Chromium in its new headless mode with ANGLE on
// Direct3D 11 (on this laptop the Intel UHD 630), many times faster than the headless shell's
// software renderer. AP_SOFTWARE=1 brings back the software renderer (SwiftShader), as before
// 18 November 2026, for a machine without a usable GPU or to compare results.
export const launchOptions = () => (process.env.AP_SOFTWARE
  ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }
  : { channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'] });
// AP_BROWSER=firefox or AP_BROWSER=webkit (Safari's engine, as Playwright builds it for Windows)
// runs the same checks in another engine; steps that read Chromium's DevTools protocol cannot run there.
export const BROWSER = process.env.AP_BROWSER || 'chromium';
export const launch = () => (BROWSER === 'firefox' ? firefox.launch() : BROWSER === 'webkit' ? webkit.launch() : chromium.launch(launchOptions()));

// A laptop with a touch screen and a mouse or trackpad (D10). Headless Chromium cannot be one
// by itself: with touch on it reports one coarse pointer and nothing else, like a phone. So
// the page is told what Chrome on such a laptop answers: the first pointer is fine and can
// hover (the mouse), a coarse one is there as well, and the window has touch events. Only
// what scripts ask through matchMedia is answered so; the style sheet's own media queries
// still see headless Chromium's coarse pointer (the 44 px sizes of touch targets).
export const TOUCH_LAPTOP = { viewport: { width: 1366, height: 768 }, hasTouch: true, touchLaptop: true };
const asTouchLaptop = () => {
  const answers = { '(pointer: fine)': true, '(pointer: coarse)': false, '(hover: hover)': true, '(hover: none)': false, '(any-pointer: fine)': true, '(any-pointer: coarse)': true, '(any-hover: hover)': true, '(any-hover: none)': false };
  const real = window.matchMedia.bind(window);
  window.matchMedia = (q) => {
    const m = real(q);
    const key = String(q).trim().toLowerCase().replace(/\s+/g, ' ');
    if (!(key in answers)) return m;
    return new Proxy(m, { get: (t, k) => (k === 'matches' ? answers[key] : typeof t[k] === 'function' ? t[k].bind(t) : t[k]) });
  };
  if (!('ontouchstart' in window)) window.ontouchstart = null;
};

// Opens the title screen and waits until the Enter button is ready.
// threads: the number of processor threads the page is told the machine has (the site takes
// 4 or fewer for a low-power device); left out, it is this machine's own.
export async function openWalk(browser, { lang = 'en', query = '', viewport = { width: 1366, height: 768 }, reducedMotion = 'no-preference', touchLaptop = false, threads = null, ...context } = {}) {
  const ctx = await browser.newContext({ viewport, reducedMotion, ...context });
  const page = await ctx.newPage();
  if (touchLaptop) await page.addInitScript(asTouchLaptop);
  if (threads) await page.addInitScript((n) => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => n }), threads);
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(() => { window.__apNoAdapt = true; });
  await page.goto(`${BASE}?lang=${lang}${query}`);
  await page.waitForFunction(() => document.body.dataset.state === 'ready', null, { timeout: 90000 });
  return { ctx, page, errors };
}

// What has focus, in words a log can carry.
export const focusName = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return 'body';
  const label = a.getAttribute('aria-label') || a.textContent.trim().replace(/\s+/g, ' ').slice(0, 60);
  return `${a.tagName.toLowerCase()}${a.id ? '#' + a.id : ''}${a.dataset.nav ? `[data-nav=${a.dataset.nav}]` : ''}${a.dataset.action ? `[data-action=${a.dataset.action}]` : ''} "${label}"`;
});
