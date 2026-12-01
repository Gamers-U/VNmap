'use strict';
/* Проверка файлов оболочки, которые отвечают за обновление (1.7.39): desktop/updater.js (страница) и desktop/selfupdate.js (оболочка).
   Запуск: node tests/upd1.js (браузер и сборка не нужны: это чистый Node, без Electron).
   Раньше в репозитории не было ни одной проверки обновления. Здесь: разбор отметки сборки и архива, установка, откат, защита от
   «не запустилось», выбор файла под систему, проверка контрольной суммы и размера, подготовка замены. */
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');
const U = require('../desktop/updater.js');
const SU = require('../desktop/selfupdate.js');

let passes = 0, fails = 0;
const ok = (c, name, extra) => { if (c) { passes++; console.log('  ok   ' + name); } else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  → ' + JSON.stringify(extra) : '')); } };
const throws = (fn, code) => { try { fn(); return null; } catch (e) { return e.message; } };
const rejects = async fn => { try { await fn(); return null; } catch (e) { return e.message; } };
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'vnupd-'));

/* ---------- страница: подготовка ---------- */
const stampTag = (build, ver, needs) => `<meta name="vnmap-build" content="${build}" data-version="${ver}" data-needs="${needs}">`;
function html(build, ver, needs, size) {
  const head = '<!doctype html>\n' + stampTag(build, ver, needs === undefined ? 1 : needs) + '\n<title>t</title>';
  return Buffer.from(head + ' '.repeat(Math.max(0, (size || 60000) - head.length)), 'utf8');
}
/** Маленький писатель ZIP: store (0) или deflate (8); flags и method можно подменить для проверки отказов. */
function makeZip(entries, o) {
  o = o || {};
  const loc = [], cen = []; let off = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8'), raw = Buffer.isBuffer(e.data) ? e.data : Buffer.from(e.data);
    const method = e.method !== undefined ? e.method : (o.deflate ? 8 : 0), data = method === 8 ? zlib.deflateRawSync(raw) : raw;
    const flags = (e.flags || 0) | 0x800;
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(flags, 6); lh.writeUInt16LE(method, 8); lh.writeUInt32LE(0, 14);
    lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26);
    loc.push(lh, name, data);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(flags, 8); ch.writeUInt16LE(method, 10);
    ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(off, 42);
    cen.push(ch, name);
    off += 30 + name.length + data.length;
  }
  const cd = Buffer.concat(cen), eo = Buffer.alloc(22);
  eo.writeUInt32LE(0x06054b50, 0); eo.writeUInt16LE(entries.length, 8); eo.writeUInt16LE(entries.length, 10); eo.writeUInt32LE(cd.length, 12); eo.writeUInt32LE(off, 16);
  return Buffer.concat([...loc, cd, eo]);
}

