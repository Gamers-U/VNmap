'use strict';
/* Откат и защита обновления (1.7.41) на НАСТОЯЩЕМ Electron с подставным GitHub.
   Запуск: python3 build.py && VNMAP_ELECTRON_DIR=<папка с программой Electron> node tests/upd4.js
   Папка Electron: распакованный AppImage (./VNMap-….AppImage --appimage-extract → squashfs-root) или desktop/node_modules/electron/dist.
   Нет папки: проверка пропускается (в обычный набор она не входит).
   Что проверяется: оболочка из текущего исходника (desktop/*.js кладётся вместо app.asar), страница-обновление из архива, подставной GitHub на
   127.0.0.1 (сумма файла, лимит запросов), «зависшая» страница-обновление, откат самой оболочкой через 2,5 секунды (в программе 20),
   кнопка «Вернуться», закрытие окон второго монитора, откат при следующем запуске. */
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http'), cp = require('child_process'), crypto = require('crypto');
let _electron; try { _electron = require('playwright')._electron; } catch (e) { /* ниже */ }

const ROOT = path.join(__dirname, '..');
let pass = 0, fail = 0;
const ok = (c, name, extra) => { if (c) { pass++; console.log('  ok  ', name); } else { fail++; console.log('  FAIL', name, extra !== undefined ? '→ ' + JSON.stringify(extra) : ''); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');

const EDIR = process.env.VNMAP_ELECTRON_DIR || path.join(ROOT, 'desktop', 'node_modules', 'electron', 'dist');
const BIN = ['vnmap', 'electron'].map(n => path.join(EDIR, n)).find(f => fs.existsSync(f));
if (!_electron || !BIN || !fs.existsSync(path.join(ROOT, 'desktop', 'app', 'index.html'))) {
  console.log('Пропущено: нет Electron (задайте VNMAP_ELECTRON_DIR), Playwright или собранной страницы (python3 build.py).');
  process.exit(0);
}

/* ---------- временная программа: Electron + оболочка из исходников ---------- */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'vnmap-e2e-'));
const APP = path.join(TMP, 'electron');
cp.execFileSync('cp', ['-al', EDIR, APP]);                                       // жёсткие ссылки: быстро и без лишнего места
for (const f of ['app.asar', 'default_app.asar']) fs.rmSync(path.join(APP, 'resources', f), { force: true });
const RES = path.join(APP, 'resources', 'app');
fs.mkdirSync(RES, { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'desktop'))) if (/\.js$|^package\.json$/.test(f)) fs.copyFileSync(path.join(ROOT, 'desktop', f), path.join(RES, f));
fs.cpSync(path.join(ROOT, 'desktop', 'app'), path.join(RES, 'app'), { recursive: true });
fs.mkdirSync(path.join(RES, 'build'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'desktop', 'build', 'icon.png'), path.join(RES, 'build', 'icon.png'));
const EXE = path.join(APP, path.basename(BIN));

/* ---------- страницы-обновления ---------- */
const BASE = fs.readFileSync(path.join(RES, 'app', 'index.html'), 'utf8');
const BASE_STAMP = /<meta\s+name="vnmap-build"\s+content="([^"]*)"\s+data-version="([^"]*)"/.exec(BASE);
function mkPage(build, version, broken) {
  let h = BASE.replace(/(<meta\s+name="vnmap-build"\s+content=")[^"]*("\s+data-version=")[^"]*(")/, `$1${build}$2${version}$3`);
  if (broken) { const n = h.split('DESK.ready().then(').length - 1; if (n !== 1) throw new Error('в странице нет единственного DESK.ready().then( : ' + n); h = h.replace('DESK.ready().then(', 'new Promise(() => { }).then('); }
  return Buffer.from(h, 'utf8');
}
function zip(files) {                               // ZIP без сжатия
  const loc = [], cen = []; let off = 0;
  for (const [n, raw] of Object.entries(files)) {
    const name = Buffer.from(n), data = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x800, 6); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(data.length, 22); lh.writeUInt16LE(name.length, 26);
    loc.push(lh, name, data);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x800, 8); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(data.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    cen.push(ch, name); off += 30 + name.length + data.length;
  }
  const cd = Buffer.concat(cen), eo = Buffer.alloc(22); eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(cen.length / 2, 8); eo.writeUInt16LE(cen.length / 2, 10); eo.writeUInt32LE(cd.length, 12); eo.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, cd, eo]);
}
const upd = (build, version, broken) => { const h = mkPage(build, version, broken); return { build, version, buf: zip({ 'index.html': h, 'update.json': JSON.stringify({ build, version, needs: 1, sha256: sha(h) }) }) }; };
const U1 = upd('20300101.0001', '1.9.1'), U2 = upd('20300101.0002', '1.9.2'), BAD = upd('20300101.0003', '1.9.3', true);

