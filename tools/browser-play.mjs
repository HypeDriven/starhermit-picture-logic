// Plays the web package in Chrome on the machine's GPU (~/games/tools/
// gpu-chrome.mjs; GPU_ADAPTER=software for headless SwiftShader), the loader
// index.html that `npm run package` writes, at a desktop viewport, a phone
// (DPR 3) and a phone held sideways (DPR 3): on the desktop lesson 1 is
// played by mouse clicks on the named cells to its results, then a Practice
// board (generated on the worker) by keys (the cell cursor, X, H, Escape) and
// a mouse drag painting a row, then paused; on the phone lesson 2 is played
// by finger taps (CDP touch events, Mark mode from the tray) to its results;
// sideways Journey 1 takes a cross and two fills by touch, then restores them
// from its pause sheet and saved board.
// Widgets and the cells' named targets are found through the page's
// accessibility mirror of the engine's UI. Screenshots of each step go to
// --shots. Fails on console errors or warnings, the runtime's error screen,
// or a view that does not finish.
//   node tools/browser-play.mjs [GAME_DIR] [--shots OUT_DIR] [--engine-dir RELEASE_DIR] [--view NAME] [--dpr NUMBER]
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const args = process.argv.slice(2);
const dir = resolve(args[0] && !args[0].startsWith('--') ? args[0] : '.');
const opt = (name, def) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : def; };
const shots = opt('--shots', null);
const engineDir = opt('--engine-dir', null);
const viewName = opt('--view', null);
const deviceScaleFactor = opt('--dpr', null);
const engineVersion = /^engine\.version=(.+)$/m.exec(readFileSync(join(dir, 'starhermit.txt'), 'utf8'))[1];

function findPlaywright() {
  const require = createRequire(import.meta.url);
  try { return require('playwright-core'); }
  catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND' || !error.message.startsWith("Cannot find module 'playwright-core'")) throw error;
  }
  const roots = [dir, resolve(dir, '..'), ...readdirSync(resolve(dir, '..')).map((d) => resolve(dir, '..', d))];
  for (const r of roots) {
    const p = join(r, 'node_modules', 'playwright-core');
    if (existsSync(p)) return createRequire(join(r, 'package.json'))('playwright-core');
  }
  throw new Error('playwright-core not found');
}
const { chromium } = findPlaywright();

