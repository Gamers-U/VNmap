'use strict';
/* Общая обвязка проверок: открывает собранную страницу в Chromium и собирает ошибки консоли.
   Запуск: python3 build.py && node tests/<имя>.js */
const path = require('path');
const { chromium } = require('playwright');
const URL = 'file://' + path.resolve(__dirname, '..', 'dist', 'vnmap.html');
let fails = 0, passes = 0;
function ok(cond, name, extra) { if (cond) { passes++; console.log('  ok   ' + name); } else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); } }
async function launch(opts) {
  opts = opts || {};
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: opts.w || 1400, height: opts.h || 900 }, deviceScaleFactor: 1, acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.addInitScript(() => { try { localStorage.setItem('vnmap.hint.modes', '1'); } catch (e) { } });
  if (opts.init) await page.addInitScript(opts.init);          // скрипт до загрузки страницы (например, подставная оболочка window.vnDesktop)
  await page.goto(URL);
  await page.waitForFunction(() => typeof P !== 'undefined' && P && Array.isArray(P.nodes), null, { timeout: 15000 });
  await page.waitForLoadState('load');
  await page.waitForTimeout(1200);          // даём странице дозагрузиться: часть настроек и проект подхватываются уже после запуска
  // подсказки и окна первого запуска мешают проверкам: закрываем всё, что открылось само
  await page.evaluate(() => { document.querySelectorAll('.backdrop').forEach(b => b.remove()); if (typeof MODALS !== 'undefined') MODALS.length = 0; });
  return { browser, page, errors, close: () => browser.close() };
}
function done(errors) {
  const bad = (errors || []).filter(e => !/favicon|net::ERR|Failed to load resource|ResizeObserver/.test(e));
  ok(!bad.length, 'в консоли нет ошибок', bad.slice(0, 5));
  console.log(`\n${passes} прошло, ${fails} не прошло`);
  process.exit(fails ? 1 : 0);
}
module.exports = { launch, ok, done };