/* ---------- подставной GitHub ---------- */
const G = { cur: U1, digest: 'good', rate: false, hits: [] };
const server = http.createServer((req, res) => {
  G.hits.push(req.url);
  if (G.rate) { res.writeHead(403, { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(Math.floor(Date.now() / 1000) + 1500), 'content-type': 'application/json' }); return res.end('{"message":"API rate limit exceeded"}'); }
  if (req.url === '/repos/Gamers-U/VNmap/releases/latest') {
    const dg = G.digest === 'good' ? 'sha256:' + sha(G.cur.buf) : G.digest === 'bad' ? 'sha256:' + 'ab'.repeat(32) : undefined;
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ tag_name: 'v' + G.cur.version, html_url: 'http://127.0.0.1/x', body: 'проба', assets: [{ name: `vnmap-update-${G.cur.build}.zip`, size: G.cur.buf.length, browser_download_url: `http://127.0.0.1:${server.address().port}/dl/${G.cur.build}.zip`, digest: dg }] }));
  }
  const m = /^\/dl\/(\d{8}\.\d{4})\.zip$/.exec(req.url);
  if (m) { res.writeHead(200, { 'content-type': 'application/zip', 'content-length': G.cur.buf.length }); return res.end(G.cur.buf); }
  res.writeHead(404); res.end('{}');
});

/* ---------- запуск программы ---------- */
let xvfb = null;
const DATA = path.join(TMP, 'config');
async function launchApp(watchMs) {
  const env = Object.assign({}, process.env, { XDG_CONFIG_HOME: DATA, VNMAP_GITHUB_MOCK: `http://127.0.0.1:${server.address().port}`, VNMAP_BOOT_WATCH_MS: String(watchMs) });
  if (!env.DISPLAY) env.DISPLAY = ':97';
  const app = await _electron.launch({ executablePath: EXE, args: ['--no-sandbox', '--disable-gpu', '--dev'], env });
  const win = await app.firstWindow();
  const errs = []; win.on('pageerror', e => errs.push(e.message));
  await ready(win);
  return { app, win, errs };
}
async function until(fn, ms, what) {                // повторяет, пока fn не вернёт истину; сбои во время перезагрузки окна пропускает
  const t0 = Date.now(); let last;
  while (Date.now() - t0 < ms) { try { last = await fn(); if (last) return last; } catch (e) { last = String(e.message || e).slice(0, 120); } await sleep(150); }
  throw new Error('не дождались: ' + what + ' (' + JSON.stringify(last) + ')');
}
const ready = (win, ms) => until(() => win.evaluate(() => typeof P !== 'undefined' && !!P && Array.isArray(P.nodes) && typeof DESK !== 'undefined' && !!DESK), ms || 30000, 'страница запустилась');
const info = win => win.evaluate(() => DESK.update.info());
const errMsg = async (win, fn, arg) => win.evaluate(async ([f, a]) => { try { await (new Function('a', 'return (' + f + ')(a)'))(a); return ''; } catch (e) { return String(e.message || e); } }, [String(fn), arg]);
const bodyHas = (win, re) => win.evaluate(src => new RegExp(src).test(document.body.innerText), re.source);
const GH = 'https://github.com/Gamers-U/VNmap';
/** Ставит выпуск G.cur через ссылку на репозиторий и ждёт, пока страница перезагрузится и откликнется. */
async function installCur(win, want) {
  const cand = await win.evaluate(async u => DESK.update.fromUrl(u, ''), GH);
  await win.evaluate(async tok => { DESK.update.apply(tok).catch(() => { }); }, cand.token);
  await until(async () => (await info(win)).active && (await info(win)).active.build === want.build, 20000, 'установилась страница ' + want.build);
  return cand;
}