(async () => {
  console.log('— отметка сборки и сравнение');
  const ps = U.parseStamp(stampTag('20261201.1200', '1.7.39', 2));
  ok(ps && ps.build === '20261201.1200' && ps.version === '1.7.39' && ps.needs === 2, 'отметка читается: сборка, версия, нужный мост', ps);
  ok(U.parseStamp('<meta name="vnmap-build" content="20261201.1200">').needs === 1, 'без data-needs мост считается первым');
  ok(U.parseStamp('<meta name="vnmap-build" content="2026-12-01">') === null && U.parseStamp('<p>нет</p>') === null && U.parseStamp('') === null, 'неверная отметка и её отсутствие дают null');
  ok(U.parseStamp(stampTag('20261201.1200', 'плохая версия!', 1)).version === '', 'версия с лишними знаками отбрасывается');
  ok(U.compareBuild('20261201.1200', '20261130.2357') === 1 && U.compareBuild('20261130.2357', '20261201.1200') === -1 && U.compareBuild('a', 'a') === 0, 'сравнение сборок: новее, старее, одинаково');

  console.log('— разбор присланного файла (index.html)');
  const h1 = html('20261201.1200', '1.7.39', 1);
  const c1 = U.stage(h1, 'index.html');
  ok(c1.build === '20261201.1200' && c1.version === '1.7.39' && c1.sha256 === sha(h1) && c1.files.length === 1 && c1.files[0].rel === 'index.html', 'обычная страница принимается', { b: c1.build, f: c1.files.length });
  ok(throws(() => U.stage(Buffer.alloc(0))) === 'empty', 'пустой файл отклонён');
  ok(throws(() => U.stage(Buffer.from('<html>' + 'x'.repeat(100)), 'x')) === 'bad-size', 'слишком маленькая страница отклонена');
  ok(throws(() => U.stage(Buffer.from('{"a":1}' + ' '.repeat(60000)))) === 'not-html', 'не HTML отклонён');
  ok(throws(() => U.stage(Buffer.from('<!doctype html>' + ' '.repeat(60000)))) === 'no-stamp', 'страница без отметки сборки отклонена');
  ok(U.stage(Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), h1]), 'i.html').build === '20261201.1200', 'страница с BOM принимается');

  console.log('— разбор архива');
  const z1 = makeZip([{ name: 'index.html', data: h1 }, { name: 'update.json', data: JSON.stringify({ sha256: sha(h1) }) }]);
  const c2 = U.stage(z1, 'vnmap-update.zip');
  ok(c2.build === '20261201.1200' && c2.sha256 === sha(h1), 'архив с верной суммой принимается');
  ok(U.stage(makeZip([{ name: 'index.html', data: h1 }], { deflate: true }), 'z.zip').sha256 === sha(h1), 'сжатый архив (deflate) распаковывается');
  ok(throws(() => U.stage(makeZip([{ name: 'index.html', data: h1 }, { name: 'update.json', data: JSON.stringify({ sha256: 'a'.repeat(64) }) }]), 'z.zip')) === 'hash-mismatch', 'неверная сумма в архиве: отказ');
  ok(U.stage(makeZip([{ name: 'index.html', data: h1 }, { name: 'update.json', data: '{не json' }]), 'z.zip').build === '20261201.1200', 'испорченный update.json не мешает');
  ok(U.stage(makeZip([{ name: 'vnmap/index.html', data: h1 }, { name: 'vnmap/fonts/a.woff2', data: Buffer.from('font') }]), 'z.zip').files.map(f => f.rel).join() === 'index.html,fonts/a.woff2', 'папка внутри архива и шрифты');
  ok(throws(() => U.stage(makeZip([{ name: 'readme.txt', data: 'x' }]), 'z.zip')) === 'no-index', 'в архиве нет index.html: отказ');
  ok(throws(() => U.stage(makeZip([{ name: '../index.html', data: h1 }]), 'z.zip')) === 'no-index', 'путь с «..» в архиве игнорируется');
  ok(throws(() => U.stage(makeZip([{ name: 'index.html', data: h1, flags: 1 }]), 'z.zip')) === 'zip-encrypted', 'зашифрованный архив отклонён');
  ok(throws(() => U.stage(makeZip([{ name: 'index.html', data: h1, method: 12 }]), 'z.zip')) === 'zip-method', 'неизвестный способ сжатия отклонён');
  const fonts = Array.from({ length: 20 }, (_, i) => ({ name: 'fonts/f' + i + '.woff2', data: Buffer.from('f' + i) }));
  ok(U.stage(makeZip([{ name: 'index.html', data: h1 }, ...fonts]), 'z.zip').files.length === 13, 'шрифтов берётся не больше двенадцати');
  ok(throws(() => U.readZip(Buffer.from('это не архив, а просто текст достаточной длины'))) === 'zip-bad', 'мусор вместо архива: zip-bad');

  console.log('— установка, откат, защита от «не запустилось»');
  const bundled = tmp(), data = tmp();
  fs.writeFileSync(path.join(bundled, 'index.html'), html('20261130.2357', '1.7.38', 1));
  const up = new U.Updater({ bundledDir: bundled, userData: data, bridge: 12, shellVersion: '1.7.38' });
  ok(up.bundled().build === '20261130.2357' && up.active() === null && up.activeDir() === null, 'сначала работает встроенная страница');
  await up.install(U.stage(html('20261201.1200', '1.7.39', 1), 'a.html'), 'github.com/x');
  let a = up.active();
  ok(a && a.build === '20261201.1200' && a.version === '1.7.39' && a.booted === false && a.source === 'github.com/x' && up.activeDir() === path.join(data, 'app-update'), 'обновление установлено и пока «не проверено запуском»', a);
  ok(JSON.parse(fs.readFileSync(path.join(data, 'app-update', 'update.json'), 'utf8')).shell === '1.7.38', 'в update.json записана версия оболочки');
  ok(fs.existsSync(path.join(data, 'app-update', 'index.html')) && !fs.existsSync(path.join(data, 'app-update.old')) && !fs.readdirSync(data).some(n => /\.new-/.test(n)), 'в папке данных нет следов временных папок');
  const rb = up.checkBoot();
  ok(rb && rb.rolledBack === '20261201.1200' && up.active() === null, 'страница не дошла до связи с оболочкой: при запуске возвращается встроенная', rb);
  await up.install(U.stage(html('20261201.1300', '1.7.40', 1), 'b.html'), 's');
  up.markBooted();
  ok(up.active().booted === true && up.checkBoot() === null && up.active() && up.active().build === '20261201.1300', 'после связи с оболочкой обновление считается рабочим и остаётся');
  await up.install(U.stage(html('20261201.1400', '1.7.41', 1), 'c.html'), 's2');
  ok(up.active().build === '20261201.1400' && up.active().booted === false, 'новое обновление заменяет прежнее целиком');
  await up.reset();
  ok(up.active() === null && !fs.existsSync(path.join(data, 'app-update')), 'возврат к встроенной убирает обновление');
  ok((await rejects(() => up.install(Object.assign(U.stage(html('20261201.1500', '1.7.42', 99), 'd.html'), {}), 's'))) === 'needs-shell', 'страница требует более новый мост, чем у оболочки: отказ');
  ok((await rejects(() => up.install(null, 's'))) === 'no-candidate', 'установка без кандидата: отказ');

  {
  console.log('— запасное обновление и откат (1.7.41)');
  const bundled4 = tmp(), data4 = tmp();
  fs.writeFileSync(path.join(bundled4, 'index.html'), html('20261130.2357', '1.7.38', 1));
  const u4 = new U.Updater({ bundledDir: bundled4, userData: data4, bridge: 13, shellVersion: '1.7.41' });
  const prevDir4 = path.join(data4, 'app-update.prev');
  ok(u4.prevInfo() === null && (await rejects(() => u4.rollbackToPrev())) === 'no-prev', 'запасного обновления нет: вернуться некуда');
  await u4.install(U.stage(html('20261201.1200', '1.7.39', 1), 'a.html'), 'a');
  ok(u4.prevInfo() === null && !fs.existsSync(prevDir4), 'первое обновление ставится поверх встроенной: запасного нет');
  u4.markBooted();
  await u4.install(U.stage(html('20261201.1300', '1.7.40', 1), 'b.html'), 'b');
  let pv = u4.prevInfo();
  ok(pv && pv.build === '20261201.1200' && pv.version === '1.7.39' && u4.active().build === '20261201.1300' && u4.active().booted === false, 'второе обновление: прошлое рабочее стало запасным, новое ещё не проверено', [pv, u4.active()]);
  ok(fs.existsSync(path.join(prevDir4, 'index.html')) && !fs.existsSync(path.join(data4, 'app-update.old')) && !fs.readdirSync(data4).some(n => /\.new-/.test(n)), 'в папке данных: запасная страница есть, временных папок нет');
  await u4.install(U.stage(html('20261201.1400', '1.7.41', 1), 'c.html'), 'c');
  ok(u4.active().build === '20261201.1400' && u4.prevInfo() && u4.prevInfo().build === '20261201.1300' ? false : true, 'не запустившееся обновление запасным не становится: запасное остаётся прежним', [u4.prevInfo(), u4.active()]);
  ok(u4.prevInfo().build === '20261201.1200', 'запасное по-прежнему версия 1.7.39 (рабочая)', u4.prevInfo());
  const bad = await u4.failActive();
  ok(bad && bad.build === '20261201.1400' && bad.to && bad.to.build === '20261201.1200' && u4.active().build === '20261201.1200' && u4.active().booted === true && u4.prevInfo() === null, 'не запустилось в этом сеансе: вернулось запасное, оно отмечено рабочим, запасного больше нет', [bad, u4.active()]);
  ok((await u4.failActive()) !== null && u4.active() === null, 'и если запасного нет, возвращается встроенная страница');
  ok((await u4.failActive()) === null, 'нечего возвращать: null');

  await u4.install(U.stage(html('20261201.1200', '1.7.39', 1), 'a.html'), 'a'); u4.markBooted();
  await u4.install(U.stage(html('20261201.1300', '1.7.40', 1), 'b.html'), 'b'); u4.markBooted();
  const back = await u4.rollbackToPrev();
  ok(back.build === '20261201.1200' && u4.active().build === '20261201.1200' && u4.active().booted === true && u4.prevInfo() === null && !fs.existsSync(prevDir4), 'кнопка «Вернуться»: рабочей стала предыдущая, плохая удалена, запасная папка пуста', back);
  ok(u4.checkBoot() === null && u4.active().build === '20261201.1200', 'после возврата при запуске ничего не откатывается');

  await u4.install(U.stage(html('20261201.1300', '1.7.40', 1), 'b.html'), 'b'); u4.markBooted();
  await u4.install(U.stage(html('20261201.1400', '1.7.41', 1), 'c.html'), 'c');
  const cb = u4.checkBoot();
  ok(cb && cb.rolledBack === '20261201.1400' && cb.to && cb.to.build === '20261201.1300' && u4.active().build === '20261201.1300' && u4.active().booted === true, 'при запуске: не запустившееся обновление заменено запасным, а не встроенной', cb);
  const cb2 = (await u4.install(U.stage(html('20261201.1500', '1.7.42', 1), 'd.html'), 'd'), u4.checkBoot());
  ok(cb2 && cb2.rolledBack === '20261201.1500' && u4.active().build === '20261201.1300', 'ещё одно неудачное обновление: снова возвращается прежняя рабочая страница');
  await u4.install(U.stage(html('20261201.1400', '1.7.41', 1), 'c.html'), 'c'); u4.markBooted();
  await u4.reset();
  ok(u4.active() === null && u4.prevInfo() === null && !fs.existsSync(prevDir4), 'возврат на встроенную убирает и обновление, и запасное');

  console.log('— запасное обновление: когда оно не годится');
  const bundled5 = tmp(), data5 = tmp();
  fs.writeFileSync(path.join(bundled5, 'index.html'), html('20261201.1500', '1.7.42', 1));
  const u5 = new U.Updater({ bundledDir: bundled5, userData: data5, bridge: 13, shellVersion: '1.7.42' });
  await u5.install(U.stage(html('20261201.1600', '1.7.43', 1), 'x.html'), 'x'); u5.markBooted();
  await u5.install(U.stage(html('20261201.1700', '1.7.44', 1), 'y.html'), 'y');
  ok(u5.prevInfo() && u5.prevInfo().build === '20261201.1600', 'запасное новее встроенной страницы: годится');
  const u5b = new U.Updater({ bundledDir: bundled4, userData: data5, bridge: 13, shellVersion: '1.7.42' });   // встроенная теперь 20261130.2357, всё новее
  ok(u5b.prevInfo() && u5b.prevInfo().build === '20261201.1600', 'то же при другой встроенной, которая старее');
  const bundled6 = tmp(); fs.writeFileSync(path.join(bundled6, 'index.html'), html('20261201.1600', '1.7.43', 1));
  const u5c = new U.Updater({ bundledDir: bundled6, userData: data5, bridge: 13, shellVersion: '1.7.42' });
  ok(u5c.prevInfo() === null, 'встроенная страница той же сборки, что запасное: запасное не нужно (встроенная и так такая же)');
  const u5d = new U.Updater({ bundledDir: bundled5, userData: data5, bridge: 1, shellVersion: '1.7.42' });
  fs.writeFileSync(path.join(data5, 'app-update.prev', 'index.html'), html('20261201.1600', '1.7.43', 9));
  ok(u5d.prevInfo() === null && (await rejects(() => u5d.rollbackToPrev())) === 'no-prev', 'запасное требует мост новее, чем у оболочки: не годится, откат отказывает');
  fs.writeFileSync(path.join(data5, 'app-update.prev', 'index.html'), Buffer.from('это не страница'));
  ok(u5.prevInfo() === null, 'в запасной папке мусор вместо страницы: не годится');
  const u7dir = tmp();
  const u7 = new U.Updater({ bundledDir: bundled5, userData: u7dir, bridge: 13, shellVersion: '1.7.41' });
  await u7.install(U.stage(html('20261201.1600', '1.7.43', 1), 'x.html'), 'x'); u7.markBooted();
  await u7.install(U.stage(html('20261201.1700', '1.7.44', 1), 'y.html'), 'y'); u7.markBooted();
  const u7n = new U.Updater({ bundledDir: bundled5, userData: u7dir, bridge: 13, shellVersion: '1.7.45' });      // оболочка сменилась, встроенная 1.7.42
  ok(u7n.supersededByBundled() === false, 'после смены оболочки обновление новее встроенной страницы остаётся');
  fs.writeFileSync(path.join(bundled5, 'index.html'), html('20261201.1800', '1.7.45', 1));
  ok(u7n.dropSuperseded() === true && u7n.active() === null && !fs.existsSync(path.join(u7dir, 'app-update.prev')), 'новая оболочка принесла страницу не старее: убираются и обновление, и запасное');

  }

  console.log('— новая оболочка и старое обновление страницы');
  const data2 = tmp();
  const upOld = new U.Updater({ bundledDir: bundled, userData: data2, bridge: 12, shellVersion: '1.7.30' });
  await upOld.install(U.stage(html('20261125.1000', '1.7.30', 1), 'o.html'), 's');
  const upNew = new U.Updater({ bundledDir: bundled, userData: data2, bridge: 12, shellVersion: '1.7.38' });
  ok(upNew.supersededByBundled() === true, 'оболочка сменилась, встроенная страница новее: старое обновление устарело');
  ok(upNew.dropSuperseded() === true && upNew.active() === null, 'устаревшее обновление убирается при запуске');
  const data3 = tmp();
  const upSame = new U.Updater({ bundledDir: bundled, userData: data3, bridge: 12, shellVersion: '1.7.38' });
  await upSame.install(U.stage(html('20261125.1000', '1.7.30', 1), 'o.html'), 'нарочно старое');
  ok(upSame.supersededByBundled() === false && upSame.dropSuperseded() === false && upSame.active(), 'то же обновление под той же оболочкой (нарочно более старое) остаётся');
  const data4 = tmp();
  const upNewer = new U.Updater({ bundledDir: bundled, userData: data4, bridge: 12, shellVersion: '1.7.30' });
  await upNewer.install(U.stage(html('20261205.1000', '1.7.50', 1), 'o.html'), 's');
  const upNewer2 = new U.Updater({ bundledDir: bundled, userData: data4, bridge: 12, shellVersion: '1.7.38' });
  ok(upNewer2.supersededByBundled() === false, 'обновление свежее встроенной страницы остаётся даже при смене оболочки');

  console.log('— оболочка: версии и выбор файла');
  ok(SU.cmpVer('1.7.38', '1.7.25') === 1 && SU.cmpVer('v1.8.0', '1.7.99') === 1 && SU.cmpVer('1.7.9', '1.7.38') === -1 && SU.cmpVer('1.7', '1.7.0') === 0 && SU.cmpVer('x', '1.7.0') === 0, 'сравнение версий (непонятное считается равным)');
  ok(SU.lineOf('1.7.38') === '1.7' && SU.lineOf('v2.0.1') === '2.0' && SU.lineOf('abc') === '', 'линия оболочки — первые два числа');
  const pk = (pl, ar, env) => { const x = SU.pickAssetName(pl, ar, env); return x ? x.name + ':' + x.mode : null; };
  ok(pk('win32', 'x64', {}) === 'VNMap-win-x64-setup.exe:installer' && pk('win32', 'x64', { PORTABLE_EXECUTABLE_FILE: 'x' }) === 'VNMap-win-x64-portable.exe:portable', 'Windows: установщик и версия без установки');
  ok(pk('linux', 'x64', { APPIMAGE: '/a' }) === 'VNMap-linux-x86_64.AppImage:appimage' && pk('linux', 'x64', {}) === 'VNMap-linux-x86_64.AppImage:manual', 'Linux: AppImage заменяется сам, иначе вручную');
  ok(pk('darwin', 'arm64', {}) === 'VNMap-mac-arm64.dmg:dmg' && pk('darwin', 'x64', {}) === 'VNMap-mac-x64.dmg:dmg', 'macOS: образ .dmg по архитектуре');
  ok(pk('win32', 'arm64', {}) === null && pk('linux', 'arm64', {}) === null && pk('freebsd', 'x64', {}) === null, 'для Windows ARM, Linux ARM и других систем файла нет');

  console.log('— оболочка: проверка выпуска на GitHub (подставной ответ)');
  const body = Buffer.concat([Buffer.from('setup-body-'), crypto.randomBytes(5000)]);
  const rel = (tag, assets) => ({ tag_name: tag, html_url: 'https://github.com/Gamers-U/VNmap/releases/tag/' + tag, body: '### Что нового\n+ проба\n', assets });
  const asset = (name, buf, digest) => ({ name, size: buf.length, browser_download_url: 'https://github.com/Gamers-U/VNmap/releases/download/x/' + name, digest: digest === undefined ? 'sha256:' + sha(buf) : digest });
  const mk = (fetchImpl, o) => new SU.ShellUpdater(Object.assign({ version: '1.7.38', platform: 'win32', arch: 'x64', env: {}, repo: 'Gamers-U/VNmap', fetch: fetchImpl, dir: tmp(), downloads: tmp() }, o || {}));
  const jsonRes = (obj, status) => async () => ({ status: status || 200, ok: (status || 200) < 400, json: async () => obj });
  let s = mk(jsonRes(rel('v1.7.39', [asset('VNMap-win-x64-setup.exe', body)])));
  let c = await s.check();
  ok(c.latest === '1.7.39' && c.newer === true && c.newLine === false && c.mode === 'installer' && c.asset.sha256 === sha(body) && c.htmlUrl && /проба/.test(c.notes), 'новая версия той же линии: страница меняется, оболочка нужна только при устаревании', c);
  s = mk(jsonRes(rel('v1.8.0', [asset('VNMap-win-x64-setup.exe', body)])));
  c = await s.check();
  ok(c.newLine === true && c.newer === true, 'новая линия (1.8): нужна новая оболочка');
  s = mk(jsonRes(rel('v1.7.38', [asset('VNMap-win-x64-setup.exe', body)])));
  c = await s.check();
  ok(c.newer === false && c.newLine === false, 'та же версия: ничего нового');
  s = mk(jsonRes(rel('v1.7.39', [asset('VNMap-win-x64-setup.exe', body, '')])));
  c = await s.check();
  ok(c.mode === 'manual' && c.asset && c.asset.sha256 === '', 'без контрольной суммы установщик тихо не ставится (только скачивание)');
  s = mk(jsonRes(rel('v1.7.39', [asset('VNMap-linux-x86_64.AppImage', body)])));
  c = await s.check();
  ok(c.mode === 'none' && c.asset === null, 'в выпуске нет файла для этой системы');
  s = mk(jsonRes(rel('v1.7.39', [Object.assign(asset('VNMap-win-x64-setup.exe', body), { browser_download_url: 'http://evil.example/x.exe' })])));
  c = await s.check();
  ok(c.asset === null && c.mode === 'none', 'адрес не по https отклонён');
  ok((await rejects(() => mk(jsonRes({}, 404)).check())) === 'su-norelease', 'в репозитории нет выпусков: su-norelease');
  ok((await rejects(() => mk(jsonRes({}, 500)).check())) === 'su-http', 'GitHub ответил ошибкой: su-http');
  ok((await rejects(() => mk(async () => { throw new Error('ENOTFOUND'); }).check())) === 'su-net', 'нет сети: su-net');
  ok((await rejects(() => mk(async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; }).check())) === 'su-timeout', 'долгое молчание: su-timeout');

  {
  console.log('— лимит запросов GitHub');
  const hdr = o => ({ get: k => (o[String(k).toLowerCase()] === undefined ? null : String(o[String(k).toLowerCase()])) });
  const soon = Math.floor(Date.now() / 1000) + 1800;
  const r403 = SU.rateLimited({ status: 403, headers: hdr({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': soon }) });
  ok(r403 && Math.abs(r403.reset - soon * 1000) < 1000, 'ответ 403 с исчерпанным лимитом узнаётся, время снятия берётся из заголовка', r403);
  ok(SU.rateLimited({ status: 403, headers: hdr({ 'x-ratelimit-remaining': '12' }) }) === null, '403 без исчерпанного лимита (нет доступа и т. п.): не лимит');
  ok(SU.rateLimited({ status: 500, headers: hdr({ 'x-ratelimit-remaining': '0' }) }) === null && SU.rateLimited({ status: 404, headers: hdr({}) }) === null, 'другие коды: не лимит');
  const r429 = SU.rateLimited({ status: 429, headers: hdr({ 'retry-after': '120' }) });
  ok(r429 && r429.reset > Date.now() + 100e3 && r429.reset < Date.now() + 140e3, '429 с Retry-After: время снятия через 2 минуты', r429);
  ok(SU.rateLimited({ status: 429, headers: hdr({}) }).reset === 0, '429 без подсказки о времени: лимит есть, времени нет');
  ok(SU.rateLimited({ status: 403, headers: hdr({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': 5 }) }).reset === 0, 'нелепое время снятия отбрасывается');
  const limRes = async () => ({ status: 403, ok: false, headers: hdr({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': soon }), json: async () => ({}) });
  const sl = mk(limRes);
  const le = await rejects(() => sl.check());
  ok(le === 'su-rate:' + soon, 'проверка оболочки при лимите: ошибка su-rate со временем снятия', le);
  const le2 = await rejects(() => mk(async () => ({ status: 403, ok: false, headers: hdr({ 'x-ratelimit-remaining': '3' }), json: async () => ({}) })).check());
  ok(le2 === 'su-http', 'отказ 403 не из-за лимита остаётся обычной ошибкой su-http', le2);

  }

  console.log('— оболочка: скачивание с проверкой');
  const dlFetch = (buf, over) => async url => {
    if (/api\.github\.com/.test(url) || /releases\/latest/.test(url)) return jsonRes(rel('v1.7.39', [asset('VNMap-win-x64-setup.exe', body)]))();
    return new Response(over || buf, { status: 200, headers: { 'content-length': String((over || buf).length) } });
  };
  s = mk(dlFetch(body));
  await s.check();
  let prog = 0;
  const d = await s.download((g, t) => { prog = g; });
  ok(d.verified === true && d.mode === 'installer' && fs.readFileSync(d.file).equals(body) && prog === body.length && !fs.existsSync(d.file + '.part'), 'верный файл скачан, сумма сошлась, прогресс дошёл до конца');
  const bad = Buffer.from(body); bad[100] ^= 1;
  s = mk(dlFetch(body, bad)); await s.check();
  ok((await rejects(() => s.download())) === 'su-hash', 'подменённый файл: su-hash');
  ok(!fs.readdirSync(s.dir).some(n => /\.part$|setup/.test(n)), 'после отказа в папке нет ни частичного, ни готового файла', fs.readdirSync(s.dir));
  s = mk(dlFetch(body, body.subarray(0, body.length - 10))); await s.check();
  ok((await rejects(() => s.download())) === 'su-size', 'файл скачан не целиком: su-size');
  s = mk(dlFetch(body)); await s.check();
  s.last.asset.size = 500 * 1048576;
  ok((await rejects(() => s.download())) === 'su-toobig', 'слишком большой файл: su-toobig');

  console.log('— оболочка: подготовка замены');
  s = mk(dlFetch(body)); await s.check();
  const dd = await s.download();
  const pl = await s.plan(dd.file);
  ok(pl.quit === true && pl.run && pl.run[0] === dd.file && pl.run[1].join(' ') === '--updated /S --force-run', 'Windows: установщик запускается тихо поверх, программа закрывается');
  ok((await rejects(() => s.plan('/etc/passwd'))) === 'su-badfile', 'файл вне рабочей папки отклонён');
  ok((await rejects(() => mk(dlFetch(body)).plan('/x'))) === 'su-noasset', 'без проверки выпуска замена невозможна');
  const appDir = tmp(), target = path.join(appDir, 'VNMap.AppImage');
  fs.writeFileSync(target, 'старая версия');
  const abuf = Buffer.concat([Buffer.from('AppImage-'), crypto.randomBytes(3000)]);
  const aFetch = async url => (/releases\/latest/.test(url) ? jsonRes(rel('v1.7.39', [asset('VNMap-linux-x86_64.AppImage', abuf)]))() : new Response(abuf, { status: 200, headers: { 'content-length': String(abuf.length) } }));
  s = mk(aFetch, { platform: 'linux', env: { APPIMAGE: target } }); await s.check();
  const ad = await s.download(); const ap = await s.plan(ad.file);
  ok(ap.relaunch === target && ap.quit === true && fs.readFileSync(target).equals(abuf) && (fs.statSync(target).mode & 0o111) !== 0 && !fs.existsSync(ad.file) && !fs.readdirSync(appDir).some(n => /\.new$/.test(n)), 'Linux: файл AppImage заменён, права на запуск есть, временные файлы убраны');
  const pbuf = Buffer.from('portable-' + 'x'.repeat(3000));
  const pFetch = async url => (/releases\/latest/.test(url) ? jsonRes(rel('v1.7.39', [asset('VNMap-win-x64-portable.exe', pbuf)]))() : new Response(pbuf, { status: 200, headers: { 'content-length': String(pbuf.length) } }));
  const dl = tmp();
  s = mk(pFetch, { env: { PORTABLE_EXECUTABLE_FILE: 'x' }, downloads: dl }); await s.check();
  const pd = await s.download(); const pp = await s.plan(pd.file);
  ok(pd.file.startsWith(dl) && pp.reveal === pd.file && pp.quit === false, 'версия без установки: файл скачан в «Загрузки» и показан, программа не закрывается');

  console.log(`\n${passes} прошло, ${fails} не прошло`);
  process.exit(fails ? 1 : 0);
})().catch(e => { console.log('СБОЙ ТЕСТА', e); process.exit(2); });