const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.ts': 'text/plain',
  '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.ogg': 'audio/ogg', '.opus': 'audio/ogg', '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
  '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.woff2': 'font/woff2' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^\/+/, '') || 'index.html';
  if (path === 'api/v1/time') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ serverTime: Date.now(), serverTimeIso: new Date().toISOString() })); return; }
  const parts = path.split('/');
  if (parts.some((p) => p.startsWith('.') || p === '..') || ['tests', 'tools', 'node_modules'].includes(parts[0])) { res.writeHead(404).end(); return; }
  const file = join(dir, path);
  if (!existsSync(file) || !statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;

const views = [
  { name: 'desktop', viewport: { width: 1280, height: 800 } },
  { name: 'phone', viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
  { name: 'landscape', viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 },
];

const { launchChrome } = await import(process.env.PICTURE_LOGIC_CHROME_HELPER ?? '/home/albert/games/tools/gpu-chrome.mjs');
const { browser, gpu, close } = await launchChrome(chromium);
console.log(`# chrome on ${gpu}`);
let failed = false;
for (const v of views) {
  if (viewName && viewName !== v.name) continue;
  const ctx = await browser.newContext({
    viewport: v.viewport, isMobile: v.isMobile, hasTouch: v.hasTouch,
    deviceScaleFactor: deviceScaleFactor ? Number(deviceScaleFactor) : v.deviceScaleFactor,
  });
  const page = await ctx.newPage();
  if (engineDir) {
    const prefix = 'https://engine.starhermit.com/engine/' + engineVersion + '/';
    await page.route(prefix + '**', async (route) => {
      const path = new URL(route.request().url()).pathname.split('/' + engineVersion + '/')[1];
      const file = join(engineDir, path);
      if (!existsSync(file) || !statSync(file).isFile()) {
        await route.fulfill({ status: 404, headers: { 'access-control-allow-origin': '*' } });
        return;
      }
      await route.fulfill({
        path: file, contentType: types[extname(file)] ?? 'application/octet-stream',
        headers: { 'access-control-allow-origin': '*' },
      });
    });
  }
  const cdp = v.hasTouch ? await ctx.newCDPSession(page) : null;
  const problems = [];
  const environment = /^No available adapters\.$|GL Driver Message/;
  page.on('console', (m) => {
    const platformRoute = /\/api\//.test(m.location()?.url ?? '');
    if ((m.type() === 'error' || m.type() === 'warning') && !environment.test(m.text()) && !platformRoute) problems.push(`${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('response', (r) => { if (r.status() >= 400 && !/\/api\//.test(r.url())) problems.push(`http ${r.status()}: ${r.url()}`); });
  await page.goto(new URL(process.env.PICTURE_LOGIC_BROWSER_QUERY ?? '', url).href, { waitUntil: 'load', timeout: 120000 });
  const started = await page.waitForFunction(() => ['running', 'error'].includes(document.documentElement.dataset.starhermit), null, { timeout: 90000 }).then(() => true, () => false);
  await page.waitForTimeout(4000);
  const shot = async (name) => {
    if (!shots) return;
    mkdirSync(shots, { recursive: true });
    await page.screenshot({ path: join(shots, `${v.name}-${name}.png`), timeout: 60000 });
  };
  // A named cell in any state ("Row 8, column 1, *"), else a widget or target by its exact name.
  const find = (name) => {
    if (name instanceof RegExp) return page.getByRole('button', { name }).first();
    const m = /^Row (\d+), column (\d+), \*$/.exec(name);
    if (m) { const re = new RegExp(`^Row ${m[1]}, column ${m[2]}, `); return page.getByRole('button', { name: re }).or(page.getByText(re)).first(); }
    return page.getByRole('button', { name, exact: true }).or(page.getByRole('radio', { name, exact: true })).or(page.getByRole('checkbox', { name, exact: true })).or(page.getByText(name, { exact: true })).first();
  };
  // Let the engine see the held pointer before releasing it, even on a slower CI renderer.
  const pointerFrame = () => page.evaluate(() => new Promise(resolve => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
  /** A press on a widget (or a table target): the mouse on the desktop, a finger on the phones. */
  const press = async (name) => {
    const el = find(name);
    await el.waitFor({ timeout: 15000 });
    const b = await el.boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    if (cdp) {
      await page.waitForTimeout(250);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 1 }] });
      await pointerFrame();
      await page.waitForTimeout(Number(process.env.PL_HOLD || 1500));
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.mouse.move(x, y);
      await page.waitForTimeout(Number(process.env.PL_SETTLE || 800));
      await page.mouse.down();
      await pointerFrame();
      await page.waitForTimeout(Number(process.env.PL_HOLD || 1500));
      await page.mouse.up();
    }
    await pointerFrame();
    await page.waitForTimeout(Number(process.env.PL_SETTLE || 800));
  };
  /** A drag from one named target to another: the mouse, or a finger (CDP touch). */
  const dragTo = async (from, to) => {
    const a = await find(from).boundingBox({ timeout: 20000 }), b = await find(to).boundingBox({ timeout: 20000 });
    if (!a || !b) throw new Error('drag targets not found');
    const x1 = a.x + a.width / 2, y1 = a.y + a.height / 2, x2 = b.x + b.width / 2, y2 = b.y + b.height / 2;
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x1, y: y1, id: 1 }] });
    else { await page.mouse.move(x1, y1); await page.mouse.down(); }
    for (let i = 1; i <= 12; i++) {
      const x = x1 + ((x2 - x1) * i) / 12, y = y1 + ((y2 - y1) * i) / 12;
      if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y, id: 1 }] });
      else await page.mouse.move(x, y);
      await page.waitForTimeout(40);
    }
    if (cdp) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
    await page.waitForTimeout(300);
  };
  const cell = (r, c, v = 'unknown') => `Row ${r}, column ${c}, ${v}`;
  const waitForBoard = async () => {
    await find(cell(1, 1)).waitFor({ timeout: 90000 });
    await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Pause game"]')]
      .some(button => button.getAttribute('aria-disabled') !== 'true'), null, { timeout: 90000 });
  };
  const lesson = async (n, title, moves) => {
    await press('Play');
    await press('Learn');
    await press(`${n}. ${title}`);
    await waitForBoard();
    await shot(`lesson-${n}`);
    for (const m of moves) {
      // A slow (software) renderer samples the pointer once per frame: repeat a cell press until the cell changes.
      const cm = /^Row (\d+), column (\d+), unknown$/.exec(m);
      for (let attempt = 0; attempt < (cm ? 6 : 1); attempt++) {
        await press(m); await page.waitForTimeout(300);
        if (!cm) break;
        const changed = await find(new RegExp(`^Row ${cm[1]}, column ${cm[2]}, (?!unknown)`)).waitFor({ timeout: 6000 }).then(() => true, () => false);
        if (changed) break;
      }
      if (process.env.PL_DEBUG) console.log('  step', m, '=>', await page.evaluate(() => [...document.querySelectorAll('[aria-live],[role=status],[role=alert]')].map((e) => e.textContent).join(' // ')));
    }
    await page.getByText('Picture revealed').first().waitFor({ timeout: 60000 });
    await page.waitForTimeout(Number(process.env.PL_SETTLE || 800));
    await shot(`lesson-${n}-results`);
    await press('Back to title');
  };
  const practice = async () => {
    await press('Play');
    await press('Practice');
    await press('Calm · 8×8');
    await waitForBoard();
  };
  let reached = false;
  try {
    await shot('title');
    if (v.name === 'desktop') {
      await lesson(1, 'Light a Cell', [cell(1, 1), cell(1, 2), cell(1, 3), cell(2, 1), cell(2, 3), cell(3, 1), cell(3, 2), cell(3, 3)]);
      await practice();
      for (const k of ['ArrowDown', 'ArrowRight', 'KeyX']) { await page.keyboard.press(k); await page.waitForTimeout(250); }
      await find(cell(2, 2, 'crossed')).waitFor({ timeout: 5000 });
      await page.keyboard.press('KeyH');
      await page.waitForTimeout(600);
      await dragTo(cell(8, 1, '*'), cell(8, 4, '*'));
      await shot('practice');
      await page.keyboard.press('Escape');
      await find('Resume').waitFor({ timeout: 15000 });
      await shot('pause');
      await press('Resume');
    } else if (v.name === 'phone') {
      await lesson(2, 'Cross the Gaps', [cell(1, 1), 'Mark', cell(1, 2), cell(2, 1), 'Fill', cell(2, 2), cell(1, 3), cell(3, 1), cell(3, 3)]);
      await shot('title-after');
    } else {
      await press('Play');
      await press('Journey');
      await press('Stage 1, 5 by 5');
      await waitForBoard();
      await shot('before-clue');
      await press('Mark');
      await press(cell(1, 3));
      await find(cell(1, 3, 'crossed')).waitFor({ timeout: 5000 });
      await press('Fill');
      await press(cell(1, 1));
      await press(cell(1, 2));
      const expectProgress = async () => {
        for (const target of [cell(1, 1, 'lit'), cell(1, 2, 'lit'), cell(1, 3, 'crossed'), cell(1, 4)]) {
          await find(target).waitFor({ timeout: 5000 });
        }
      };
      await expectProgress();
      await shot('one-row-clue-done');
      await press('Pause game');
      await press('Resume');
      await expectProgress();
      await press('Pause game');
      await press('Leave puzzle');
      await press(/^Resume Journey 1 \(/);
      await expectProgress();
      await shot('clue-and-marks-restored');
    }
    reached = true;
  } catch (e) {
    problems.push(`play: ${String(e.stack || e.message || e)}`);
    await shot('failed').catch(() => {});
    const names = await page.evaluate(() => [...document.querySelectorAll('[aria-label],[role]')].map((e) => e.getAttribute('aria-label') || e.textContent).filter(Boolean).slice(0, 60).join(' | ')).catch(() => '');
    problems.push(`page: ${names}`);
  }
  const state = await page.evaluate(() => document.documentElement.dataset.starhermit ?? '');
  const ok = started && state === 'running' && problems.length === 0 && reached;
  failed ||= !ok;
  console.log(`${ok ? 'ok' : 'not ok'} - ${v.name} played: started=${started} state=${state || '-'} played=${reached}`);
  for (const p of problems) console.log(`  ${p}`);
  await ctx.close();
}
await close();
server.close();
process.exit(failed ? 1 : 0);