(async () => {
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  if (!process.env.DISPLAY) { xvfb = cp.spawn('Xvfb', [':97', '-screen', '0', '1400x900x24'], { stdio: 'ignore' }); await sleep(700); }
  let L = null;
  try {
    console.log('— запуск программы с подставным GitHub');
    L = await launchApp(2500);
    const i0 = await info(L.win);
    const api = await L.win.evaluate(() => ({ rb: typeof DESK.update.rollback, ca: typeof DESK.sat.closeAll }));
    ok(i0.active === null && i0.prev === null && i0.bundled && i0.bundled.build === BASE_STAMP[1], 'сначала работает встроенная страница, обновлений и запасного нет', i0);
    ok(api.rb === 'function' && api.ca === 'function', 'мост оболочки умеет откат и закрытие окон');

    console.log('— сумма файла с GitHub');
    G.cur = U1; G.digest = 'good';
    let cand = await L.win.evaluate(u => DESK.update.fromUrl(u, ''), GH);
    ok(cand.verified === true && cand.build === U1.build && cand.cmp === 1, 'сумма совпала с суммой GitHub: файл помечен «сверен», он новее', cand);
    G.digest = 'bad';
    let em = await errMsg(L.win, async u => DESK.update.fromUrl(u, ''), GH);
    ok(/Контрольная сумма не совпала/.test(em), 'сумма не совпала с суммой GitHub: файл отвергнут с понятным сообщением', em);
    G.digest = 'none';
    cand = await L.win.evaluate(u => DESK.update.fromUrl(u, ''), GH);
    ok(cand.verified === false && cand.build === U1.build, 'у GitHub нет суммы (старый выпуск): ставится как раньше, без пометки «сверен»', cand);
    G.digest = 'good';

    console.log('— лимит запросов GitHub');
    G.rate = true;
    em = await errMsg(L.win, async u => DESK.update.fromUrl(u, ''), GH);
    ok(/GitHub временно ограничил число запросов/.test(em) && /после \d\d:\d\d/.test(em) && !/su-rate|rate-limit/.test(em), 'страница обновления: понятное сообщение со временем «после ЧЧ:ММ»', em);
    em = await errMsg(L.win, async () => DESK.shellUpdate.check());
    ok(/su-rate:\d{9,11}/.test(em), 'проверка оболочки: ошибка su-rate со временем снятия лимита', em);
    const shown = await L.win.evaluate(async () => { try { await DESK.shellUpdate.check(); return ''; } catch (e) { return suErr(e); } });
    ok(/GitHub временно ограничил число запросов/.test(shown) && /после/.test(shown), 'страница переводит su-rate в то же сообщение', shown);
    G.rate = false;

    console.log('— установка, запасное, возврат');
    await installCur(L.win, U1);
    await ready(L.win);
    let i1 = await until(async () => { const i = await info(L.win); return i.active && i.active.booted ? i : null; }, 15000, 'страница отметила запуск');
    ok(i1.active.build === U1.build && i1.prev === null, 'страница 1.9.1 установлена и отозвалась; запасного ещё нет', i1);
    G.cur = U2; await installCur(L.win, U2); await ready(L.win);
    let i2 = await until(async () => { const i = await info(L.win); return i.active && i.active.booted ? i : null; }, 15000, 'вторая страница отметила запуск');
    ok(i2.active.build === U2.build && i2.prev && i2.prev.build === U1.build && i2.prev.version === '1.9.1', 'вторая страница установлена; прошлая рабочая стала запасной (1.9.1)', i2);
    const rb = await L.win.evaluate(() => DESK.update.rollback().catch(e => 'ERR ' + e.message));
    ok(rb && rb.build === U1.build, 'кнопка «Вернуться»: оболочка ответила версией запасной страницы', rb);
    await ready(L.win);
    const i3 = await until(async () => { const i = await info(L.win); return i.active && i.active.build === U1.build ? i : null; }, 15000, 'вернулась страница 1.9.1');
    ok(i3.active.booted === true && i3.prev === null, 'вернувшаяся страница считается рабочей, запасного больше нет', i3);
    ok(await until(() => bodyHas(L.win, /Вернулась предыдущая версия 1\.9\.1/), 8000, 'сообщение о возврате'), 'на экране сообщение «Вернулась предыдущая версия 1.9.1»');
    em = await errMsg(L.win, async () => DESK.update.rollback());
    ok(/Предыдущего обновления нет/.test(em), 'возвращаться больше некуда: понятная ошибка', em);

    console.log('— зависшая новая страница: оболочка сама возвращает запасную');
    G.cur = U2; await installCur(L.win, U2); await ready(L.win);
    await until(async () => { const i = await info(L.win); return i.active && i.active.booted; }, 15000, 'вторая страница отметила запуск');
    G.cur = BAD;
    const t0 = Date.now();
    const cb = await L.win.evaluate(u => DESK.update.fromUrl(u, ''), GH);
    await L.win.evaluate(tok => { DESK.update.apply(tok).catch(() => { }); }, cb.token);
    await until(async () => (await info(L.win)).active && (await info(L.win)).active.build === BAD.build, 20000, 'поставилась зависшая страница');
    const back = await until(async () => { const i = await info(L.win); return i.active && i.active.build === U2.build && i.active.booted ? i : null; }, 30000, 'оболочка вернула рабочую страницу');
    const dt = Date.now() - t0;
    ok(back.active.build === U2.build && back.prev === null, 'вернулась прошлая рабочая страница (1.9.2); запасное хранится одно, оно стало рабочим, поэтому запасного снова нет', back);
    ok(dt > 2000 && dt < 25000, 'откат без перезапуска программы, примерно через срок стража (2,5 с в этой проверке)', dt);
    ok(await until(() => bodyHas(L.win, /не откликнулась за 20 секунд.*вернулась предыдущая версия 1\.9\.2/s), 10000, 'сообщение стража'), 'на экране сообщение: «Новая страница … не откликнулась … вернулась предыдущая версия 1.9.2»');

    console.log('— зависшая страница без запасной: возвращается встроенная');
    await L.win.evaluate(() => DESK.update.reset()); await ready(L.win);
    await until(async () => { const i = await info(L.win); return !i.active && !i.prev; }, 15000, 'встроенная страница, запасного нет');
    G.cur = BAD;
    const cb2 = await L.win.evaluate(u => DESK.update.fromUrl(u, ''), GH);
    await L.win.evaluate(tok => { DESK.update.apply(tok).catch(() => { }); }, cb2.token);
    await until(async () => (await info(L.win)).active && (await info(L.win)).active.build === BAD.build, 20000, 'поставилась зависшая страница');
    const i5 = await until(async () => { const i = await info(L.win); return !i.active ? i : null; }, 30000, 'оболочка вернула встроенную страницу');
    ok(i5.active === null && i5.prev === null, 'запасной не было: работает встроенная, обновление убрано', i5);
    ok(await until(() => bodyHas(L.win, /не откликнулась за 20 секунд.*встроенная/s), 10000, 'сообщение стража'), 'на экране сообщение: «…не откликнулась… работает встроенная версия»');

    console.log('— окна второго монитора');
    const sat = await L.win.evaluate(() => DESK.sat.open('texted', null));
    await sleep(1500);
    ok(sat && sat.ok && L.app.windows().length === 2, 'вынесенное окно открыто (два окна)', [sat, L.app.windows().length]);
    const closed = await L.win.evaluate(() => DESK.sat.closeAll());
    ok(closed === 1 && L.app.windows().length === 1, 'closeAll закрывает вынесенное окно и ждёт закрытия', [closed, L.app.windows().length]);
    await L.win.evaluate(() => DESK.sat.open('texted', null)); await sleep(1500);
    G.cur = U1; await installCur(L.win, U1);
    await sleep(2500);
    ok(L.app.windows().length === 1, 'при установке обновления вынесенное окно закрыто, старого кода не остаётся', L.app.windows().length);
    await ready(L.win);
    await until(async () => { const i = await info(L.win); return i.active && i.active.booted; }, 15000, 'страница 1.9.1 отметила запуск');

    console.log('— страница не успела отозваться, программу закрыли: откат при следующем запуске');
    await L.app.close(); L = null;
    L = await launchApp(120000);                                    // страж долгий: проверяем именно запуск после закрытия
    G.cur = U2; await installCur(L.win, U2); await ready(L.win);
    await until(async () => { const i = await info(L.win); return i.active && i.active.booted; }, 15000, 'вторая страница отметила запуск');
    G.cur = BAD;
    const cb3 = await L.win.evaluate(u => DESK.update.fromUrl(u, ''), GH);
    await L.win.evaluate(tok => { DESK.update.apply(tok).catch(() => { }); }, cb3.token);
    await until(async () => (await info(L.win)).active && (await info(L.win)).active.build === BAD.build, 20000, 'поставилась зависшая страница');
    await sleep(1500);
    await L.app.close(); L = null;
    L = await launchApp(2500);
    const i6 = await info(L.win);
    ok(i6.active && i6.active.build === U2.build && i6.active.booted === true, 'после нового запуска работает прошлая рабочая страница, а не встроенная', i6);
    ok(await until(() => bodyHas(L.win, /не запустилось и отключено.*вернулась предыдущая версия 1\.9\.2/s), 10000, 'сообщение при запуске'), 'на экране: «Обновление … не запустилось и отключено: вернулась предыдущая версия 1.9.2»');
    ok(L.errs.length === 0, 'ошибок страницы нет', L.errs.slice(0, 3));
  } catch (e) {
    fail++; console.log('  FAIL сбой проверки:', e && e.message);
  } finally {
    try { if (L) await L.app.close(); } catch (e) { /* уже закрыта */ }
    server.close(); if (xvfb) xvfb.kill();
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* не страшно */ }
  }
  console.log(`\n${pass} прошло, ${fail} не прошло`);
  process.exit(fail ? 1 : 0);
})();
